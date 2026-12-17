/* 技能统计（四来源模型，只读）：skills.stats 的数据口径。
   ① A 系统全局：系统技能目录（不含 4 个协议技能），同名同时存在于 A 与 B 时两条都列、
      各带同名覆盖提示（A 条目 shadowed=by-workspace，B 条目 shadowed=by-system）；
   ② B 工作区：磁盘目录（.agents 与 .dsh），归属（C/D）落到目录条目上时标签叠加（B+C/B+D/B+C+D）；
   ③ C/D：主人认领了但目录不在仍是 C/D 条目并标 missing（带应有路径）；
   ④ 全局模板的 C/D（globalOwned）在两条路由都回；项目根＝工作区路径，projectRootFound 恒为 true。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { newTestService } from '../fixtures/seed-fixture.mjs';
import { discoverSystemSkills, writeWorkspaceSkill } from '../../lib/host/domain/skills-config.js';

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
  /* 全局 Agent 归属 kit-x（只有名字、无全文——简介为空）；引用 sys-only（skills 字段）。 */
  g.prepare("INSERT INTO global_agents (id,kind,name,display_name,owned_skills_json) VALUES ('ga-x','agent','ga-x','全局X','[{\"name\":\"kit-x\"}]')").run();
  g.prepare("INSERT INTO global_agent_skills (id,agent_id,skill_key) VALUES ('gas-1','ga-x','sys-only')").run();
  /* 全局 Agent 归属模板技能 tpl-skill（全文，简介嵌在 SKILL.md 文件头）。 */
  const tplJson = JSON.stringify([{ name: 'tpl-skill', files: { 'SKILL.md': skillMd('tpl-skill', '模板里的技能') } }]);
  g.prepare("INSERT INTO global_agents (id,kind,name,display_name,owned_skills_json) VALUES ('ga-t','agent','ga-t','模板X',?)").run(tplJson);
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
  /* 节点同时归属 ws-skill 与 ghost：ws-skill 落盘后是 B+D，ghost 没有目录是缺失。 */
  db.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order,owned_skills_json,skills_json) VALUES (?,?,?,?,?,?,0,'[{\"name\":\"ws-skill\"},{\"name\":\"ghost\"}]','[\"kit-x\"]')")
    .run(randomUUID(), vid, 'n1', '执行', 'agent', 'normal');
}

const byName = (list, name) => list.find(s => s.name === name);

