// Automation control plane tests: migration v1->v2, task fields + temp dir,
// node lease/complete permission matrix, dispatch dedupe/retry/dead, piline_run
// L1 binding, agent tree, and L0-only workflow/agent tools (via a fake ctx).

import { test } from 'node:test';
import { passStartNode, passEndNode } from '../fixtures/lifecycle.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { openDemo, seedDemo } from '../fixtures/demo-fixture.mjs';
import { ensureDatabase, SCHEMA_VERSION } from '../../lib/host/core/migrator.js';
import { enqueueDispatch, sweepOnce } from '../../lib/host/dispatch.js';
import { registerAutomation } from '../../lib/host/tools.js';

const here = new URL('../..', import.meta.url).pathname;
const v1Schema = join(here, 'db/workspace/schema-v1.sql');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-auto-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function fakeRuntime({ failSends = false } = {}) {
  const calls = { sendMessage: [], activations: [] };
  const fake = {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        calls.activations.push(spec);
        fake.subagents.spec = spec;
        return { childId: `l1-child-${calls.activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async (sender, targetId, content) => {
        if (failSends) throw new Error('fake transport down');
        calls.sendMessage.push({ sender: sender?.id, targetId, text: content?.[0]?.text || '' });
        return 'msg-1';
      },
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
    calls,
  };
  return fake;
}

function bind(svc, { taskId, role, sessionId, parentSessionId = null, agentId = null, nodeId = null }) {
  const instance = agentId ? svc.db.prepare('SELECT id FROM agent_sessions WHERE task_id=? AND agent_id=?').get(taskId, agentId) : null;
  svc.bindTaskSession({ taskId, role, sessionId, parentSessionId, agentId, agentInstanceId: instance?.id || null, nodeId });
}

test('v1 database migrates to the current schema once, keeps rows, and reopens cleanly', () => {
  const { root, ws } = make();
  const dbPath = join(ws, '.piline', 'piline.db');
  try {
    mkdirSync(join(ws, '.piline'), { recursive: true });
    const old = new DatabaseSync(dbPath);
    old.exec('PRAGMA foreign_keys=ON');
    old.exec(readFileSync(v1Schema, 'utf8'));
    old.prepare("INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)").run('ws-1', ws);
    old.prepare("INSERT INTO agents (id,workspace_id,kind,tier,name) VALUES ('legacy-agent','ws-1','agent','L1','legacy-agent')").run();
    old.close();

    const upgraded = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: join(here, 'db/workspace/schema.sql'), workspaceId: 'ws-1', workspacePath: ws });
    assert.equal(upgraded.created, false);
    const db = upgraded.db;
    assert.equal(db.prepare('SELECT schema_version FROM workspace_meta WHERE id=1').get().schema_version, SCHEMA_VERSION);
    const cols = db.prepare("SELECT name FROM pragma_table_info('tasks')").all().map(c => c.name);
    for (const c of ['priority', 'cycle', 'temp_dir', 'revision', 'archived_at']) assert.ok(cols.includes(c), `tasks.${c} added`);
    const agentCols = db.prepare("SELECT name FROM pragma_table_info('agents')").all().map(c => c.name);
    assert.ok(!agentCols.includes('model') && !agentCols.includes('models_json'), 'v24 dropped agents.model/models_json');
    assert.ok(db.prepare("SELECT name FROM pragma_table_info('graph_sessions')").all().map(c => c.name).includes('model'), 'v24 added graph_sessions.model');
    for (const table of ['agent_sessions', 'node_leases', 'dispatches', 'task_events', 'human_asks', 'agent_consults', 'task_notices', 'agent_tool_audit', 'schema_migrations']) {
      assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table), `${table} created`);
    }
    for (const legacyTable of ['agent_messages', 'events', 'task_revisions', 'reminders']) {
      assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(legacyTable), undefined, `${legacyTable} retired`);
    }
    assert.equal(db.prepare("SELECT count(*) n FROM agents WHERE deleted_at IS NULL").get().n, 1, 'legacy agent survives migration');
    assert.equal(db.prepare("SELECT name FROM agents WHERE id='legacy-agent'").get()?.name, 'legacy_agent', 'v19 slug cleanup renames the legacy name');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0, 'foreign keys intact after migration');
    db.close();

    const again = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: join(here, 'db/workspace/schema.sql'), workspaceId: 'ws-1', workspacePath: ws });
    assert.equal(again.created, false, 'reopen is a no-op (repeatable migration)');
    again.db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('task fields priority/cycle validate, temp dir is created, update bumps revision', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const s0 = openDemo(svc); const graph = s0.graphs[0];
    const s1 = svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '字段任务', description: '校验字段与临时目录', priority: 0, cycle: 'v0.4' } });
    const t = s1.tasks.find(x => x.title === '字段任务');
    assert.equal(t.priority, 0);
    assert.equal(t.cycle, 'v0.4');
    assert.ok(t.tempDir.startsWith(join(root, 'ws', '.piline', 'tasks') + '/'), `temp dir under <ws>/.piline/tasks/: ${t.tempDir}`);
    /* RP §15.2：目录名 <YYMMDD>-T<三位编号>；插件只建目录与 .piline-task.json，不预建子目录。 */
    const token = t.tempDir.split('/').pop();
    assert.match(token, /^\d{6}-T\d{3,}$/, `dir is <YYMMDD>-T<3-digit id>: ${token}`);
    assert.ok(existsSync(t.tempDir) && existsSync(join(t.tempDir, '.piline-task.json')));
    assert.ok(!existsSync(join(t.tempDir, 'work')) && !existsSync(join(t.tempDir, 'notes')), 'no pre-created subdirs');
    assert.equal(JSON.parse(readFileSync(join(t.tempDir, '.piline-task.json'), 'utf8')).taskId, t.id);
    assert.ok(readFileSync(join(root, 'ws', '.gitignore'), 'utf8').includes('.piline/'), 'visible dir is git-ignored');

    assert.throws(() => svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '坏', description: 'x', priority: 9 } }), /priority/);
    assert.throws(() => svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '缺描述', priority: 2 } }), /description is required/, 'description is mandatory at the raw action path too');
    assert.throws(() => svc.action({ type: 'task.update', payload: { taskId: t.id, status: 'completed' } }), /not editable/);
    const s2 = svc.action({ type: 'task.update', payload: { taskId: t.id, description: '改过的描述', priority: 3 } });
    const t2 = s2.tasks.find(x => x.id === t.id);
    assert.equal(t2.priority, 3);
    assert.equal(t2.description, '改过的描述');
    assert.ok(t2.revision >= 2, 'revision bumped');
    assert.ok(svc.db.prepare('SELECT count(*) n FROM task_events WHERE task_id=? AND seq >= 1').get(t.id).n >= 1);
    // optimistic lock: a stale baseRevision is rejected by a bound L1
    svc.bindTaskSession({ taskId: t.id, role: 'L1', sessionId: 'l1-x', agentId: 'test_lead' });
    assert.throws(() => svc.updateTaskFields('l1-x', { taskId: t.id, baseRevision: 0, title: '过期写入' }), /conflict/i);
    // the agent tool path requires a bound L1/L2
    assert.throws(() => svc.updateTaskFields('stranger-session', { taskId: t.id, title: 'x' }), /workspace|not attached/i);
  } finally { close(svc, root); }
});

test('node lease/complete: L2 completes own node, human rejected, cross-task forbidden', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
    const s0 = openDemo(svc); const graph = s0.graphs[0];
    const s1 = svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '租约任务', description: '租约与人工闸门权限矩阵' } });
    const t = s1.tasks.find(x => x.title === '租约任务');
    svc.action({ type: 'task.start', payload: { taskId: t.id } });
    const research = t.nodes.find(n => n.templateKey === 'research');
    const review = t.nodes.find(n => n.templateKey === 'review');
    bind(svc, { taskId: t.id, role: 'L1', sessionId: 'l1-s', agentId: 'test_lead' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S，业务节点才就绪。 */
    passStartNode(svc, 'l1-s', t.id);
    bind(svc, { taskId: t.id, role: 'L2', sessionId: 'l2-s', agentId: 'test_dev', nodeId: research.id });

    // human nodes are never agent-completable or claimable
    assert.throws(() => svc.completeNode('l2-s', { nodeId: review.id, evidence: 'x' }), /human|人工/i);
    assert.throws(() => svc.claimNode('l2-s', { nodeId: review.id }), /human|人工/i);

    // cross-task protection: another task is invisible to this L2
    const s3 = svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '另一张卡', description: '跨任务隔离' } });
    const other = s3.tasks.find(x => x.title === '另一张卡');
    assert.throws(() => svc.completeNode('l2-s', { taskId: other.id, nodeId: research.id, evidence: 'x' }), /Cross-task|forbidden/i);

    // claim -> lease; another session is blocked while the lease is held
    const claim = svc.claimNode('l2-s', { nodeId: research.id });
    assert.equal(claim.node.status, 'running');
    /* E2E-5/N2: here the research node belongs to the demo graph's L1 agent,
       so the L1 may claim it - and the held lease still blocks everyone else. */
    assert.throws(() => svc.claimNode('l1-s', { nodeId: research.id }), /lease/);
    /* the lease still blocks another session bound to the same node */
    svc.bindTaskSession({ taskId: t.id, role: 'L2', sessionId: 'l2-s2', parentSessionId: 'l1-s', nodeId: research.id, agentId: 'test_dev' });
    assert.throws(() => svc.claimNode('l2-s2', { nodeId: research.id }), /lease/);
    assert.throws(() => svc.completeNode('l2-s', { nodeId: research.id, evidence: '' }), /evidence/);
    const done = svc.completeNode('l2-s', { nodeId: research.id, evidence: 'evidence/readme-metrics.md 已产出' });
    assert.equal(done.done, true);
    // deterministic advancement: human gate notified to L1, revision bumped
    const pending = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND state='pending'").all(t.id);
    assert.ok(pending.some(d => d.target_session_id === 'l1-s' && d.type === 'node.ready' && JSON.parse(d.payload_json).requires === 'human'), 'L1 gets the human gate notice');
    assert.ok(svc.db.prepare('SELECT revision FROM tasks WHERE id=?').get(t.id).revision >= 2);
    assert.throws(() => svc.completeNode('l2-s', { nodeId: research.id, evidence: 'again' }), /completed/);
  } finally { close(svc, root); }
});

test('dispatch outbox: dedupe, failure retries to dead, then success delivers', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const fake = fakeRuntime();
    svc.attachRuntime(withTopLevelSessions(fake));
    const s0 = openDemo(svc); const graph = s0.graphs[0];
    const s1 = svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '外发任务', description: 'dispatch 外发' } });
    const t = s1.tasks.find(x => x.title === '外发任务');
    bind(svc, { taskId: t.id, role: 'L0', sessionId: 'main-1' });
    bind(svc, { taskId: t.id, role: 'L1', sessionId: 'l1-s', agentId: 'test_lead' });
    assert.equal(enqueueDispatch(svc.db, { taskId: t.id, targetSessionId: 'l1-s', targetRole: 'L1', type: 'node.ready', payload: {} }), 'enqueued');
    assert.equal(enqueueDispatch(svc.db, { taskId: t.id, targetSessionId: 'l1-s', targetRole: 'L1', type: 'node.ready', payload: {} }), 'duplicate', 'dedupe_key collapses repeats');

    // failure path: backoff between attempts, dead-letter after the cap
    svc.attachRuntime(withTopLevelSessions(fakeRuntime({ failSends: true }), { failPrompt: true }));
    for (let i = 0; i < 6; i++) {
      svc.db.prepare('UPDATE dispatches SET next_at=0 WHERE state=\'pending\'').run();
      await sweepOnce(svc);
    }
    const dead = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='node.ready'").get(t.id);
    assert.equal(dead.state, 'dead', 'exceeding the attempt cap dead-letters');
    assert.match(dead.last_error, /prompt rejected/, 'v0.4.0：顶层 L1 的投递失败来自会话消息通道');
    assert.equal(dead.attempts, 5);

    // recovery: a fresh pending row delivers through the fake and settles sent
    svc.attachRuntime(withTopLevelSessions(fake));
    enqueueDispatch(svc.db, { taskId: t.id, targetSessionId: 'l1-s', targetRole: 'L1', type: 'node.progress', payload: { note: 'ok' } });
    assert.equal(await sweepOnce(svc), 1);
    const row = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND type='node.progress'").get(t.id);
    assert.equal(row.state, 'sent');
    /* v0.4.0：顶层 L1 走宿主会话消息，不再经子代理 sendMessage。 */
    assert.equal(svc.db.prepare("SELECT parent_session_id FROM agent_sessions WHERE session_id='l1-s'").get().parent_session_id, null, 'l1-s 被绑定为顶层 L1');
    assert.equal(fake.calls.sessions.prompt.length >= 1, true, 'delivered through the session prompt');
    const text = JSON.stringify(fake.calls.sessions.prompt[fake.calls.sessions.prompt.length - 1].content);
    assert.match(text, /node\.progress/);
    assert.ok(text.includes('piline/1'), 'carries the piline/1 envelope');
    assert.ok(text.includes('l1-s'), 'addressed to the bound L1 session');
  } finally { close(svc, root); }
});

test('piline_run spawns and binds a continuable L1; missing provider degrades honestly', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const fake = fakeRuntime();
    svc.attachRuntime(withTopLevelSessions(fake));
    const s0 = openDemo(svc); const graph = s0.graphs[0];
    const result = await svc.runTask({ graphId: graph.id, title: '一键启动', description: '描述必填', priority: 1, cycle: 'v0.4' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, result.l1SessionId, result.taskId);
    assert.equal(result.l1Pending, false);
    assert.match(result.l1SessionId, /^l1-child-/, 'v0.4.0：L1 仍是用例里假 startActivation 返回的 childId');
    assert.equal(result.provider, 'session');
    assert.equal(result.l1Form, 'session');
    assert.equal(svc.db.prepare('SELECT parent_session_id FROM agent_sessions WHERE session_id=?').get(result.l1SessionId).parent_session_id, null, '顶层 L1 不挂在主会话下');
    assert.deepEqual(Object.keys(fake.calls.sessions.create[0]).sort(), ['workspaceId'], '在 L0 所在工作区新建会话；只给 workspaceId（宿主不允许与 cwd 同给）');
    assert.equal(fake.calls.sessions.create[0].workspaceId, 'ws-1');
    assert.equal(Object.prototype.hasOwnProperty.call(fake.calls.sessions.create[0], 'agentPreset'), false, '未配置 agent preset 时不写死任何 preset，沿用宿主默认（可配置见 agent-preset.test.mjs）');
    assert.equal(fake.calls.sessions.rename[0].title, `${result.displayId} 一键启动`, '会话命名为「任务号 标题」');
    assert.equal(fake.calls.sessions.prompt.length, 1, '派工单作为该会话的第一条消息');
    const binding = svc.db.prepare('SELECT * FROM agent_sessions WHERE session_id=?').get(result.l1SessionId);
    assert.equal(binding.role, 'L1');
    assert.equal(binding.task_id, result.taskId);
    assert.equal(svc.db.prepare("SELECT role FROM agent_sessions WHERE session_id='main-1'").get(), undefined, 'v0.4 M4: L0 主对话不进会话表');
    const spec = fake.subagents.spec;
    assert.ok(spec.prompt[0].text.includes(result.tempDir), 'L1 prompt injects the temp dir');
    assert.ok(/\.piline\/tasks\/\d{6}-T\d{3,}(\/|$)/.test(result.tempDir), 'temp dir is <YYMMDD>-T<3-digit id>');
    assert.ok(spec.prompt[0].text.includes('默认在此目录内协作'), 'L1 prompt states the default-this-dir contract');
    assert.ok(spec.prompt[0].text.includes('以该要求为准'), 'L1 prompt allows node/project bindings to override the default dir');
    /* v0.4.0 消息机制：L1 不再派生 L2。 */
    assert.ok(spec.prompt[0].text.includes('不要自己派生 L2'), 'L1 prompt forbids deriving L2 itself');
    assert.ok(spec.prompt[0].text.includes('由引擎直接派生 L2'), 'L1 prompt says the engine derives L2s');
    assert.ok(spec.prompt[0].text.includes('piline_node_complete'), 'L1 prompt mandates node completion');
    assert.ok(spec.prompt[0].text.includes('不能代做'), 'L1 prompt forbids doing human gates');
    assert.ok(spec.prompt[0].text.includes('dispatch'), 'L1 prompt says the engine dispatches the next node');
    /* v0.4.0：L1 是与主对话平级的顶层会话，不再是 main-1 的子代理——没有 parent。 */
    assert.equal(spec.parent, undefined, 'top-level L1 is not derived as a child of the calling session');
    assert.equal(svc.db.prepare('SELECT parent_session_id FROM agent_sessions WHERE session_id=?').get(result.l1SessionId).parent_session_id, null);
    const inst = svc.db.prepare('SELECT session_id FROM agent_sessions WHERE id=(SELECT l1_session_id FROM tasks WHERE id=?)').get(result.taskId);
    assert.equal(inst.session_id, result.l1SessionId);
    const ready = svc.db.prepare("SELECT type FROM dispatches WHERE task_id=? AND target_session_id=? AND state='pending'").all(result.taskId, result.l1SessionId);
    assert.ok(ready.some(r => r.type === 'node.ready'), 'initial node.ready queued for the L1');
    await assert.rejects(() => svc.runTask({ graphId: graph.id, title: '没有描述' }, { id: 'main-1' }), /description/);
    // an L1/L2 caller can never start a task
    await assert.rejects(() => svc.runTask({ graphId: graph.id, title: '越权', description: 'x' }, { id: result.l1SessionId }), /L0/);

    /* v0.4.0：L1 是顶层会话，不再需要 continuable provider——宿主没有会话接口时才诚实降级。 */
    const bare = fakeRuntime(); delete bare.subagents.getProvider; svc.attachRuntime(withTopLevelSessions(bare));
    const noProviderNeeded = await svc.runTask({ graphId: graph.id, title: '无需 provider', description: 'x' }, { id: 'main-1' });
    assert.equal(noProviderNeeded.l1Pending, false, 'a top-level L1 needs no subagent provider');
    const bare2 = fakeRuntime(); svc.attachRuntime(bare2); /* 没有 sessionController */
    const degraded = await svc.runTask({ graphId: graph.id, title: '降级启动', description: 'x' }, { id: 'main-1' });
    /* 宿主无会话接口：L1 未启动（l1SessionId 为空），任务照常登记并待绑定。 */
    assert.equal(degraded.l1SessionId, null, 'degraded run has no L1 session');
    assert.equal(degraded.l1Pending, true, 'no session API -> honest pending, no fake session id');
    assert.match(degraded.reason, /sessionController/);
    const promptFailed = fakeRuntime(); svc.attachRuntime(withTopLevelSessions(promptFailed, { failPrompt: true }));
    const failed = await svc.runTask({ graphId: graph.id, title: '派工失败', description: 'x' }, { id: 'main-1' });
    assert.equal(failed.l1Pending, true); assert.match(failed.reason, /prompt rejected/, 'a failed first prompt is reported honestly');
  } finally { close(svc, root); }
});

test('agent tree exposes L0/L1/L2 with contract fields and reflects exits', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
    const s0 = openDemo(svc); const graph = s0.graphs[0];
    const run = await svc.runTask({ graphId: graph.id, title: '树任务', description: 'x' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    svc.onSubagentStart({ id: 'l2-child-1', parentSessionId: run.l1SessionId, provider: 'spawn' });
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'l2-child-1', parentSessionId: run.l1SessionId, agentId: 'test_dev' });
    svc.onAgentStatus({ agent: { id: run.l1SessionId }, status: 'running' });
    const tree = svc.state().agentTree;
    for (const node of tree.flat) {
      for (const key of ['sessionId', 'name', 'role', 'tier', 'parentSessionId', 'taskId', 'nodeId', 'status']) {
        assert.ok(Object.hasOwn(node, key), `tree node carries ${key}`);
      }
    }
    assert.equal(tree.flat.some(n => n.sessionId === 'main-1'), false, 'v0.4 M4: L0 不进 Agent 树');
    const l1 = tree.flat.find(n => n.sessionId === run.l1SessionId);
    assert.equal(l1.role, 'L1');
    assert.equal(l1.taskId, run.taskId);
    assert.equal(l1.status, 'running');
    const l2 = tree.flat.find(n => n.sessionId === 'l2-child-1');
    assert.equal(l2.parentSessionId, run.l1SessionId);
    assert.equal(l2.role, 'L2');

    /* v0.4.0：L1 是顶层会话，没有「子代理退出」这回事——一轮结束不会把任务标成阻塞。 */
    svc.onSubagentEnd({ id: run.l1SessionId, parentSessionId: 'main-1', stopReason: 'error' });
    const task = svc.db.prepare('SELECT status,status_reason FROM tasks WHERE id=?').get(run.taskId);
    assert.equal(task.status, 'running');
    assert.equal(task.status_reason, null);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM task_notices WHERE task_id=? AND kind='escalate'").get(run.taskId).n, 0, 'no false "blocked" notice for a top-level L1');
    assert.equal(tree.flat.find(n => n.sessionId === run.l1SessionId).parentSessionId, null, 'top-level L1 is a root in the agent tree, not a child of the L0');
  } finally { close(svc, root); }
});

test('tools register with role gates and enforce human/confirm semantics end-to-end', async () => {
  const { root, ctx } = make();
  const fake = fakeRuntime();
  const registered = new Map();
  const fullCtx = {
    ...ctx,
    tools: { register: (def, opts) => { registered.set(def.name, { def, opts }); return () => registered.delete(def.name); } },
    on: () => () => {},
    get(name) {
      if (name === 'subagents') return fake.subagents;
      if (name === 'agents') return fake.agents;
      return undefined;
    },
  };
  const svc = newTestService(ctx, {});
  const dispose = registerAutomation(fullCtx, svc);
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    for (const name of ['piline_run', 'piline_node_complete', 'piline_human_gate', 'piline_workflow_delete', 'piline_agent_delete', 'piline_task_get']) {
      assert.ok(registered.has(name), `${name} registered`);
    }
    const when = (name, sessionId) => registered.get(name).opts.when({ agent: { id: sessionId } });
    const opts = name => registered.get(name).opts;
    const s0 = openDemo(svc); const graph = s0.graphs[0];
    const run = await svc.runTask({ graphId: graph.id, title: '工具任务', description: 'x' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'l2-x', parentSessionId: run.l1SessionId, agentId: 'test_dev' });
    assert.equal(when('piline_node_complete', 'l2-x'), true, 'L2 sees node tools');
    /* R4 问题 1 修复：L0 工具不再挂 when（无 tool set 路径会被整体排除），
       角色边界移入 execute：L1/L2 调用被 403 拒绝，根会话（默认 L0）可执行。 */
    assert.equal(opts('piline_run').when, undefined, 'piline_run has no when gate');
    assert.equal(opts('piline_workflow_delete').when, undefined, 'workflow admin has no when gate');
    await assert.rejects(
      () => registered.get('piline_run').def.execute({}, { agent: { id: 'l2-x' } }),
      e => e.code === 'actor/role', 'L2 cannot execute piline_run',
    );
    await assert.rejects(
      () => registered.get('piline_run').def.execute({}, { agent: { id: run.l1SessionId } }),
      e => e.code === 'actor/role', 'L1 cannot execute piline_run',
    );
    assert.equal(when('piline_task_get', 'main-1'), false, 'task_get hidden from L0');
    assert.equal(when('piline_human_gate', 'l2-x'), false, 'human gate hidden from L2');
    assert.equal(when('piline_human_gate', run.l1SessionId), true, 'human gate visible to L1');

    const runTool = registered.get('piline_run');
    await assert.rejects(() => runTool.def.execute({ title: 'x', description: 'y' }, { agent: { id: run.l1SessionId }, callId: 'c1' }), /L0/);
    /* 2026-12-17：插件页「开始任务」按钮（task.run Action，origin='human'）面板挂在 L1 会话上也不能被角色守卫拒绝；
     * 工具入口（origin 默认 'agent'）同一会话仍 403。 */
    await assert.rejects(() => svc.runTask({ graphId: graph.id, title: '工具入口', description: 'x' }, { id: run.l1SessionId }), e => e.code === 'actor/role' && e.status === 403, 'agent origin still gated');
    const humanRun = await svc.runTask({ graphId: graph.id, title: '页面按钮入口', description: 'x' }, { id: run.l1SessionId }, null, undefined, 'human');
    assert.ok(humanRun.taskId && humanRun.taskId !== run.taskId, 'human origin from an L1 panel starts a new task');

    const review = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='review'").get(run.taskId);
    const gateTool = registered.get('piline_human_gate');
    const gateExec = { agent: { id: run.l1SessionId }, signal: AbortSignal.timeout(1000), callId: 'c2' };
    const gatePending = await gateTool.def.execute({ nodeId: review.id }, gateExec);
    assert.equal(gatePending.pending, true, 'v0.4.0: without a verdict the tool opens no chat control; the human decides on the PiLine decision card');
    assert.match(gatePending.instruction, /插件页/);
    assert.notEqual(svc.db.prepare('SELECT status FROM nodes WHERE id=?').get(review.id).status, 'completed', 'no verdict spoken: the node keeps waiting for the human');
    const gateResult = await gateTool.def.execute({ nodeId: review.id, verdict: 'approve' }, gateExec);
    assert.equal(gateResult.verdict, 'approve');
    assert.equal(svc.db.prepare('SELECT status FROM nodes WHERE id=?').get(review.id).status, 'completed');
    /* 2026-12-08：人工闸门通过后 End 只是就绪，收尾由任务负责人完成。 */
    const nearEnd = svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run.taskId).status;
    assert.equal(nearEnd, 'running', 'End still waits for the L1');
    passEndNode(svc, run.l1SessionId, run.taskId);
    assert.equal(svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run.taskId).status, 'completed', 'L1 completes End through the gate path');
    assert.equal(svc.runtime.userQuestions, undefined, 'v0.4.0: the plugin no longer wires the host question service');
    assert.ok(svc.db.prepare('SELECT 1 FROM agent_tool_audit WHERE tool=?').get('piline_human_gate'), 'tool call audited');
    assert.ok(svc.auditSeen.has('c2'), 'wrapper marks the call so the hook fallback skips it');

    // workflow delete: confirmation first, then a soft archive of an unused graph
    const wfCreate = registered.get('piline_workflow_create');
    const created = await wfCreate.def.execute({ name: '临时流程' }, { agent: { id: 'main-1' }, callId: 'c6' });
    const fresh = created.graphs.find(g => g.name === '临时流程');
    assert.ok(fresh, 'workflow created through the tool');
    const wfDelete = registered.get('piline_workflow_delete');
    const delNo = await wfDelete.def.execute({ graphId: fresh.id }, { agent: { id: 'main-1' }, callId: 'c3' });
    assert.equal(delNo.confirmationNeeded, true);
    const delYes = await wfDelete.def.execute({ graphId: fresh.id, confirm: true }, { agent: { id: 'main-1' }, callId: 'c4' });
    assert.equal(delYes.archived, fresh.id);
    assert.ok(svc.db.prepare('SELECT archived_at FROM graphs WHERE id=?').get(fresh.id).archived_at, 'workflow soft-deleted');

    // referenced agent delete is refused with a readable error
    const agentDel = registered.get('piline_agent_delete');
    await assert.rejects(() => agentDel.def.execute({ agentId: 'test_lead', confirm: true }, { agent: { id: 'main-1' }, callId: 'c5' }), /in-use|引用/);
  } finally {
    dispose();
    close(svc, root);
  }
});

test('validateGraph dry-run and export/import round-trip stay intact', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
    const s0 = openDemo(svc); const graph = s0.graphs[0];
    const exported = svc.exportWorkflow({ graphId: graph.id });
    assert.equal(exported.format, 'piline.workflow');
    const s1 = svc.importWorkflow({ workflow: exported });
    const imported = s1.graphs.find(g => g.key === 'dev-2');
    assert.ok(imported, 'import round-trip');
    // a Start+End draft with no edges fails the connectivity check
    const empty = svc.action({ type: 'graph.create', payload: { name: '孤岛流程' } });
    const island = empty.graphs.find(g => g.name === '孤岛流程');
    const verdict = svc.validateGraph(island.versionId);
    assert.equal(verdict.ok, false, 'unconnected draft fails validation');
    assert.ok(verdict.errors.length > 0);
    // the seeded published graph and the full imported draft validate clean
    assert.equal(svc.validateGraph(imported.versionId).ok, true);
    assert.equal(svc.validateGraph(s0.graphs[0].versionId).ok, true);
  } finally { close(svc, root); }
});

/* 2026-12-11 Geeson 拍板：打回边也算「路」。发布工作流的「快速修复」只在上线失败、人打回时才
   走到，它没有流程入边，旧规则会把它判成孤岛。真正的孤岛（一条入边都没有）仍然要红。 */
test('reachability counts rework edges; a node with no incoming edge at all still fails', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const created = svc.action({ type: 'graph.create', payload: { name: '可达性图' } });
    const g = created.graphs.find(x => x.name === '可达性图');
    const mk = (key, name, role = 'normal', kind = 'agent') => ({ key, name, nodeRole: role, kind: role === 'normal' ? kind : 'marker', x: 0, y: 0,
      ...(role !== 'normal' ? {} : kind === 'human' ? { assigneeKind: 'human', agentId: 'Boss' } : { assigneeKind: 'l1_owner', prompt: 'p' }) });
    const base = [mk('start', '开始', 'start'), mk('r1', 'R1'), mk('g1', 'G1', 'normal', 'human'), mk('r5', 'R5 快速修复'), mk('end', '完成', 'end')];
    const edges = [
      { fromKey: 'start', toKey: 'r1' }, { fromKey: 'r1', toKey: 'g1' }, { fromKey: 'g1', toKey: 'end' },
      /* R5 只有打回边能到，出去走流程边回 R1。 */
      { fromKey: 'g1', toKey: 'r5', kind: 'rework', guardJson: '{"reason":"小修"}', maxIterations: 2 }, { fromKey: 'r5', toKey: 'r1' },
    ];
    svc.action({ type: 'graph.save', payload: { versionId: g.versionId, nodes: base, edges } });
    let v = svc.validateGraph(g.versionId);
    assert.equal(v.ok, true, 'rework-only entry counts as reachable: ' + JSON.stringify(v.errors));

    /* 同一规则的另一半：一个只靠打回边进、也只靠打回边出的人工节点（发布的「失败裁决」），
       从起点可达、也能到终点。 */
    const gate = mk('g9', '失败裁决', 'normal', 'human');
    const gateEdges = [
      ...edges,
      { fromKey: 'r1', toKey: 'g9', kind: 'rework', guardJson: '{"reason":"失败交人"}', maxIterations: 3 },
      { fromKey: 'g9', toKey: 'r1', kind: 'rework', guardJson: '{"reason":"再试一次"}', maxIterations: 3 },
      { fromKey: 'g9', toKey: 'r5', kind: 'rework', guardJson: '{"reason":"小修"}', maxIterations: 2 },
    ];
    svc.action({ type: 'graph.save', payload: { versionId: g.versionId, nodes: [...base, gate], edges: gateEdges } });
    v = svc.validateGraph(g.versionId);
    assert.equal(v.ok, true, 'a rework-only human gate is reachable both ways: ' + JSON.stringify(v.errors));

    /* 真孤岛：去掉那条打回边，R5 一条入边都没有，必须红，且红的要是 R5。 */
    svc.action({ type: 'graph.save', payload: { versionId: g.versionId, nodes: base, edges: edges.filter(e => e.kind !== 'rework') } });
    v = svc.validateGraph(g.versionId);
    assert.equal(v.ok, false, 'a node nobody can reach is still an error');
    assert.ok(v.errors.some(x => /r5 .*not reachable from Start/.test(x)), 'the error names the island: ' + JSON.stringify(v.errors));

    /* 环检测仍只看流程边：上面那张图里 g1 →(打回) r5 →(流程) r1 →(流程) g1 经打回边成环，
       第一段已证明它不判环、校验通过。纯流程成环则仍要红：把打回边改成流程边，同一个环就全是流程边。 */
    svc.action({ type: 'graph.save', payload: { versionId: g.versionId, nodes: base, edges: edges.map(e => e.kind === 'rework' ? { fromKey: e.fromKey, toKey: e.toKey, kind: 'flow' } : e) } });
    v = svc.validateGraph(g.versionId);
    assert.ok(v.errors.some(x => /cycle/i.test(x)), 'flow cycle is still rejected: ' + JSON.stringify(v.errors));
  } finally { close(svc, root); }
});
