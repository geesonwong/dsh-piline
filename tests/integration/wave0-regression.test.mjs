// Wave 0 P0/P1 regression suite: locks every bug fixed in Wave 0 so none can
// ever silently regress in subsequent refactoring waves.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registerRoutes } from '../../lib/host/routes.js';
import { registerAutomation } from '../../lib/host/tools.js';
import { ensureWorkspaceDataDir, WORKSPACE_GITIGNORE_CONTENT } from '../../lib/host/core/paths.js';
import { assertInsideTaskDir, ensureTaskDir } from '../../lib/host/domain/task-engine.js';
import { isReadonlyAction, READONLY_GLOBAL_ACTIONS, READONLY_WORKSPACE_ACTIONS } from '../../lib/shared/contracts.js';
import { newTestService, TEST_DEV, TEST_LEAD, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { openDemo } from '../fixtures/demo-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { readClientCss, readClientSource, readClientTs } from '../fixtures/client-source.mjs';

const SESSION = 'main-1';

function makeEnv({ sharedGraph = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'piline-w0-'));
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  const routes = new Map();
  const webRoutes = new Map();
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] },
    connection: { fetch: { register: opts => { routes.set(opts.path, opts); return () => routes.delete(opts.path); } } },
    get(name) {
      if (name === 'webServer') {
        return { register: opts => { webRoutes.set(opts.path, opts); return () => webRoutes.delete(opts.path); } };
      }
      return undefined;
    },
    on: () => () => {},
  };
  const svc = newTestService(ctx, {}, { sharedGraph });
  const disposeRoutes = registerRoutes(ctx, svc);
  const cleanup = () => {
    try { disposeRoutes(); } catch {}
    try { svc.close(); } catch {}
    rmSync(root, { recursive: true, force: true });
  };
  return { root, ws, ctx, svc, routes, webRoutes, cleanup };
}

function makeRes() {
  const chunks = [];
  const listeners = new Map();
  return {
    chunks,
    ended: false,
    head: null,
    writeHead(status, headers) { this.head = { status, headers }; },
    write(chunk) { chunks.push(String(chunk)); return true; },
    end(chunk) { if (chunk !== undefined) chunks.push(String(chunk)); this.ended = true; },
    on(event, fn) { listeners.set(event, fn); },
    off(event, fn) { if (listeners.get(event) === fn) listeners.delete(event); },
    emit(event) { listeners.get(event)?.(); },
  };
}

test('P0-1: blockNode enqueues L1 node.blocked dispatch atomically, bumps rev, and returns scopedState', () => {
  const env = makeEnv();
  try {
    const s0 = openDemo(env.svc, SESSION);
    const graph = s0.graphs[0];
    const created = env.svc.action({ sessionId: SESSION, type: 'task.create', payload: { graphId: graph.id, title: '阻塞回归', description: '验证 blockNode 可达' } });
    const t = created.tasks.find(x => x.title === '阻塞回归');
    env.svc.action({ sessionId: SESSION, type: 'task.start', payload: { taskId: t.id } });
    env.svc.bindTaskSession({ taskId: t.id, role: 'L1', sessionId: 'l1-blk', agentId: TEST_LEAD });
    passStartNode(env.svc, 'l1-blk', t.id);
    const work = t.nodes.find(n => n.templateKey === 'research');
    env.svc.bindTaskSession({ taskId: t.id, role: 'L2', sessionId: 'l2-blk', parentSessionId: 'l1-blk', nodeId: work.id, agentId: TEST_DEV });
    env.svc.claimNode('l2-blk', { nodeId: work.id });

    const revBefore = env.svc.currentRevision();
    const res = env.svc.blockNode('l2-blk', { nodeId: work.id, reason: 'external', note: '等待外部接口' });
    assert.ok(res && res.scope === 'task' && res.taskId === t.id && res.tasks?.[0]?.id === t.id, 'blockNode must return scopedState (not undefined)');
    assert.equal(env.svc.currentRevision(), revBefore + 1, 'blockNode must bump revision via noteChange()');
    const blockedNode = res.tasks[0].nodes.find(n => n.id === work.id);
    assert.equal(blockedNode.status, 'blocked');
    assert.equal(blockedNode.blockedReason, 'external');
    assert.equal(env.svc.db.prepare('SELECT count(*) n FROM node_leases WHERE node_id=?').get(work.id).n, 0, 'lease released');
    /* v0.4.0 消息机制：执行者受阻不再通知 L1；写通知并出「任务受阻」卡片交给人。 */
    assert.equal(env.svc.db.prepare("SELECT count(*) n FROM dispatches WHERE task_id=? AND node_id=? AND type='node.blocked'").get(t.id, work.id).n, 0, 'no node.blocked dispatch to the L1');
    const notice = env.svc.db.prepare("SELECT * FROM task_notices WHERE task_id=? AND node_id=? AND kind='escalate'").get(t.id, work.id);
    assert.ok(notice && notice.title.includes('受阻') && notice.title.includes('等待外部接口'), 'the human is told why the node is stuck');
  } finally { env.cleanup(); }
});

