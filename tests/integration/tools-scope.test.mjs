/* 依据：docs/engineering/architecture.md §1.3 守卫规则成文条款「tools-scope」（末条源码扫描用例）。
   2026-12-10 双作用域合并（scope: workspace | global）回归与全链路用例。
   需求来源：
     ① 每个 Agent/Workflow 工具新增可选 scope，省略＝workspace，旧调用零改动；
     ② 服务层薄分派（agentStore/graphStore）复用既有两套实现，不复制业务分支；
     ③ 全局读接口兼容 shared:agent:<id> / shared:graph:<id> / 裸 id，结构沿用
        scope:'global' + shared:true；
     ④ 全局写操作必须经 service.noteChange()（界面刷新硬要求）；
     ⑤ 全局对象在工作区语义下仍然只读。
   全部走真实注册的 ToolDefinition.execute，不直读库断言业务结果。 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';
import { openDemo, seedDemo } from '../fixtures/demo-fixture.mjs';
import { registerAutomation } from '../../lib/host/tools.js';

const SESSION = 'main-1';

function makeHarness() {
  const root = mkdtempSync(join(tmpdir(), 'piline-scope-'));
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  const defs = {};
  const svc = newTestService({
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] },
  }, {}, { globalAgents: true, sharedGraph: true });
  openDemo(svc, SESSION);
  const fakeCtx = {
    inject: null, get: () => null,
    /* 空壳 skills/commands：只为抑制无关的注册告警，不参与本文件任何断言。 */
    skills: { register: () => () => {} }, commands: { register: () => () => {} },
    tools: { register: def => { defs[def.name] = def; } },
    on: () => {},
    effect: fn => { fn(); return () => {}; },
    profileContext: svc.ctx.profileContext,
    workspaceRegistry: svc.ctx.workspaceRegistry,
  };
  const dispose = registerAutomation(fakeCtx, svc);
  let n = 0;
  const call = (name, args) => defs[name].execute(args, { agent: { id: SESSION }, callId: `call-${n++}` });
  const teardown = () => {
    try { dispose?.(); } catch {}
    try { svc.close(); } catch {}
    rmSync(root, { recursive: true, force: true });
  };
  return { root, ws, defs, svc, call, teardown };
}

async function withHarness(fn) {
  const h = makeHarness();
  try { return await fn(h); } finally { h.teardown(); }
}

/* 改动后的列表投影（工作区 Agent，v24 移除 model/models）。 */
const legacyAgentSummary = a => ({ id: a.id, name: a.name, displayName: a.displayName, kind: a.kind, skills: a.skills });
const legacyGraphSummary = g => ({ id: g.id, key: g.key, name: g.name, versionId: g.versionId, version: g.version, status: g.versionStatus, nodes: g.nodes?.length || 0 });

test('scope 省略＝workspace：Agent 列表/详情与改动前逐字段一致', async () => {
  await withHarness(async ({ svc, call }) => {
    const before = { agents: svc.state(SESSION).agents.map(legacyAgentSummary) };
    assert.deepEqual(await call('piline_agent_list', {}), before, '省略 scope 必须等于旧投影');
    assert.deepEqual(await call('piline_agent_list', { scope: 'workspace' }), before, '显式 workspace 必须等价于省略');

    const target = svc.state(SESSION).agents[0];
    const omit = await call('piline_agent_get', { agentId: target.id });
    assert.deepEqual(omit, { agent: target }, '详情返回完整对象，与改动前一致');
    assert.deepEqual(await call('piline_agent_get', { agentId: target.id, scope: 'workspace' }), omit);
    /* v24 起模型归属会话，调整18 起移除 role：Agent 列表投影为五个字段。 */
    const expectedKeys = ['displayName', 'id', 'kind', 'name', 'skills'];
    for (const a of before.agents) assert.deepEqual(Object.keys(a).sort(), expectedKeys);
  });
});

