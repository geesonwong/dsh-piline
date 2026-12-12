/* skill.read（技能页预览，只读）：四种来源各一条 ＋ 边界。
   A 系统全局：只在系统技能目录之下读；B 工作区：.agents/.dsh 两个目录；
   C/D：磁盘有目录就从磁盘读，没有则 missing:true 并给应有路径；
   二进制文件不进内容只记名字；路径穿越一律拒绝；全局路由从库里的 owned_skills_json 取。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { newTestService } from '../fixtures/seed-fixture.mjs';

const SESSION = 'main-1';
const skillMd = (name, description) => `---\nname: ${name}\ndescription: ${description}\n---\nbody of ${name}`;

function makeHarness({ projectRoot = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'piline-skill-read-'));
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

test('skill.read source A：从系统技能目录读，简介取文件头；穿越名字拒绝', async () => {
  const h = makeHarness();
  try {
    const base = join(h.root, 'sys-agents', 'kit-x');
    mkdirSync(join(base, 'references'), { recursive: true });
    writeFileSync(join(base, 'SKILL.md'), skillMd('kit-x', '底座技能X'));
    writeFileSync(join(base, 'references', 'a.md'), 'A');

    /* A 依赖宿主的系统技能目录，数据断言走带注入目录的 skillRead；B/C/D 与 action 接线在其余用例覆盖。 */
    const r = h.svc.skillRead({ name: 'kit-x', source: 'A' }, [{ path: join(h.root, 'sys-agents'), source: 'agents' }]);
    assert.equal(r.name, 'kit-x');
    assert.equal(r.description, '底座技能X');
    assert.equal(r.files['SKILL.md'], skillMd('kit-x', '底座技能X'));
    assert.equal(r.files['references/a.md'], 'A');
    assert.ok(r.path.endsWith(join('sys-agents', 'kit-x')));

    assert.throws(() => h.svc.skillRead({ name: '../evil', source: 'A' }, [{ path: join(h.root, 'sys-agents'), source: 'agents' }]),
      /不合法或不存在/, '路径穿越一律拒绝');
    assert.throws(() => h.svc.skillRead({ name: 'no-such', source: 'A' }, [{ path: join(h.root, 'sys-agents'), source: 'agents' }]),
      /系统 Skill 目录/, '不存在的技能报 not-found');
  } finally { h.teardown(); }
});

test('skill.read source B：.agents 与 .dsh 两个工作区目录都能读', async () => {
  const h = makeHarness();
  try {
    const agentsBase = join(h.root, '.agents', 'skills');
    const dshBase = join(h.root, '.dsh', 'skills');
    mkdirSync(join(agentsBase, 'ws-a'), { recursive: true });
    writeFileSync(join(agentsBase, 'ws-a', 'SKILL.md'), skillMd('ws-a', 'agents目录技能'));
    mkdirSync(join(dshBase, 'ws-d'), { recursive: true });
    writeFileSync(join(dshBase, 'ws-d', 'SKILL.md'), skillMd('ws-d', 'dsh目录技能'));

    const a = h.svc.action({ sessionId: SESSION, type: 'skill.read', payload: { name: 'ws-a', source: 'B' } });
    assert.equal(a.description, 'agents目录技能');
    assert.ok(a.path.endsWith(join('.agents', 'skills', 'ws-a')));
    const d = h.svc.action({ sessionId: SESSION, type: 'skill.read', payload: { name: 'ws-d', source: 'B' } });
    assert.equal(d.description, 'dsh目录技能');
    assert.ok(d.path.endsWith(join('.dsh', 'skills', 'ws-d')));
    assert.throws(() => h.svc.action({ sessionId: SESSION, type: 'skill.read', payload: { name: 'ghost-b', source: 'B' } }),
      /工作区里没有/);
  } finally { h.teardown(); }
});

