// D10=B 拍平命令回归：六个顶层 piline-* 命令、无裸 /piline、Skill 人可加载、
// pause/resume/stop 的任务解析与二次确认窗口。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { registerAutomation } from '../../lib/host/tools.js';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-r7-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
    skills: { register: () => () => {} },
    commands: { register: () => () => {} },
  };
  return { root, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function fakeRuntime() {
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
    },
    agents: { get: id => (id === 'main-1' ? { id } : undefined) },
  };
}

function publishGraph(svc, name) {
  const created = svc.action({ type: 'graph.create', payload: { name } });
  const graph = created.graphs.find(g => g.name === name);
  svc.action({ type: 'graph.save', payload: { versionId: graph.versionId, nodes: [
    { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
    { key: 'n1', name: '定义', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: 'p' },
    { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
  ], edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }] } });
  svc.action({ type: 'graph.publish', payload: { versionId: graph.versionId } });
  return svc.state().graphs.find(g => g.id === graph.id);
}

test('D10=B: six flattened commands registered, no bare /piline, skills user-invocable', () => {
  const commands = new Map();
  const skills = [];
  const { root, ctx } = make();
  ctx.commands = { register: def => { commands.set(def.name, def); return () => {}; } };
  ctx.skills = { register: def => { skills.push(def); return () => {}; } };
  const svc = newTestService(ctx, {});
  registerAutomation(ctx, svc);
  try {
    for (const n of ['piline-run', 'piline-tasks', 'piline-workflows', 'piline-pause', 'piline-resume', 'piline-stop']) {
      assert.ok(commands.has(n), `${n} registered`);
      assert.ok(commands.get(n).description.length > 5, `${n} has a description`);
    }
    assert.ok(!commands.has('piline'), 'no bare /piline command (D10=B)');
    for (const def of skills) assert.equal(def.invocation.userInvocable, true, `${def.name} user-invocable`);
    /* 2026-12-08：piline-lifecycle 加入目录，共 4 个协议 Skill。
     * 2026-12-11（Geeson 定发布范围＝插件＋一条中性示例）：环节 Skill 不随插件发布，
     * 插件只注册自己的协议 Skill，目录里不能再多出别的。 */
    assert.equal(skills.length, 4);
  } finally { close(svc, root); }
});

test('piline-workflows: lists published graphs with version numbers', async () => {
  const commands = new Map();
  const { root, ctx } = make();
  ctx.commands = { register: def => { commands.set(def.name, def); return () => {}; } };
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  registerAutomation(ctx, svc);
  const graph = publishGraph(svc, '清点工作流');
  try {
    const r = await commands.get('piline-workflows').handler({ agent: { id: 'main-1' }, rawInput: '', signal: undefined });
    assert.equal(r.kind, 'success');
    assert.ok(r.text.includes('清点工作流') && r.text.includes('v1'), r.text);
  } finally { close(svc, root); }
});

test('piline-pause/resume: resolve by display_id; unknown ref lists running tasks', async () => {
  const commands = new Map();
  const { root, ctx } = make();
  ctx.commands = { register: def => { commands.set(def.name, def); return () => {}; } };
  const svc = newTestService(ctx, {});
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  registerAutomation(ctx, svc);
  const graph = publishGraph(svc, '暂停恢复流');
  const run = await svc.runTask({ graphId: graph.id, title: '暂停任务', description: '正文' }, { id: 'main-1' });
  const displayId = svc.db.prepare('SELECT display_id FROM tasks WHERE id=?').get(run.taskId).display_id;
  const agent = { id: 'main-1' };
  const call = (name, rawInput) => commands.get(name).handler({ agent, rawInput, signal: undefined });
  try {
    const unknown = await call('piline-pause', 'T99');
    assert.equal(unknown.kind, 'error');
    assert.ok(unknown.text.includes('未找到任务') && unknown.text.includes(displayId), 'lists running tasks to pick from');

    const paused = await call('piline-pause', displayId);
    assert.equal(paused.kind, 'success');
    assert.equal(svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run.taskId).status, 'blocked');
    assert.equal(svc.db.prepare('SELECT status_reason FROM tasks WHERE id=?').get(run.taskId).status_reason, 'paused');

    const resumed = await call('piline-resume', displayId);
    assert.equal(resumed.kind, 'success');
    assert.equal(svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run.taskId).status, 'running');

    // full task id works too
    const paused2 = await call('piline-pause', run.taskId);
    assert.equal(paused2.kind, 'success');
    assert.equal(svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(run.taskId).status, 'blocked');
  } finally { close(svc, root); }
});

test('piline-stop: first call only confirms with running-agent count; second within 60s terminates; stale window re-asks', async () => {
  const commands = new Map();
  const { root, ctx } = make();
  ctx.commands = { register: def => { commands.set(def.name, def); return () => {}; } };
  const svc = newTestService(ctx, {});
  registerAutomation(ctx, svc);
  svc.attachRuntime(withTopLevelSessions(fakeRuntime()));
  const graph = publishGraph(svc, '终止确认流');
  const run = await svc.runTask({ graphId: graph.id, title: '终止任务', description: '正文' }, { id: 'main-1' });
  const displayId = svc.db.prepare('SELECT display_id FROM tasks WHERE id=?').get(run.taskId).display_id;
  const agent = { id: 'main-1' };
  const call = (name, rawInput) => commands.get(name).handler({ agent, rawInput, signal: undefined });
  const statusOf = taskId => svc.db.prepare('SELECT status FROM tasks WHERE id=?').get(taskId).status;
  try {
    // wireTaskSession wires the L1 session onto its instance so the count is 1.
    const l1i = svc.db.prepare("SELECT * FROM agent_instances WHERE task_id=? AND kind='L1'").get(run.taskId);
    svc.db.prepare("UPDATE agent_instances SET session_id=? WHERE id=?").run(run.l1SessionId, l1i.id);
      assert.equal(svc.runningAgentCount(run.taskId), 1, 'the L1 is live');

    const first = await call('piline-stop', displayId);
    assert.equal(first.kind, 'success');
    assert.ok(first.text.includes('再次执行') && first.text.includes('1 个运行中的 Agent'), first.text);
    assert.equal(statusOf(run.taskId), 'running', 'first call does NOT terminate');

    const second = await call('piline-stop', displayId);
    assert.equal(second.kind, 'success');
    assert.ok(second.text.includes('已终止'));
    assert.equal(statusOf(run.taskId), 'terminated');

    // fresh task: stale window (simulated >60s) re-asks instead of terminating
    const run2 = await svc.runTask({ graphId: graph.id, title: '过期确认', description: '正文' }, { id: 'main-1' });
    const display2 = svc.db.prepare('SELECT display_id FROM tasks WHERE id=?').get(run2.taskId).display_id;
    await call('piline-stop', display2);
    const entry = svc.stopConfirmAt.get(run2.taskId);
    svc.stopConfirmAt.set(run2.taskId, entry - 61000);
    const stale = await call('piline-stop', display2);
    assert.ok(stale.text.includes('再次执行'), 'stale window re-asks');
    assert.equal(statusOf(run2.taskId), 'running', 'stale window did not terminate');
    assert.ok(svc.stopConfirmAt.get(run2.taskId) > Date.now() - 5000, 'window re-armed');
  } finally { close(svc, root); }
});