test('scope 省略＝workspace：Workflow 列表/详情/校验与改动前逐字段一致', async () => {
  await withHarness(async ({ svc, call }) => {
    const before = { graphs: svc.state(SESSION).graphs.map(legacyGraphSummary) };
    assert.deepEqual(await call('piline_workflow_list', {}), before, '省略 scope 必须等于旧投影');
    assert.deepEqual(await call('piline_workflow_list', { scope: 'workspace' }), before);

    const g = svc.state(SESSION).graphs[0];
    assert.deepEqual(await call('piline_workflow_get', { graphId: g.id }), { graph: g }, '详情返回完整对象');
    /* 旧实现的校验路径同样先 ensure 再 validateGraph(versionId)。 */
    svc.ensure(SESSION);
    assert.deepEqual(await call('piline_workflow_validate', { versionId: g.versionId }), svc.validateGraph(g.versionId), '省略 scope 的校验读数与旧路径一致');
  });
});

test('Agent 全链路（scope=global）：list/get/create/update/delete 且都落全局库', async () => {
  await withHarness(async ({ svc, call }) => {
    const listed = await call('piline_agent_list', { scope: 'global' });
    /* 计数算式（v20 全局去真人）：全局 Agent 6＝内置示例 pilot 1＋夹具共享测试 Agent 5。 */
    assert.equal(listed.agents.length, 6, `全局 Agent 总数（pilot 1＋夹具 5），实际 ${listed.agents.length}`);
    assert.ok(listed.agents.every(a => a.kind !== 'human'), '全局列表不允许出现真人');
    /* v20 反向探针：全局 agent.create 造真人必须被拒（agent/human-global-forbidden）。 */
    await assert.rejects(() => call('piline_agent_create', { scope: 'global', kind: 'human', name: 'boss2', displayName: '第二个真人' }),
      e => e.code === 'agent/human-global-forbidden' && e.status === 400);
    for (const a of listed.agents) {
      assert.equal(a.scope, 'global', '全局列表项必须带 scope:global');
      assert.equal(a.shared, true, '全局列表项必须带 shared:true');
    }

    const created = await call('piline_agent_create', { scope: 'global', name: 'scope_global_agent', displayName: '作用域测试 Agent' });
    const after = created.agents.find(a => a.name === 'scope_global_agent');
    assert.ok(after, 'create 之后全局列表里必须出现新 Agent');
    assert.equal(after.scope, 'global');
    assert.ok(svc.globalAgentsRaw().some(a => a.id === after.id), '落库在 global_agents');

    const got = await call('piline_agent_get', { scope: 'global', agentId: after.id });
    assert.equal(got.agent.id, after.id);

    const updated = await call('piline_agent_update', { scope: 'global', agentId: after.id, displayName: '改名后' });
    assert.equal(updated.agents.find(a => a.id === after.id).displayName, '改名后');
    assert.equal(svc.globalAgentsRaw().find(a => a.id === after.id).displayName, '改名后', '全局库被真实改写');

    const gate = await call('piline_agent_delete', { scope: 'global', agentId: after.id });
    assert.equal(gate.confirmationNeeded, true, '无 confirm 只回确认请求');
    assert.ok(svc.globalAgentsRaw().some(a => a.id === after.id), '未确认时不得删除');

    const done = await call('piline_agent_delete', { scope: 'global', agentId: after.id, confirm: true });
    assert.deepEqual(done, { deleted: after.id });
    assert.ok(!svc.globalAgentsRaw().some(a => a.id === after.id), '确认后从全局列表消失');
  });
});

test('shared:agent:<id> 前缀与裸 id 都可用于全局读', async () => {
  await withHarness(async ({ call }) => {
    const created = await call('piline_agent_create', { scope: 'global', name: 'scope_prefix_agent' });
    const id = created.agents.find(a => a.name === 'scope_prefix_agent').id;

    const bare = await call('piline_agent_get', { scope: 'global', agentId: id });
    const prefixed = await call('piline_agent_get', { scope: 'global', agentId: `shared:agent:${id}` });
    assert.deepEqual(prefixed, bare, '两种写法必须返回同一个对象');
    assert.equal(bare.agent.id, id, '返回的 id 是裸 id，不改既有字段');

    /* 写路径同样接受前缀（归一成裸 id 后再落库）。 */
    const updated = await call('piline_agent_update', { scope: 'global', agentId: `shared:agent:${id}`, displayName: '前缀写' });
    assert.equal(updated.agents.find(a => a.id === id).displayName, '前缀写');
  });
});