test('skill.read source C/D：磁盘有目录从磁盘读；认领了没目录 missing=true；二进制只记名字；带归属者', async () => {
  const h = makeHarness();
  try {
    const db = h.svc.db;
    const wsId = db.prepare('SELECT workspace_id FROM workspace_meta WHERE id=1').get().workspace_id;
    db.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,owned_skills_json) VALUES ('wa-x',?,'agent','wa-x','工作区X','[{\"name\":\"agent-skill\"},{\"name\":\"ghost\"}]')").run(wsId);
    const vid = randomUUID();
    db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES (?,?,?,'流程X')").run(randomUUID(), wsId, 'gw-x');
    const gid = db.prepare("SELECT id FROM graphs WHERE workspace_id=? AND key='gw-x'").get(wsId).id;
    db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,1,'draft','wa-x')").run(vid, gid);
    db.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order,owned_skills_json) VALUES (?,?,?,?,?,?,0,'[{\"name\":\"node-skill\"}]')")
      .run(randomUUID(), vid, 'n1', '执行', 'agent', 'normal');

    /* D：Agent 归属、磁盘有目录。 */
    const base = join(h.root, '.agents', 'skills', 'agent-skill');
    mkdirSync(join(base, 'assets'), { recursive: true });
    writeFileSync(join(base, 'SKILL.md'), skillMd('agent-skill', '有目录的归属技能'));
    writeFileSync(join(base, 'assets', 'logo.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]));

    const d = h.svc.action({ sessionId: SESSION, type: 'skill.read', payload: { name: 'agent-skill', source: 'D' } });
    assert.equal(d.description, '有目录的归属技能');
    assert.deepEqual(Object.keys(d.files).sort(), ['SKILL.md'], '二进制不进 files');
    assert.deepEqual(d.binaries, ['assets/logo.png'], '二进制只记名字');
    assert.deepEqual(d.owners.map(o => `${o.kind}:${o.name || o.nodeKey}`), ['agent:wa-x'], '归属者一并返回');

    /* C：节点归属、磁盘没有目录 → missing:true ＋ 应有路径。 */
    const c = h.svc.action({ sessionId: SESSION, type: 'skill.read', payload: { name: 'node-skill', source: 'C' } });
    assert.equal(c.missing, true);
    assert.deepEqual(Object.keys(c.files), []);
    assert.ok(c.path.endsWith(join('.agents', 'skills', 'node-skill')), '给出应有路径');
    assert.deepEqual(c.owners.map(o => o.kind), ['node']);

    /* D：Agent 归属、目录不在 → 同样 missing，归属者是 Agent。 */
    const ghost = h.svc.action({ sessionId: SESSION, type: 'skill.read', payload: { name: 'ghost', source: 'D' } });
    assert.equal(ghost.missing, true);
    assert.deepEqual(ghost.owners.map(o => `${o.kind}:${o.name || o.nodeKey}`), ['agent:wa-x']);
    assert.throws(() => h.svc.action({ sessionId: SESSION, type: 'skill.read', payload: { name: 'nobody', source: 'C' } }),
      /工作区里没有「nobody」/, '没人认领且目录不在的名字按不存在处理');

    /* source 非法被拒。 */
    assert.throws(() => h.svc.action({ sessionId: SESSION, type: 'skill.read', payload: { name: 'agent-skill', source: 'Z' } }),
      /source/);
  } finally { h.teardown(); }
});

test('skill.read 全局路由：C/D 从全局模板的 owned_skills_json 取内容，owner 可定位主人', async () => {
  const h = makeHarness();
  try {
    const g = h.svc.global;
    const seed = (id, name, files) => g.prepare('INSERT INTO global_agents (id,kind,name,display_name,owned_skills_json) VALUES (?,?,?,?,?)')
      .run(id, 'agent', name, name, JSON.stringify([{ name: 'tpl-skill', files }]));
    seed('ga-1', 'ga-1', { 'SKILL.md': skillMd('tpl-skill', '来自第一个主人'), 'notes.md': 'v1' });
    seed('ga-2', 'ga-2', { 'SKILL.md': skillMd('tpl-skill', '来自第二个主人'), 'logo.png': '\u0000PNG' });

    const first = h.svc.globalAction({ type: 'skill.read', payload: { name: 'tpl-skill', source: 'D' } });
    assert.equal(first.description, '来自第一个主人', '不给 owner 取第一个主人');
    assert.deepEqual(first.owners.map(o => o.name), ['ga-1', 'ga-2'], '主人都列出');
    const second = h.svc.globalAction({ type: 'skill.read', payload: { name: 'tpl-skill', source: 'D', owner: { kind: 'agent', name: 'ga-2' } } });
    assert.equal(second.description, '来自第二个主人', 'owner 定位到指定主人');
    assert.deepEqual(second.binaries, ['logo.png'], '二进制内容不进 files 只记名字');
    assert.throws(() => h.svc.globalAction({ type: 'skill.read', payload: { name: 'no-such-tpl', source: 'D' } }),
      /全局模板里没有/);
  } finally { h.teardown(); }
});