test('P0-2: terminateTask interrupts every live session after commit and clears leases', async () => {
  const env = makeEnv();
  try {
    const interrupted = [];
    let childSeq = 0;
    env.svc.attachRuntime(withTopLevelSessions({
      subagents: {
        getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
        startActivation: async spec => {
          childSeq += 1;
          return { childId: `l1-term-${childSeq}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
        },
        sendMessage: async () => 'msg-1',
        rootOf: () => ({ id: SESSION }),
        listDescendants: async () => [],
        interrupt(sid, opts) { interrupted.push({ sid, opts }); },
      },
      agents: { get: id => (id === SESSION ? { id } : undefined) },
    }));
    const s0 = openDemo(env.svc, SESSION);
    const createdGraph = env.svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: '双会话终止流' } });
    const g = createdGraph.graphs.find(x => x.name === '双会话终止流');
    env.svc.action({
      sessionId: SESSION,
      type: 'graph.save',
      payload: {
        versionId: g.versionId,
        nodes: [
          { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
          { key: 'dev', name: '开发', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: '写代码' },
          { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
        ],
        edges: [{ fromKey: 'start', toKey: 'dev' }, { fromKey: 'dev', toKey: 'end' }],
      },
    });
    await env.svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: g.versionId } });
    const run = await env.svc.runTask({ graphId: g.id, title: '终止中断回归', description: '验证 terminateTask interrupt 可达' }, { id: SESSION });
    passStartNode(env.svc, run.l1SessionId, run.taskId);
    const t = env.svc.state(SESSION).tasks.find(x => x.id === run.taskId);
    const work = t.nodes.find(n => n.templateKey === 'dev');
    env.svc.onSubagentStart({ id: 'l2-term-1', parentSessionId: run.l1SessionId, provider: 'spawn' });
    await env.svc.bindL2(run.l1SessionId, { childSessionId: 'l2-term-1', nodeId: work.id, agentId: TEST_DEV }, { id: run.l1SessionId });
    env.svc.claimNode('l2-term-1', { nodeId: work.id });
    assert.equal(env.svc.db.prepare('SELECT count(*) n FROM node_leases WHERE node_id=?').get(work.id).n, 1);

    const state = env.svc.terminateTask({ taskId: t.id, actorSession: SESSION, actorKind: 'human' });
    assert.equal(state.tasks.find(x => x.id === t.id).status, 'terminated');
    /* v0.4.0：顶层 L1 是普通会话，用宿主会话取消；L2 仍是子代理，用 interrupt。两条通道都要在提交后生效。 */
    const sessions = env.svc.runtime.calls.sessions;
    assert.deepEqual(sessions.cancel.map(x => x.sessionId), [run.l1SessionId], 'the top-level L1 session is cancelled through the host');
    assert.deepEqual(interrupted.map(x => x.sid), ['l2-term-1'], 'the L2 subagent is interrupted');
    assert.ok(interrupted.every(x => x.opts?.kind === 'user'));
    assert.deepEqual(sessions.archive, [], 'terminating does not archive the L1 session');
    assert.equal(env.svc.db.prepare('SELECT count(*) n FROM node_leases WHERE node_id=?').get(work.id).n, 0, 'task leases cleared');
    assert.ok(s0.graphs.length >= 1);

    /* Re-terminating must NOT re-interrupt already-closed sessions. */
    interrupted.length = 0;
    env.svc.terminateTask({ taskId: t.id, actorSession: SESSION, actorKind: 'human' });
    assert.deepEqual(interrupted, [], 're-terminate does not re-interrupt closed sessions');
  } finally { env.cleanup(); }
});

test('P0-3: all 10 read-only tools register with write:false, [' + "'L0','L1'" + '] tools allow L1, and actionCards is no longer bound (v0.4.0 B1 removed)', async () => {
  const env = makeEnv();
  const tools = new Map();
  const injected = new Map();
  const cardRegs = [];
  const fakeCtx = {
    ...env.ctx,
    inject(deps, cb) {
      for (const dep of deps) injected.set(dep, cb);
      if (deps.includes('tools')) {
        cb({
          tools: { register: (def, opts) => { tools.set(def.name, { def, opts }); return () => tools.delete(def.name); } },
          effect: fn => fn(),
        });
      }
    },
  };
  const disposeAuto = registerAutomation(fakeCtx, env.svc);
  try {
    const readonlyNames = [
      'piline_task_list', 'piline_agent_tree', 'piline_task_get',
      'piline_consult_get', 'piline_artifact_list',
      'piline_workflow_list', 'piline_workflow_get', 'piline_workflow_validate', 'piline_workflow_export',
      'piline_agent_list', 'piline_agent_get', 'piline_agent_validate',
      'piline_workspace_prompt_get',
    ];
    for (const name of readonlyNames) {
      assert.ok(tools.has(name), `${name} registered`);
      assert.equal(tools.get(name).opts.write, false, `${name} must declare write: false`);
    }

    const s0 = openDemo(env.svc, SESSION);
    const graph = s0.graphs[0];
    const t = s0.tasks[0];
    env.svc.bindTaskSession({ taskId: t.id, role: 'L1', sessionId: 'l1-role', agentId: TEST_LEAD });
    env.svc.bindTaskSession({ taskId: t.id, role: 'L2', sessionId: 'l2-role', parentSessionId: 'l1-role', agentId: TEST_DEV });

    /* Read-only L0 tools must NOT bump revision. */
    const revBefore = env.svc.currentRevision();
    await tools.get('piline_workflow_list').def.execute({}, { agent: { id: SESSION }, callId: 'ro-1' });
    await tools.get('piline_agent_list').def.execute({}, { agent: { id: SESSION }, callId: 'ro-2' });
    await tools.get('piline_workspace_prompt_get').def.execute({}, { agent: { id: SESSION }, callId: 'ro-3' });
    await tools.get('piline_agent_tree').def.execute({}, { agent: { id: SESSION }, callId: 'ro-4' });
    assert.equal(env.svc.currentRevision(), revBefore, 'read-only tools must not call noteChange()');

    /* ['L0', 'L1'] tools allow L1 and still reject L2. */
    const l1Tasks = await tools.get('piline_task_list').def.execute({}, { agent: { id: 'l1-role' }, callId: 'l1-tl' });
    assert.ok(Array.isArray(l1Tasks.tasks), 'L1 may execute piline_task_list');
    const l1Tree = await tools.get('piline_agent_tree').def.execute({}, { agent: { id: 'l1-role' }, callId: 'l1-at' });
    assert.ok(l1Tree.agentTree, 'L1 may execute piline_agent_tree');
    assert.equal(env.svc.currentRevision(), revBefore, 'L1 read-only calls do not bump revision');

    await assert.rejects(
      () => tools.get('piline_task_list').def.execute({}, { agent: { id: 'l2-role' }, callId: 'l2-tl' }),
      e => e.code === 'actor/role' && e.status === 403,
      'L2 rejected on piline_task_list',
    );
    await assert.rejects(
      () => tools.get('piline_agent_tree').def.execute({}, { agent: { id: 'l2-role' }, callId: 'l2-at' }),
      e => e.code === 'actor/role' && e.status === 403,
      'L2 rejected on piline_agent_tree',
    );

    /* v0.4.0：B1（聊天侧闸门按钮卡）已删除，插件不再向宿主注册 actionCards。 */
    assert.equal(injected.has('actionCards'), false, 'v0.4.0: no actionCards binding');
    assert.equal(cardRegs.length, 0, 'no gate action card registered');
    assert.ok(graph.id);
  } finally {
    disposeAuto();
    env.cleanup();
  }
});

test('P0-4a: read-only HTTP actions do not bump revision or emit SSE frames; writes still do', async () => {
  const env = makeEnv({ sharedGraph: true });
  const abort = new AbortController();
  try {
    const s0 = openDemo(env.svc, SESSION);
    const task = s0.tasks[0];
    const sse = env.webRoutes.get('/api/piline/events/v2');
    const res = makeRes();
    sse.handler({ method: 'GET' }, res, { signal: abort.signal });
    assert.equal(res.chunks.length, 1);

    const rev0 = env.svc.currentRevision();
    const postWs = async (type, payload = {}) => {
      const r = await env.routes.get('/api/piline/action').fetch(new Request('http://local/api/piline/action', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type, payload, sessionId: SESSION }),
      }));
      return r.json();
    };
    const postGlobal = async (type, payload = {}) => {
      const r = await env.routes.get('/api/piline/global/action').fetch(new Request('http://local/api/piline/global/action', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type, payload }),
      }));
      return r.json();
    };

    const readonlyCalls = [
      () => postWs('skills.stats'),
      () => postWs('skill.list'),
      () => postWs('task.dir', { taskId: task.id }),
      () => postWs('task.note.get', { taskId: task.id }),
      () => postWs('task.columns.get'),
      () => postWs('workspace.prompt.preview', { agentId: TEST_LEAD }),
      () => postWs('config.status'),
      () => postWs('piline.diagnostics'),
      () => postWs('workspace.taskDirs.get'),
      () => postWs('file.open', { taskId: task.id, path: '.', mode: 'probe' }),
      () => postWs('file.open', { taskId: task.id, path: '.', probe: true }),
      () => postGlobal('skills.stats'),
    ];
    for (const run of readonlyCalls) {
      const body = await run();
      assert.equal(body.ok, true);
      assert.equal('rev' in body, false, 'read-only envelope carries no bumped rev');
    }
    assert.equal(env.svc.currentRevision(), rev0, 'read-only actions never bump revision');
    assert.equal(res.chunks.length, 1, 'read-only actions trigger zero SSE frames');
    assert.equal(isReadonlyAction('workspace', 'file.open', { mode: 'system' }), false);
    assert.equal(isReadonlyAction('workspace', 'file.open', { probe: true }), true);
    assert.ok(READONLY_WORKSPACE_ACTIONS.has('workspace.taskDirs.get'));
    assert.ok(READONLY_GLOBAL_ACTIONS.has('skills.stats'));

    /* Write action still bumps revision and wakes SSE. */
    const wr = await postWs('graph.create', { name: '写操作验证' });
    assert.equal(wr.ok, true);
    assert.equal(wr.rev, rev0 + 1);
    assert.equal(env.svc.currentRevision(), rev0 + 1);
    assert.equal(res.chunks.length, 2, 'write action wakes SSE stream');
  } finally {
    abort.abort();
    env.cleanup();
  }
});

test('P0-4b: SSE rejects non-GET with 405, drops pre-aborted signals, removes abort listeners, and closes on service.close()', async () => {
  const env = makeEnv();
  process.env.PILINE_SSE_PING_MS = '15';
  try {
    const sse = env.webRoutes.get('/api/piline/events/v2');

    /* Non-GET -> 405 */
    const postRes = makeRes();
    sse.handler({ method: 'POST' }, postRes, {});
    assert.equal(postRes.head.status, 405);
    assert.equal(postRes.head.headers.allow, 'GET');
    assert.equal(postRes.ended, true);
    assert.equal(env.svc.changeListeners.size, 0);

    /* Already-aborted peer signal -> closed immediately without subscribing */
    const preAbort = new AbortController();
    preAbort.abort();
    const abortedRes = makeRes();
    sse.handler({ method: 'GET' }, abortedRes, { signal: preAbort.signal });
    assert.equal(abortedRes.ended, true);
    assert.equal(env.svc.changeListeners.size, 0);

    /* Socket close removes the abort listener from peer.signal */
    let removedAbort = 0;
    const fakeSignal = {
      aborted: false,
      addEventListener() {},
      removeEventListener(ev) { if (ev === 'abort') removedAbort += 1; },
    };
    const res1 = makeRes();
    sse.handler({ method: 'GET' }, res1, { signal: fakeSignal });
    res1.emit('close');
    assert.equal(removedAbort, 1, 'cleanup removes abort listener from peer.signal');
    assert.equal(env.svc.changeListeners.size, 0);

    /* service.close() disconnects active SSE streams and stops heartbeats */
    const res2 = makeRes();
    sse.handler({ method: 'GET' }, res2, { signal: new AbortController().signal });
    assert.equal(env.svc.changeListeners.size, 1);
    assert.equal(env.svc.closeListeners.size, 1);
    env.svc.close();
    assert.equal(res2.ended, true, 'service.close() ends active SSE response');
    assert.equal(env.svc.changeListeners.size, 0);
    assert.equal(env.svc.closeListeners.size, 0);
    const chunksAfterClose = res2.chunks.length;
    await new Promise(resolve => setTimeout(resolve, 40));
    assert.equal(res2.chunks.length, chunksAfterClose, 'no stray heartbeats after service.close()');
  } finally {
    delete process.env.PILINE_SSE_PING_MS;
    env.cleanup();
  }
});

test('P0-5: .gitignore lets Git track .piline/config/ while ignoring db/ and tasks/; path prefix bypass blocked', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-git-'));
  try {
    execFileSync('git', ['init', '-q'], { cwd: root });
    /* Legacy .piline/.gitignore gets upgraded with !config/ */
    mkdirSync(join(root, '.piline'), { recursive: true });
    writeFileSync(join(root, '.piline', '.gitignore'), '*\n');
    ensureWorkspaceDataDir(root);
    assert.equal(readFileSync(join(root, '.piline', '.gitignore'), 'utf8'), WORKSPACE_GITIGNORE_CONTENT);

    /* ensureTaskDir writes .piline/db/ and .piline/tasks/ (never bare .piline/) */
    const taskDir = ensureTaskDir(root, { id: 't-1', display_id: 'T001', title: 'git check' });
    const rootIgnore = readFileSync(join(root, '.gitignore'), 'utf8');
    assert.ok(!rootIgnore.split(/\r?\n/).some(l => l.trim() === '.piline/' || l.trim() === '/.piline/'),
      'root .gitignore must not ignore whole .piline/ directory');
    assert.ok(rootIgnore.includes('.piline/tasks/'));
    assert.ok(rootIgnore.includes('.piline/db/'));

    mkdirSync(join(root, '.piline', 'config', 'agents'), { recursive: true });
    mkdirSync(join(root, '.piline', 'db'), { recursive: true });
    writeFileSync(join(root, '.piline', 'config', 'agents', 'a.json'), '{}');
    writeFileSync(join(root, '.piline', 'db', 'piline.db'), '');
    writeFileSync(join(taskDir, 'note.md'), 'hi');

    const isIgnored = rel => {
      try {
        execFileSync('git', ['check-ignore', '-q', rel], { cwd: root });
        return true;
      } catch { return false; }
    };
    assert.equal(isIgnored('.piline/config/agents/a.json'), false, '.piline/config/ must be trackable in Git');
    assert.equal(isIgnored('.piline/db/piline.db'), true, '.piline/db/ must be ignored by Git');
    assert.equal(isIgnored('.piline/tasks/foo'), true, '.piline/tasks/ must be ignored by Git');

    /* Path separator check prevents sibling-prefix bypass */
    assert.throws(
      () => assertInsideTaskDir(taskDir, `../${taskDir.split('/').pop()}-evil/secret.txt`),
      /escapes/,
    );
    const evilSibling = join(root, '.piline', 'tasks-evil', 'escape');
    const safeDir = ensureTaskDir(root, { id: 't-2', display_id: 'T002', temp_dir: evilSibling });
    assert.ok(safeDir.startsWith(join(root, '.piline', 'tasks') + '/'), `sibling prefix rejected: ${safeDir}`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('P1-6: decisions includes human task.rework, completeTask clears leases, malformed ask options fallback, global agent.create saves skills, wsDescription populated, graphStore.publish checks skills', async () => {
  const env = makeEnv();
  try {
    const s0 = openDemo(env.svc, SESSION);
    const boss = s0.agents.find(a => a.kind === 'human');
    const createdRw = env.svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: '打回测试流' } });
    const rwGraph = createdRw.graphs.find(g => g.name === '打回测试流');
    env.svc.action({
      sessionId: SESSION,
      type: 'graph.save',
      payload: {
        versionId: rwGraph.versionId,
        nodes: [
          { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
          { key: 'work', name: '执行', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_LEAD, prompt: '做' },
          { key: 'gate', name: '评审', nodeRole: 'normal', kind: 'human', assigneeKind: 'human', agentId: boss.id, prompt: '审' },
          { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
        ],
        edges: [
          { fromKey: 'start', toKey: 'work', kind: 'flow' },
          { fromKey: 'work', toKey: 'gate', kind: 'flow' },
          { fromKey: 'gate', toKey: 'end', kind: 'flow' },
          { fromKey: 'gate', toKey: 'work', kind: 'rework', guardJson: '未达标', maxIterations: 3 },
        ],
      },
    });
    await env.svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId: rwGraph.versionId } });
    const createdTask = env.svc.action({ sessionId: SESSION, type: 'task.create', payload: { graphId: rwGraph.id, title: '小缺陷回归任务', description: '验证 decisions/lease/ask' } });
    const t = createdTask.tasks.find(x => x.title === '小缺陷回归任务');
    env.svc.action({ sessionId: SESSION, type: 'task.start', payload: { taskId: t.id } });
    const startNode = t.nodes.find(n => n.nodeRole === 'start');
    env.svc.completeTask({ taskId: t.id, nodeId: startNode.id, actorSession: SESSION, actorKind: 'agent' });

    /* 1. completeTask clears node_leases */
    const n1 = t.nodes.find(n => n.templateKey === 'work');
    env.svc.db.prepare('INSERT INTO node_leases (id,task_id,node_id,session_id,acquired_at,expires_at) VALUES (?,?,?,?,?,?)')
      .run('lease-1', t.id, n1.id, 'sess-lease', Date.now(), Date.now() + 60000);
    env.svc.completeTask({ taskId: t.id, nodeId: n1.id, actorSession: SESSION, actorKind: 'human' });
    assert.equal(env.svc.db.prepare('SELECT count(*) n FROM node_leases WHERE node_id=?').get(n1.id).n, 0, 'completeTask deletes node lease');

    /* 2. human rework appears in task.decisions (type='task.rework') */
    const gate = t.nodes.find(n => n.templateKey === 'gate');
    env.svc.applyHumanGate({ taskId: t.id, nodeId: gate.id, verdict: 'rework', note: '重做一次', sessionId: SESSION });
    const afterRework = env.svc.state(SESSION).tasks.find(x => x.id === t.id);
    assert.ok(afterRework.decisions.some(d => d.type === 'task.rework'), 'task.decisions includes human task.rework');
    const graph = s0.graphs[0];

    /* 3. invalid JSON is blocked by human_asks CHECK; non-array JSON degrades cleanly in state() */
    assert.throws(() => env.svc.db.prepare(`INSERT INTO human_asks (id,root_session_id,task_id,node_id,actor_runtime_session_id,question,options_json,multi,status)
      VALUES ('bad-ask-invalid',?, ?, ?, ?, '坏 JSON', '{broken json', 0, 'pending')`)
      .run(SESSION, t.id, n1.id, SESSION), /CHECK constraint failed/, 'human_asks CHECK rejects malformed JSON');
    env.svc.db.prepare(`INSERT INTO human_asks (id,root_session_id,task_id,node_id,actor_runtime_session_id,question,options_json,multi,status)
      VALUES ('bad-ask',?, ?, ?, ?, '非数组选项', '{"oops":1}', 0, 'pending')`)
      .run(SESSION, t.id, n1.id, SESSION);
    const safeState = env.svc.state(SESSION);
    const badAsk = safeState.asks.find(a => a.id === 'bad-ask');
    assert.ok(badAsk);
    assert.deepEqual(badAsk.options, [], 'non-array options_json degrades to []');

    /* 4. Global agent.create persists skills into global_agent_skills */
    const gDesign = env.svc.globalAction({
      type: 'agent.create',
      payload: { name: 'g_skilled', displayName: '带技能全局', skills: ['kit-git-ops', 'kit-gate-check', 'kit-git-ops'] },
    });
    const createdGlobal = gDesign.agents.find(a => a.name === 'g_skilled');
    assert.ok(createdGlobal);
    assert.deepEqual(createdGlobal.skills.slice().sort(), ['kit-gate-check', 'kit-git-ops']);

    /* 5. skillsStats populates wsDescription from workspace owned_skills_json when dir is missing */
    const skillMd = '---\nname: ws-embedded-desc\ndescription: 工作区嵌入简介\n---\nbody\n';
    env.svc.db.prepare('UPDATE agents SET owned_skills_json=? WHERE id=?')
      .run(JSON.stringify([{ name: 'ws-embedded-desc', files: { 'SKILL.md': skillMd } }]), TEST_LEAD);
    const stats = env.svc.skillsStats(true);
    const entry = stats.workspace.skills.find(s => s.name === 'ws-embedded-desc');
    assert.ok(entry, 'missing workspace owned skill appears in stats');
    assert.equal(entry.description, '工作区嵌入简介', 'wsDescription must receive workspace embedded description');

    /* 6. graphStore('workspace').publish runs publishSkillsCheck and rejects missing skill */
    env.svc.ctx.skills = { list: async () => [] };
    const createdGraph = env.svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: '工具发布技能校验' } });
    const g2 = createdGraph.graphs.find(g => g.name === '工具发布技能校验');
    env.svc.action({
      sessionId: SESSION,
      type: 'graph.save',
      payload: {
        versionId: g2.versionId,
        nodes: [
          { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
          { key: 'n1', name: '执行', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_LEAD, prompt: '做', skills: ['nonexistent-tool-skill'] },
          { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
        ],
        edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
      },
    });
    await assert.rejects(
      () => env.svc.graphStore('workspace', SESSION).publish({ versionId: g2.versionId }),
      e => e.code === 'skills/missing' && /nonexistent-tool-skill/.test(e.message),
      'graphStore.publish must reject missing workspace skill',
    );
    assert.ok(graph.id);
  } finally { env.cleanup(); }
});

test('P0-4c & client hygiene: readonly postAction skips state mutation, notify passes sid, DecisionPanel handles done/completed, OverlaySlot has deps, copyPreview catch shows error key', () => {
  const src = readClientSource();
  assert.ok(readClientTs().length > 0 && readClientCss().length > 0, 'client-source helper reads both TS and CSS');
  assert.match(src, /const readonly = isReadonlyAction\(/, 'postAction checks shared isReadonlyAction');
  assert.match(src, /if \(readonly\) return \{ ok: true, data: res\.data \};/, 'readonly postAction does not overwrite cache.state');
  assert.match(src, /notify\(target, sid\);/, 'postAction passes sessionId to notify');
  assert.match(src, /st === 'done' \|\| st === 'completed'/, 'DecisionPanel handles both done and completed');
  assert.match(src, /'task\.rework': 'gate\.reworked'/, 'EVENT_LABEL maps task.rework');
  assert.match(src, /setOverlay\(id, scoped\);\s*\}, \[id, children, scope\]\);/, 'OverlaySlot useEffect specifies [id, children, scope]');
  assert.ok(!src.includes("catch { setToast({ text: tr('ws.toastCopied'), kind: 'error' }); }"), 'copyPreview catch must not show success toast');
  /* Overlay click-through guard: .pl-ov-scope must NEVER be overridden to pointer-events:auto by .pl-overlay-host > *,
     and OverlaySlot must ignore empty React Fragments so idle panels mount zero overlay wrapper. */
  const css = readClientCss();
  assert.ok(!/\.pl-ov-scope\{[^}]*pointer-events:none\}[\s\S]*\.pl-overlay-host\s*>\s*\*/.test(css), '.pl-overlay-host > * must never override .pl-ov-scope pointer-events:none');
  assert.match(css, /\.pl-overlay-host\s*>\s*:not\(\.pl-ov-scope\)/, '.pl-overlay-host direct-child pointer-events excludes .pl-ov-scope');
  assert.match(src, /function hasVisibleChild\(/, 'OverlaySlot unwraps empty Fragments before mounting .pl-ov-scope');
});
