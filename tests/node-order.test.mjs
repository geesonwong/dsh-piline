/* 节点顺序（v16）：显式 sort_order 替代 `node_role='start' DESC, layout_y, created_at`
   排序。横向布局时全节点 layout_y 相同、created_at 又落在同一秒，旧表达式会退化成
   物理顺序，结束节点飘到第二位。
   ① 提交顺序 = 读回顺序（工作区图与全局图两条保存路径）；
   ② 读取只看 sort_order（反向探针：手工拨乱 sort_order，读序随它走）；
   ③ 存量回填：v15 老库（含已发布版本）升级后顺序为 start → layout_x → end，
      且发布不可变守卫在回填后原样复原。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../lib/host/service.js';
import { newTestService, seedTestAgents } from './helpers/seed-fixture.mjs';
import { ensureDatabase } from '../lib/host/lifecycle.js';

const here = new URL('..', import.meta.url).pathname;
const workspaceSchema = join(here, 'db/workspace/schema.sql');
const workspaceSeed = join(here, 'db/workspace/seed.sql');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-node-order-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

/* 横向一排：y 全相同、x 递增——正是旧排序失效的布局。 */
function rowNodes() {
  return [
    { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker', x: 0, y: 0 },
    { key: 's1', name: '步骤一', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '做第一步', x: 200, y: 0 },
    { key: 's2', name: '步骤二', nodeRole: 'normal', kind: 'agent', assigneeKind: 'l1_owner', prompt: '做第二步', x: 400, y: 0 },
    { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker', x: 600, y: 0 },
  ];
}
const rowEdges = () => [
  { fromKey: 'start', toKey: 's1' }, { fromKey: 's1', toKey: 's2' }, { fromKey: 's2', toKey: 'end' },
];

test('workspace graph: submitted [start,s1,s2,end] reads back in the same order', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const created = svc.action({ type: 'graph.create', payload: { name: '横向顺序图' } });
    const graph = created.graphs.find(g => g.name === '横向顺序图');
    const out = svc.action({ type: 'graph.save', payload: { versionId: graph.versionId, nodes: rowNodes(), edges: rowEdges() } });
    const saved = out.graphs.find(g => g.id === graph.id);
    assert.deepEqual(saved.nodes.map(n => n.key), ['start', 's1', 's2', 'end'], 'read order equals submitted order');

    const rows = svc.db.prepare('SELECT key, sort_order, created_at FROM graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id').all(graph.versionId);
    assert.deepEqual(rows.map(r => r.key), ['start', 's1', 's2', 'end']);
    assert.deepEqual(rows.map(r => r.sort_order), [0, 1, 2, 3], 'sort_order is the submitted array index');
    assert.equal(new Set(rows.map(r => r.created_at)).size, 1, 'fixture keeps created_at identical, so the old ordering could not have been stable');

    /* 反向探针：把 sort_order 拨成 start → end → s1 → s2，读序必须跟着走，
       证明读取不再参考 node_role/layout_y/created_at。 */
    svc.db.prepare("UPDATE graph_nodes SET sort_order = CASE key WHEN 'start' THEN 0 WHEN 'end' THEN 1 WHEN 's1' THEN 2 WHEN 's2' THEN 3 END WHERE graph_version_id=?").run(graph.versionId);
    const probe = svc.state('main-1').graphs.find(g => g.id === graph.id);
    assert.deepEqual(probe.nodes.map(n => n.key), ['start', 'end', 's1', 's2'], 'reads follow sort_order only');
  } finally { close(svc, root); }
});

test('global graph: submitted [start,s1,s2,end] reads back in the same order', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const created = svc.globalAction({ type: 'graph.create', payload: { name: '全局横向顺序图' } });
    const graph = created.graphs.find(g => g.name === '全局横向顺序图');
    const out = svc.globalAction({ type: 'graph.save', payload: { versionId: graph.versionId, nodes: rowNodes(), edges: rowEdges() } });
    const saved = out.graphs.find(g => g.id === graph.id);
    assert.deepEqual(saved.nodes.map(n => n.key), ['start', 's1', 's2', 'end'], 'read order equals submitted order');

    const rows = svc.global.prepare('SELECT key, sort_order FROM global_graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id').all(graph.versionId);
    assert.deepEqual(rows.map(r => r.key), ['start', 's1', 's2', 'end']);
    assert.deepEqual(rows.map(r => r.sort_order), [0, 1, 2, 3]);
  } finally { close(svc, root); }
});

test('migration v15 -> v16 backfills sort_order on a published legacy graph', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-node-order-mig-'));
  const dbPath = join(root, '.piline', 'piline.db');
  try {
    mkdirSync(join(root, '.piline'), { recursive: true });
    /* 先用当前 schema 建库（带 seed），再退回 v15 形态。 */
    const fresh = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: workspaceSchema, seedPath: workspaceSeed, workspaceId: 'ws-1', workspacePath: root });
    /* 种子不再带机器 Agent：老图的默认负责人 test-lead 由夹具显式建。 */
    seedTestAgents(fresh.db);
    fresh.db.exec('ALTER TABLE graph_nodes DROP COLUMN sort_order');
    fresh.db.exec('ALTER TABLE agents DROP COLUMN owned_skills_json');
    fresh.db.exec('ALTER TABLE graph_nodes DROP COLUMN owned_skills_json');
    fresh.db.prepare('UPDATE workspace_meta SET schema_version=15 WHERE id=1').run();
    fresh.db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g-legacy','ws-1','legacy','老图')").run();
    fresh.db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv-legacy','g-legacy',1,'draft','test-lead')").run();
    /* 物理插入顺序故意打乱（end 先插），模拟「排序退化成物理顺序」的老库。 */
    const ins = fresh.db.prepare('INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
    const at = 1700000000000;
    ins.run('n-end', 'gv-legacy', 'end', '完成', 'marker', 'end', 600, 0, '', at, at);
    ins.run('n-s2', 'gv-legacy', 's2', '步骤二', 'agent', 'normal', 400, 0, 'p2', at, at);
    ins.run('n-s1', 'gv-legacy', 's1', '步骤一', 'agent', 'normal', 200, 0, 'p1', at, at);
    ins.run('n-start', 'gv-legacy', 'start', '开始', 'marker', 'start', 0, 0, '', at, at);
    /* 建好再发布：回填要 UPDATE 这些行，正是发布不可变守卫会拦的地方。 */
    fresh.db.prepare("UPDATE graph_versions SET status='published', published_at=1700000000000, published_by='panel' WHERE id='gv-legacy'").run();
    fresh.db.close();

    const up = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: workspaceSchema, workspaceId: 'ws-1', workspacePath: root });
    const rows = up.db.prepare('SELECT key, sort_order FROM graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id').all('gv-legacy');
    assert.deepEqual(rows.map(r => r.key), ['start', 's1', 's2', 'end'], 'backfill orders start first, then layout_x');
    assert.deepEqual(rows.map(r => r.sort_order), [0, 1, 2, 3]);
    assert.equal(up.db.prepare('PRAGMA foreign_key_check').all().length, 0, 'foreign keys intact');

    /* 回填后发布不可变守卫必须复原（迁移里为回填临时摘掉它）。 */
    assert.throws(
      () => up.db.prepare("UPDATE graph_nodes SET name='改名' WHERE id='n-s1'").run(),
      /immutable/,
      'published node remains immutable after the backfill',
    );
    up.db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});