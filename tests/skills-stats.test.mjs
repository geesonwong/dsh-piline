/* 技能统计（阶段 3，只读）：skills.stats 的数据口径。
   ① 系统技能清单不含 4 个协议技能、不含本工作区归属技能，简介来自 SKILL.md 文件头；
   ② 引用者分全局与工作区两档（Agent 的 skills ∪ ownedSkills 名字、未归档工作流各版本节点）；
   ③ 工作区页：磁盘目录 ∪ 主人认领的名字，磁盘有目录没人认领＝无主，认领了没目录＝缺失；
   ④ 找不到含 .git 的项目根时 projectRootFound=false，由客户端给提示。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { newTestService } from './helpers/seed-fixture.mjs';
import { discoverSystemSkills, writeWorkspaceSkill } from '../lib/host/owned-skills.js';

const SESSION = 'main-1';
const skillMd = (name, description) => `---\nname: ${name}\ndescription: ${description}\n---\nbody of ${name}`;

function systemDirs(root) {
  const mk = (name, source) => {
    const dir = join(root, name);
    mkdirSync(dir, { recursive: true });
    return { dir, source };
  };
  const agents = mk('sys-agents', 'agents');
  const dsh = mk('sys-dsh', 'dsh');
  const bundled = mk('sys-bundled', 'bundled');
  const put = (base, name, description) => {
    const dir = join(base.dir, name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'SKILL.md'), skillMd(name, description));
    return dir;
  };
  put(agents, 'kit-x', '底座技能X');
  put(agents, 'dup', '来自agents目录');
  put(dsh, 'dup', '来自dsh目录');
  put(dsh, 'sys-only', '只在dsh目录');
  /* 协议技能同名目录：必须被 skills.stats 扣掉。 */
  put(agents, 'piline-l1', '协议技能同名目录');
  put(bundled, 'bundled-only', '随包技能');
  return [agents, dsh, bundled].map(x => ({ path: x.dir, source: x.source }));
}

function makeHarness({ projectRoot = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'piline-skills-stats-'));
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  if (projectRoot) mkdirSync(join(root, '.git'));
  const ctx = {
    profileContext: { dir: join(root, 'profile') },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] },
  };
  const svc = newTestService(ctx, {});
  svc.state(SESSION);
  const teardown = () => { try { svc.close(); } catch {} rmSync(root, { recursive: true, force: true }); };
  return { root, ws, svc, teardown };
}

function seedGlobalSide(svc) {
  const g = svc.global;
  g.prepare("INSERT INTO global_agents (id,kind,name,display_name,owned_skills_json) VALUES ('ga-x','agent','ga-x','全局X','[{\"name\":\"kit-x\"}]')").run();
  g.prepare("INSERT INTO global_agent_skills (id,agent_id,skill_key) VALUES ('gas-1','ga-x','sys-only')").run();
  const vid = randomUUID();
  g.prepare("INSERT INTO global_graphs (id,key,name) VALUES ('gg-x','gg-x','全局流程X')").run();
  g.prepare("INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,1,'draft','ga-x')").run(vid, 'gg-x');
  g.prepare("INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order,skills_json) VALUES (?,?,?,?,?,?,0,'[\"kit-x\"]')")
    .run(randomUUID(), vid, 'n1', '执行', 'agent', 'normal');
}

function seedWorkspaceSide(svc) {
  const db = svc.db;
  const wsId = db.prepare('SELECT workspace_id FROM workspace_meta WHERE id=1').get().workspace_id;
  db.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,owned_skills_json) VALUES ('wa-x',?,'agent','wa-x','工作区X','[{\"name\":\"ws-skill\"}]')").run(wsId);
  db.prepare("INSERT INTO agent_skills (id,agent_id,skill_key) VALUES ('as-1','wa-x','kit-x')").run();
  const vid = randomUUID();
  db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES (?,?,?,'工作区流程X')").run(randomUUID(), wsId, 'gw-x');
  const gid = db.prepare("SELECT id FROM graphs WHERE workspace_id=? AND key='gw-x'").get(wsId).id;
  db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,1,'draft','wa-x')").run(vid, gid);
  db.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order,owned_skills_json,skills_json) VALUES (?,?,?,?,?,?,0,'[{\"name\":\"ghost\"}]','[\"kit-x\"]')")
    .run(randomUUID(), vid, 'n1', '执行', 'agent', 'normal');
}

const byName = (list, name) => list.find(s => s.name === name);

