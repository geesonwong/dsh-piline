/* 2026-12-08 Geeson 拍板：开始/结束节点与业务节点**完全对齐**——
   都有 prompt（系统提示词）与 skills 字段；同名字段（graph_nodes / nodes 都叫
   prompt、skills_json），同样的编辑器入口，同样的派工载荷；并且**由任务负责人（L1）
   承接执行**，不再自动跳过。
   本文件锁死这四条，防止后续有人把 marker 节点再改回「自动完成」。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { ensureDatabase, SCHEMA_VERSION } from '../../lib/host/core/migrator.js';
import { createLegacyWorkspaceDb } from '../fixtures/legacy-db.mjs';
import { readClientFile, readClientSource, sliceBetween } from '../fixtures/client-source.mjs';

const ROOT = new URL('../..', import.meta.url).pathname;
const workspaceSchema = new URL('../../db/workspace/schema.sql', import.meta.url).pathname;

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-lifecycle-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  /* 发布前技能校验需要宿主清单：给一个包含本文件引用技能的桩。 */
  ctx.skills = { list: async () => ['piline-lifecycle', 'kit-mail'].map(name => ({ name, source: 'user-agents' })) };
  return { root, ctx };
}

/* 与 rp-r1 同款假传输：getProvider 必须能给出带 prepareContinuable 的 provider，
   否则 runTask 走「无 provider」分支、L1 不会被派生（l1Pending）。 */
function fakeRuntime() {
  const calls = { activations: 0 };
  return {
    calls,
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        calls.activations += 1;
        return { childId: 'l1-child', name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async () => 'msg-1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: () => null },
    userQuestions: null,
  };
}

/* 建一个只有一条业务节点的流：开始 → n1 → 结束；开始与结束都带 prompt + skills。 */
async function publishGraphWithLifecycle(svc) {
  const created = svc.action({ type: 'graph.create', payload: { name: '生命周期流' } });
  const graph = created.graphs.find(g => g.name === '生命周期流');
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0,
        prompt: '启动：先建 work/ 与 spec/，把目标写进 Note 的 goal', skills: ['piline-lifecycle'] },
      { key: 'n1', name: '干活', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '做实现', x: 100, y: 80 },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 0, y: 160,
        prompt: '收尾：把结论写进 Note 的 outcome，清理临时文件', skills: ['piline-lifecycle', 'kit-mail'] },
    ],
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
  } });
  await svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