test('全局对象在工作区语义下只读：省略 scope 的写操作一律拿不到全局行', async () => {
  await withHarness(async ({ svc, call }) => {
    const created = await call('piline_agent_create', { scope: 'global', name: 'scope_readonly_agent', displayName: '原值' });
    const id = created.agents.find(a => a.name === 'scope_readonly_agent').id;

    /* 读兼容：工作区投影里能按 shared: 前缀读到（旧行为）。 */
    const read = await call('piline_agent_get', { agentId: `shared:agent:${id}` });
    assert.equal(read.agent?.id, `shared:agent:${id}`, '工作区读到的是 shared: 只读投影');
    /* 裸全局 id 也能命中同一条只读投影（sourceId 兼容，改动前即如此）。 */
    const bySource = await call('piline_agent_get', { agentId: id });
    assert.equal(bySource.agent?.id, `shared:agent:${id}`, '裸 id 在工作区只能命中 shared: 只读投影');

    await assert.rejects(
      () => call('piline_agent_update', { agentId: `shared:agent:${id}`, displayName: '越权改名' }),
      err => /agent\/not-found|Agent not found|只读|read-only/i.test(`${err.code} ${err.message}`),
      '工作区语义不得改到全局行',
    );
    await assert.rejects(
      () => call('piline_agent_delete', { agentId: `shared:agent:${id}`, confirm: true }),
      err => /agent\/not-found|Agent not found|只读|read-only/i.test(`${err.code} ${err.message}`),
      '工作区语义不得删到全局行',
    );
    const row = svc.globalAgentsRaw().find(a => a.id === id);
    assert.ok(row, '全局行仍在');
    assert.equal(row.displayName, '原值', '全局行内容未被越权改写');
  });
});

test('全局写操作触发 noteChange（界面刷新硬要求）', async () => {
  await withHarness(async ({ svc, call }) => {
    const seen = [];
    const unsubscribe = svc.subscribeChanges(rev => seen.push(rev));
    try {
      const before = svc.currentRevision();
      const created = await call('piline_agent_create', { scope: 'global', name: 'scope_notify_agent' });
      assert.ok(svc.currentRevision() > before, 'create 必须推进 revision');
      assert.ok(seen.length >= 1, 'create 必须唤醒订阅者');
      const id = created.agents.find(a => a.name === 'scope_notify_agent').id;

      seen.length = 0;
      const mid = svc.currentRevision();
      await call('piline_agent_update', { scope: 'global', agentId: id, displayName: '通知测试' });
      assert.ok(svc.currentRevision() > mid && seen.length >= 1, 'update 必须推进 revision 并通知');

      seen.length = 0;
      const late = svc.currentRevision();
      await call('piline_agent_delete', { scope: 'global', agentId: id, confirm: true });
      assert.ok(svc.currentRevision() > late && seen.length >= 1, 'delete 必须推进 revision 并通知');
    } finally { unsubscribe(); }
  });
});

/* 一张可发布的最小全局图：start → n1(agent:developer) → end，默认 L1 = auditor。 */
const validGlobalGraph = () => ([
  { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 180, y: 0 },
  { key: 'n1', name: '开发', nodeRole: 'normal', kind: 'agent', x: 120, y: 136, prompt: '按模板施工', assigneeKind: 'agent', agentId: 'test_dev' },
  { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 180, y: 272 },
]);
const validGlobalEdges = () => ([
  { fromKey: 'start', toKey: 'n1', kind: 'flow' },
  { fromKey: 'n1', toKey: 'end', kind: 'flow' },
]);

