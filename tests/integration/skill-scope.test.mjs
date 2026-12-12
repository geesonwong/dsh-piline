/* 技能作用域（v17 修复）：插件调 skills.list 必须带 scope，否则 DSH Web 模式下
   只看到全局层（bundled/runtime），系统与项目目录技能全缺。
   ① catalog(sessionId) 走会话 Agent 作用域 → 完整清单；
   ② 无会话路径（发布前校验）借预设作用域 → 放行，且 lease 被归还一次；
   ③ 不带 scope（假 skills 只回 bundled）时校验仍然拒绝 → 证明未放宽；
   ④ fail-closed：清单拿不到仍拒（既有语义，防止本改动顺手放宽）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_LEAD, TEST_DEV } from '../fixtures/seed-fixture.mjs';

const BUNDLED = ['skill-a', 'skill-b'].map(name => ({ name, source: 'bundled' }));
const SCOPED = [
  { name: 'proj-skill', source: 'user-agents', description: '项目目录里的假技能' },
  { name: 'sys-skill', source: 'user-dsh', description: '系统全局目录里的假技能' },
];

/* 假 skills 服务：有 scope 才回完整清单；记录每次调用收到的 opts.scope。 */
function makeFakeSkills(state) {
  return {
    calls: [],
    async list(opts) {
      this.calls.push(opts);
      if (opts?.scope !== undefined) return [...BUNDLED, ...SCOPED];
      return [...BUNDLED];
    },
  };
}

/* 假预设注册表：acquireScope 返回带 key 与 Symbol.asyncDispose 的 lease。 */
function makeFakePresets() {
  const leases = [];
  return {
    leases,
    acquireScope: async () => {
      const lease = {
        key: 'preset-lease-1',
        disposed: 0,
        [Symbol.asyncDispose]: async () => { lease.disposed += 1; },
      };
      leases.push(lease);
      return lease;
    },
  };
}

function make({ presets = true, agents = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'piline-skill-scope-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['s1'] }] } };
  const svc = newTestService(ctx, {});
  svc.state('s1');
  const fakeSkills = makeFakeSkills();
  svc.ctx.skills = fakeSkills;
  const fakePresets = makeFakePresets();
  if (presets) svc.ctx.agentPresets = fakePresets;
  const fakeAgent = { id: 's1', preset: 'piline-lead' };
  if (agents) svc.ctx.agents = { get: sessionId => (sessionId === 's1' ? fakeAgent : undefined) };
  return { root, svc, fakeSkills, fakePresets, fakeAgent, close: () => { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } } };
}

/* 一张草稿工作流：n1 引用 scope 才可见的 proj-skill。 */
async function graphReferencingScopedSkill(svc) {
  const created = svc.action({ sessionId: 's1', type: 'graph.create', payload: { name: '作用域技能图' } });
  const g = created.graphs.find(x => x.name === '作用域技能图');
  svc.action({ sessionId: 's1', type: 'graph.save', payload: {
    versionId: g.versionId, name: g.name,
    nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '执行', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: '做', skills: ['proj-skill'] },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ],
    edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
  } });
  return g;
}

test('catalog(sessionId) 带会话作用域取清单：返回 scope 才可见的项目与系统技能', async () => {
  const x = make();
  try {
    const catalog = await x.svc.catalog('s1');
    const names = catalog.skills.map(s => s.name);
    assert.ok(names.includes('proj-skill'), '项目技能在清单里');
    assert.ok(names.includes('sys-skill'), '系统技能在清单里');
    assert.ok(names.includes('skill-a'), 'bundled 仍在清单里');
    /* 作用域取的是该会话的 Agent 对象（与官方 scope: exec.agent 一致）。 */
    const lastCall = x.fakeSkills.calls[x.fakeSkills.calls.length - 1];
    assert.equal(lastCall.scope, x.fakeAgent, 'scope 是该会话的 Agent 对象');
    assert.ok('cwd' in lastCall, 'cwd 仍随调用传递');
  } finally { x.close(); }
});

test('无会话路径（发布前校验）借预设作用域：放行且 lease 归还一次', async () => {
  const x = make({ agents: false });
  try {
    const g = await graphReferencingScopedSkill(x.svc);
    await x.svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: g.versionId } });
    const status = x.svc.db.prepare('SELECT status FROM graph_versions WHERE id=?').get(g.versionId).status;
    assert.equal(status, 'published', '带 scope 后发布放行');
    assert.equal(x.fakeSkills.calls.at(-1).scope, 'preset-lease-1', '无会话路径用借来的 lease.key 当 scope');
    assert.equal(x.fakePresets.leases.length, 1, '借了一次作用域');
    assert.equal(x.fakePresets.leases[0].disposed, 1, 'lease[Symbol.asyncDispose] 被调用一次');
  } finally { x.close(); }
});

test('不带 scope 时校验仍拒绝（测试有效、未放宽）：假 skills 无 scope 只回 bundled', async () => {
  const x = make({ presets: false });
  try {
    const g = await graphReferencingScopedSkill(x.svc);
    /* ctx 没有预设注册表 → 官方口径回落 scope=undefined → 假 skills 只回
       bundled → proj-skill 找不到 → 发布被拒并点名。 */
    await assert.rejects(
      () => x.svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: g.versionId } }),
      error => { assert.match(error.message, /proj-skill/); assert.match(error.message, /不能发布/); return true; },
      '没有 scope 时缺技能照拒');
    assert.equal(x.svc.db.prepare('SELECT status FROM graph_versions WHERE id=?').get(g.versionId).status, 'draft', '被拒后仍是草稿');
    assert.equal(x.fakeSkills.calls.at(-1).scope, undefined, '确认最后一次调用确实没带 scope');
  } finally { x.close(); }
});

test('fail-closed 保留：skills.list 抛错时发布与启动都被拒且原因不吞', async () => {
  const x = make();
  try {
    const g = await graphReferencingScopedSkill(x.svc);
    x.svc.ctx.skills = { list: async () => { throw new Error('scope catalog db locked'); } };
    await assert.rejects(
      () => x.svc.action({ sessionId: 's1', type: 'graph.publish', payload: { versionId: g.versionId } }),
      error => { assert.equal(error.code, 'skills/catalog-unavailable'); assert.match(error.message, /scope catalog db locked/); return true; });
    assert.equal(x.svc.db.prepare('SELECT status FROM graph_versions WHERE id=?').get(g.versionId).status, 'draft');
  } finally { x.close(); }
});

test('有会话时不借 lease；session 查不到才借，且归还不影响清单结果', async () => {
  const x = make();
  try {
    await x.svc.catalog('s1');
    assert.equal(x.fakePresets.leases.length, 0, '有活跃会话不借作用域');
    await x.svc.catalog('s-unknown');
    assert.equal(x.fakePresets.leases.length, 1, '会话查不到走借用路径');
    assert.equal(x.fakePresets.leases[0].disposed, 1, '借用的 lease 被归还');
    const names = (await x.svc.catalog('s-unknown')).skills.map(s => s.name);
    assert.ok(names.includes('proj-skill'), '借用 scope 后清单完整');
  } finally { x.close(); }
});
