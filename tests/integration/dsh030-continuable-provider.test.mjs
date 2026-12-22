// DSH 0.3.0-alpha.1 SubagentProvider.continuable=true compatibility:
// 1. Recognizes continuable: true (without legacy prepareContinuable) and ignores
//    inheritsParentContext: true providers such as `fork` when picking spawn provider.
// 2. Keeps backward compatibility with legacy prepareContinuable providers.
// 3. Re-running piline_run on a taskId that previously hit l1Pending seamlessly spawns L1
//    and dispatches the ready start node.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registerAutomation } from '../../lib/host/transport/tools.js';
import { resolveContinuableProvider, isContinuableProvider, isContinuableSpawnProvider } from '../../lib/host/domain/node-advance.js';
import { newTestService, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-dsh030-'));
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] },
    skills: { list: async () => [{ name: 'piline-lifecycle', source: 'user-agents' }] },
  };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

async function publishMinimalGraph(svc) {
  const created = svc.action({ type: 'graph.create', payload: { name: 'DSH030 Flow' } });
  const g = created.graphs.find(x => x.name === 'DSH030 Flow');
  const agents = svc.state().agents.filter(a => a.kind === 'agent');
  const l1 = agents[0];
  svc.action({
    type: 'graph.save',
    payload: {
      versionId: g.versionId,
      defaultL1AgentId: l1.id,
      sessions: [{ key: 'l1', name: `L1 ${l1.name}`, kind: 'l1_owner', agentId: null, model: 'opencode-go/deepseek-v4.1-flash' }],
      nodes: [
        { key: 'start', name: 'Start', kind: 'agent', nodeRole: 'start', assigneeKind: 'l1_owner', sessionKey: 'l1', x: 0, y: 0 },
        { key: 'work', name: 'Work', kind: 'agent', nodeRole: 'normal', assigneeKind: 'l1_owner', sessionKey: 'l1', prompt: '执行工作', x: 120, y: 0 },
        { key: 'end', name: 'End', kind: 'agent', nodeRole: 'end', assigneeKind: 'l1_owner', sessionKey: 'l1', x: 240, y: 0 },
      ],
      edges: [
        { fromKey: 'start', toKey: 'work', kind: 'flow' },
        { fromKey: 'work', toKey: 'end', kind: 'flow' },
      ],
    },
  });
  await svc.action({ type: 'graph.publish', payload: { versionId: g.versionId } });
  return svc.state().graphs.find(x => x.id === g.id);
}