test('discoverSystemSkills：简介取 SKILL.md 文件头，同名先扫到的目录优先，来源随目录', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-sysdir-'));
  try {
    const dirs = systemDirs(root);
    const list = discoverSystemSkills(dirs);
    assert.equal(byName(list, 'kit-x').description, '底座技能X');
    assert.equal(byName(list, 'kit-x').source, 'agents');
    assert.equal(byName(list, 'dup').description, '来自agents目录', '同名时先扫到的目录优先');
    assert.equal(byName(list, 'sys-only').source, 'dsh');
    assert.equal(byName(list, 'bundled-only').source, 'bundled');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('skills.stats：系统技能不含协议技能与工作区技能；引用者分全局/工作区；无主与缺失都有标记', async () => {
  const h = makeHarness();
  try {
    const dirs = systemDirs(h.root);
    seedGlobalSide(h.svc);
    seedWorkspaceSide(h.svc);
    const projectRoot = h.svc.workspaceSkillRoot().root;
    writeWorkspaceSkill(projectRoot, { name: 'ws-skill', files: { 'SKILL.md': skillMd('ws-skill', '工作区技能') } });
    writeWorkspaceSkill(projectRoot, { name: 'lonely', files: { 'SKILL.md': skillMd('lonely', '没人认领') } });

    /* action 只是转发，数据断言走带注入目录的 skillsStats；action 的接线在最后一个用例冒烟。 */
    const stats = h.svc.skillsStats(true, dirs);
    assert.ok(stats.workspace && stats.workspace.projectRootFound, '有 .git 时 projectRootFound=true');

    /* 系统页：协议技能与工作区技能都不出现；简介与引用计数正确。 */
    assert.ok(!byName(stats.system, 'piline-l1'), '协议技能同名目录不列');
    assert.ok(!byName(stats.system, 'ws-skill') && !byName(stats.system, 'lonely'), '工作区归属技能不列');
    const kit = byName(stats.system, 'kit-x');
    assert.equal(kit.description, '底座技能X');
    const kitScopes = kit.refs.map(r => `${r.scope}:${r.kind}`);
    assert.ok(kitScopes.includes('global:agent') && kitScopes.includes('global:node'), '全局 Agent 与节点都是引用者');
    assert.ok(kitScopes.includes('workspace:agent') && kitScopes.includes('workspace:node'), '工作区 Agent 与节点都是引用者');
    assert.ok(byName(stats.system, 'sys-only').refs.some(r => r.scope === 'global' && r.kind === 'agent'), 'Agent 的 skills 字段算引用');
    assert.ok(!byName(stats.system, 'ghost'), '只被主人认领、不在系统目录的名字不进系统页');

    /* 工作区页：磁盘目录 ∪ 主人认领的名字。 */
    const wsSkills = stats.workspace.skills;
    const wsSkill = byName(wsSkills, 'ws-skill');
    assert.equal(wsSkill.onDisk, true);
    assert.equal(wsSkill.description, '工作区技能');
    assert.deepEqual(wsSkill.owners.map(o => `${o.kind}:${o.name}`), ['agent:wa-x'], '归属＝ownedSkills 里的主人');
    const ghost = byName(wsSkills, 'ghost');
    assert.equal(ghost.onDisk, false, '只记了名字没有目录＝缺失');
    assert.deepEqual(ghost.owners.map(o => o.kind), ['node'], '缺失技能的主人定位到工作流节点');
    const lonely = byName(wsSkills, 'lonely');
    assert.equal(lonely.onDisk, true);
    assert.equal(lonely.unowned, true, '磁盘上有目录但没人认领＝无主');
    assert.deepEqual(lonely.refs, []);
    assert.ok(wsSkill.path.endsWith(join('.agents', 'skills', 'ws-skill')), '缺失/路径提示指向 <项目根>/.agents/skills/<name>');
  } finally { h.teardown(); }
});

test('skills.stats：无 .git 时 workspace.projectRootFound=false；全局路由只回系统技能与全局引用', async () => {
  const h = makeHarness({ projectRoot: false });
  try {
    const dirs = systemDirs(h.root);
    seedGlobalSide(h.svc);
    seedWorkspaceSide(h.svc);
    /* action 只是转发，数据断言走带注入目录的 skillsStats；action 的接线在最后一个用例冒烟。 */
    const stats = h.svc.skillsStats(true, dirs);
    assert.equal(stats.workspace.projectRootFound, false);
    assert.ok(stats.system.some(s => s.name === 'kit-x'));

    const globalOnly = h.svc.skillsStats(false, dirs);
    assert.equal(globalOnly.workspace, null, '全局路由不碰工作区库');
    const kit = byName(globalOnly.system, 'kit-x');
    assert.ok(kit.refs.every(r => r.scope === 'global'), '全局路由只带全局引用');
    assert.ok(kit.refs.length > 0);
  } finally { h.teardown(); }
});

test('skills.stats action 接线：工作区路由与全局路由都回系统技能与统计形状', async () => {
  const h = makeHarness();
  try {
    seedWorkspaceSide(h.svc);
    const stats = h.svc.action({ sessionId: SESSION, type: 'skills.stats', payload: {} });
    assert.ok(Array.isArray(stats.system) && stats.workspace && Array.isArray(stats.workspace.skills));
    assert.equal(typeof stats.workspace.projectRootFound, 'boolean');
    const globalOnly = h.svc.globalAction({ type: 'skills.stats' });
    assert.ok(Array.isArray(globalOnly.system));
    assert.equal(globalOnly.workspace, null);
  } finally { h.teardown(); }
});
