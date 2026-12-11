/* 归属技能（v17）：数据形状/校验规则/迁移/两个复制工具/启动前存在性校验。
   校验规则来自第 0 阶段实测：
   ① 技能名以 SKILL.md 文件头 name 为准，目录名不参与；
   ② 撞名按宿主清单判定（系统目录 + 运行时协议技能），拿不到清单时退回扫目录；
   ③ 同一次复制里两个主人同名不同内容是硬冲突，必须停止并点名。 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { PilineService } from '../lib/host/service.js';
import { ensureDatabase, SCHEMA_VERSION } from '../lib/host/lifecycle.js';
import { registerAutomation } from '../lib/host/tools.js';
import { newTestService, TEST_LEAD } from './helpers/seed-fixture.mjs';
import { openDemo } from './helpers/demo-fixture.mjs';
import {
  discoverSystemSkillNames, findProjectRoot, ownedSkillsConflictErrors, parseSkillFrontmatter,
  parseOwnedSkills, validateOwnedSkills, writeOwnedSkills, writeWorkspaceSkill,
  readWorkspaceSkill, discoverWorkspaceSkills,
} from '../lib/host/owned-skills.js';
import { skillRefsExceptOwners } from '../lib/shared/owned-skills.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const workspaceSchemaPath = join(here, '..', 'db', 'workspace', 'schema.sql');
const globalSchemaPath = join(here, '..', 'db', 'global', 'schema.sql');
const globalDesignPath = join(here, '..', 'db', 'global', 'design.sql');
const SESSION = 'main-1';

const skillFile = (name, description = 'fixture') => `---\nname: ${name}\ndescription: ${description}\n---\nbody of ${name}`;
const owned = (name, files = {}) => ({ name, files: { 'SKILL.md': skillFile(name), ...files } });
const errorsOf = (input, options = {}) => validateOwnedSkills(input, options).errors.join('\n');

/* ===== 1. 校验函数：每条拒绝规则 ===== */

test('ownedSkills: 合法形状通过，并归一成文件头里的 name', () => {
  const result = validateOwnedSkills([{ name: 'caller-name', files: { 'SKILL.md': skillFile('real-name'), 'references/x.md': 'x' } }]);
  assert.equal(result.ok, true, result.errors.join('；'));
  assert.equal(result.skills.length, 1);
  assert.equal(result.skills[0].name, 'real-name', '目录名以文件头 name 为准，不取调用方字段');
  assert.deepEqual(Object.keys(result.skills[0].files).sort(), ['SKILL.md', 'references/x.md']);
  assert.equal(validateOwnedSkills(undefined).ok, true, '缺省＝没有归属技能');
  assert.equal(validateOwnedSkills('[]').ok, true, '存库形态的 JSON 字符串也接受');
});

test('ownedSkills: 名字规则以文件头 name 为准（小写字母/数字/单连字符）', () => {
  assert.match(errorsOf([{ name: 'x', files: { 'SKILL.md': skillFile('Bad_Name') } }]), /不合法/);
  assert.match(errorsOf([{ name: 'x', files: { 'SKILL.md': skillFile('a--b') } }]), /不合法/);
  assert.match(errorsOf([{ name: 'x', files: { 'SKILL.md': skillFile('-lead') } }]), /不合法/);
  assert.match(errorsOf([{ name: 'x', files: { 'SKILL.md': skillFile('Lead') } }]), /不合法/);
});

test('ownedSkills: files 必须有 SKILL.md，文件头必须有 name 与 description', () => {
  assert.match(errorsOf([{ name: 'a-b', files: { 'README.md': 'x' } }]), /必须有 SKILL\.md/);
  assert.match(errorsOf([{ name: 'a-b', files: { 'SKILL.md': 'no frontmatter' } }]), /YAML 文件头/);
  assert.match(errorsOf([{ name: 'a-b', files: { 'SKILL.md': '---\ndescription: d\n---\n' } }]), /缺少 name/);
  assert.match(errorsOf([{ name: 'a-b', files: { 'SKILL.md': '---\nname: a-b\n---\n' } }]), /缺少 description/);
});

test('ownedSkills: 文件键拒绝穿越、绝对路径、反斜杠、空字节与目录键', () => {
  const bad = key => errorsOf([{ name: 'a-b', files: { 'SKILL.md': skillFile('a-b'), [key]: 'x' } }]);
  assert.match(bad('../evil.md'), /“\.\.”|路径穿越/);
  assert.match(bad('/etc/passwd'), /不能以 \/ 开头/);
  assert.match(bad('references\\x.md'), /反斜杠/);
  assert.match(bad('references/\0x.md'), /空字节/);
  assert.match(bad('references/'), /是目录/);
  assert.match(errorsOf([{ name: 'a-b', files: { 'SKILL.md': skillFile('a-b'), 'x.md': 42 } }]), /必须是字符串/);
});

test('ownedSkills: 同一主人内重名拒绝；与宿主技能同名拒绝', () => {
  assert.match(errorsOf([owned('a-b'), owned('a-b')]), /同一主人内重复/);
  assert.match(errorsOf([owned('kit-git-ops')], { reservedNames: ['kit-git-ops'] }), /与宿主已有 Skill 同名/);
  assert.equal(validateOwnedSkills([owned('mine')], { reservedNames: ['other'] }).ok, true);
});

test('ownedSkills: 文件头解析支持引号与块标量', () => {
  assert.deepEqual(parseSkillFrontmatter('---\nname: "a-b"\ndescription: >-\n  x\n---\n'), { name: 'a-b', description: '>-' });
  assert.equal(parseSkillFrontmatter('nope'), null);
});

test('ownedSkills: 同一次复制里同名不同内容是冲突，同名同内容可合并', () => {
  const one = { label: '节点 n1', skills: [{ name: 'dup-skill', files: { 'SKILL.md': skillFile('dup-skill') } }] };
  const same = { label: 'Agent dev', skills: [{ name: 'dup-skill', files: { 'SKILL.md': skillFile('dup-skill') } }] };
  assert.deepEqual(ownedSkillsConflictErrors([one, same]), []);
  const different = { label: 'Agent dev', skills: [{ name: 'dup-skill', files: { 'SKILL.md': '---\nname: dup-skill\ndescription: other\n---\n' } }] };
  const errors = ownedSkillsConflictErrors([one, different]);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /节点 n1/);
  assert.match(errors[0], /Agent dev/);
});