test('start/end carry prompt and skills through graph → task snapshot (field names identical)', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = await publishGraphWithLifecycle(svc);
    const gs = svc.db.prepare("SELECT key,prompt,skills_json FROM graph_nodes WHERE graph_version_id=? AND key IN ('start','end') ORDER BY key").all(graph.versionId);
    assert.equal(gs.length, 2, 'both markers stored');
    assert.match(gs.find(g => g.key === 'start').prompt, /启动/);
    assert.deepEqual(JSON.parse(gs.find(g => g.key === 'end').skills_json), ['piline-lifecycle', 'kit-mail']);

    const run = await svc.runTask({ graphId: graph.id, title: '生命周期任务', description: '对齐验证' }, { id: 'main-1' });
    const ns = svc.db.prepare("SELECT node_role,prompt,skills_json FROM nodes WHERE task_id=? AND node_role IN ('start','end') ORDER BY node_role").all(run.taskId);
    assert.equal(ns.length, 2, 'task snapshot has both markers');
    const start = ns.find(n => n.node_role === 'start');
    const end = ns.find(n => n.node_role === 'end');
    /* 与业务节点同名：prompt / skills_json */
    assert.match(start.prompt, /启动/);
    assert.deepEqual(JSON.parse(start.skills_json), ['piline-lifecycle'], 'start skills snapshot');
    assert.match(end.prompt, /收尾/);
    assert.deepEqual(JSON.parse(end.skills_json), ['piline-lifecycle', 'kit-mail'], 'end skills snapshot');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('start node is dispatched to the L1 (not auto-completed) and blocks the first business node', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = await publishGraphWithLifecycle(svc);
    const run = await svc.runTask({ graphId: graph.id, title: '开始节点任务', description: '开始节点由 L1 执行' }, { id: 'main-1' });
    const start = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(run.taskId);
    const n1 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n1'").get(run.taskId);
    assert.equal(start.status, 'not_started', 'start is NOT auto-completed');
    assert.equal(start.is_ready, 1, 'start is ready for the L1');
    assert.equal(n1.is_ready, 0, 'the first business node waits for the start step');

    const dispatch = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND node_id=? AND type='node.ready'").get(run.taskId, start.id);
    assert.ok(dispatch, 'start node is dispatched');
    assert.equal(dispatch.target_role, 'L1', 'dispatched to the task owner');
    const payload = JSON.parse(dispatch.payload_json);
    assert.equal(payload.requires, 'L1');
    assert.match(payload.prompt, /启动/, 'dispatch carries the start prompt');
    assert.deepEqual(payload.skills, ['piline-lifecycle'], 'dispatch carries the start skills');

    /* L1 领取并完成开始节点之后，第一个业务节点才就绪。 */
    svc.claimNode(run.l1SessionId, { nodeId: start.id });
    svc.completeNode(run.l1SessionId, { nodeId: start.id, evidence: 'work/ 与 spec/ 已建，goal 已写入 Note' });
    assert.equal(svc.db.prepare('SELECT is_ready FROM nodes WHERE id=?').get(n1.id).is_ready, 1, 'business node ready after start');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('end node is dispatched to the L1 and the task closes only when the L1 completes it', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = await publishGraphWithLifecycle(svc);
    const run = await svc.runTask({ graphId: graph.id, title: '结束节点任务', description: '结束节点由 L1 执行' }, { id: 'main-1' });
    const l1 = run.l1SessionId;
    const start = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(run.taskId);
    const n1 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n1'").get(run.taskId);
    const end = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='end'").get(run.taskId);
    svc.claimNode(l1, { nodeId: start.id });
    svc.completeNode(l1, { nodeId: start.id, evidence: '启动完成' });
    svc.claimNode(l1, { nodeId: n1.id });
    svc.completeNode(l1, { nodeId: n1.id, evidence: '实现完成' });

    const midEnd = svc.db.prepare('SELECT * FROM nodes WHERE id=?').get(end.id);
    assert.equal(midEnd.is_ready, 1, 'end becomes ready');
    assert.equal(midEnd.status, 'not_started', 'end is NOT auto-completed');
    assert.equal(svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run.taskId).status, 'running', 'task is still open');

    const dispatch = svc.db.prepare("SELECT * FROM dispatches WHERE task_id=? AND node_id=? AND type='task.nearing-end'").get(run.taskId, end.id);
    assert.ok(dispatch, 'end is dispatched to the L1');
    const payload = JSON.parse(dispatch.payload_json);
    assert.match(payload.prompt, /收尾/, 'dispatch carries the end prompt');
    assert.deepEqual(payload.skills, ['piline-lifecycle', 'kit-mail'], 'dispatch carries the end skills');

    svc.claimNode(l1, { nodeId: end.id });
    svc.completeNode(l1, { nodeId: end.id, evidence: 'outcome 已写入，临时文件已清理' });
    const task = svc.db.prepare('SELECT * FROM tasks WHERE id=?').get(run.taskId);
    assert.equal(task.status, 'completed', 'task closes after the L1 finishes End');
    assert.equal(task.completed_end_node_id, end.id);
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('only the L1 may claim start/end; an L2 is refused', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = await publishGraphWithLifecycle(svc);
    const run = await svc.runTask({ graphId: graph.id, title: '权限任务', description: 'S/E 只给 L1' }, { id: 'main-1' });
    const start = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(run.taskId);
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'dev-x', parentSessionId: run.l1SessionId, nodeId: start.id });
    assert.throws(() => svc.claimNode('dev-x', { nodeId: start.id }), /负责人|L1/, 'L2 cannot claim the start node');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('migration v13 adds nodes.skills_json and keeps old rows at []', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-v13-'));
  try {
    const dbPath = join(root, '.piline', 'piline.db');
    mkdirSync(join(root, '.piline'), { recursive: true });
    const up = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: workspaceSchema, workspaceId: 'ws-1', workspacePath: root });
    assert.equal(up.schemaVersion, SCHEMA_VERSION);
    assert.equal(SCHEMA_VERSION, 31, 'schema bumped to v31');
    const col = up.db.prepare("SELECT * FROM pragma_table_info('nodes') WHERE name='skills_json'").get();
    assert.ok(col, 'nodes.skills_json exists');
    assert.equal(col.dflt_value, "'[]'");
    up.db.close();

    /* 老库（真实 v12 形态）升级：先经真实历史迁移链造 v12 库，再跑 ensureDatabase 升到 v18 */
    const oldPath = join(root, 'old', '.piline', 'piline.db');
    const legacy = createLegacyWorkspaceDb(oldPath, 12, 'ws-old', join(root, 'old'));
    assert.equal(legacy.prepare("SELECT count(*) n FROM pragma_table_info('nodes') WHERE name='skills_json'").get().n, 0, 'v12 has no nodes.skills_json');
    legacy.close();
    const upgraded = ensureDatabase(oldPath, { kind: 'workspace', schemaPath: workspaceSchema, workspaceId: 'ws-old', workspacePath: join(root, 'old') });
    assert.equal(upgraded.schemaVersion, SCHEMA_VERSION, 'upgraded db reaches the current schema version');
    const col2 = upgraded.db.prepare("SELECT * FROM pragma_table_info('nodes') WHERE name='skills_json'").get();
    assert.ok(col2, 'upgraded db has nodes.skills_json');
    upgraded.db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});
/* 编辑器侧：开始/结束节点的属性面板与业务节点同形（Skills、模型、系统提示词），
   且保存载荷不再按 nodeRole 过滤 skills/models。 */