test('Workflow 全链路（scope=global）：create/update/validate/publish/export/clone/import/archive', async () => {
  await withHarness(async ({ svc, call }) => {
    const seed = await call('piline_workflow_list', { scope: 'global' });
    const seeded = seed.graphs.find(g => g.key === 'test-flow');
    assert.ok(seeded, '夹具共享工作流 g-test-flow 应在列表里');
    assert.equal(seeded.scope, 'global');
    assert.equal(seeded.shared, true);

    const created = await call('piline_workflow_create', { scope: 'global', name: '作用域测试流程' });
    const graph = created.graphs.find(g => g.name === '作用域测试流程');
    assert.ok(graph, 'create 之后列表里有新图');
    assert.equal(graph.nodes, 2, '新建草稿含 Start+End 两个标记节点');

    /* 裸 id 与 shared:graph:<id> 都可读。 */
    const bare = await call('piline_workflow_get', { scope: 'global', graphId: graph.id });
    const prefixed = await call('piline_workflow_get', { scope: 'global', graphId: `shared:graph:${graph.id}` });
    assert.deepEqual(prefixed, bare);
    assert.equal(bare.graph.scope, 'global');

    const saved = await call('piline_workflow_update', {
      scope: 'global', versionId: graph.versionId, nodes: validGlobalGraph(), edges: validGlobalEdges(), defaultL1AgentId: 'test_lead',
    });
    assert.equal(saved.graphs.find(g => g.id === graph.id).nodes, 3, 'save 落了三个节点');

    const checked = await call('piline_workflow_validate', { scope: 'global', versionId: graph.versionId });
    assert.deepEqual(checked.errors, [], `全局校验应无错，实际：${checked.errors.join('；')}`);
    assert.equal(checked.ok, true);
    assert.ok(Array.isArray(checked.warnings));
    /* shared:version: 前缀同样兼容。 */
    assert.deepEqual(await call('piline_workflow_validate', { scope: 'global', versionId: `shared:version:${graph.versionId}` }), checked);

    const published = await call('piline_workflow_publish', { scope: 'global', versionId: graph.versionId });
    assert.equal(published.graphs.find(g => g.id === graph.id).status, 'published');
    /* published 不可变语义在全局作用域同样成立。 */
    await assert.rejects(
      () => call('piline_workflow_update', { scope: 'global', versionId: graph.versionId, nodes: validGlobalGraph(), edges: validGlobalEdges() }),
      err => /version\/published|immutable/i.test(`${err.code} ${err.message}`),
      '全局已发布版本必须拒绝改草稿',
    );

    const exported = await call('piline_workflow_export', { scope: 'global', graphId: graph.id });
    assert.equal(exported.format, 'piline.workflow');
    assert.equal(exported.sourceScope, 'global');
    assert.deepEqual(exported.nodes.map(n => n.key).sort(), ['end', 'n1', 'start']);

    const imported = await call('piline_workflow_import', { scope: 'global', workflow: exported });
    const importedGraph = imported.graphs.find(g => g.id !== graph.id && g.name === exported.graph.name);
    assert.ok(importedGraph, 'import 之后全局列表里出现副本');
    assert.ok(svc.globalGraphsRaw(false).some(g => g.id === importedGraph.id));

    const cloned = await call('piline_workflow_clone', { scope: 'global', graphId: graph.id });
    assert.ok(cloned.graphs.some(g => g.id !== graph.id && g.key.startsWith(`${exported.graph.key}-`)), 'clone 生成另一个全局副本');

    const gate = await call('piline_workflow_delete', { scope: 'global', graphId: graph.id });
    assert.equal(gate.confirmationNeeded, true, '无 confirm 只回确认请求');
    assert.ok(svc.globalGraphsRaw(false).some(g => g.id === graph.id), '未确认时不得归档');

    const archived = await call('piline_workflow_delete', { scope: 'global', graphId: graph.id, confirm: true });
    assert.equal(archived.archived, graph.id);
    assert.equal(archived.referencedTasks, 0);
    assert.match(archived.note, /已删除/, 'v0.6：删除口径替代归档（任务保留快照）');
    assert.ok(!(await call('piline_workflow_list', { scope: 'global' })).graphs.some(g => g.id === graph.id), '归档后不再出现在列表');
  });
});

test('全局工作流在工作区语义下只读', async () => {
  await withHarness(async ({ svc, call }) => {
    const global = await call('piline_workflow_list', { scope: 'global' });
    const seeded = global.graphs.find(g => g.key === 'test-flow');
    /* 工作区投影里它是 shared:graph:<id> 只读快照。 */
    const read = await call('piline_workflow_get', { graphId: `shared:graph:${seeded.id}` });
    assert.equal(read.graph?.id, `shared:graph:${seeded.id}`);

    await assert.rejects(
      () => call('piline_workflow_delete', { graphId: `shared:graph:${seeded.id}`, confirm: true }),
      err => /graph\/not-found|Workflow not found|shared|只读|read-only/i.test(`${err.code} ${err.message}`),
      '工作区语义不得归档全局行',
    );
    await assert.rejects(
      () => call('piline_workflow_update', { versionId: `shared:version:${seeded.versionId}`, nodes: validGlobalGraph(), edges: validGlobalEdges() }),
      err => /version\/not-found|not found|只读|read-only/i.test(`${err.code} ${err.message}`),
      '工作区语义不得改全局版本',
    );
    assert.ok(svc.globalGraphsRaw(false).some(g => g.id === seeded.id), '全局行未被越权改动');
  });
});

