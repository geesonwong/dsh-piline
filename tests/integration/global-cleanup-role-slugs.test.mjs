/* v0.3.0 v20：全局库去真人 + Agent Slug 改角色全称（2026-12-12 Geeson）。
   覆盖：
   ① db/global/020_global_cleanup.sql：活真人软删改名、human 指派 agent_id=NULL（两段 SQL 已合并为一个迁移文件）；
   ② db/{global,workspace}/020_role_slugs.sql：五类角色全称 slug、冲突跳过、幂等双跑（全局段已并入 020_global_cleanup.sql）；
   ③ Host：sharedAgentsProjection 过滤真人（含反向探针）。
   链路升级、迁移原子性与回滚由 db/verify.mjs Dim 1/5a 覆盖。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService } from '../fixtures/seed-fixture.mjs';

const here = new URL('../..', import.meta.url).pathname;
/* 全局的两段 SQL 合并进 020_global_cleanup.sql（schema_migrations 以 version 为主键）。 */
const GLOBAL_NO_HUMAN = readFileSync(`${here}db/global/020_global_cleanup.sql`, 'utf8');
const GLOBAL_SLUGS = GLOBAL_NO_HUMAN;
const WS_SLUGS = readFileSync(`${here}db/workspace/020_role_slugs.sql`, 'utf8');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-v20-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
/* 历史 020 迁移读取 agents.role；当前终态已删该列，这里在测试库临时补回，
   只用于驱动 020 SQL 的行为验证，不代表终态 schema。 */
function addLegacyRoleColumns(svc) {
  svc.db.exec("ALTER TABLE agents ADD COLUMN role TEXT NOT NULL DEFAULT ''");
  svc.global.exec("ALTER TABLE global_agents ADD COLUMN role TEXT NOT NULL DEFAULT ''");
}

const ROLE_AGENTS = [
  ['id-dev', 'larry', 'Larry（Dev）', '开发·Developer', 'developer'],
  ['id-pm', 'luna', 'Luna（PM）', '产品·PM', 'pm'],
  ['id-arch', 'mike_arch', 'Mike（Arch）', '架构·Arch', 'architect'],
  ['id-aud', 'neo', 'Neo（Aud）', '审计·Aud', 'auditor'],
  ['id-ops', 'tom_ops', 'Tom（Ops）', '运维·Ops', 'operator'],
];

test('020 global migration: 全局活真人全部软删改名，human 指派 agent_id=NULL，幂等', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    addLegacyRoleColumns(svc);
    const g = svc.global;
    const ins = g.prepare("INSERT INTO global_agents (id,kind,name,display_name,role,created_at) VALUES (?,?,?,?,?,?)");
    for (const [id, name, disp, role] of ROLE_AGENTS) ins.run(id, 'agent', name, disp, role, 1000);
    ins.run('ab12cd34-9999-9999-9999-999999999999', 'human', 'human', 'Boss', '真人', 1200);
    ins.run('h-dead', 'human', 'human_archived_dead00', '旧真人', '真人', 1100);
    g.prepare("UPDATE global_agents SET deleted_at=1 WHERE id='h-dead'").run();
    // 一张带 human 指派的模板图（先造图/版本，再挂指派）
    g.prepare("INSERT INTO global_graphs (id,key,name) VALUES ('gg1','t20','T20')").run();
    const lead = g.prepare("SELECT id FROM global_agents WHERE name='larry'").get().id;
    g.prepare("INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('ggv1','gg1',1,'draft',?)").run(lead);
    g.prepare("INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('gn1','ggv1','n1','拍板','human','normal',1)").run();
    /* 新建库已是 v20 终态（human 指派必须 agent_id NULL）；「带 agent_id 的旧指派被
       迁移置 NULL」的全链清洗由 db/verify.mjs 的 global v17->v20 升级用例覆盖。 */
    g.prepare("INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json) VALUES ('na1','ggv1','n1','human','human',NULL,'{\"name\":\"Boss\"}')").run();

    g.exec(GLOBAL_NO_HUMAN);
    g.exec(GLOBAL_NO_HUMAN); // 幂等

    assert.equal(g.prepare("SELECT count(*) n FROM global_agents WHERE kind='human' AND deleted_at IS NULL").get().n, 0, 'zero live humans');
    const live = g.prepare("SELECT name, deleted_at FROM global_agents WHERE id='ab12cd34-9999-9999-9999-999999999999'").get();
    assert.match(live.name, /^human_archived_[0-9a-f]{6}$/, 'live human archived with safe name');
    assert.ok(live.deleted_at, 'live human soft-deleted');
    const dead = g.prepare("SELECT name, deleted_at FROM global_agents WHERE id='h-dead'").get();
    assert.equal(dead.name, 'human_archived_dead00', 'already-archived human untouched');
    const na = g.prepare("SELECT assignee_kind, agent_id, agent_snapshot_json FROM global_node_assignments WHERE id='na1'").get();
    assert.equal(na.assignee_kind, 'human', 'assignee_kind kept');
    assert.equal(na.agent_id, null, 'agent_id NULL');
    assert.equal(na.agent_snapshot_json, '{"name":"Boss"}', 'snapshot kept');
    assert.deepEqual(g.prepare('PRAGMA foreign_key_check').all(), [], 'zero FK violations');
    assert.equal(g.prepare("SELECT count(*) n FROM global_node_assignments WHERE graph_version_id='ggv1'").get().n, 1, 'assignment row count preserved');
  } finally { close(svc, root); }
});