test('editor exposes prompt + skills for start/end and serializes them', () => {
  const src = readClientSource();
  /* v0.2 模块化：属性面板在 features/workflows/WorkflowInspector.tsx，节点渲染函数为 renderNode；保存在 useWorkflowDraft.tsx。 */
  const inspector = sliceBetween(readClientFile('features/workflows/WorkflowInspector.tsx'), 'const renderNode = (n: any) =>', 'const ownerAgent = ');
  /* v0.4 M6：属性面板按「名称→类型→会话→提示词→Skill→默认模型→出边」重排，AssetFields 收成一行调用；
     判据随之改为「条件含 marker 且同时传 models/skills」——意图（开始/结束节点也能配 Skill 与模型）不变。 */
  /* v0.4 M8：Skill/模型改为 FieldBlock 直渲染；marker 仍包含（marker || n.kind !== 'human' 条件不变）。 */
  /* v0.4 M10：模型迁至会话；Node Edit 只留 Skills（owned 带主题边框且无 ×），marker 条件不变。 */
  assert.match(inspector, /\{marker \|\| n\.kind !== 'human' \? \(\s*<FK\.FieldBlock label=\{tr\('workflows\.inspector\.skillsLabel'\)\}\s*value=\{<FK\.Chips items=\{\(n\.ownedSkills \|\| \[\]\)\.map/, 'marker nodes use the FieldBlock skills block');
  /* v0.4 M9/M10：owned chips（'own:' 前缀键 + 主题色边框）排在引用 chips 之前，无分组标题。 */
  assert.match(inspector, /key: 'own:'/, 'owned skills come first as themed-border chips');
  assert.doesNotMatch(inspector, /\{!marker && n\.kind !== 'human' \? <AssetFields/, 'marker nodes must not be excluded from the skills/models block');
  /* 2026-12-10：提示词输入统一改为 PromptField（内联 Markdown 预览 + 编辑弹框），
     判据对象随之改成「挂载 PromptField 且写回走 patchNode」——两条都在，比旧断言更严。 */
  const labelAt = inspector.indexOf("const promptLabel = tr(!marker && n.kind === 'human' ? 'workflows.inspector.noteField' : 'workflows.inspector.promptField');");
  /* v0.4 M8：提示词改走 FieldBlock（值区省略、200px 大框），PromptField 仍由 patchNode 写回。 */
  assert.ok(labelAt > 0 && inspector.indexOf('<div className="pl-fk-prompt"><PromptField') > labelAt, 'marker inspector mounts the prompt editor');
  assert.match(inspector, /<PromptField value=\{n\.prompt \|\| ''\} height=\{200\} onChange=\{\(v: string\) => patchNode\(n\.key, \{ prompt: v \}\)\}/, 'prompt editor writes back through patchNode');
  /* 保存载荷：skills 不带 nodeRole 条件（v24 起节点不再携带 models）。 */
  assert.match(readClientFile('features/workflows/useWorkflowDraft.tsx'), /sessionKey: n\.nodeRole === 'normal' \? \(n\.sessionKey \|\| undefined\) : undefined, skills: strListOf\(n\.skills\),/, 'save payload keeps skills for every node without models');
  assert.ok(!/skills: n\.nodeRole === 'normal' && n\.kind === 'agent'/.test(src), 'no role-based filtering of node skills on save');
});

/* L1 派工提示词必须告诉它「开始/结束也归你」，否则真跑时 L1 会跳过 S/E 干等。 */
test('L1 mission prompt teaches the start/end responsibility', async () => {
  const { taskMissionPrompt, l1ProtocolLines } = await import('../../lib/host/domain/task-engine.js');
  const text = taskMissionPrompt({ title: 't', description: 'd', priority: 2 }, '/tmp/x', 'L1', 'test_lead', l1ProtocolLines());
  assert.match(text, /开始节点（S）与结束节点（E）也归你/, 'protocol names the start/end responsibility');
  assert.match(text, /S 未完成前业务节点不会就绪/, 'protocol states the blocking rule');
  assert.match(text, /E 未完成前任务不算完成/, 'protocol states the closing rule');
});

/* 真机 T010 发现的缺口：开始/结束节点声明 piline-lifecycle，但插件从未注册该 Skill，
   L1 只能按 prompt 硬做。这里锁死「目录里必须有它，且内容讲到逐项执行与取证」。 */
test('piline-lifecycle skill is registered and teaches item-by-item execution', async () => {
  const { PILINE_SKILLS, LIFECYCLE_SKILL } = await import('../../lib/host/skills.js');
  assert.equal(LIFECYCLE_SKILL, 'piline-lifecycle');
  const def = PILINE_SKILLS.find(x => x.name === LIFECYCLE_SKILL);
  assert.ok(def, 'piline-lifecycle must be in the catalogue');
  assert.ok(def.description.length > 10 && def.whenToUse.length > 5, 'skill metadata is complete');
  for (const needle of ['任务负责人（L1）亲自执行', 'piline_task_get', 'piline_node_complete', 'evidence', 'piline_note']) {
    assert.ok(def.content.includes(needle), `content must mention ${needle}`);
  }
  assert.ok(def.content.includes('S 没完成') && def.content.includes('E 没完成'), 'content states the blocking semantics');
});
