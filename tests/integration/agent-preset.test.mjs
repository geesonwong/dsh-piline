/* L1/L2 统一 DSH preset（id 固定 geeson-coding；显示名另由宿主改）：
   ① L1 顶层会话的 sessionController.create 必须收到 agentPreset；
   ② 引擎代派 L2 的 startActivation 必须收到同一个 agentPreset（默认 spawn provider，未声明 capabilities 也传）；
   ③ 外部 provider 明确 capabilities.agentPreset === false 时不传（避免被拒）；
   ④ 直接对话不在此列，已有 agent-chat 测试锁定它只传 workspaceId。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_DEV, TEST_LEAD, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { sweepSpawnL2 } from '../../lib/host/domain/l2-spawn.js';
import { PILINE_AGENT_PRESET } from '../../lib/host/domain/task-layout.js';

const SESSION = 'main-1';
const PRESET = 'geeson-coding';

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'piline-agent-preset-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  return { root, ctx };
}

function fakeRuntime(capabilities = { agentOptions: true }) {
  const calls = { activations: [], messages: [] };
  const fake = {
    calls,
    subagents: {
      getProvider: name => (name === 'spawn' ? { name, capabilities, prepareContinuable: async () => ({}) } : undefined),
      startActivation: async spec => {
        calls.activations.push(spec);
        return { childId: `child-${calls.activations.length}`, name: spec.name, result: Promise.resolve({ output: [], stopReason: 'completed' }), dispose: async () => {} };
      },
      sendMessage: async (sender, targetId, content) => { calls.messages.push({ sender: sender?.id, targetId, text: content?.[0]?.text || '' }); return `m-${calls.messages.length}`; },
      rootOf: () => ({ id: 'main-1' }),
      listDescendants: async () => [],
    },
    agents: { get: id => (id === 'main-1' || String(id).startsWith('child-') || String(id).startsWith('l1-') ? { id } : undefined) },
  };
  return fake;
}

async function publishDevFlow(svc, name) {
  const created = svc.action({ type: 'graph.create', payload: { name } });
  const g = created.graphs.find(x => x.name === name);
  svc.action({ type: 'graph.save', payload: {
    versionId: g.versionId, defaultL1AgentId: TEST_LEAD,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'work', name: '实现', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: '实现并自测' },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'work' }, { fromKey: 'work', toKey: 'end' }],
  } });
  await svc.action({ type: 'graph.publish', payload: { versionId: g.versionId } });
  return svc.state().graphs.find(x => x.id === g.id);
}

test('L1 create 与引擎代派 L2 的 startActivation 都收到 agentPreset=geeson-coding（默认 spawn 未声明能力也传）', async () => {
  const { root, ctx } = setup();
  const svc = newTestService(ctx, {});
  const fake = fakeRuntime({ agentOptions: true });
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    assert.equal(PILINE_AGENT_PRESET, PRESET, 'single shared preset id');
    const g = await publishDevFlow(svc, 'preset 流');
    const run = await svc.runTask({ graphId: g.id, title: '预设统一', description: '验证 L1/L2 都用 geeson-coding' }, { id: SESSION });

    assert.equal(fake.calls.sessions.create.length, 1);
    assert.equal(fake.calls.sessions.create[0].agentPreset, PRESET, 'L1 顶层会话 create 带 agentPreset');
    assert.equal(fake.calls.sessions.create[0].workspaceId, 'ws-1', 'workspaceId 仍在（不混 cwd）');

    passStartNode(svc, run.l1SessionId, run.taskId);
    assert.equal(await sweepSpawnL2(svc), 1, 'L2 spawned');
    const l2Activations = fake.calls.activations.filter(s => s.parent);
    assert.equal(l2Activations.length, 1);
    assert.equal(l2Activations[0].provider, 'spawn');
    assert.equal(l2Activations[0].agentPreset, PRESET, 'L2 startActivation 带同一个 agentPreset');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('provider 明确 capabilities.agentPreset === false 时 L2 不传 agentPreset（避免被拒）；L1 create 不受影响', async () => {
  const { root, ctx } = setup();
  const svc = newTestService(ctx, {});
  const fake = fakeRuntime({ agentOptions: true, agentPreset: false });
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, 'preset 不支持流');
    const run = await svc.runTask({ graphId: g.id, title: '不支持则不传', description: '外部 provider 明确拒绝 agentPreset' }, { id: SESSION });
    assert.equal(fake.calls.sessions.create[0].agentPreset, PRESET, 'L1 sessionController 仍统一带 preset');
    passStartNode(svc, run.l1SessionId, run.taskId);
    assert.equal(await sweepSpawnL2(svc), 1);
    const l2 = fake.calls.activations.find(s => s.parent);
    assert.ok(l2, 'L2 activation exists');
    assert.equal(Object.prototype.hasOwnProperty.call(l2, 'agentPreset'), false, 'explicitly unsupported provider must not receive agentPreset');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});