test('discoverSystemSkills：简介取 SKILL.md 文件头，同名先扫到的目录优先，来源与磁盘路径随目录', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-sysdir-'));
  try {
    const dirs = systemDirs(root);
    const list = discoverSystemSkills(dirs);
    assert.equal(byName(list, 'kit-x').description, '底座技能X');
    assert.equal(byName(list, 'kit-x').source, 'agents');
    assert.ok(byName(list, 'kit-x').path.endsWith(join('sys-agents', 'kit-x')), 'A 条目带磁盘路径');
    assert.equal(byName(list, 'dup').description, '来自agents目录', '同名时先扫到的目录优先');
    assert.equal(byName(list, 'sys-only').source, 'dsh');
    assert.equal(byName(list, 'bundled-only').source, 'bundled');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('skills.stats：A 系统全局不含协议技能；引用者分全局/工作区；全局模板 C/D 单列', async () => {
  const h = makeHarness();
  try {
    const dirs = systemDirs(h.root);
    seedGlobalSide(h.svc);
    seedWorkspaceSide(h.svc);
    const projectRoot = h.svc.workspaceSkillRoot().root;
    writeWorkspaceSkill(projectRoot, { name: 'ws-skill', files: { 'SKILL.md': skillMd('ws-skill', '工作区技能') } });

    /* action 只是转发，数据断言走带注入目录的 skillsStats；action 的接线在最后一个用例冒烟。 */
    const stats = h.svc.skillsStats(true, dirs);
    assert.ok(stats.workspace && stats.workspace.projectRootFound, 'projectRootFound 恒为 true');
    assert.equal(stats.workspace.projectRoot, h.ws, '项目根＝工作区路径，不向上探测 .git');

    /* A 条目：协议技能不列；来源标签 A；简介与引用计数正确。 */
    assert.ok(!byName(stats.system, 'piline-l1'), '协议技能同名目录不列');
    const kit = byName(stats.system, 'kit-x');
    assert.deepEqual(kit.sources, ['A']);
    assert.equal(kit.description, '底座技能X');
    const kitScopes = kit.refs.map(r => `${r.scope}:${r.kind}`);
    assert.ok(kitScopes.includes('global:agent') && kitScopes.includes('global:node'), '全局 Agent 与节点都是引用者');
    assert.ok(kitScopes.includes('workspace:agent') && kitScopes.includes('workspace:node'), '工作区 Agent 与节点都是引用者');
    assert.ok(byName(stats.system, 'sys-only').refs.some(r => r.scope === 'global' && r.kind === 'agent'), 'Agent 的 skills 字段算引用');

    /* 全局模板的 C/D 条目（内容嵌在定义里）：归属与简介来自 owned_skills_json。 */
    const tpl = byName(stats.globalOwned, 'tpl-skill');
    assert.ok(tpl, '全局模板归属技能单列');
    assert.deepEqual(tpl.sources, ['D']);
    assert.equal(tpl.description, '模板里的技能');
    assert.deepEqual(tpl.owners.map(o => `${o.kind}:${o.name}`), ['agent:ga-t']);
    assert.ok(tpl.refs.some(r => r.scope === 'global' && r.kind === 'agent'), '归属者同时算引用者');
    const kitOwned = byName(stats.globalOwned, 'kit-x');
    assert.ok(kitOwned && kitOwned.refs.every(r => r.scope === 'global'), 'globalOwned 只带全局引用');
    assert.ok(!byName(stats.globalOwned, 'sys-only'), 'skills 字段只算引用、不算归属，不进 globalOwned');
  } finally { h.teardown(); }
});

test('skills.stats：B 工作区标签叠加（B+D）、缺失条目仍是 C/D、同名覆盖双向提示', async () => {
  const h = makeHarness();
  try {
    const dirs = systemDirs(h.root);
    seedGlobalSide(h.svc);
    seedWorkspaceSide(h.svc);
    const projectRoot = h.svc.workspaceSkillRoot().root;
    writeWorkspaceSkill(projectRoot, { name: 'ws-skill', files: { 'SKILL.md': skillMd('ws-skill', '工作区技能') } });
    /* 同名同时存在于 A 与 B：dup 在系统目录与工作区都有。 */
    const dupDir = join(projectRoot, '.agents', 'skills', 'dup');
    mkdirSync(dupDir, { recursive: true });
    writeFileSync(join(dupDir, 'SKILL.md'), skillMd('dup', '工作区里的dup'));
    /* 工作区归属的技能落在 .dsh/skills：B 来源同样识别。 */
    const dshDir = join(projectRoot, '.dsh', 'skills', 'dsh-skill');
    mkdirSync(dshDir, { recursive: true });
    writeFileSync(join(dshDir, 'SKILL.md'), skillMd('dsh-skill', 'dsh目录技能'));
    const stats = h.svc.skillsStats(true, dirs);
    const wsSkills = stats.workspace.skills;

    /* B+C+D：ws-skill 有磁盘目录且被 Agent 与节点同时归属（多标签叠加）。 */
    const wsSkill = byName(wsSkills, 'ws-skill');
    assert.deepEqual(wsSkill.sources, ['B', 'C', 'D'], '归属落到目录条目上：B 与 C、D 叠加');
    assert.equal(wsSkill.description, '工作区技能');
    const ownerKeys = wsSkill.owners.map(o => `${o.kind}:${o.name || o.nodeKey}`).sort();
    assert.deepEqual(ownerKeys, ['agent:wa-x', 'node:n1'], '一个技能有多个主人都列出');
    assert.ok(!wsSkill.missing && !wsSkill.shadowed);

    /* 认领了但目录不在：仍是 C/D 条目，missing=true，路径指向 .agents/skills/<name>。 */
    const ghost = byName(wsSkills, 'ghost');
    assert.deepEqual(ghost.sources, ['C'], '只被认领、没有目录＝纯归属条目（这里只有节点主人，是 C）');
    assert.equal(ghost.missing, true);
    assert.ok(ghost.path.endsWith(join('.agents', 'skills', 'ghost')), '缺失条目给应有路径');
    assert.deepEqual(ghost.owners.map(o => o.kind), ['node'], '缺失技能的主人定位到工作流节点');

    /* 同名覆盖：dup 同时在系统目录与工作区目录，两条都列。 */
    const wsDup = byName(wsSkills, 'dup');
    assert.deepEqual(wsDup.sources, ['B']);
    assert.equal(wsDup.shadowed, 'by-system', 'B 条目提示覆盖了系统同名技能');
    assert.equal(wsDup.description, '工作区里的dup');
    const sysDup = byName(stats.system, 'dup');
    assert.deepEqual(sysDup.sources, ['A']);
    assert.equal(sysDup.shadowed, 'by-workspace', 'A 条目提示被工作区同名技能覆盖');

    /* .dsh/skills 里的工作区技能也算 B。 */
    assert.equal(byName(wsSkills, 'dsh-skill').sources.join(''), 'B');
  } finally { h.teardown(); }
});

test('skills.stats：无 .git 时项目根仍为工作区路径且 projectRootFound=true；全局路由回 SS 数据（A＋全局模板 C/D）', async () => {
  const h = makeHarness({ projectRoot: false });
  try {
    const dirs = systemDirs(h.root);
    seedGlobalSide(h.svc);
    seedWorkspaceSide(h.svc);
    const stats = h.svc.skillsStats(true, dirs);
    assert.equal(stats.workspace.projectRootFound, true);
    assert.equal(stats.workspace.projectRoot, h.ws);
    assert.ok(stats.system.some(s => s.name === 'kit-x'));

    const globalOnly = h.svc.skillsStats(false, dirs);
    assert.equal(globalOnly.workspace, null, '全局路由不碰工作区库');
    const kit = byName(globalOnly.system, 'kit-x');
    assert.deepEqual(kit.sources, ['A']);
    assert.ok(kit.refs.every(r => r.scope === 'global'), '全局路由只带全局引用');
    assert.ok(kit.refs.length > 0);
    assert.ok(byName(globalOnly.globalOwned, 'tpl-skill'), '全局路由也回全局模板 C/D');
    assert.ok(globalOnly.system.every(s => !s.shadowed), '全局路由没有工作区信息，不带同名覆盖提示');
  } finally { h.teardown(); }
});

test('skills.stats action 接线：工作区路由与全局路由都回四来源数据形状', async () => {
  const h = makeHarness();
  try {
    seedGlobalSide(h.svc);
    seedWorkspaceSide(h.svc);
    const stats = h.svc.action({ sessionId: SESSION, type: 'skills.stats', payload: {} });
    assert.ok(Array.isArray(stats.system) && stats.workspace && Array.isArray(stats.workspace.skills));
    assert.ok(Array.isArray(stats.globalOwned));
    assert.equal(typeof stats.workspace.projectRootFound, 'boolean');
    const globalOnly = h.svc.globalAction({ type: 'skills.stats' });
    assert.ok(Array.isArray(globalOnly.system) && Array.isArray(globalOnly.globalOwned));
    assert.equal(globalOnly.workspace, null);
  } finally { h.teardown(); }
});

test('skills.stats：全局模板节点自带的归属 Skill 也能从嵌入内容取到简介（宿主清单里没有它也不影响）', () => {
  const h = makeHarness();
  try {
    const dirs = systemDirs(h.root);
    const g = h.svc.global;
    const vid = randomUUID();
    g.prepare("INSERT INTO global_graphs (id,key,name) VALUES ('gg-node','gg-node','节点模板流程')").run();
    g.prepare("INSERT INTO global_agents (id,kind,name,display_name,owned_skills_json) VALUES ('ga-n','agent','ga-n','占位','[]')").run();
    g.prepare("INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,1,'draft','ga-n')").run(vid, 'gg-node');
    /* 节点自带 Skill，全文嵌入，简介写在 SKILL.md 文件头；宿主技能清单里没有它。 */
    const nodeJson = JSON.stringify([{ name: 'node-skill', files: { 'SKILL.md': skillMd('node-skill', '节点自带的技能') } }]);
    g.prepare("INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order,owned_skills_json,skills_json) VALUES (?,?,?,?,?,?,0,?,'[]')")
      .run(randomUUID(), vid, 'n1', '施工', 'agent', 'normal', nodeJson);
    const globalOnly = h.svc.skillsStats(false, dirs);
    const entry = byName(globalOnly.globalOwned, 'node-skill');
    assert.ok(entry, '节点自带的 C 条目进 globalOwned');
    assert.deepEqual(entry.sources, ['C']);
    assert.equal(entry.description, '节点自带的技能', '简介取节点嵌入 SKILL.md 文件头的 description');
    assert.deepEqual(entry.owners.map(o => `${o.kind}:${o.nodeName}`), ['node:施工']);
  } finally { h.teardown(); }
});