test('ownedSkills: 系统技能目录扫描跳过 .system，目录本身带 SKILL.md 也算一个技能', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-sysskills-'));
  try {
    mkdirSync(join(root, 'skills', 'real-skill'), { recursive: true });
    writeFileSync(join(root, 'skills', 'real-skill', 'SKILL.md'), skillFile('real-skill'));
    mkdirSync(join(root, 'skills', '.system', 'hidden-skill'), { recursive: true });
    writeFileSync(join(root, 'skills', '.system', 'hidden-skill', 'SKILL.md'), skillFile('hidden-skill'));
    mkdirSync(join(root, 'bundle'), { recursive: true });
    writeFileSync(join(root, 'bundle', 'SKILL.md'), skillFile('bundle-skill'));
    assert.deepEqual(discoverSystemSkillNames([join(root, 'skills'), join(root, 'bundle')]).sort(), ['bundle-skill', 'real-skill']);
    /* 目录名与文件头 name 不一致时，清单取文件头 name。 */
    writeFileSync(join(root, 'skills', 'real-skill', 'SKILL.md'), skillFile('header-wins'));
    assert.deepEqual(discoverSystemSkillNames([join(root, 'skills')]), ['header-wins']);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

/* ===== 2. 项目根与落盘 ===== */

test('findProjectRoot: 向上找到第一个含 .git 的目录；找不到回退工作区路径', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-root-'));
  try {
    mkdirSync(join(root, '.git'));
    const ws = join(root, 'packages', 'app');
    mkdirSync(ws, { recursive: true });
    assert.deepEqual(findProjectRoot(ws), { root, found: true });
    assert.deepEqual(findProjectRoot(join(tmpdir(), 'piline-no-git-xyz')), { root: join(tmpdir(), 'piline-no-git-xyz'), found: false });
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('writeOwnedSkills: 写到 .agents/skills/<文件头 name>/，已存在同名目录跳过不覆盖', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-write-'));
  try {
    const first = writeOwnedSkills(root, [owned('a-skill', { 'references/x.md': 'hello' })]);
    assert.equal(first.skipped.length, 0);
    assert.equal(readFileSync(join(root, '.agents', 'skills', 'a-skill', 'SKILL.md'), 'utf8'), skillFile('a-skill'));
    assert.equal(readFileSync(join(root, '.agents', 'skills', 'a-skill', 'references', 'x.md'), 'utf8'), 'hello');
    const again = writeOwnedSkills(root, [owned('a-skill')]);
    assert.deepEqual(again.skipped, ['a-skill']);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

/* ===== 3. 迁移 016 → 017（两库） ===== */

test('migration v17: 两库都新增 owned_skills_json，默认 []，数据保留', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-v17-'));
  try {
    const wsPath = join(root, 'ws', '.piline', 'piline.db');
    mkdirSync(join(root, 'ws', '.piline'), { recursive: true });
    const legacyWs = readFileSync(workspaceSchemaPath, 'utf8')
      .replace(/^\s*owned_skills_json TEXT NOT NULL DEFAULT '\[\]',\n/gm, '');
    assert.ok(!legacyWs.includes('owned_skills_json TEXT NOT NULL'), 'fixture 真的去掉了 v17 列');
    const wsDb = new DatabaseSync(wsPath);
    wsDb.exec(legacyWs);
    wsDb.prepare("INSERT INTO agents (id,workspace_id,kind,name) VALUES ('old-agent','ws-1','agent','old-agent')").run();
    wsDb.prepare("INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,16,'ws-1',?,1)").run(join(root, 'ws'));
    wsDb.close();
    const upWs = ensureDatabase(wsPath, { kind: 'workspace', schemaPath: workspaceSchemaPath, workspaceId: 'ws-1', workspacePath: join(root, 'ws') });
    assert.equal(upWs.schemaVersion, SCHEMA_VERSION);
    assert.equal(SCHEMA_VERSION, 17, 'schema bumped to 17 (owned_skills_json)');
    for (const table of ['agents', 'graph_nodes']) {
      const col = upWs.db.prepare(`SELECT dflt_value d FROM pragma_table_info('${table}') WHERE name='owned_skills_json'`).get();
      assert.ok(col, `${table}.owned_skills_json exists after migration`);
      assert.equal(String(col.d), "'[]'", `${table}.owned_skills_json defaults to []`);
    }
    assert.equal(upWs.db.prepare("SELECT owned_skills_json o FROM agents WHERE id='old-agent'").get().o, '[]', 'old rows keep the default');
    upWs.db.close();

    const globalPath = join(root, 'global', 'global.db');
    mkdirSync(join(root, 'global'), { recursive: true });
    const legacyGlobal = readFileSync(globalSchemaPath, 'utf8');
    const legacyDesign = readFileSync(globalDesignPath, 'utf8')
      .replace(/^\s*owned_skills_json TEXT NOT NULL DEFAULT '\[\]',\n/gm, '');
    assert.ok(!legacyDesign.includes('owned_skills_json TEXT NOT NULL'), 'global fixture 真的去掉了 v17 列');
    const gDb = new DatabaseSync(globalPath);
    gDb.exec(legacyGlobal);
    gDb.exec(legacyDesign);
    gDb.prepare("INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,16,'test','0.9.0')").run();
    gDb.close();
    const upGlobal = ensureDatabase(globalPath, { kind: 'global', schemaPath: globalSchemaPath, instanceId: 'test' });
    assert.equal(upGlobal.schemaVersion, SCHEMA_VERSION);
    for (const table of ['global_agents', 'global_graph_nodes']) {
      const col = upGlobal.db.prepare(`SELECT dflt_value d FROM pragma_table_info('${table}') WHERE name='owned_skills_json'`).get();
      assert.ok(col, `${table}.owned_skills_json exists after migration`);
      assert.equal(String(col.d), "'[]'");
    }
    upGlobal.db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('piline_workflow_update: 节点 ownedSkills 落库时也归一到文件头 name', async () => {
  const h = makeHarness();
  try {
    await h.call('piline_workflow_create', { name: '节点技能图' });
    const graph = (await h.call('piline_workflow_list', {})).graphs.find(g => g.name === '节点技能图');
    const nodes = [
      { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
      { key: 'n1', name: '执行', nodeRole: 'normal', kind: 'agent', prompt: '做事', assigneeKind: 'agent', agentId: TEST_LEAD,
        ownedSkills: [{ name: 'caller-alias', files: { 'SKILL.md': skillFile('node-owned') } }] },
      { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
    ];
    const edges = [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }];
    await h.call('piline_workflow_update', { versionId: graph.versionId, nodes, edges });
    const row = h.svc.db.prepare("SELECT owned_skills_json,skills_json FROM graph_nodes WHERE graph_version_id=? AND key='n1'").get(graph.versionId);
    assert.deepEqual(JSON.parse(row.owned_skills_json), [{ name: 'node-owned', files: { 'SKILL.md': skillFile('node-owned') } }]);
  } finally { h.teardown(); }
});

/* ===== 4. 两个 instantiate 工具 ===== */

function makeHarness({ projectRoot = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'piline-instantiate-'));
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  if (projectRoot) mkdirSync(join(root, '.git'));
  const profileDir = join(root, 'profile');
  const ctx = {
    profileContext: { dir: profileDir },
    workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] },
  };
  const svc = newTestService(ctx, {});
  const defs = {};
  let skillList = [];
  const listSkills = async () => skillList;
  svc.ctx.skills = { list: listSkills };
  const fakeCtx = {
    inject: null,
    get: () => null,
    skills: { register: () => () => {}, list: listSkills },
    commands: { register: () => () => {} },
    tools: { register: def => { defs[def.name] = def; } },
    on: () => {},
    effect: fn => { fn(); return () => {}; },
    profileContext: ctx.profileContext,
    workspaceRegistry: ctx.workspaceRegistry,
  };
  const dispose = registerAutomation(fakeCtx, svc);
  svc.state(SESSION);
  const call = (name, args) => defs[name].execute(args, { agent: { id: SESSION }, callId: `call-${name}` });
  const teardown = () => {
    try { dispose?.(); } catch {}
    try { svc.close(); } catch {}
    rmSync(root, { recursive: true, force: true });
  };
  return { root, ws, svc, call, defs, setSkills: list => { skillList = list; }, teardown };
}

/* 全局模板：start → n1（指派 ga-dev，节点自带 node-skill）→ end；
   ga-dev 自带 agent-skill 与 base-skill；默认 L1 是 ga-lead。 */
function seedGlobalTemplate(h, { nodeSkill = owned('node-skill', { 'references/x.md': 'ref' }), agentSkill = owned('agent-skill'), conflict = false } = {}) {
  const g = h.svc.global;
  g.prepare(`INSERT INTO global_agents (id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt,model,owned_skills_json)
    VALUES ('ga-lead','agent','ga-lead','全局负责人','负责人','#123456','leadseed','你是负责人','', '[]')`).run();
  g.prepare(`INSERT INTO global_agents (id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt,model,owned_skills_json)
    VALUES ('ga-dev','agent','ga-dev','全局开发','开发','#654321','devseed','你是开发','', ?)`)
    .run(JSON.stringify([agentSkill]));
  g.prepare("INSERT INTO global_agent_skills (id,agent_id,skill_key) VALUES ('gas-dev-base','ga-dev','base-skill')").run();
  g.prepare("INSERT INTO global_graphs (id,key,name,description) VALUES ('gg-1','gg','全局模板','测试')").run();
  g.prepare(`INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id,published_at,published_by)
    VALUES ('ggv-1','gg-1',1,'published','ga-lead',?, 'test')`).run(Date.now());
  const node = g.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,owned_skills_json,sort_order)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  node.run('gg-s', 'ggv-1', 'start', '开始', 'marker', 'start', 0, 0, '', '[]', 0);
  node.run('gg-n1', 'ggv-1', 'n1', '开发', 'agent', 'normal', 0, 100, '写代码', JSON.stringify(conflict ? [owned('node-skill')] : [nodeSkill]), 1);
  node.run('gg-e', 'ggv-1', 'end', '完成', 'marker', 'end', 0, 200, '', '[]', 2);
  g.prepare(`INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
    VALUES ('gg-a1','ggv-1','n1','agent','agent','ga-dev','{"name":"ga-dev"}')`).run();
  const edge = g.prepare("INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES (?,?,?,?,'flow')");
  edge.run('gg-e1', 'ggv-1', 'start', 'n1');
  edge.run('gg-e2', 'ggv-1', 'n1', 'end');
}

test('piline_workflow_instantiate: 复制 Agent/指派/归属技能，工作区只记名字', async () => {
  const h = makeHarness();
  try {
    /* 调用方给的 name（caller-alias）与文件头 name（node-skill）不同：落盘必须用文件头名。 */
    seedGlobalTemplate(h, { nodeSkill: { name: 'caller-alias', files: { 'SKILL.md': skillFile('node-skill'), 'references/x.md': 'ref' } } });
    const result = await h.call('piline_workflow_instantiate', { graphId: 'shared:graph:gg-1' });
    assert.ok(result.graphId, '返回新工作区工作流 id');
    assert.equal(result.agents.length, 2, '默认 L1 + 节点指派 Agent 都复制');
    for (const entry of result.agents) assert.equal(entry.reused, false);

    const graph = h.svc.db.prepare('SELECT * FROM graphs WHERE id=?').get(result.graphId);
    assert.ok(graph, '工作区里有新工作流');
    const version = h.svc.db.prepare('SELECT * FROM graph_versions WHERE id=?').get(result.versionId);
    assert.equal(version.status, 'draft', '复制出来是可编辑草稿');
    assert.equal(version.default_l1_agent_id, result.agents.find(a => a.templateId === 'ga-lead').agentId);

    const devCopyId = result.agents.find(a => a.templateId === 'ga-dev').agentId;
    const assignment = h.svc.db.prepare("SELECT * FROM node_assignments WHERE graph_version_id=? AND node_key='n1'").get(result.versionId);
    assert.equal(assignment.agent_id, devCopyId, '节点指派改指向工作区副本');

    const dev = h.svc.db.prepare('SELECT * FROM agents WHERE id=?').get(devCopyId);
    assert.equal(dev.name, 'ga-dev', '名字照搬');
    assert.equal(dev.display_name, '全局开发');
    assert.equal(dev.role, '开发');
    assert.equal(dev.avatar_color, '#654321');
    assert.equal(dev.base_prompt, '你是开发');
    assert.deepEqual(JSON.parse(dev.owned_skills_json), [{ name: 'agent-skill' }], '工作区副本只记名字，不存内容');
    const devSkills = h.svc.db.prepare('SELECT skill_key FROM agent_skills WHERE agent_id=? ORDER BY skill_key').all(devCopyId).map(r => r.skill_key);
    assert.deepEqual(devSkills, ['agent-skill', 'base-skill'], '归属技能名并入原有 skills 字段');

    const node = h.svc.db.prepare("SELECT * FROM graph_nodes WHERE graph_version_id=? AND key='n1'").get(result.versionId);
    assert.deepEqual(JSON.parse(node.owned_skills_json), [{ name: 'node-skill' }]);
    assert.deepEqual(JSON.parse(node.skills_json), ['node-skill'], '节点归属技能名并进节点 skills');

    assert.equal(result.skills.length, 2);
    assert.equal(readFileSync(join(h.root, '.agents', 'skills', 'node-skill', 'SKILL.md'), 'utf8'), skillFile('node-skill'));
    assert.equal(readFileSync(join(h.root, '.agents', 'skills', 'node-skill', 'references', 'x.md'), 'utf8'), 'ref');
    assert.equal(readFileSync(join(h.root, '.agents', 'skills', 'agent-skill', 'SKILL.md'), 'utf8'), skillFile('agent-skill'));

    /* 第二次复制：Agent 同名同类型复用；技能目录已存在 → 跳过且不覆盖。 */
    writeFileSync(join(h.root, '.agents', 'skills', 'node-skill', 'SKILL.md'), 'sentinel');
    const again = await h.call('piline_workflow_instantiate', { graphId: 'gg-1' });
    assert.ok(again.graphId && again.graphId !== result.graphId);
    for (const entry of again.agents) assert.equal(entry.reused, true);
    assert.deepEqual([...again.skipped].sort(), ['agent-skill', 'node-skill']);
    assert.equal(readFileSync(join(h.root, '.agents', 'skills', 'node-skill', 'SKILL.md'), 'utf8'), 'sentinel', '跳过不覆盖');
  } finally { h.teardown(); }
});

test('piline_workflow_instantiate: 同一次复制两个主人同名不同内容 → 报错点名', async () => {
  const h = makeHarness();
  try {
    seedGlobalTemplate(h, { conflict: true, agentSkill: { name: 'node-skill', files: { 'SKILL.md': '---\nname: node-skill\ndescription: 另一个内容\n---\n' } } });
    await assert.rejects(
      () => h.call('piline_workflow_instantiate', { graphId: 'gg-1' }),
      /同时声明|内容不同|撞目录/,
    );
    assert.equal(h.svc.db.prepare("SELECT count(*) n FROM graphs WHERE key LIKE 'shared-%'").get().n, 0, '冲突时不落工作区副本');
  } finally { h.teardown(); }
});

test('piline_workflow_instantiate: 与宿主清单里的技能同名 → 拒绝（分组 source 判定）', async () => {
  const h = makeHarness();
  try {
    seedGlobalTemplate(h);
    h.setSkills([{ name: 'node-skill', source: 'user-agents' }]);
    await assert.rejects(
      () => h.call('piline_workflow_instantiate', { graphId: 'gg-1' }),
      /与宿主已有 Skill 同名/,
    );
  } finally { h.teardown(); }
});

test('piline_workflow_instantiate: 找不到 .git 项目根时落工作区路径并给警告', async () => {
  const h = makeHarness({ projectRoot: false });
  try {
    seedGlobalTemplate(h);
    const result = await h.call('piline_workflow_instantiate', { graphId: 'gg-1' });
    assert.match(result.warnings.join('\n'), /未找到含 \.git 的项目根/);
    assert.ok(existsSync(join(h.ws, '.agents', 'skills', 'node-skill', 'SKILL.md')), '落在工作区路径本身');
  } finally { h.teardown(); }
});

test('piline_agent_instantiate: 只复制 Agent 并写它的归属技能；再次调用复用', async () => {
  const h = makeHarness();
  try {
    seedGlobalTemplate(h);
    const first = await h.call('piline_agent_instantiate', { agentId: 'shared:agent:ga-dev' });
    assert.equal(first.agents.length, 1);
    assert.equal(first.agents[0].reused, false);
    const copy = h.svc.db.prepare('SELECT * FROM agents WHERE id=?').get(first.agentId);
    assert.equal(copy.name, 'ga-dev');
    assert.deepEqual(JSON.parse(copy.owned_skills_json), [{ name: 'agent-skill' }]);
    assert.ok(existsSync(join(h.root, '.agents', 'skills', 'agent-skill', 'SKILL.md')));
    const second = await h.call('piline_agent_instantiate', { agentId: 'ga-dev' });
    assert.equal(second.agents[0].reused, true);
    assert.deepEqual(second.skipped, ['agent-skill']);
  } finally { h.teardown(); }
});

test('piline_workflow_validate/publish 也跑归属技能校验（含协议技能撞名）', async () => {
  const h = makeHarness();
  try {
    const wsId = h.svc.workspaceId;
    h.svc.db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g-bad',?,'g-bad','坏技能图')").run(wsId);
    h.svc.db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('g-bad-v1','g-bad',1,'draft',?)").run(TEST_LEAD);
    const node = h.svc.db.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,prompt,owned_skills_json,sort_order)
      VALUES (?,?,?,?,?,?,?,?,?)`);
    node.run('g-bad-s', 'g-bad-v1', 'start', '开始', 'marker', 'start', '', '[]', 0);
    node.run('g-bad-n1', 'g-bad-v1', 'n1', '执行', 'agent', 'normal', '做事', JSON.stringify([owned('piline-node')]), 1);
    node.run('g-bad-e', 'g-bad-v1', 'end', '完成', 'marker', 'end', '', '[]', 2);
    h.svc.db.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id)
      VALUES ('g-bad-a1','g-bad-v1','n1','agent','agent',?)`).run(TEST_LEAD);
    const edge = h.svc.db.prepare("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES (?,?,?,?,'flow')");
    edge.run('g-bad-e1', 'g-bad-v1', 'start', 'n1');
    edge.run('g-bad-e2', 'g-bad-v1', 'n1', 'end');

    const checked = await h.call('piline_workflow_validate', { versionId: 'g-bad-v1' });
    assert.equal(checked.ok, false);
    assert.ok(checked.errors.some(e => /piline-node/.test(e) && /宿主已有 Skill 同名/.test(e)), checked.errors.join('；'));
    await assert.rejects(() => h.call('piline_workflow_publish', { versionId: 'g-bad-v1' }), /宿主已有 Skill 同名/);
  } finally { h.teardown(); }
});

test('发布校验：主人自带且内容嵌入的技能豁免清单核验；只记名字的仍要核验', async () => {
  const h = makeHarness();
  try {
    /* 全局模板（草稿）：节点自带 node-skill、默认 L1 自带 agent-skill（内容都嵌在 ownedSkills 里），
       宿主清单里没有这两个名字——它们天然存在，不进核验集合；L1 引用的 base-skill 仍要核验。 */
    const g = h.svc.global;
    g.prepare(`INSERT INTO global_agents (id,kind,name,display_name,role,base_prompt,owned_skills_json)
      VALUES ('ga-lead','agent','tpl-lead','模板负责人','负责人','x',?)`).run(JSON.stringify([{ name: 'agent-skill', files: { 'SKILL.md': skillFile('agent-skill') } }]));
    g.prepare("INSERT INTO global_agent_skills (id,agent_id,skill_key) VALUES ('gas-lead-base','ga-lead','base-skill')").run();
    g.prepare("INSERT INTO global_graphs (id,key,name,description) VALUES ('gg-ex','gg-ex','豁免模板','测试')").run();
    g.prepare(`INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id)
      VALUES ('gg-ex-v1','gg-ex',1,'draft','ga-lead')`).run();
    const gnode = g.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,owned_skills_json,sort_order)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
    gnode.run('ggx-s', 'gg-ex-v1', 'start', '开始', 'marker', 'start', 0, 0, '', '[]', 0);
    gnode.run('ggx-n1', 'gg-ex-v1', 'n1', '执行', 'agent', 'normal', 0, 100, '做', JSON.stringify([{ name: 'node-skill', files: { 'SKILL.md': skillFile('node-skill') } }]), 1);
    gnode.run('ggx-e', 'gg-ex-v1', 'end', '完成', 'marker', 'end', 0, 200, '', '[]', 2);
    g.prepare("INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json) VALUES ('ggx-a1','gg-ex-v1','n1','agent','agent','ga-lead','{}')").run();
    g.prepare("INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ggx-e1','gg-ex-v1','start','n1','flow')").run();
    g.prepare("INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ggx-e2','gg-ex-v1','n1','end','flow')").run();
    h.setSkills([{ name: 'base-skill', source: 'user-agents' }]);
    const wanted = h.svc.publishWantedSkills('gg-ex-v1', 'global');
    assert.deepEqual([...wanted].sort(), ['base-skill'], '嵌入内容的自带技能不进核验集合，引用名仍要核验');
    await h.svc.globalAction({ type: 'graph.publish', payload: { versionId: 'gg-ex-v1' } });
    assert.equal(g.prepare("SELECT status FROM global_graph_versions WHERE id='gg-ex-v1'").get().status, 'published',
      '清单里没有的自带技能不挡发布');

    /* 工作区副本形态：节点只记名字、磁盘上没有 → 发布仍被拒。 */
    const wsId = h.svc.workspaceId;
    h.svc.db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g-ref',?,'g-ref','名字副本图')").run(wsId);
    h.svc.db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('g-ref-v1','g-ref',1,'draft',?)").run(TEST_LEAD);
    const node = h.svc.db.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,prompt,owned_skills_json,sort_order)
      VALUES (?,?,?,?,?,?,?,?,?)`);
    node.run('g-ref-s', 'g-ref-v1', 'start', '开始', 'marker', 'start', '', '[]', 0);
    node.run('g-ref-n1', 'g-ref-v1', 'n1', '执行', 'agent', 'normal', '做事', JSON.stringify([{ name: 'ws-missing' }]), 1);
    node.run('g-ref-e', 'g-ref-v1', 'end', '完成', 'marker', 'end', '', '[]', 2);
    const edge = h.svc.db.prepare("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES (?,?,?,?,'flow')");
    edge.run('g-ref-e1', 'g-ref-v1', 'start', 'n1');
    edge.run('g-ref-e2', 'g-ref-v1', 'n1', 'end');
    const refWanted = h.svc.publishWantedSkills('g-ref-v1', 'workspace');
    assert.ok(refWanted.has('ws-missing'), '只记名字的副本形态仍进核验集合');
    await assert.rejects(
      () => h.svc.publishSkillsCheck('g-ref-v1', 'workspace'),
      error => { assert.match(error.message, /ws-missing/); assert.match(error.message, /工作流不能发布/); return true; },
      '磁盘上没有的名字副本仍拒绝发布');
  } finally { h.teardown(); }
});

test('发布校验：嵌入的自带技能名与 skills 引用同名并存也豁免（同图任一节点嵌入即算存在）', async () => {
  const h = makeHarness();
  try {
    const g = h.svc.global;
    g.prepare(`INSERT INTO global_agents (id,kind,name,display_name,role,base_prompt,owned_skills_json)
      VALUES ('ga-lead','agent','tpl-lead2','模板负责人','负责人','x','[]')`).run();
    g.prepare("INSERT INTO global_graphs (id,key,name,description) VALUES ('gg-dup','gg-dup','并存模板','测试')").run();
    g.prepare(`INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id)
      VALUES ('gg-dup-v1','gg-dup',1,'draft','ga-lead')`).run();
    const gnode = g.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,skills_json,owned_skills_json,sort_order)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
    gnode.run('ggd-s', 'gg-dup-v1', 'start', '开始', 'marker', 'start', 0, 0, '', '[]', '[]', 0);
    /* A 节点：skills 引用与 ownedSkills 嵌入同名并存（Lead 迁移的真实形态）。 */
    gnode.run('ggd-n1', 'gg-dup-v1', 'n1', '执行', 'agent', 'normal', 0, 100, '做',
      JSON.stringify(['kit-git-ops', 'node-own']), JSON.stringify([{ name: 'node-own', files: { 'SKILL.md': skillFile('node-own') } }]), 1);
    /* B 节点：只在 skills 里引用同一个名字，自己不带 ownedSkills。 */
    gnode.run('ggd-n2', 'gg-dup-v1', 'n2', '复核', 'agent', 'normal', 0, 200, '查',
      JSON.stringify(['node-own']), '[]', 2);
    gnode.run('ggd-e', 'gg-dup-v1', 'end', '完成', 'marker', 'end', 0, 300, '', '[]', '[]', 3);
    g.prepare("INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json) VALUES ('ggd-a1','gg-dup-v1','n1','agent','agent','ga-lead','{}')").run();
    g.prepare("INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json) VALUES ('ggd-a2','gg-dup-v1','n2','agent','agent','ga-lead','{}')").run();
    const edge = g.prepare("INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES (?,?,?,?,'flow')");
    edge.run('ggd-e1', 'gg-dup-v1', 'start', 'n1');
    edge.run('ggd-e2', 'gg-dup-v1', 'n1', 'n2');
    edge.run('ggd-e3', 'gg-dup-v1', 'n2', 'end');
    /* 宿主清单只有 kit-git-ops：node-own 因 A 节点嵌入全文而豁免，B 节点的引用不再挡发布。 */
    h.setSkills([{ name: 'kit-git-ops', source: 'user-agents' }]);
    const wanted = h.svc.publishWantedSkills('gg-dup-v1', 'global');
    assert.deepEqual([...wanted].sort(), ['kit-git-ops'], '嵌入名从引用列表与节点 skills 里一并豁免');
    await h.svc.globalAction({ type: 'graph.publish', payload: { versionId: 'gg-dup-v1' } });
    assert.equal(g.prepare("SELECT status FROM global_graph_versions WHERE id='gg-dup-v1'").get().status, 'published',
      'skills 与 ownedSkills 同名并存（嵌入全文）发布通过');
  } finally { h.teardown(); }
});

/* ===== 5. 启动前存在性校验 ===== */

function seedSkillGraph(svc) {
  const wsId = svc.workspaceId;
  svc.db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g-skill',?,'g-skill','技能校验流程')").run(wsId);
  svc.db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('g-skill-v1','g-skill',1,'draft',?)").run(TEST_LEAD);
  const node = svc.db.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,prompt,skills_json,sort_order)
    VALUES (?,?,?,?,?,?,?,?,?)`);
  node.run('g-skill-s', 'g-skill-v1', 'start', '开始', 'marker', 'start', '', '[]', 0);
  node.run('g-skill-n1', 'g-skill-v1', 'n1', '执行', 'agent', 'normal', '做事', '["missing-skill"]', 1);
  node.run('g-skill-e', 'g-skill-v1', 'end', '完成', 'marker', 'end', '', '[]', 2);
  svc.db.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id)
    VALUES ('g-skill-a1','g-skill-v1','n1','agent','agent',?)`).run(TEST_LEAD);
  const edge = svc.db.prepare("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES (?,?,?,?,'flow')");
  edge.run('g-skill-e1', 'g-skill-v1', 'start', 'n1');
  edge.run('g-skill-e2', 'g-skill-v1', 'n1', 'end');
  svc.db.prepare("UPDATE graph_versions SET status='published', published_at=?, published_by='test' WHERE id='g-skill-v1'").run(Date.now());
}

test('piline_run: 节点或 Agent 引用的技能缺失时任务不启动，并点名缺哪几个', async () => {
  const h = makeHarness();
  try {
    openDemo(h.svc, SESSION);
    seedSkillGraph(h.svc);
    h.svc.db.prepare("INSERT INTO agent_skills (id,agent_id,skill_key) VALUES ('as-missing','test-lead','agent-missing')").run();
    h.svc.ctx.skills = { list: async () => [{ name: 'kit-git-ops', source: 'user-agents' }] };
    await assert.rejects(
      () => h.svc.runTask({ graphId: 'g-skill', title: '缺技能任务', description: '验证启动拦截' }, { id: SESSION }),
      error => {
        assert.match(error.message, /任务不能启动/);
        assert.match(error.message, /missing-skill/);
        assert.match(error.message, /agent-missing/);
        return true;
      },
    );
    const row = h.svc.db.prepare("SELECT status FROM tasks WHERE title='缺技能任务'").get();
    assert.ok(row, '任务行已建（便于补齐技能后重跑）');
    assert.equal(row.status, 'not_started', '缺失时不得进入 running');

    h.svc.ctx.skills = { list: async () => [{ name: 'missing-skill', source: 'user-project' }, { name: 'agent-missing', source: 'user-project' }] };
    const run = await h.svc.runTask({ graphId: 'g-skill', title: '补齐技能任务', description: '技能齐了' }, { id: SESSION });
    assert.equal(run.l1Pending, true, '无 subagent provider 时如实返回 l1Pending');
    assert.equal(h.svc.db.prepare("SELECT status FROM tasks WHERE title='补齐技能任务'").get().status, 'running', '技能齐了任务正常启动');
  } finally { h.teardown(); }
});

test('ownedSkills 端到端：piline_agent_create 接受 ownedSkills，写入库并按文件头 name 归位', async () => {
  const h = makeHarness();
  try {
    const created = await h.call('piline_agent_create', {
      name: '技能主人',
      ownedSkills: [{ name: 'caller-alias', files: { 'SKILL.md': skillFile('owned-by-agent') } }],
    });
    const agent = created.agents.find(a => a.name === '技能主人');
    assert.ok(agent);
    const row = h.svc.db.prepare('SELECT owned_skills_json FROM agents WHERE id=?').get(agent.id);
    assert.deepEqual(JSON.parse(row.owned_skills_json), [{ name: 'owned-by-agent', files: { 'SKILL.md': skillFile('owned-by-agent') } }]);
  } finally { h.teardown(); }
});

test('ownedSkills: 宿主清单里非协议名的 runtime 技能同名也拒绝（不只看四个协议名）', async () => {
  const h = makeHarness();
  try {
    h.setSkills([{ name: 'runtime-custom', source: 'runtime' }]);
    await assert.rejects(
      () => h.call('piline_agent_create', { name: '运行时撞名', ownedSkills: [owned('runtime-custom')] }),
      /与宿主已有 Skill 同名/,
    );
  } finally { h.teardown(); }
});

test('ownedSkills: 与系统目录同名的 Agent 归属技能在保存时被拒绝', async () => {
  const h = makeHarness();
  try {
    await assert.rejects(
      () => h.call('piline_agent_create', { name: '撞名主人', ownedSkills: [owned('piline-node')] }),
      /与宿主已有 Skill 同名/,
    );
    assert.equal(h.svc.db.prepare("SELECT count(*) n FROM agents WHERE name='撞名主人'").get().n, 0, '拒绝时不落库');
  } finally { h.teardown(); }
});

/* ===== 6. 工作区归属技能目录（v17 阶段 2）：原子写、覆盖、撞名、引用拦截 ===== */

test('writeOwnedSkills 原子写：写到一半失败时目标目录不存在，也没有临时残留', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-atomic-'));
  try {
    assert.throws(() => writeOwnedSkills(root, [owned('half-skill', { 'a.md': 'one', 'b.md': 'two' })], {
      writeFile: (path, content) => {
        if (String(path).endsWith('b.md')) throw new Error('disk full');
        writeFileSync(path, content, 'utf8');
      },
    }), /disk full/);
    assert.equal(existsSync(join(root, '.agents', 'skills', 'half-skill')), false, '没有写一半的残缺目录');
    const leftovers = existsSync(join(root, '.agents', 'skills')) ? readdirSync(join(root, '.agents', 'skills')) : [];
    assert.deepEqual(leftovers, [], `临时目录必须清理干净，实际残留：${leftovers.join(',')}`);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('writeWorkspaceSkill：同名覆盖（删掉旧版本多余文件），成功时不留临时/备份目录', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-ws-skill-'));
  try {
    writeWorkspaceSkill(root, owned('mine-skill', { 'references/old.md': 'old', 'stale.md': 'stale' }));
    writeWorkspaceSkill(root, owned('mine-skill', { 'references/new.md': 'new' }));
    const dir = join(root, '.agents', 'skills', 'mine-skill');
    assert.equal(readFileSync(join(dir, 'references', 'new.md'), 'utf8'), 'new');
    assert.equal(existsSync(join(dir, 'references', 'old.md')), false, '覆盖后旧文件不残留');
    assert.equal(existsSync(join(dir, 'stale.md')), false, '覆盖后旧文件不残留');
    assert.deepEqual(readdirSync(join(root, '.agents', 'skills')), ['mine-skill'], '没有 .tmp/.old 残留');
    assert.deepEqual(discoverWorkspaceSkills(root).map(({ path, ...rest }) => rest), [{ name: 'mine-skill', description: 'fixture' }], 'discoverWorkspaceSkills 现在还带磁盘路径 path');
    const read = readWorkspaceSkill(root, 'mine-skill');
    assert.deepEqual(read.files, { 'SKILL.md': skillFile('mine-skill'), 'references/new.md': 'new' });
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('writeWorkspaceSkill 原子写：覆盖时失败保留旧目录且不留临时目录', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-ws-atomic-'));
  try {
    const dir = writeWorkspaceSkill(root, owned('keep-skill', { 'old.md': 'old' }));
    assert.throws(() => writeWorkspaceSkill(root, owned('keep-skill', { 'new.md': 'new' }), {
      writeFile: () => { throw new Error('boom'); },
    }), /boom/);
    assert.equal(readFileSync(join(dir, 'old.md'), 'utf8'), 'old', '失败时旧目录原样保留');
    assert.equal(existsSync(join(dir, 'new.md')), false);
    assert.deepEqual(readdirSync(join(root, '.agents', 'skills')), ['keep-skill'], '没有 .tmp/.old 残留');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('piline_skill_save：文件名以 SKILL.md 文件头为准，写盘并出现在 catalog.ownedSkills', async () => {
  const h = makeHarness();
  try {
    const saved = await h.call('piline_skill_save', {
      name: 'caller-alias',
      files: { 'SKILL.md': skillFile('workspace-skill', '工作区技能'), 'references/x.md': 'x' },
    });
    assert.equal(saved.skill.name, 'workspace-skill');
    assert.equal(saved.skill.description, '工作区技能');
    assert.equal(readFileSync(join(h.root, '.agents', 'skills', 'workspace-skill', 'SKILL.md'), 'utf8'), skillFile('workspace-skill', '工作区技能'));
    assert.equal(readFileSync(join(h.root, '.agents', 'skills', 'workspace-skill', 'references', 'x.md'), 'utf8'), 'x');
    const catalog = await h.svc.catalog(SESSION);
    assert.deepEqual(catalog.ownedSkills.map(({ path, ...rest }) => rest), [{ name: 'workspace-skill', description: '工作区技能' }]);
  } finally { h.teardown(); }
});

test('piline_skill_save：缺 SKILL.md、路径穿越、与宿主技能同名一律拒绝且不落盘', async () => {
  const h = makeHarness();
  try {
    h.setSkills([{ name: 'kit-git-ops', source: 'user-agents' }]);
    await assert.rejects(() => h.call('piline_skill_save', { files: { 'README.md': 'x' } }), /必须有 SKILL\.md/);
    await assert.rejects(() => h.call('piline_skill_save', { files: { 'SKILL.md': skillFile('ok-skill'), '../evil.md': 'x' } }), /路径穿越/);
    await assert.rejects(() => h.call('piline_skill_save', { files: { 'SKILL.md': skillFile('kit-git-ops') } }), /与宿主已有 Skill 同名/);
    assert.equal(existsSync(join(h.root, '.agents', 'skills')), false, '被拒时不创建目录');
  } finally { h.teardown(); }
});

test('piline_skill_delete：被 Agent / 节点引用时拒绝并点名来源，解除引用后删除成功', async () => {
  const h = makeHarness();
  try {
    const files = { 'SKILL.md': skillFile('shared-skill') };
    await h.call('piline_skill_save', { files });
    await h.call('piline_agent_update', { agentId: TEST_LEAD, ownedSkills: [{ name: 'shared-skill' }] });
    await assert.rejects(() => h.call('piline_skill_delete', { name: 'shared-skill' }), error => {
      assert.match(error.message, /仍被引用/);
      assert.match(error.message, new RegExp(TEST_LEAD));
      return true;
    });
    assert.ok(existsSync(join(h.root, '.agents', 'skills', 'shared-skill')), '被拒时目录还在');

    /* 解除 Agent 引用，改成节点引用：仍然拒绝，来源换成工作流 / 节点。 */
    await h.call('piline_agent_update', { agentId: TEST_LEAD, ownedSkills: [], skills: [] });
    await h.call('piline_workflow_create', { name: '技能引用图' });
    const graph = (await h.call('piline_workflow_list', {})).graphs.find(g => g.name === '技能引用图');
    await h.call('piline_workflow_update', {
      versionId: graph.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '执行', nodeRole: 'normal', kind: 'agent', prompt: '做事', assigneeKind: 'agent', agentId: TEST_LEAD, ownedSkills: [{ name: 'shared-skill' }] },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    });
    await assert.rejects(() => h.call('piline_skill_delete', { name: 'shared-skill' }), /技能引用图.*执行|执行.*技能引用图/);

    /* 清空节点引用后可以删掉目录，磁盘与 catalog 同步清空。 */
    await h.call('piline_workflow_update', {
      versionId: graph.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '执行', nodeRole: 'normal', kind: 'agent', prompt: '做事', assigneeKind: 'agent', agentId: TEST_LEAD, ownedSkills: [], skills: [] },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    });
    const deleted = await h.call('piline_skill_delete', { name: 'shared-skill' });
    assert.equal(deleted.deleted, 'shared-skill');
    assert.equal(existsSync(join(h.root, '.agents', 'skills', 'shared-skill')), false);
    await assert.rejects(() => h.call('piline_skill_delete', { name: 'shared-skill' }), /不存在/);
  } finally { h.teardown(); }
});

test('piline_skill_delete：引用者只有当前主人自己时放行并把主人字段一并摘掉；有其它引用者照旧拦下；取消归属后目录仍在、统计页标无主', async () => {
  const h = makeHarness();
  try {
    /* ① 两个主人同时引用：即使带上当前主人标识也拦下。 */
    await h.call('piline_skill_save', { files: { 'SKILL.md': skillFile('solo-skill') } });
    await h.call('piline_agent_update', { agentId: TEST_LEAD, ownedSkills: [{ name: 'solo-skill' }] });
    const other = await h.call('piline_agent_create', { name: '另一个主人', displayName: '另一个主人' });
    const otherAgent = other.agents.find(a => a.name === '另一个主人');
    await h.call('piline_agent_update', { agentId: otherAgent.id, ownedSkills: [{ name: 'solo-skill' }] });
    await assert.rejects(
      () => h.call('piline_skill_delete', { name: 'solo-skill', owner: { kind: 'agent', name: TEST_LEAD } }),
      error => {
        assert.match(error.message, /仍被引用/);
        assert.match(error.message, new RegExp(TEST_LEAD));
        return true;
      },
    );
    assert.ok(existsSync(join(h.root, '.agents', 'skills', 'solo-skill')), '被拦时目录还在');

    /* ② 解除第二个主人的引用后，唯一引用者＝当前主人：放行，且主人身上的
       归属字段（owned_skills_json）与技能字段（agent_skills）同步清掉。 */
    await h.call('piline_agent_update', { agentId: otherAgent.id, ownedSkills: [], skills: [] });
    const deleted = await h.call('piline_skill_delete', { name: 'solo-skill', owner: { kind: 'agent', name: TEST_LEAD } });
    assert.equal(deleted.deleted, 'solo-skill');
    assert.equal(existsSync(join(h.root, '.agents', 'skills', 'solo-skill')), false, '目录删除');
    const lead = h.svc.db.prepare('SELECT owned_skills_json FROM agents WHERE id=?').get(TEST_LEAD);
    assert.deepEqual(JSON.parse(lead.owned_skills_json), [], '归属字段清掉');
    const leadSkills = h.svc.db.prepare('SELECT skill_key FROM agent_skills WHERE agent_id=?').all(TEST_LEAD).map(r => r.skill_key);
    assert.equal(leadSkills.includes('solo-skill'), false, '技能字段清掉');
  } finally { h.teardown(); }
});

test('取消归属：主人字段清掉后磁盘目录保留，WS 统计页仍按 B（工作区目录）列出', async () => {
  const h = makeHarness();
  try {
    await h.call('piline_skill_save', { files: { 'SKILL.md': skillFile('disowned-skill', '将被取消归属') } });
    await h.call('piline_agent_update', { agentId: TEST_LEAD, ownedSkills: [{ name: 'disowned-skill' }] });

    /* 弹框「取消归属」＝从主人的归属与技能字段里移除（保存主人后生效）；磁盘目录不动。 */
    await h.call('piline_agent_update', { agentId: TEST_LEAD, ownedSkills: [], skills: [] });

    assert.ok(existsSync(join(h.root, '.agents', 'skills', 'disowned-skill')), '磁盘目录保留');
    const stats = h.svc.action({ sessionId: SESSION, type: 'skills.stats', payload: {} });
    const row = (stats.workspace.skills || []).find(s => s.name === 'disowned-skill');
    assert.ok(row, 'WS 统计页仍列出该技能');
    assert.deepEqual(row.sources, ['B'], '没有归属者后只剩工作区目录来源');
    assert.equal(row.owners.length, 0, '主人字段清掉后没有归属者');
    assert.ok(row.path.endsWith(join('.agents', 'skills', 'disowned-skill')), '磁盘上有目录');
  } finally { h.teardown(); }
});

test('工作区 Agent / 节点保存接受只记名字的 ownedSkills，并把名字并进 skills', async () => {
  const h = makeHarness();
  try {
    await h.call('piline_skill_save', { files: { 'SKILL.md': skillFile('name-only') } });
    await h.call('piline_agent_update', { agentId: TEST_LEAD, ownedSkills: [{ name: 'name-only' }], skills: ['kit-git-ops'] });
    const agent = h.svc.db.prepare('SELECT owned_skills_json FROM agents WHERE id=?').get(TEST_LEAD);
    assert.deepEqual(JSON.parse(agent.owned_skills_json), [{ name: 'name-only' }], '只记名字，不存内容');
    const agentSkills = h.svc.db.prepare('SELECT skill_key FROM agent_skills WHERE agent_id=? ORDER BY skill_key').all(TEST_LEAD).map(r => r.skill_key);
    assert.deepEqual(agentSkills, ['kit-git-ops', 'name-only'], '归属技能名并进 skills');

    await h.call('piline_workflow_create', { name: '只记名字图' });
    const graph = (await h.call('piline_workflow_list', {})).graphs.find(g => g.name === '只记名字图');
    await h.call('piline_workflow_update', {
      versionId: graph.versionId,
      nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', kind: 'marker' },
        { key: 'n1', name: '执行', nodeRole: 'normal', kind: 'agent', prompt: '做事', assigneeKind: 'agent', agentId: TEST_LEAD, ownedSkills: [{ name: 'name-only' }] },
        { key: 'end', name: '完成', nodeRole: 'end', kind: 'marker' },
      ],
      edges: [{ fromKey: 'start', toKey: 'n1' }, { fromKey: 'n1', toKey: 'end' }],
    });
    const node = h.svc.db.prepare('SELECT owned_skills_json,skills_json FROM graph_nodes WHERE graph_version_id=? AND key=?').get(graph.versionId, 'n1');
    assert.deepEqual(JSON.parse(node.owned_skills_json), [{ name: 'name-only' }]);
    assert.deepEqual(JSON.parse(node.skills_json), ['name-only'], '节点归属技能名并进 skills');
    /* 只记名字的工作区节点也要能通过发布校验（内容在磁盘目录）。 */
    await h.call('piline_workflow_publish', { versionId: graph.versionId });
    const version = h.svc.db.prepare('SELECT status FROM graph_versions WHERE id=?').get(graph.versionId);
    assert.equal(version.status, 'published');
  } finally { h.teardown(); }
});

test('模板（全局）仍要求归属技能带全文：只记名字的 Agent / 节点被拒绝', async () => {
  const h = makeHarness();
  try {
    h.svc.ensureGlobal();
    h.svc.global.prepare("INSERT INTO global_agents (id,kind,name,display_name) VALUES ('ga-x','agent','ga-x','全局 X')").run();
    await assert.rejects(
      () => h.call('piline_agent_update', { agentId: 'ga-x', scope: 'global', ownedSkills: [{ name: 'only-name' }] }),
      /缺少 files 对象/,
    );
  } finally { h.teardown(); }
});

test('面板 action：skill.save / skill.get / skill.get 读编辑内容 / skill.delete 与工具同源', async () => {
  const h = makeHarness();
  try {
    const saved = await h.svc.action({ sessionId: SESSION, type: 'skill.save', payload: { files: { 'SKILL.md': skillFile('panel-skill', '面板技能'), 'references/x.md': 'X' } } });
    assert.equal(saved.skill.name, 'panel-skill');
    assert.equal(saved.skill.description, '面板技能');
    assert.deepEqual(saved.skills.map(({ path, ...rest }) => rest), [{ name: 'panel-skill', description: '面板技能' }]);

    const got = await h.svc.action({ sessionId: SESSION, type: 'skill.get', payload: { name: 'panel-skill' } });
    assert.deepEqual(got.skill.files, { 'SKILL.md': skillFile('panel-skill', '面板技能'), 'references/x.md': 'X' });

    const deleted = await h.svc.action({ sessionId: SESSION, type: 'skill.delete', payload: { name: 'panel-skill' } });
    assert.equal(deleted.deleted, 'panel-skill');
    assert.deepEqual(deleted.skills, []);
    assert.throws(() => h.svc.action({ sessionId: SESSION, type: 'skill.get', payload: { name: 'panel-skill' } }), /不存在或不可读/);
  } finally { h.teardown(); }
});

test('readWorkspaceSkill：目录里有二进制文件时拒绝编辑，绝不按文本读坏原文件', async () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-binary-'));
  try {
    const dir = writeWorkspaceSkill(root, owned('bin-skill'));
    mkdirSync(join(dir, 'assets'), { recursive: true });
    writeFileSync(join(dir, 'assets', 'logo.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]));
    assert.throws(() => readWorkspaceSkill(root, 'bin-skill'), /binary file not editable/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

/* 技能统计页预览「引用」小节的取数口径（Geeson 拍板 D1 A）：refs 里与 owners
   scope＋kind＋名字都相同的条目是主人自己，不算引用。 */
test('skillRefsExceptOwners: 主人同时出现在 refs 里时被剔除，其余使用者保留', () => {
  const owners = [{ scope: 'global', kind: 'agent', name: 'Mike', displayName: 'Mike（Arch）' }];
  const refs = [
    { scope: 'global', kind: 'agent', name: 'Mike' },
    { scope: 'global', kind: 'node', graphName: '迭代', nodeKey: 's3', nodeName: 'S3 里程碑施工' },
  ];
  const rest = skillRefsExceptOwners(refs, owners);
  assert.equal(rest.length, 1);
  assert.equal(rest[0].graphName, '迭代');
});

test('skillRefsExceptOwners: 主人不在 refs 里时引用清单为空', () => {
  const owners = [{ scope: 'workspace', kind: 'node', graphName: '发布', nodeKey: 'r1' }];
  assert.deepEqual(skillRefsExceptOwners([], owners), []);
  assert.deepEqual(skillRefsExceptOwners([{ scope: 'workspace', kind: 'node', graphName: '发布', nodeKey: 'r1' }], owners), []);
});

test('skillRefsExceptOwners: 多主人各剔除；同名不同 scope/kind 不误伤', () => {
  const owners = [
    { scope: 'global', kind: 'agent', name: 'Mike' },
    { scope: 'workspace', kind: 'agent', name: 'Larry' },
  ];
  const refs = [
    { scope: 'global', kind: 'agent', name: 'Mike' },
    { scope: 'workspace', kind: 'agent', name: 'Larry' },
    { scope: 'workspace', kind: 'node', graphName: '迭代', nodeKey: 's3' },
    { scope: 'global', kind: 'node', graphName: '迭代', nodeKey: 's3' },
  ];
  const rest = skillRefsExceptOwners(refs, owners);
  assert.equal(rest.length, 2, '两个主人都被剔除，剩下两条节点引用');
  assert.ok(rest.every(r => r.kind === 'node'));
});
