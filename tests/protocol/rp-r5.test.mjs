// RP R4 验收：Skills 注册清单与内容、/piline 命令（用法/dry-run/启动/tasks）、
// bind 句柄解析、Agent 工具返回收窄、派工提示词两条新约定。

import { test } from 'node:test';
import { passStartNode, passEndNode } from '../fixtures/lifecycle.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { registerAutomation } from '../../lib/host/tools.js';
import { PILINE_SKILLS } from '../../lib/host/skills.js';
import { l1ProtocolLines } from '../../lib/host/domain/task-prompts.js';

function make(withServices = {}) {
  const root = mkdtempSync(join(tmpdir(), 'piline-r5-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
    ...withServices,
  };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function fakeRuntime(extra = {}) {
  let n = 0;
  return {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        n += 1;
        return { childId: `child-${n}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async () => 'msg-1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
      ...extra,
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
  };
}

function publishGraph(svc, name, nodes, edges) {
  const created = svc.action({ type: 'graph.create', payload: { name } });
  const graph = created.graphs.find(g => g.name === name);
  svc.action({ type: 'graph.save', payload: { versionId: graph.versionId, nodes, edges } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

test('R4-A: three skills registered via ctx.skills with non-empty bodies and key directives', () => {
  const registered = [];
  const { ctx, root } = make({
    // Mirror the real registry's contract (SkillRegistration = Omit<SkillDefinition,
    // 'invocation' | 'provider'>): name/description/source/content must be
    // non-empty strings. A missing `source` lists the skill but breaks every skill load.
    // whenToUse is optional in the registry (validateDefinition: undefined or a
    // string); stage skills ship without one, but a present one must be a real string.
    skills: { register: def => {
      for (const k of ['name', 'description', 'source', 'content']) {
        assert.equal(typeof def[k], 'string', `${def.name}.${k} must be a string`);
        assert.ok(def[k].trim().length > 0, `${def.name}.${k} must be non-empty`);
      }
      if (def.whenToUse !== undefined) {
        assert.equal(typeof def.whenToUse, 'string', `${def.name}.whenToUse must be a string when present`);
        assert.ok(def.whenToUse.trim().length > 0, `${def.name}.whenToUse must be non-empty when present`);
      }
      registered.push(def);
      return () => {};
    } },
    commands: { register: () => () => {} },
  });
  const svc = newTestService(ctx, {});
  registerAutomation(ctx, svc);
  try {
    const names = registered.map(d => d.name);
    for (const n of ['piline', 'piline-l1', 'piline-node']) assert.ok(names.includes(n), `${n} registered`);
    for (const def of registered) {
      assert.ok(def.content && def.content.length > 100, `${def.name} body non-empty`);
    }
    const l1 = registered.find(d => d.name === 'piline-l1');
    /* v0.4.0 消息机制：L1 不再派生/绑定 L2，所以不再有 agentId 派生指令；改为守住「只做自己名下环节、不派生 L2」这条新规。 */
    assert.ok(l1.content.includes('l1_owner'), 'piline-l1 tells the L1 to work only its own l1_owner nodes');
    assert.ok(l1.content.includes('不要自己用') && l1.content.includes('派生 L2'), 'piline-l1 forbids the L1 from deriving L2 itself');
    assert.ok(l1.content.includes('结束回合'), 'piline-l1 states turn-end is fine');
    /* 2026-12-22 T018–T020：L1 做完开始节点后巡检任务，把 L2 已发出的提问原样再问一遍，人收到两张同内容的询问卡。
       协议 Skill 与 L1 启动提示词两处都要写明「别重复发、别巡检」。 */
    assert.ok(l1.content.includes('别的环节已向人发出的提问不要重复发') && l1.content.includes('不要用 piline_ask_user 把这些题'), 'piline-l1 forbids re-asking questions another node already sent');
    assert.ok(l1.content.includes('不要再 piline_task_get 巡检任务'), 'piline-l1 tells the L1 to stop polling after node_complete');
    assert.ok(l1.content.includes('收到里程碑复核请求须当轮处理'), 'piline-l1 tells the L1 to answer milestone reviews in the same turn');
    {
      const lines = l1ProtocolLines().join('\n');
      assert.ok(lines.includes('别的环节已向人发出的提问') && lines.includes('不要重复发'), 'L1 start prompt carries the no-duplicate-ask rule');
  assert.ok(lines.includes('不要再用 piline_task_get 巡检任务状态'), 'L1 start prompt forbids polling after completing a node');
  assert.ok(lines.includes('收到 L2 的里程碑复核') && lines.includes('须当轮处理'), 'L1 start prompt carries the milestone-review duty');
    }
    const node = registered.find(d => d.name === 'piline-node');
    assert.ok(node.content.includes('piline_consult') && node.content.includes('piline_artifact_put'));
    /* 2026-12-08：新增 piline-lifecycle（开始/结束节点专用，真机 T010 暴露缺失）。 */
    assert.deepEqual(PILINE_SKILLS.map(x => x.name).sort(), ['piline', 'piline-l1', 'piline-lifecycle', 'piline-node']);
  } finally { try { svc.close(); } catch {} }
});

test('R4-B (D10=B flattened): /piline-run command - dry-run failures with reasons, successful start', async () => {
  const commands = new Map();
  const { ctx, root } = make({ skills: { register: () => () => {} }, commands: { register: def => { commands.set(def.name, def); return () => {}; } } });
  const svc = newTestService(ctx, {});
  registerAutomation(ctx, svc);
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  const agent = { id: 'main-1' };
  const call = (name, rawInput) => commands.get(name).handler({ agent, rawInput, signal: undefined });
  try {
    assert.ok(commands.has('piline-run') && commands.has('piline-tasks') && commands.has('piline-workflows')
      && commands.has('piline-pause') && commands.has('piline-resume') && commands.has('piline-stop'),
      'six flattened commands registered');
    assert.ok(!commands.has('piline'), 'no bare /piline command');

    // unknown workflow -> error listing the reason
    const badGraph = await call('piline-run', '不存在的流程 做点事');
    assert.equal(badGraph.kind, 'error');
    assert.ok(badGraph.text.includes('不存在或没有已发布版本'));

    // missing need -> usage error
    const badNeed = await call('piline-run', '某流程   ');
    assert.equal(badNeed.kind, 'error');
    assert.ok(badNeed.text.includes('用法'), 'missing need surfaces usage');

    // publish a graph, then run -> task created
    const graph = publishGraph(svc, '命令流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }]);
    const ok = await call('piline-run', '命令流 上线登录失败锁定');
    assert.equal(ok.kind, 'success', ok.text);
    const taskId = /taskId=([\w-]+)/.exec(ok.text) ? /taskId=([\w-]+)/.exec(ok.text)[1] : null;
    assert.ok(taskId, 'taskId returned');
    const t = svc.db.prepare('SELECT title,description,display_id FROM tasks WHERE id=?').get(taskId);
    assert.equal(t.title, '上线登录失败锁定');
    assert.equal(t.description, '上线登录失败锁定');
    assert.ok(t.display_id, 'display id minted');

    // missing L1 agent: soft-delete it and expect the reason
    svc.db.prepare("UPDATE agents SET deleted_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=(SELECT default_l1_agent_id FROM graph_versions WHERE graph_id=?)").run(graph.id);
    const badL1 = await call('piline-run', '命令流 再来一单');
    assert.equal(badL1.kind, 'error');
    assert.ok(badL1.text.includes('L1 Agent 缺失'), badL1.text);
  } finally { close(svc, root); }
});

test('R4-C1: bindL2 resolves a spawn-tool NAME handle through subagents.resolveName', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime({
    resolveName: async (agent, name) => (name === 'aud-x/dev-x' ? 'dev-live' : null),
    namesOf: () => ({ children: ['aud-x/dev-x'] }),
  })));
  try {
    const graph = publishGraph(svc, '句柄解析流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n2', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: 'test_dev', prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: '句柄解析', description: '句柄解析正文' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    const n2 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n2'").get(run.taskId);
    // the handle is NOT a known session id: resolution must kick in
    const bind = await svc.bindL2(run.l1SessionId, { childSessionId: 'aud-x/dev-x', nodeId: n2.id, agentId: 'test_dev' }, { id: run.l1SessionId });
    const inst = svc.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND agent_id='test_dev'").get(run.taskId);
    assert.equal(inst.session_id, 'dev-live', 'resolved session bound to the instance');
    assert.equal(svc.roleOf('dev-live').agentInstanceId !== null, true);
    void bind;
  } finally { close(svc, root); }
});

test('R4-C2: Agent-facing returns are task-scoped (no other tasks, no graphs)', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const g1 = publishGraph(svc, '范围流甲', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }]);
    // a second task that must NOT leak into scoped returns
    publishGraph(svc, '范围流乙', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: g1.id, title: '范围任务', description: '范围任务正文' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    const n1 = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key='n1'").get(run.taskId);
    const claim = svc.claimNode(run.l1SessionId, { nodeId: n1.id });
    assert.equal(claim.node.status, 'running');
    const scoped = svc.scopedState(run.taskId);
    assert.equal(scoped.graphs, undefined, 'no graphs in scoped return');
    assert.equal(scoped.agentTree, undefined);
    assert.equal(scoped.tasks.length, 1);
    assert.equal(scoped.tasks[0].id, run.taskId);
    const done = svc.completeNode(run.l1SessionId, { nodeId: n1.id, evidence: 'done' });
    assert.equal(done.state.tasks.length, 1);
    assert.equal(done.state.tasks[0].id, run.taskId);
    assert.equal(done.state.graphs, undefined);
  } finally { close(svc, root); }
});

test('R4-C4: derived prompts carry the artifact-registration and end-of-turn conventions', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  try {
    const graph = publishGraph(svc, '提示词约定流', [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ], [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }]);
    const run = await svc.runTask({ graphId: graph.id, title: '提示词约定', description: '提示词约定正文' }, { id: 'main-1' });
    /* 2026-12-08：开始节点由任务负责人执行，先完成 S 再进入业务节点。 */
    passStartNode(svc, run.l1SessionId, run.taskId);
    svc.onSubagentStart({ id: 'c1', parentSessionId: run.l1SessionId });
    const bind = await svc.bindL2(run.l1SessionId, { childSessionId: 'c1', nodeId: svc.db.prepare("SELECT id FROM nodes WHERE task_id=? AND template_node_key='n1'").get(run.taskId).id, agentId: 'test_lead' });
    assert.ok(bind.l2Prompt.includes('piline_artifact_put'), 'L2 prompt requires artifact registration');
    const l1Prompt = svc.db.prepare("SELECT prompt_snapshot FROM node_runs ORDER BY created_at DESC LIMIT 1").get()?.prompt_snapshot || '';
    void l1Prompt;
    const lines = l1ProtocolLines().join('\n');
    assert.ok(lines.includes('正常结束回合'), 'L1 protocol states end-of-turn is fine');
    assert.ok(lines.includes('唤醒'), 'L1 protocol states the engine wakes it');
  } finally { close(svc, root); }
});
