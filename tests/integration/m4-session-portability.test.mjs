/* v0.4 M4 数据侧收尾：模板复制 / 导入导出 / 配置镜像 / 保存往返 全部带会话。
   不变式：同 Agent 两个会话复制/导入后仍是两个；节点 sessionKey 与 sessions 完全对齐。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadGraphDefinition } from '../../lib/host/repo/design-repo.js';
import { newTestService, TEST_LEAD, TEST_DEV } from '../fixtures/seed-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-m4-port-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

test('M4 模板复制带会话：同 Agent 两个会话复制后仍是两个，节点 sessionKey 原样保留', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const dev = svc.globalAction({ type: 'agent.create', payload: { name: 'tmpl_dev', displayName: '模板开发', role: '开发' } }).agents.find(a => a.name === 'tmpl_dev');
    const g0 = svc.globalAction({ type: 'graph.create', payload: { name: '会话模板流' } });
    const g = g0.graphs.find(x => x.name === '会话模板流');
    svc.globalAction({ type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: dev.id,
      nodes: [
        { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '会话一', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: dev.id, sessionKey: 's_a', prompt: 'a', x: 200, y: 0 },
        { key: 'n2', name: '会话二', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: dev.id, sessionKey: 's_b', prompt: 'b', x: 400, y: 0 },
        { key: 'n3', name: '会话一收尾', nodeRole: 'normal', kind: 'agent', assigneeId: dev.id, assigneeKind: 'agent', agentId: dev.id, sessionKey: 's_a', prompt: 'c', x: 600, y: 0 },
        { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker', x: 800, y: 0 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'n3' }, { fromKey: 'n3', toKey: 'end' }],
      sessions: [
        { key: 'l1', name: '任务负责人', kind: 'l1_owner' },
        { key: 's_a', name: '开发·会话一', kind: 'agent', agentId: dev.id },
        { key: 's_b', name: '开发·会话二', kind: 'agent', agentId: dev.id },
      ],
    } });
    svc.globalAction({ type: 'graph.publish', payload: { versionId: g.versionId } });
    const r = await svc.action({ sessionId: 'main-1', type: 'workflow.instantiate', payload: { graphId: `shared:graph:${g.id}` } });
    assert.ok(r.result.graphId, '复制成功');
    svc.action({ sessionId: 'main-1', type: 'graph.publish', payload: { versionId: r.result.versionId } });
    const local = svc.state('main-1').graphs.find(x => x.id === r.result.graphId);
    assert.deepEqual(local.sessions.map(s => s.key).sort(), ['l1', 's_a', 's_b'], 'sessions copied with stable keys');
    const localDevId = r.result.agents.find(x => x.name === '模板开发')?.agentId;
    assert.ok(localDevId, 'template agent copied');
    const sA = local.sessions.find(s => s.key === 's_a'), sB = local.sessions.find(s => s.key === 's_b');
    assert.equal(sA.agentId, localDevId, 'session A mapped to local agent copy');
    assert.equal(sB.agentId, localDevId, 'session B mapped to the same local agent copy');
    assert.notEqual(sA.agentId, undefined, 'agent mapped');
    const na = svc.db.prepare('SELECT node_key, session_key FROM node_assignments WHERE graph_version_id=? ORDER BY node_key').all(r.result.versionId);
    assert.equal(na.find(x => x.node_key === 'n1').session_key, 's_a', 'node sessionKey preserved');
    assert.equal(na.find(x => x.node_key === 'n3').session_key, 's_a', 'same-session nodes still share');
    assert.equal(na.find(x => x.node_key === 'n2').session_key, 's_b', 'different session stays different');
    assert.equal(na.find(x => x.node_key === 'n2').session_key !== na.find(x => x.node_key === 'n1').session_key, true, 'two sessions of same agent remain two');
    /* 建任务后仍按会话拆成两个实例（M2 行为在复制产物上成立）。 */
    const task = svc.action({ sessionId: 'main-1', type: 'task.create', payload: { graphId: r.result.graphId, title: '复制产物任务', description: '两会话' } }).tasks[0];
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agent_instances WHERE task_id=? AND kind='L2'").get(task.id).n, 2, 'copied workflow instantiates two L2 instances');
  } finally { close(svc, root); }
});

