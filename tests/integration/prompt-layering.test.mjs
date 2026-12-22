/* 阶段 2：三层提示词（项目 → Agent → 环节/协议）。
   覆盖：① 纯函数拼装（顺序/空层省略/标题/内文不 trim）；
   ② 三处调用点（L1 启动 prompt、l2Prompt、prompt_snapshot）都含三层且顺序正确；
   ③ L1 启动 prompt 落 task_revisions 可读回；
   ④ 系统提示词分区通道（非 PiLine 工作区空串 / 未绑定只有第 1 层 / 绑定三层 /
      绑定无节点两层 / 多工作区互不串线 / 宿主缺 systemPrompt 服务时防御降级）。 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { layeredPrompt, l2HandoffLines } from '../../lib/host/domain/task-prompts.js';
import { promptLayers, PROMPT_LAYER_PROJECT_TITLE, PROMPT_LAYER_AGENT_TITLE, PROMPT_LAYER_MISSION_TITLE, PROMPT_LAYER_NODE_TITLE } from '../../lib/host/domain/task-layout.js';
import { PilineService, agentBasePrompt } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { registerProjectPromptSection, projectContextSectionText, PROJECT_CONTEXT_SECTION_NAME, PROJECT_CONTEXT_SECTION_ORDER } from '../../lib/host/prompt-section.js';

const PROJ = 'PROJ-MARKER-本项目只许用简体中文汇报';
const AGT = 'AGT-MARKER-开发守则Y：先读 spec 再动手';

/* ---------- ① 纯函数 ---------- */

const TASK = { id: 't1', display_id: 'T001', title: '三层提示词', description: '顺序与省略', priority: 2, temp_dir: '/tmp/x' };

test('layeredPrompt: 三层按序、标题齐全、内文原样不 trim', () => {
  const text = layeredPrompt({ projectPrompt: PROJ, agentPrompt: AGT, task: TASK, dir: TASK.temp_dir, role: 'L2', agentName: 'Dev', extraLines: ['附加行Z'] });
  const i1 = text.indexOf(PROMPT_LAYER_PROJECT_TITLE);
  const i2 = text.indexOf(PROMPT_LAYER_AGENT_TITLE);
  const i3 = text.indexOf(PROMPT_LAYER_MISSION_TITLE);
  assert.ok(i1 >= 0 && i2 > i1 && i3 > i2, `层序：${i1},${i2},${i3}`);
  assert.ok(text.includes(PROJ) && text.includes(AGT) && text.includes('附加行Z'), '三层内文都在');
  // 内文不被 trim：标题与原文之间保留原始前导空白
  const rawText = layeredPrompt({ projectPrompt: '\n  前导空白保留  \n', agentPrompt: '', task: TASK, dir: TASK.temp_dir, role: 'L1', agentName: 'L1', extraLines: [] });
  assert.ok(rawText.includes(`${PROMPT_LAYER_PROJECT_TITLE}\n\n  前导空白保留  \n`), '内文原样（含前导换行与空白）');
});

test('promptLayers: 空层整层省略，不留空标题', () => {
  const onlyMission = layeredPrompt({ projectPrompt: '', agentPrompt: '   \n  ', task: TASK, dir: TASK.temp_dir, role: 'L1', agentName: 'L1', extraLines: [] });
  assert.ok(!onlyMission.includes(PROMPT_LAYER_PROJECT_TITLE), '空项目提示词层省略');
  assert.ok(!onlyMission.includes(PROMPT_LAYER_AGENT_TITLE), '纯空白 Agent 层省略');
  assert.ok(onlyMission.includes(PROMPT_LAYER_MISSION_TITLE), '任务层保留');
  const empty = promptLayers({ projectPrompt: '', agentPrompt: '', mission: '' });
  assert.equal(empty, '', '全空输入 → 空串');
});

