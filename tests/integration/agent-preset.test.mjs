/* L1/L2 使用的 DSH preset 可配置、插件不内置任何具体 id（lib/host/domain/agent-preset.ts）：
   ① 未配置（无全局设置、无环境变量）→ L1 create 与 L2 startActivation 都不带 agentPreset，沿用宿主默认；
   ② 配置后（显式入参 > 全局设置 agent_preset > 环境变量 PILINE_AGENT_PRESET）→ L1 create 与 L2 startActivation 收到同一个值；
   ③ 外部 provider 明确 capabilities.agentPreset === false 时 L2 不传（避免被拒）；
   ④ 直接对话不在此列，已有 agent-chat 测试锁定它只传 workspaceId。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_DEV, TEST_LEAD, withTopLevelSessions } from '../fixtures/seed-fixture.mjs';
import { passStartNode } from '../fixtures/lifecycle.mjs';
import { sweepSpawnL2 } from '../../lib/host/domain/l2-spawn.js';
import { resolveAgentPreset, AGENT_PRESET_SETTING_KEY } from '../../lib/host/domain/agent-preset.js';

const SESSION = 'main-1';
const PRESET = 'my-team-preset';
const withEnv = async (value, fn) => { const prev = process.env.PILINE_AGENT_PRESET; if (value === undefined) delete process.env.PILINE_AGENT_PRESET; else process.env.PILINE_AGENT_PRESET = value; try { return await fn(); } finally { if (prev === undefined) delete process.env.PILINE_AGENT_PRESET; else process.env.PILINE_AGENT_PRESET = prev; } };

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

test('解析顺序：显式入参 > 全局设置 agent_preset > 环境变量 PILINE_AGENT_PRESET > 空', () => {
  assert.equal(resolveAgentPreset(null), '', 'nothing configured → empty (host default)');
  process.env.PILINE_AGENT_PRESET = 'from-env';
  try {
    assert.equal(resolveAgentPreset(null), 'from-env', 'env fallback');
    const globalDb = { prepare: () => ({ get: key => (key === AGENT_PRESET_SETTING_KEY ? { value: ' from-setting ' } : undefined) }) };
    assert.equal(resolveAgentPreset({ globalDb }), 'from-setting', 'global setting beats env');
    assert.equal(resolveAgentPreset({ globalDb }, ' explicit '), 'explicit', 'explicit argument beats both');
    assert.equal(resolveAgentPreset({ globalDb: null }), 'from-env');
  } finally { delete process.env.PILINE_AGENT_PRESET; }
});

test('未配置：L1 create 与 L2 startActivation 都不带 agentPreset（不写死 preset，沿用宿主默认）', async () => withEnv(undefined, async () => {
  const { root, ctx } = setup();
  const svc = newTestService(ctx, {});
  const fake = fakeRuntime({ agentOptions: true });
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, 'preset 未配置');
    const run = await svc.runTask({ graphId: g.id, title: '未配置', description: '沿用宿主默认' }, { id: SESSION });
    assert.equal(fake.calls.sessions.create.length, 1);
    assert.equal(Object.prototype.hasOwnProperty.call(fake.calls.sessions.create[0], 'agentPreset'), false, 'L1 create 不带 agentPreset');
    passStartNode(svc, run.l1SessionId, run.taskId);
    assert.equal(await sweepSpawnL2(svc), 1, 'L2 spawned');
    const l2 = fake.calls.activations.find(s => s.parent);
    assert.equal(Object.prototype.hasOwnProperty.call(l2, 'agentPreset'), false, 'L2 startActivation 不带 agentPreset');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
}));

test('配置生效：L1 create 与引擎代派 L2 的 startActivation 收到同一个 agentPreset（环境变量；默认 spawn 未声明能力也传）', async () => withEnv(PRESET, async () => {
  const { root, ctx } = setup();
  const svc = newTestService(ctx, {});
  const fake = fakeRuntime({ agentOptions: true });
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, 'preset 流');
    const run = await svc.runTask({ graphId: g.id, title: '预设统一', description: '验证 L1/L2 都用 geeson-coding' }, { id: SESSION });

    assert.equal(fake.calls.sessions.create.length, 1);
    assert.equal(fake.calls.sessions.create[0].agentPreset, PRESET, 'L1 顶层会话 create 带配置的 agentPreset');
    assert.equal(fake.calls.sessions.create[0].workspaceId, 'ws-1', 'workspaceId 仍在（不混 cwd）');

    passStartNode(svc, run.l1SessionId, run.taskId);
    assert.equal(await sweepSpawnL2(svc), 1, 'L2 spawned');
    const l2Activations = fake.calls.activations.filter(s => s.parent);
    assert.equal(l2Activations.length, 1);
    assert.equal(l2Activations[0].provider, 'spawn');
    assert.equal(l2Activations[0].agentPreset, PRESET, 'L2 startActivation 带同一个 agentPreset');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
}));

test('全局设置 agent_preset 同样生效并优先于环境变量', async () => withEnv('from-env-ignored', async () => {
  const { root, ctx } = setup();
  const svc = newTestService(ctx, {});
  svc.ensureGlobalDb(); svc.global.prepare('INSERT OR REPLACE INTO global_settings (key,value,updated_at) VALUES (?,?,?)').run(AGENT_PRESET_SETTING_KEY, PRESET, Date.now());
  const fake = fakeRuntime({ agentOptions: true });
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, 'preset 全局设置');
    await svc.runTask({ graphId: g.id, title: '全局设置', description: '设置优先' }, { id: SESSION });
    assert.equal(fake.calls.sessions.create[0].agentPreset, PRESET, 'L1 取全局设置');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
}));

test('provider 明确 capabilities.agentPreset === false 时 L2 不传 agentPreset（避免被拒）；L1 create 不受影响', async () => withEnv(PRESET, async () => {
  const { root, ctx } = setup();
  const svc = newTestService(ctx, {});
  const fake = fakeRuntime({ agentOptions: true, agentPreset: false });
  svc.attachRuntime(withTopLevelSessions(fake));
  try {
    const g = await publishDevFlow(svc, 'preset 不支持流');
    const run = await svc.runTask({ graphId: g.id, title: '不支持则不传', description: '外部 provider 明确拒绝 agentPreset' }, { id: SESSION });
    assert.equal(fake.calls.sessions.create[0].agentPreset, PRESET, 'L1 sessionController 仍带配置的 preset');
    passStartNode(svc, run.l1SessionId, run.taskId);
    assert.equal(await sweepSpawnL2(svc), 1);
    const l2 = fake.calls.activations.find(s => s.parent);
    assert.ok(l2, 'L2 activation exists');
    assert.equal(Object.prototype.hasOwnProperty.call(l2, 'agentPreset'), false, 'explicitly unsupported provider must not receive agentPreset');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
}));