test('非法 scope 一律 400，不静默回落', async () => {
  await withHarness(async ({ call }) => {
    for (const bad of ['both', 'shared', 'globalx']) {
      await assert.rejects(
        () => call('piline_agent_list', { scope: bad }),
        err => err.code === 'scope/invalid' && err.status === 400,
        `scope=${bad} 必须报 400`,
      );
    }
    /* 归一：前后空白与大小写被收敛，而不是报错。 */
    const normalized = await call('piline_agent_list', { scope: ' GLOBAL ' });
    assert.equal(normalized.agents[0].scope, 'global');
  });
});

test('服务层分派复用既有实现：全局读写全部落在 global_* 表，工作区表零新增行', async () => {
  await withHarness(async ({ svc, call }) => {
    svc.ensure(SESSION);
    const wsAgentsBefore = svc.db.prepare('SELECT count(*) n FROM agents').get().n;
    const wsGraphsBefore = svc.db.prepare('SELECT count(*) n FROM graphs').get().n;

    await call('piline_agent_create', { scope: 'global', name: 'scope_isolation_agent' });
    const made = await call('piline_workflow_create', { scope: 'global', name: '隔离测试流程' });

    assert.equal(svc.db.prepare('SELECT count(*) n FROM agents').get().n, wsAgentsBefore, '工作区 agents 表不得增长');
    assert.equal(svc.db.prepare('SELECT count(*) n FROM graphs').get().n, wsGraphsBefore, '工作区 graphs 表不得增长');
    assert.ok(svc.global.prepare('SELECT count(*) n FROM global_agents WHERE name=?').get('scope_isolation_agent').n === 1);
    assert.ok(svc.global.prepare('SELECT count(*) n FROM global_graphs WHERE name=?').get('隔离测试流程').n === 1);
    assert.ok(made.graphs.length > 0);
  });
});

/* 需求①的机器化守卫：16 个 Agent/Workflow 工具一个都不能少，且每个都声明
   scope 的枚举与中文说明（枚举值只能是 workspace/global）。 */
const SCOPED_TOOLS = [
  'piline_agent_list', 'piline_agent_get', 'piline_agent_create', 'piline_agent_update', 'piline_agent_delete', 'piline_agent_validate',
  'piline_workflow_list', 'piline_workflow_get', 'piline_workflow_create', 'piline_workflow_update', 'piline_workflow_validate',
  'piline_workflow_publish', 'piline_workflow_delete', 'piline_workflow_clone', 'piline_workflow_import', 'piline_workflow_export',
];

test('16 个 Agent/Workflow 工具都声明了 scope 枚举与中文说明，且没有多出来的第二套全局工具', async () => {
  await withHarness(async ({ defs }) => {
    assert.equal(SCOPED_TOOLS.length, 16, '受管工具清单必须是 16 个');
    for (const name of SCOPED_TOOLS) assert.ok(defs[name], `工具缺失：${name}`);
    for (const name of SCOPED_TOOLS) {
      const scope = defs[name].parameters?.properties?.scope;
      assert.ok(scope, `${name} 缺少 scope 参数`);
      assert.equal(scope.type, 'string', `${name}.scope 必须是 string`);
      assert.deepEqual(scope.enum, ['workspace', 'global'], `${name}.scope 枚举必须是 workspace|global`);
      assert.match(String(scope.description || ''), /[\u4e00-\u9fa5]/, `${name}.scope 必须有中文说明`);
    }
    /* 合并而非并存：不得再出现 *_global / shared_* 之类的第二套工具面。 */
    const extra = Object.keys(defs).filter(n => /_global$|^piline_(shared|global)_/.test(n));
    assert.deepEqual(extra, [], `不应存在第二套全局工具：${extra.join(',')}`);
  });
});