for (const scope of ['global', 'workspace']) {
  test(`020 ${scope} slug migration: 五类角色全称、冲突跳过、幂等双跑`, () => {
    const { root, ctx } = make();
    const svc = newTestService(ctx, {});
    try {
      svc.ensure('main-1');
      addLegacyRoleColumns(svc);
      const db = scope === 'global' ? svc.global : svc.db;
      const tbl = scope === 'global' ? 'global_agents' : 'agents';
      const ins = scope === 'global'
        ? db.prepare("INSERT INTO global_agents (id,kind,name,display_name,role,created_at) VALUES (?, 'agent', ?, ?, ?, ?)")
        : db.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,role,created_at) VALUES (?,?,'agent',?,?,?,?)");
      const wsId = svc.workspaceId;
      const rows = [
        ['id-dev', 'larry', 'Larry（Dev）', '开发·Developer', 'developer'],
        ['id-pm', 'luna', 'Luna（PM）', '产品·PM', 'pm'],
        ['id-arch', 'mike_arch', 'Mike（Arch）', '架构·Arch', 'architect'],
        ['id-aud', 'neo', 'Neo（Aud）', '审计·Aud', 'auditor'],
        ['id-ops', 'tom_ops', 'Tom（Ops）', '运维·Ops', 'operator'],
        ['id-dev2', 'qt_dev', '青苔 Dev（开发）', '开发', 'SKIP'],
        ['id-plain', 'misc_helper', '杂务助手', '杂物', 'KEEP'],
      ];
      for (const [id, name, disp, role] of rows) {
        if (scope === 'global') ins.run(id, name, disp, role, 1000);
        else ins.run(id, wsId, name, disp, role, 1000);
      }
      const sql = scope === 'global' ? GLOBAL_SLUGS : WS_SLUGS;
      db.exec(sql);
      db.exec(sql); // 幂等双跑
      const nameOf = id => db.prepare(`SELECT name FROM ${tbl} WHERE id=?`).get(id).name;
      for (const [id, , , , target] of rows) {
        const expect = target === 'SKIP' ? 'qt_dev' : target === 'KEEP' ? 'misc_helper' : target;
        assert.equal(nameOf(id), expect, `${id} -> ${expect}`);
      }
      /* 反向探针判据：若迁移规则失效（slug 未改），上一行 ROLE_AGENTS 断言必然抓红。 */
      assert.ok(ROLE_AGENTS.every(([id, , , , target]) => nameOf(id) === target), 'reverse probe: if rules broke, this line goes red');
      if (scope === 'workspace') {
        const human = db.prepare("SELECT name FROM agents WHERE kind='human' AND deleted_at IS NULL LIMIT 1").get();
        assert.equal(human.name, 'human', 'workspace human slug untouched');
      }
      assert.ok(db.prepare(`SELECT name FROM ${tbl} WHERE deleted_at IS NULL AND kind='agent'`).all().every(r => /^[a-z0-9_]{1,48}$/.test(r.name)), 'all live names are legal slugs');
    } finally { close(svc, root); }
  });
}

test('sharedAgentsProjection 过滤真人（含反向探针）', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const { sharedAgentsProjection } = await import('../../lib/host/domain/agent.js');
    // 人为塞一个活真人（模拟未迁移的旧库），投影不得泄漏
    svc.global.prepare("INSERT OR IGNORE INTO global_agents (id,kind,name,display_name) VALUES ('h-ghost','human','human','幽灵真人')").run();
    const listed = sharedAgentsProjection(svc.global);
    assert.ok(listed.every(a => a.kind !== 'human'), 'projection filters humans');
    /* 反向探针：无过滤的朴素投影会把真人带出来——证明上面这条断言有判别力。 */
    const naive = svc.global.prepare("SELECT id,name,kind FROM global_agents WHERE deleted_at IS NULL").all();
    assert.ok(naive.some(a => a.kind === 'human'), 'reverse probe: unfiltered query contains the ghost human');
  } finally { close(svc, root); }
});