test('M4 导出→导入往返：会话数、名字、节点绑定完全一致', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const g = svc.action({ type: 'graph.create', payload: { name: '往返流' } }).graphs.find(x => x.name === '往返流');
    svc.action({ type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '一', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 'dev1', prompt: 'a', x: 200, y: 0 },
        { key: 'n2', name: '二', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 'dev2', prompt: 'b', x: 400, y: 0 },
        { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker', x: 600, y: 0 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }],
      sessions: [
        { key: 'l1', name: '任务负责人', kind: 'l1_owner' },
        { key: 'dev1', name: '开发·改过名', kind: 'agent', agentId: TEST_DEV },
        { key: 'dev2', name: '开发·第二会话', kind: 'agent', agentId: TEST_DEV },
      ],
    } });
    const exported = svc.exportWorkflow({ graphId: g.id });
    assert.equal(exported.sessions.length, 3, 'export carries sessions');
    assert.ok(exported.sessions.find(s => s.key === 'dev1' && s.name === '开发·改过名'), 'renamed session exported');
    assert.ok(exported.assignments.every(a => a.sessionKey), 'exported assignments carry sessionKey');
    const imported = svc.importWorkflow({ sessionId: 'main-1', workflow: exported });
    const copy = imported.graphs.find(x => x.name === '往返流' && x.key !== g.key);
    assert.deepEqual(copy.sessions.map(s => [s.key, s.name, s.kind]), exported.sessions.map(s => [s.key, s.name, s.kind]), 'round-trip sessions identical');
    assert.ok(copy.sessions.filter(s => s.kind === 'agent' && s.agentId).every(s => s.agentId === TEST_DEV), 'imported sessions mapped to the local agent');
    const na = svc.db.prepare('SELECT node_key, session_key FROM node_assignments WHERE graph_version_id=? ORDER BY node_key').all(copy.versionId);
    assert.deepEqual(na.map(x => [x.node_key, x.session_key]), [['n1', 'dev1'], ['n2', 'dev2']], 'imported node bindings preserved');
  } finally { close(svc, root); }
});

test('M4 导入缺 l1 会话自动补；无 sessions 的旧文件仍可导入', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const file = {
      format: 'piline.workflow', formatVersion: 1, graph: { key: 'legacy-import', name: '旧文件流' }, defaultL1Agent: TEST_DEV,
      nodes: [
        { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '工作', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, prompt: 'p' },
        { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
      assignments: [{ nodeKey: 'n1', nodeKind: 'agent', assigneeKind: 'agent', agentName: TEST_DEV, sessionKey: null }],
      agents: [{ name: TEST_DEV, displayName: '测试开发', kind: 'agent' }],
    };
    const imported = svc.importWorkflow({ sessionId: 'main-1', workflow: file });
    const copy = svc.state('main-1').graphs.find(x => x.key === 'legacy-import');
    const na = svc.db.prepare("SELECT session_key FROM node_assignments WHERE graph_version_id=? AND node_key='n1'").get(copy.versionId);
    assert.equal(na.session_key, 'l1', 'agent assignment equal to the L1 agent merges into l1 (v0.4 M2 返工语义)');
  } finally { close(svc, root); }
});