test('DSH 0.3.0-alpha.1: continuable=true spawn provider is selected, fork (inheritsParentContext=true) is ignored', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx);
  try {
    const handlers = new Map();
    const activations = [];
    const spawnProvider = { name: 'spawn', continuable: true, inheritsParentContext: false, capabilities: { agentOptions: true, agentPreset: true, outputSchema: true, depthLimit: true } };
    const forkProvider = { name: 'fork', continuable: true, inheritsParentContext: true, capabilities: { agentOptions: true, agentPreset: false, outputSchema: true, depthLimit: true } };
    const providers = new Map([['spawn', spawnProvider], ['fork', forkProvider]]);
    const subagents = {
      getProvider: name => providers.get(name),
      startActivation: async spec => {
        activations.push(spec);
        return { childId: `l1-child-${activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async () => 'msg-1',
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    };
    const regCtx = {
      subagents,
      agents: { get: id => (id === 'main-1' ? { id } : undefined) },
      on: (ev, fn) => { handlers.set(ev, fn); return () => handlers.delete(ev); },
      get: k => (k === 'subagents' ? subagents : undefined),
    };
    registerAutomation(regCtx, svc);

    // Simulate DSH 0.3.0-alpha.1 registration order: spawn registered, then fork registered after it.
    handlers.get('subagent/provider-added')(spawnProvider);
    handlers.get('subagent/provider-added')(forkProvider);
    assert.equal(svc.runtime.continuableProvider, 'spawn', 'fork must not overwrite spawn on subagent/provider-added');
    assert.equal(isContinuableProvider(spawnProvider), true);
    assert.equal(isContinuableSpawnProvider(spawnProvider), true);
    assert.equal(isContinuableProvider(forkProvider), true);
    assert.equal(isContinuableSpawnProvider(forkProvider), false);

    // Even if runtime.continuableProvider was somehow pointed to fork, resolveContinuableProvider prefers spawn.
    svc.runtime.continuableProvider = 'fork';
    assert.equal(resolveContinuableProvider(svc.runtime), 'spawn');

    /* v0.4.0：L1 是顶层会话，不再经 subagent 派生。regCtx 没有 sessionController，所以这里如实降级；
       provider 选择逻辑（spawn 优先、忽略 fork）仍由上面的 resolveContinuableProvider 断言覆盖，供 L2 派生使用。 */
    const g = await publishMinimalGraph(svc);
    const res = await svc.runTask({ graphId: g.id, title: 'v0.4', description: '0.4 版本的处理' }, { id: 'main-1' });
    assert.equal(res.l1Pending, true, 'no sessionController -> honest pending');
    assert.match(res.reason, /sessionController/);
    assert.equal(activations.length, 0, 'L1 is never derived through a subagent provider');
  } finally { close(svc, root); }
});

test('Backward compatibility: legacy DSH 0.2.x prepareContinuable provider still resolves', () => {
  const runtime = {
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, prepareContinuable: async () => ({}) } : undefined),
    },
    continuableProvider: undefined,
  };
  assert.equal(resolveContinuableProvider(runtime), 'spawn');
  assert.equal(runtime.continuableProvider, 'spawn');
});

test('Recovery: re-running piline_run(taskId) after l1Pending spawns L1 and dispatches start node once', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx);
  try {
    const g = await publishMinimalGraph(svc);
    const createdState = svc.action({ type: 'task.create', payload: { graphId: g.id, title: 'v0.4', description: '0.4 版本的处理' } });
    const taskId = createdState.tasks[0].id;

    // Step 1: Simulate missing continuable provider -> l1Pending: true
    svc.attachRuntime(withTopLevelSessions({
      subagents: {
        getProvider: () => undefined,
        startActivation: async () => { throw new Error('should not be called'); },
      },
      agents: { get: id => (id === 'main-1' ? { id } : undefined) },
    }));
    const first = await svc.runTask({ taskId, title: 'v0.4', description: '0.4 版本的处理' }, { id: 'main-1' });
    assert.equal(first.l1Pending, true);
    assert.equal(first.l1SessionId, null);

    // Step 2: Provider now reports continuable: true -> re-run with same taskId succeeds seamlessly
    const activations = [];
    svc.attachRuntime(withTopLevelSessions({
      subagents: {
        getProvider: name => (name === 'spawn' ? { name, continuable: true, inheritsParentContext: false, capabilities: { agentOptions: true } } : undefined),
        startActivation: async spec => {
          activations.push(spec);
          return { childId: 'l1-recovered', name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
        },
        sendMessage: async () => 'msg-1',
        rootOf: () => ({ id: 'main-1' }),
        listDescendants: async () => [],
      },
      agents: { get: id => (id === 'main-1' ? { id } : undefined) },
    }));
    const second = await svc.runTask({ taskId, title: 'v0.4', description: '0.4 版本的处理' }, { id: 'main-1' });
    assert.equal(second.l1Pending, false);
    assert.equal(second.l1SessionId, 'l1-recovered');
    assert.equal(activations.length, 1);

    const db = svc.ctxOf().db;
    const dispatches = db.prepare('SELECT target_role, target_session_id, type FROM dispatches WHERE task_id=?').all(taskId);
    assert.equal(dispatches.length, 1);
    assert.equal(dispatches[0].target_role, 'L1');
    assert.equal(dispatches[0].target_session_id, 'l1-recovered');
    assert.equal(dispatches[0].type, 'node.ready');
  } finally { close(svc, root); }
});