/* ---------- 测试环境（真实 service + 假 runtime，仿 e2e-flow） ---------- */

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-prompt-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function fakeRuntime() {
  const calls = { activations: [], children: [] };
  return {
    calls,
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        calls.activations.push(spec);
        return { childId: `child-${calls.activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => calls.children.map(id => ({ id })),
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
    startChild() { const id = `l2-child-${calls.children.length + 1}`; calls.children.push(id); return id; },
  };
}

async function setup() {
  const { root, ws, ctx } = make();
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  // 项目提示词与 Agent 提示词都带特征字符串（含标题冲突内容 {{x}} 无关，此处只测文本）
  svc.setProjectPrompt({ prompt: PROJ });
  svc.db.prepare("UPDATE agents SET base_prompt=? WHERE name IN ('test_lead','test_dev')").run(AGT);
  return { root, ws, svc };
}

async function runSyntheticTask(svc) {
  const created = svc.action({ type: 'graph.create', payload: { name: '三层提示词流' } });
  const graph = created.graphs.find(g => g.name === '三层提示词流');
  svc.action({ type: 'graph.save', payload: {
    versionId: graph.versionId,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
      { key: 'n1', name: '需求澄清', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '澄清需求并拆出验收点', x: 100, y: 80 },
      { key: 'n2', name: '编码实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: 'NODE-MARKER-按需求实现并自测', x: 100, y: 160 },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 0, y: 240 },
    ],
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }],
  } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  const g = svc.state().graphs.find(x => x.id === graph.id);
  return svc.runTask({ graphId: g.id, title: '三层任务', description: '阶段 2 验证' }, { id: 'main-1' });
}

function assertThreeLayers(text, nodeMarker = null) {
  const i1 = text.indexOf(PROMPT_LAYER_PROJECT_TITLE);
  const i2 = text.indexOf(PROMPT_LAYER_AGENT_TITLE);
  assert.ok(i1 >= 0, '含项目提示词层');
  assert.ok(i2 > i1, 'Agent 层在项目层之后');
  assert.ok(text.includes(PROJ) && text.includes(AGT), '项目与 Agent 特征串都在');
  if (nodeMarker) {
    const i3 = text.indexOf(PROMPT_LAYER_MISSION_TITLE);
    assert.ok(i3 > i2, '任务/环节层在最后');
    assert.ok(text.includes(nodeMarker), '节点指令在内');
    const iExtra = text.indexOf(l2HandoffLines({ prompt: nodeMarker }).find(l => l && l.includes('Node 指令')) || '');
    assert.ok(iExtra > i3, '节点 prompt 属第 3 层（任务层之后）');
  }
}

/* ---------- ②③ 三处调用点 + 落库 ---------- */

test('L1 启动 prompt 三层按序，且落 task_events 可读回', async () => {
  const { root, svc } = await setup();
  try {
    const run = await runSyntheticTask(svc);
    const activation = svc.runtime.calls.activations[0];
    const text = activation.prompt[0].text;
    assertThreeLayers(text);
    const row = svc.db.prepare("SELECT payload_json FROM task_events WHERE task_id=? AND type='task.l1-start-prompt' ORDER BY seq DESC LIMIT 1").get(run.taskId);
    assert.ok(row, 'task.l1-start-prompt revision 落库');
    const saved = JSON.parse(row.payload_json).prompt;
    assert.equal(saved, text, '库里读回的 prompt ＝ 实际发出的 prompt');
  } finally { close(svc, root); }
});

test('l2Prompt 与 prompt_snapshot 均含三层且顺序正确', async () => {
  const { root, svc } = await setup();
  try {
    const run = await runSyntheticTask(svc);
    const l1 = run.l1SessionId;
    passStartNode(svc, l1, run.taskId);
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
    const n2 = nodes.find(n => n.template_node_key === 'n2');
    svc.claimNode(l1, { nodeId: nodes.find(n => n.template_node_key === 'n1').id });
    svc.completeNode(l1, { nodeId: nodes.find(n => n.template_node_key === 'n1').id, evidence: 'ok' });
    const l2 = svc.runtime.startChild(l1);
    svc.onSubagentStart({ id: l2, parentSessionId: l1, provider: 'spawn' });
    const bind = await svc.bindL2(l1, { childSessionId: l2, agentId: 'test_dev', nodeId: n2.id });
    assertThreeLayers(bind.l2Prompt, 'NODE-MARKER-按需求实现并自测');
    svc.claimNode(l2, { nodeId: n2.id });
    const snap = svc.db.prepare('SELECT prompt_snapshot FROM node_runs WHERE node_id=? ORDER BY iteration DESC LIMIT 1').get(n2.id).prompt_snapshot;
    assertThreeLayers(snap, 'NODE-MARKER-按需求实现并自测');
  } finally { close(svc, root); }
});

/* ---------- ④ 系统提示词分区 ---------- */

function fakeSectionHost() {
  const recorded = [];
  return {
    recorded,
    systemPrompt: { section: def => { recorded.push(def); return () => {}; } },
  };
}

function storeOf(svc, ws) { return { db: svc.db, workspace: { path: ws } }; }

function sectionService(svc, ws) { return { stores: new Map([[ws, storeOf(svc, ws)]]) }; }

test('分区注册：名字/顺序/interpolate，缺服务时防御降级不炸', () => {
  const host = fakeSectionHost();
  const dispose = registerProjectPromptSection(host, { stores: new Map() });
  assert.equal(typeof dispose, 'function', '有 systemPrompt 服务 → 注册并返回 disposer');
  assert.equal(host.recorded.length, 1);
  assert.equal(host.recorded[0].name, PROJECT_CONTEXT_SECTION_NAME);
  assert.equal(host.recorded[0].order, PROJECT_CONTEXT_SECTION_ORDER);
  assert.equal(host.recorded[0].interpolate, false, '禁变量插值（用户原文可能含 {{…}}）');
  assert.equal(typeof host.recorded[0].text, 'function');
  // 严格 ctx：读 systemPrompt 抛错 / 服务缺失 → 返回 null，不抛
  const strict = new Proxy({}, { get() { throw new Error('strict proxy: undeclared'); } });
  assert.equal(registerProjectPromptSection(strict, {}), null, '严格代理抛错被吞掉');
  assert.equal(registerProjectPromptSection({}, {}), null, '无 systemPrompt 服务 → null');
  assert.equal(registerProjectPromptSection({ systemPrompt: {} }, {}), null, '签名不符 → null');
});

test('分区文本：非 PiLine 工作区 → 空串；PiLine 未绑定 → 只有第 1 层', async () => {
  const { root, ws, svc } = await setup();
  try {
    const fake = sectionService(svc, ws);
    // cwd 在工作区之外
    assert.equal(projectContextSectionText(fake, { session: { id: 's-out', header: { cwd: '/tmp/elsewhere' } } }), '', '非 PiLine 工作区返回空串');
    // cwd 在工作区之下（子目录）也命中
    const sub = projectContextSectionText(fake, { session: { id: 's-sub', header: { cwd: join(ws, 'sub/dir') } } });
    assert.ok(sub.includes(PROJ), '子目录会话也命中项目提示词');
    // 未绑定：只有第 1 层
    const unbound = projectContextSectionText(fake, { session: { id: 's-main', header: { cwd: ws } } });
    assert.ok(unbound.includes(`${PROMPT_LAYER_PROJECT_TITLE}\n${PROJ}`), '第 1 层为项目提示词');
    assert.ok(!unbound.includes(PROMPT_LAYER_AGENT_TITLE), '未绑定没有 Agent 层');
    assert.ok(!unbound.includes(PROMPT_LAYER_NODE_TITLE), '未绑定没有环节层');
    // 无 header.cwd
    assert.equal(projectContextSectionText(fake, { session: { id: 's-x', header: {} } }), '', '无 cwd → 空串');
  } finally { close(svc, root); }
});

test('分区文本：绑定后三层 / 绑定无节点两层；标题与派工单同一套', async () => {
  const { root, ws, svc } = await setup();
  try {
    const run = await runSyntheticTask(svc);
    const l1 = run.l1SessionId;
    passStartNode(svc, l1, run.taskId);
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
    const n2 = nodes.find(n => n.template_node_key === 'n2');
    svc.claimNode(l1, { nodeId: nodes.find(n => n.template_node_key === 'n1').id });
    svc.completeNode(l1, { nodeId: nodes.find(n => n.template_node_key === 'n1').id, evidence: 'ok' });
    const l2 = svc.runtime.startChild(l1);
    svc.onSubagentStart({ id: l2, parentSessionId: l1, provider: 'spawn' });
    await svc.bindL2(l1, { childSessionId: l2, agentId: 'test_dev' }); // 带 Agent、不带 nodeId → 绑定行 node_id 为空
    // 绑定但无节点：两层（项目 + Agent）
    const two = projectContextSectionText(sectionService(svc, ws), { session: { id: l2, header: { cwd: ws } } });
    assert.ok(two.includes(PROJ), '绑定有第 1 层');
    assert.ok(two.includes(PROMPT_LAYER_AGENT_TITLE) && two.includes(AGT), '绑定有 Agent 层');
    assert.ok(!two.includes(PROMPT_LAYER_NODE_TITLE), '无绑定节点 → 无环节层');
    // 真正绑定节点：三层
    await svc.bindL2(l1, { childSessionId: l2, agentId: 'test_dev', nodeId: n2.id });
    const three = projectContextSectionText(sectionService(svc, ws), { session: { id: l2, header: { cwd: ws } } });
    const i1 = three.indexOf(PROMPT_LAYER_PROJECT_TITLE);
    const i2 = three.indexOf(PROMPT_LAYER_AGENT_TITLE);
    const i3 = three.indexOf(PROMPT_LAYER_NODE_TITLE);
    assert.ok(i1 >= 0 && i2 > i1 && i3 > i2, '三层按序');
    assert.ok(three.includes('NODE-MARKER-按需求实现并自测'), '第 3 层为绑定节点 prompt');
    // 标题常量与派工单通道一致（前两层）
    const dispatch = layeredPrompt({ projectPrompt: PROJ, agentPrompt: AGT, task: TASK, dir: TASK.temp_dir, role: 'L1', agentName: 'L1', extraLines: [] });
    assert.ok(dispatch.includes(PROMPT_LAYER_PROJECT_TITLE) && dispatch.includes(PROMPT_LAYER_AGENT_TITLE), '同一套标题常量');
  } finally { close(svc, root); }
});

test('分区文本：多工作区互不串线（按 session_id 在各自库里查绑定）', async () => {
  const { root, ws, svc } = await setup();
  const root2 = mkdtempSync(join(tmpdir(), 'piline-prompt-b-'));
  try {
    // 第二个工作区：不同项目提示词、不同 Agent 提示词
    const ws2 = join(root2, 'ws2'); mkdirSync(ws2, { recursive: true });
    const ctx2 = { profileContext: { dir: join(root2, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-2', path: ws2, sessionIds: ['main-2'] }] } };
    const svc2 = newTestService(ctx2, {});
    svc2.setProjectPrompt({ prompt: 'WS2-MARKER-第二工作区规则' });
    svc2.db.prepare("UPDATE agents SET base_prompt='WS2-AGT-MARKER' WHERE name='test_dev'").run();
    // 双工作区合并视图（真实场景：service.stores 同时持有多个已打开工作区）
    const both = { stores: new Map([[ws, storeOf(svc, ws)], [ws2, storeOf(svc2, ws2)]]) };
    const ws1View = projectContextSectionText(both, { session: { id: 'main-1', header: { cwd: ws } } });
    assert.ok(ws1View.includes(PROJ) && !ws1View.includes('WS2-MARKER'), 'ws1 会话只见 ws1 项目提示词');
    const ws2View = projectContextSectionText(both, { session: { id: 'main-2', header: { cwd: ws2 } } });
    assert.ok(ws2View.includes('WS2-MARKER-第二工作区规则') && !ws2View.includes(PROJ), 'ws2 会话只见 ws2 项目提示词');
    // 同一 session_id 在两个库里的绑定不同：ws1 有 L2 绑定，ws2 没有
    const run = await runSyntheticTask(svc);
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
    const l1 = run.l1SessionId;
    const l2 = svc.runtime.startChild(l1);
    svc.onSubagentStart({ id: l2, parentSessionId: l1, provider: 'spawn' });
    await svc.bindL2(l1, { childSessionId: l2, agentId: 'test_dev', nodeId: nodes.find(n => n.template_node_key === 'n2').id });
    const view1 = projectContextSectionText(both, { session: { id: l2, header: { cwd: ws } } });
    assert.ok(view1.includes(AGT), 'ws1 绑定读到 ws1 的 Agent 提示词');
    const view2 = projectContextSectionText(both, { session: { id: l2, header: { cwd: ws2 } } });
    assert.ok(view2.includes('WS2-MARKER-第二工作区规则') && !view2.includes(PROMPT_LAYER_AGENT_TITLE), '同 id 在 ws2 无绑定 → 只有第 1 层');
    try { svc2.close(); } catch {}
  } finally {
    close(svc, root);
    rmSync(root2, { recursive: true, force: true });
  }
});

test('agentBasePrompt 空行返回空串（回归阶段 1 口径）', () => {
  assert.equal(agentBasePrompt({ base_prompt: '  \n ' }), '');
  assert.equal(agentBasePrompt(null), '');
});

/* ---------- E：未绑定身份就不许领节点（2026-12-09 拍板） ---------- */

test('bindL2：未传 agentId 时按 nodeId 指派自动推导；两者都缺 → agent/unresolved 400', async () => {
  const { root, svc } = await setup();
  try {
    const run = await runSyntheticTask(svc);
    const l1 = run.l1SessionId;
    passStartNode(svc, l1, run.taskId);
    const nodes = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? ORDER BY display_id').all(run.taskId);
    const n1 = nodes.find(n => n.template_node_key === 'n1');
    const n2 = nodes.find(n => n.template_node_key === 'n2');
    svc.claimNode(l1, { nodeId: n1.id });
    svc.completeNode(l1, { nodeId: n1.id, evidence: 'ok' });
    // ① 指派给具体 Agent 的节点 → 推导该 Agent
    const child1 = svc.runtime.startChild(l1);
    svc.onSubagentStart({ id: child1, parentSessionId: l1, provider: 'spawn' });
    const bind1 = await svc.bindL2(l1, { childSessionId: child1, nodeId: n2.id });
    assert.equal(bind1.agentId, 'test_dev', '按节点指派推导出 developer');
    // ② 指派给 L1 负责人的节点 → 推导任务 l1_agent_id
    const child2 = svc.runtime.startChild(l1);
    svc.onSubagentStart({ id: child2, parentSessionId: l1, provider: 'spawn' });
    const bind2 = await svc.bindL2(l1, { childSessionId: child2, nodeId: n1.id });
    assert.equal(bind2.agentId, runSyntheticTaskL1AgentId(svc, run.taskId), 'l1_owner 节点推导任务 L1 Agent');
    // ③ 两者都推不出 → agent/unresolved 400
    const child3 = svc.runtime.startChild(l1);
    svc.onSubagentStart({ id: child3, parentSessionId: l1, provider: 'spawn' });
    await assert.rejects(
      () => svc.bindL2(l1, { childSessionId: child3 }),
      err => err.code === 'agent/unresolved' && err.status === 400,
      '无 agentId 且无 nodeId → agent/unresolved 400',
    );
  } finally { close(svc, root); }
});

function runSyntheticTaskL1AgentId(svc, taskId) {
  return svc.db.prepare('SELECT l1_agent_id l1AgentId FROM tasks WHERE id=?').get(taskId).l1AgentId;
}

test('claimNode：绑定行无 agent_id → actor/no-agent 403；L1（runTask 绑定带 agentId）不受影响', async () => {
  const { root, svc } = await setup();
  try {
    const run = await runSyntheticTask(svc);
    const l1 = run.l1SessionId;
    passStartNode(svc, l1, run.taskId);
    const n1 = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(run.taskId, 'n1');
    // L1 绑定（runTask 里已带 agentId）照常领取——不误伤
    svc.claimNode(l1, { nodeId: n1.id });
    svc.completeNode(l1, { nodeId: n1.id, evidence: 'ok' });
    // 无 Agent 身份的绑定行：新建一个 agent_id 为空的 L2 绑定，领取被拒
    svc.bindTaskSession({ taskId: run.taskId, role: 'L2', sessionId: 'rogue-no-agent', parentSessionId: l1, agentId: null });
    const n2 = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(run.taskId, 'n2');
    await assert.throws(
      () => svc.claimNode('rogue-no-agent', { nodeId: n2.id }),
      err => err.code === 'actor/no-agent' && err.status === 403,
      '无 Agent 身份 → actor/no-agent 403',
    );
    // 既有规则不破：指派给具体 Agent 的节点，L1 仍不可代领（node/for-l2）
    const l1Again = run.l1SessionId;
    await assert.throws(
      () => svc.claimNode(l1Again, { nodeId: n2.id }),
      err => err.code === 'node/for-l2',
      '指派给具体 Agent 的节点 L1 不可代领',
    );
  } finally { close(svc, root); }
});

/* ---------- R1：分区诊断（不静默失败） ---------- */

function diagStore(db, ws) { return { db, workspace: { path: ws } }; }

test('R1：宿主无 systemPrompt → 诊断 unavailable；text 异常 → 空串 + 诊断计数', async () => {
  const { root, ws, svc } = await setup();
  try {
    // ① 真实 service + 有 systemPrompt 的宿主 → registered，进入 diagnostics
    const host = fakeSectionHost();
    assert.equal(typeof registerProjectPromptSection(host, svc), 'function');
    const d = svc.diagnostics();
    assert.equal(d.promptSection.state, 'registered', '诊断记录 registered');
    assert.ok(svc.registrations.promptSection.includes('registered'), 'registrations 通道同步记录');
    // ② 无 systemPrompt 服务 → unavailable（带摘要）
    const svc2diag = [];
    const svc2 = { recordPromptSection: (state, error) => svc2diag.push({ state, error }) };
    assert.equal(registerProjectPromptSection({}, svc2), null);
    assert.equal(svc2diag[0].state, 'unavailable');
    assert.ok(svc2diag[0].error, 'unavailable 带错误摘要');
    // ③ db.prepare 抛错 → 返回空串 + 诊断 textFailures/lastTextError
    const boom = newTestService({ profileContext: { dir: join(root, 'p2') }, workspaceRegistry: { list: () => [] } }, {});
    try {
      const failing = {
        stores: new Map([[ws, diagStore({ prepare() { throw new Error('db boom'); } }, ws)]]) ,
        promptSectionDiag: { state: 'registered', error: null, textFailures: 0, lastTextError: null },
        recordPromptSectionTextError(e) { this.promptSectionDiag.textFailures += 1; this.promptSectionDiag.lastTextError = String(e); },
      };
      const out = projectContextSectionText(failing, { session: { id: 's1', header: { cwd: ws } } });
      assert.equal(out, '', 'text 异常返回空串，不抛出');
      assert.equal(failing.promptSectionDiag.textFailures, 1, '诊断计数 +1');
      assert.ok(failing.promptSectionDiag.lastTextError.includes('db boom'), '诊断记录最后一次错误摘要');
    } finally { try { boom.close(); } catch {} }
  } finally { close(svc, root); }
});

/* ---------- R2：L1 领取节点后分区出现第 3 层 ---------- */

test('R2：L1 领取节点写回绑定 → 分区出现「## 环节提示词」及节点 prompt（领取前没有）', async () => {
  const { root, ws, svc } = await setup();
  try {
    const run = await runSyntheticTask(svc);
    const l1 = run.l1SessionId;
    const fake = sectionService(svc, ws);
    const before = projectContextSectionText(fake, { session: { id: l1, header: { cwd: ws } } });
    assert.ok(!before.includes(PROMPT_LAYER_NODE_TITLE), '领取前没有环节层');
    passStartNode(svc, l1, run.taskId);
    const n1 = svc.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(run.taskId, 'n1');
    svc.claimNode(l1, { nodeId: n1.id });
    const l1row = svc.db.prepare('SELECT id FROM agent_sessions WHERE session_id=?').get(l1);
    assert.equal(svc.db.prepare('SELECT assignee_session_id FROM nodes WHERE id=?').get(n1.id).assignee_session_id, l1row.id, 'v0.4 M4：环节通过 assignee_session_id 指向领取的会话行');
    const after = projectContextSectionText(fake, { session: { id: l1, header: { cwd: ws } } });
    const i3 = after.indexOf(PROMPT_LAYER_NODE_TITLE);
    assert.ok(i3 > after.indexOf(PROMPT_LAYER_AGENT_TITLE), '领取后出现第 3 层且在 Agent 层之后');
    assert.ok(after.includes('澄清需求并拆出验收点'), '第 3 层为该节点 prompt');
  } finally { close(svc, root); }
});