test('M4 interface 保存往返：graph.save 自定义会话（改名+同 Agent 双会话）后 loadGraphDefinition 完全一致，不被 autoGraphSessions 覆盖', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const g = svc.action({ type: 'graph.create', payload: { name: '保存往返流' } }).graphs.find(x => x.name === '保存往返流');
    svc.action({ type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '一', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 'wip_a', prompt: 'a', x: 200, y: 0 },
        { key: 'n2', name: '二', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 'wip_b', prompt: 'b', x: 400, y: 0 },
        { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker', x: 600, y: 0 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'n2' }, { fromKey: 'n2', toKey: 'end' }],
      sessions: [
        { key: 'l1', name: '任务负责人', kind: 'l1_owner' },
        { key: 'wip_a', name: '开发·手工命名', kind: 'agent', agentId: TEST_DEV },
        { key: 'wip_b', name: '开发·并行会话', kind: 'agent', agentId: TEST_DEV },
      ],
    } });
    const version = svc.db.prepare('SELECT * FROM graph_versions WHERE id=?').get(g.versionId);
    const def = loadGraphDefinition(svc.db, 'workspace', version);
    assert.deepEqual(def.sessions.map(s => [s.key, s.name]), [['l1', '任务负责人'], ['wip_a', '开发·手工命名'], ['wip_b', '开发·并行会话']], 'custom names survive save/load');
    assert.deepEqual(def.nodes.filter(n => n.nodeRole === 'normal').map(n => [n.key, n.sessionKey]), [['n1', 'wip_a'], ['n2', 'wip_b']], 'node bindings survive save/load');
    assert.ok(!def.sessions.some(s => s.key === `s_${TEST_DEV.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}`), 'NOT overwritten by autoGraphSessions merge');
    /* 反向探针：故意提交 sessions 丢掉 wip_b（只剩 l1+wip_a）→ 节点 n2 的 sessionKey 悬空，必须被保存路径拒绝落库或校验抓红。 */
    const { validateGraphDefinition } = await import('../../lib/shared/wf-validate.js');
    const broken = validateGraphDefinition({
      scope: 'workspace', defaultL1AgentId: TEST_LEAD, defaultL1Kind: 'agent',
      nodes: def.nodes, edges: def.edges,
      sessions: def.sessions.filter(s => s.key !== 'wip_b'),
    });
    assert.ok(broken.some(e => /unknown session wip_b/.test(e)), 'reverse probe: dropping a bound session is caught');
    /* 重新保存（只带 l1+wip_a）后，n2 的指派确实被改写为悬空 → 再保存带全量 sessions 复原。 */
    svc.action({ type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name,
      nodes: def.nodes.map(n => n.key === 'n2' ? { ...n, sessionKey: undefined } : n), edges: def.edges,
      sessions: def.sessions.filter(s => s.key !== 'wip_b'),
    } });
    const after = loadGraphDefinition(svc.db, 'workspace', svc.db.prepare('SELECT * FROM graph_versions WHERE id=?').get(g.versionId));
    assert.notEqual(after.nodes.find(n => n.key === 'n2').sessionKey, 'wip_b', 'dropped session unbinds its node');
    assert.equal(after.nodes.find(n => n.key === 'n2').sessionKey, 'wip_a', 'node falls back to the surviving session of the same agent');
    svc.action({ type: 'graph.save', payload: { versionId: g.versionId, name: g.name, nodes: def.nodes, edges: def.edges, sessions: def.sessions } });
    const restored = loadGraphDefinition(svc.db, 'workspace', svc.db.prepare('SELECT * FROM graph_versions WHERE id=?').get(g.versionId));
    assert.deepEqual(restored.sessions.map(s => s.key).sort(), ['l1', 'wip_a', 'wip_b'], 'full save restores both sessions');
    assert.equal(restored.nodes.find(n => n.key === 'n2').sessionKey, 'wip_b', 'node rebound after restore');
  } finally { close(svc, root); }
});

test('M4 配置镜像带会话：graph.save 后镜像文件含 sessions，configExportAll 重建亦然', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const g = svc.action({ type: 'graph.create', payload: { name: '镜像流' } }).graphs.find(x => x.name === '镜像流');
    svc.action({ type: 'graph.save', payload: {
      versionId: g.versionId, name: g.name, defaultL1AgentId: TEST_LEAD,
      nodes: [
        { key: 'start', name: 'S', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
        { key: 'n1', name: '一', nodeRole: 'normal', kind: 'agent', assigneeKind: 'agent', agentId: TEST_DEV, sessionKey: 'mirror_a', prompt: 'p', x: 200, y: 0 },
        { key: 'end', name: 'E', nodeRole: 'end', kind: 'marker', x: 400, y: 0 },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
      sessions: [
        { key: 'l1', name: '任务负责人', kind: 'l1_owner' },
        { key: 'mirror_a', name: '镜像会话A', kind: 'agent', agentId: TEST_DEV },
      ],
    } });
    /* graph.save 已自动 syncGraphFile；配置镜像里必须能看到 sessions。 */
    const cfgRoot = join(root, 'ws', '.piline', 'config');
    const file = readdirSync(join(cfgRoot, 'workflows')).find(f => f.endsWith('.json'));
    assert.ok(file, 'workflow mirror file exists');
    const data = JSON.parse(readFileSync(join(cfgRoot, 'workflows', file), 'utf8'));
    const body = data.draft || data;
    assert.ok(Array.isArray(body.sessions) && body.sessions.length === 2, 'mirror carries sessions');
    assert.ok(body.sessions.find(s => s.key === 'mirror_a' && s.name === '镜像会话A'), 'mirror session keeps key and name');
    assert.ok(body.assignments.every(a => typeof a.sessionKey !== 'undefined'), 'mirror assignments carry sessionKey');
    /* 全量重建（v19 镜像重建用的同一入口）后仍然在。 */
    const { configExportAllDomain } = await import('../../lib/host/domain/skills-config.js');
    svc.state('main-1');
    configExportAllDomain(svc._lastCtx);
    const data2 = JSON.parse(readFileSync(join(cfgRoot, 'workflows', file), 'utf8'));
    assert.ok((data2.draft || data2).sessions.length === 2, 'sessions survive configExportAllDomain rebuild');
  } finally { close(svc, root); }
});
