/* 阶段 6「进 Git」：工作区的 Agent 与工作流定义落盘 <数据目录>/config/，
   一物一文件、原子写、自动同步、库空引导导入、显式导入导出与状态读数。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newTestService, TEST_LEAD } from '../fixtures/seed-fixture.mjs';
import { PilineService } from '../../lib/host/service.js';
import { safeFileStem, writeJsonAtomic } from '../../lib/host/domain/skills-config.js';

const SESSION = 'main-1';

function open(root) {
  const ws = join(root, 'ws');
  mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: [SESSION] }] } };
  return { svc: newTestService(ctx, {}), ws, close: svc => { try { svc.close(); } catch {} } };
}

function tmp() { return mkdtempSync(join(tmpdir(), 'piline-cfg-')); }

const agentsDir = root => join(root, 'ws', '.piline', 'config', 'agents');
const workflowsDir = root => join(root, 'ws', '.piline', 'config', 'workflows');

test('config files: 保存 Agent 后文件出现且内容完整，删除后消失', () => {
  const root = tmp();
  try {
    const { svc, close } = open(root);
    svc.state(SESSION);
    svc.action({ sessionId: SESSION, type: 'agent.create', payload: { name: 'cfg_writer', displayName: '写手', basePrompt: '写清楚。', skills: ['kit-git-ops'] } });
    const file = join(agentsDir(root), 'cfg_writer.json');
    assert.ok(existsSync(file), 'agent file written on create');
    const data = JSON.parse(readFileSync(file, 'utf8'));
    assert.equal(data.format, 'piline.agent');
    assert.equal(data.agent.name, 'cfg_writer');
    assert.equal(data.agent.displayName, '写手');
    assert.equal('role' in data.agent, false, 'agent config no longer carries the removed role field');
    assert.equal(data.agent.basePrompt, '写清楚。');
    assert.equal('models' in data.agent, false, 'v24: agent config no longer carries models');
    assert.deepEqual(data.agent.skills, ['kit-git-ops']);

    /* 保存（改提示词）后文件跟随更新；v0.3.0 M1 起 slug 不可变，传入不同 name 被静默忽略，文件名保持。 */
    const id = svc.db.prepare('SELECT id FROM agents WHERE name=?').get('cfg_writer').id;
    svc.action({ sessionId: SESSION, type: 'agent.save', payload: { agentId: id, basePrompt: '写更清楚。', name: 'cfg_author2' } });
    assert.equal(svc.db.prepare('SELECT name FROM agents WHERE id=?').get(id).name, 'cfg_writer', 'slug immutable on save');
    assert.ok(existsSync(join(agentsDir(root), 'cfg_writer.json')), 'filename unchanged because slug cannot change');
    const saved = JSON.parse(readFileSync(join(agentsDir(root), 'cfg_writer.json'), 'utf8'));
    assert.equal(saved.agent.basePrompt, '写更清楚。');

    svc.action({ sessionId: SESSION, type: 'agent.delete', payload: { agentId: id, confirm: true } });
    assert.ok(!existsSync(join(agentsDir(root), 'cfg_writer.json')), 'file removed after delete');
    close(svc);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('config files: 保存草稿与发布后，工作流文件内容分别正确', () => {
  const root = tmp();
  try {
    const { svc, close } = open(root);
    svc.state(SESSION);
    svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: '配置流' } });
    const key = svc.db.prepare('SELECT key FROM graphs ORDER BY created_at DESC LIMIT 1').get().key;
    const file = join(workflowsDir(root), `${key}.json`);
    const read = () => JSON.parse(readFileSync(file, 'utf8'));
    assert.ok(existsSync(file), 'workflow file written on create');
    let data = read();
    assert.equal(data.format, 'piline.workflow');
    assert.equal(data.graph.key, key);
    assert.equal(data.status, 'draft');
    assert.equal(data.nodes.length, 2, 'start+end only');
    assert.equal(data.draft, null, 'draft file has no draft field');

    /* 保存草稿：加一个指派给 test_lead 的执行节点。 */
    const versionId = svc.db.prepare('SELECT id FROM graph_versions WHERE graph_id=(SELECT id FROM graphs WHERE key=?)').get(key).id;
    const leadId = svc.db.prepare('SELECT id FROM agents WHERE name=?').get(TEST_LEAD).id;
    svc.action({ sessionId: SESSION, type: 'graph.save', payload: { versionId, name: '配置流', description: '阶段 6 夹具', nodes: [
      { key: 'start', name: '开始', nodeRole: 'start', x: 0, y: 0 },
      { key: 'do', name: '执行', nodeRole: 'normal', kind: 'agent', x: 100, y: 100, prompt: '做事', agentId: leadId, skills: [], models: [] },
      { key: 'end', name: '完成', nodeRole: 'end', x: 200, y: 0 },
    ], edges: [ { fromKey: 'start', toKey: 'do' }, { fromKey: 'do', toKey: 'end' } ] } });
    data = read();
    assert.equal(data.nodes.length, 3, 'draft save reflected');
    assert.equal(data.status, 'draft');
    assert.equal(data.defaultL1Agent, TEST_LEAD);
    assert.ok(data.agents.some(a => a.name === TEST_LEAD), 'referenced agent in file');

    /* 发布：status 变 published，draft 仍为 null。 */
    svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId } });
    data = read();
    assert.equal(data.status, 'published');
    assert.equal(data.version.number, 1);
    assert.equal(data.draft, null);

    /* 发布后再开草稿：draft 字段带上草稿快照。 */
    svc.action({ sessionId: SESSION, type: 'graph.newDraft', payload: { graphId: svc.db.prepare('SELECT id FROM graphs WHERE key=?').get(key).id } });
    data = read();
    assert.equal(data.status, 'published', 'base stays published');
    assert.equal(data.draft.number, 2, 'draft snapshot present');
    assert.deepEqual(data.draft.nodes.map(n => n.key), data.nodes.map(n => n.key), 'draft mirrors published on newDraft');
    close(svc);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('config files: 归档工作流后文件消失', () => {
  const root = tmp();
  try {
    const { svc, close } = open(root);
    svc.state(SESSION);
    svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: '要归档' } });
    const g = svc.db.prepare('SELECT id,key FROM graphs ORDER BY created_at DESC LIMIT 1').get();
    assert.ok(existsSync(join(workflowsDir(root), `${g.key}.json`)));
    svc.action({ sessionId: SESSION, type: 'graph.archive', payload: { graphId: g.id, confirm: true } });
    assert.ok(!existsSync(join(workflowsDir(root), `${g.key}.json`)), 'file removed on archive');
    close(svc);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('config files: 文件名安全——名字里的 / 与 .. 不逃出目录', () => {
  const root = tmp();
  try {
    const { svc, close } = open(root);
    svc.state(SESSION);
    /* v0.3.0 M1：slug 校验把非法字符直接挡在域层，连建库都不会发生。 */
    const beforeN = svc.db.prepare('SELECT count(*) n FROM agents WHERE deleted_at IS NULL').get().n;
    for (const bad of ['a/b', '..', 'c\\d']) {
      assert.throws(() => svc.action({ sessionId: SESSION, type: 'agent.create', payload: { name: bad } }),
        e => e.code === 'agent/slug-invalid', bad);
    }
    assert.equal(svc.db.prepare('SELECT count(*) n FROM agents WHERE deleted_at IS NULL').get().n, beforeN, 'no agent row created for illegal slugs');
    const files = existsSync(agentsDir(root)) ? readdirSync(agentsDir(root)) : [];
    assert.ok(files.every(f => /^[A-Za-z0-9._-]+\.json$/.test(f)), `flat safe names only: ${files}`);
    assert.ok(!files.some(f => f.includes('/')));
    assert.equal(safeFileStem('../../etc/passwd'), 'etc-passwd');
    assert.match(safeFileStem('..'), /^item-[0-9a-f]{8}$/, 'dot-only name falls back to a stable hashed stem');
    close(svc);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('config files: 原子写——注入失败不留残缺文件', () => {
  const dir = tmp();
  try {
    const file = join(dir, 'x', 'y.json');
    /* rename 失败：临时文件清掉，正本不受影响。 */
    writeJsonAtomic(file, { v: 1 });
    assert.throws(() => writeJsonAtomic(file, { v: 2 }, { renameSync: () => { throw new Error('rename boom'); } }), /rename boom/);
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { v: 1 }, 'original intact');
    assert.ok(readdirSync(join(dir, 'x')).every(f => f === 'y.json'), 'no temp leftover');

    /* 首次写入就失败：目录里什么都不留。 */
    const fresh = join(dir, 'f', 'g.json');
    assert.throws(() => writeJsonAtomic(fresh, { v: 1 }, { writeFileSync: () => { throw new Error('write boom'); } }), /write boom/);
    assert.ok(!existsSync(fresh));
    assert.ok(readdirSync(join(dir, 'f')).length === 0, 'no temp leftover on first-write failure');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('config files: 空库＋有文件 → 打开即导入；非空库不自动覆盖', () => {
  const root = tmp();
  try {
    const { svc, close } = open(root);
    svc.state(SESSION);
    svc.action({ sessionId: SESSION, type: 'agent.create', payload: { name: 'cfg_boot', displayName: '引导', basePrompt: '原提示词' } });
    svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: '引导流' } });
    const g = svc.db.prepare('SELECT id,key FROM graphs ORDER BY created_at DESC LIMIT 1').get();
    const versionId = svc.db.prepare('SELECT id FROM graph_versions WHERE graph_id=?').get(g.id).id;
    const leadId = svc.db.prepare('SELECT id FROM agents WHERE name=?').get(TEST_LEAD).id;
    svc.action({ sessionId: SESSION, type: 'graph.save', payload: { versionId, nodes: [
      { key: 'start', name: 'S', nodeRole: 'start', x: 0, y: 0 },
      { key: 'do', name: 'D', nodeRole: 'normal', kind: 'agent', x: 1, y: 1, prompt: 'p', agentId: leadId, skills: [], models: [] },
      { key: 'end', name: 'E', nodeRole: 'end', x: 2, y: 0 },
    ], edges: [ { fromKey: 'start', toKey: 'do' }, { fromKey: 'do', toKey: 'end' } ] } });
    svc.action({ sessionId: SESSION, type: 'graph.publish', payload: { versionId } });
    svc.action({ sessionId: SESSION, type: 'config.export', payload: {} });
    close(svc);

    /* 模拟克隆：新项目目录，只带走 config/。 */
    const cloneRoot = tmp();
    try {
      mkdirSync(join(cloneRoot, 'ws', '.piline'), { recursive: true });
      cpSync(join(root, 'ws', '.piline', 'config'), join(cloneRoot, 'ws', '.piline', 'config'), { recursive: true });
      /* 克隆库必须零种子：真实克隆出来的库是空的；默认种子会让引导导入
         按「库非空不覆盖」正确跳过，测不到目标行为。 */
      const second = newTestService({ profileContext: { dir: join(cloneRoot, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: join(cloneRoot, 'ws'), sessionIds: [SESSION] }] } }, {}, { agents: [] });
      const state = second.state(SESSION);
      assert.ok(state.agents.some(a => a.name === 'cfg_boot' && a.basePrompt === '原提示词'), 'agent imported on open');
      const graph = state.graphs.find(x => x.key === g.key);
      assert.ok(graph, 'workflow imported on open');
      assert.equal(graph.versionStatus, 'published', 'published stays published');
      /* 库里已有东西时，新文件不自动导入。 */
      writeFileSync(join(agentsDir(cloneRoot), 'late_arrival.json'), JSON.stringify({
        format: 'piline.agent', formatVersion: 1, agent: { name: 'late_arrival', displayName: '迟到者' },
      }));
      const again = second.state(SESSION);
      assert.ok(!again.agents.some(a => a.name === 'late_arrival'), 'non-empty library never auto-overrides');
      close(second);
    } finally { rmSync(cloneRoot, { recursive: true, force: true }); }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('config files: config.import 默认不覆盖；要求覆盖时覆盖', () => {
  const root = tmp();
  try {
    const { svc, close } = open(root);
    const state = svc.state(SESSION);
    const leadId = state.agents.find(a => a.name === TEST_LEAD).id;
    svc.action({ sessionId: SESSION, type: 'agent.save', payload: { agentId: leadId, basePrompt: '库里的提示词' } });
    writeFileSync(join(agentsDir(root), `${TEST_LEAD}.json`), JSON.stringify({
      format: 'piline.agent', formatVersion: 1, agent: { name: TEST_LEAD, displayName: '文件版', basePrompt: '文件里的提示词' },
    }));
    /* 同 key 工作流文件：库里已有 graph（seeded by newTestService 的 agents？不，建一个）。 */
    svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: '既有流' } });
    const g = svc.db.prepare('SELECT id,key FROM graphs ORDER BY created_at DESC LIMIT 1').get();
    writeFileSync(join(workflowsDir(root), `${g.key}.json`), JSON.stringify({
      format: 'piline.workflow', formatVersion: 1, status: 'draft',
      graph: { key: g.key, name: '文件版名字', description: '' }, version: { number: 1, defaultL1Agent: TEST_LEAD },
      defaultL1Agent: TEST_LEAD, nodes: [
        { key: 'start', name: '开始', nodeRole: 'start', x: 0, y: 0, kind: 'marker', configJson: '{}', skills: [], models: [], ownedSkills: [] },
        { key: 'end', name: '完成', nodeRole: 'end', x: 10, y: 0, kind: 'marker', configJson: '{}', skills: [], models: [], ownedSkills: [] },
      ], edges: [], assignments: [], agents: [], draft: null,
    }));

    let r = svc.action({ sessionId: SESSION, type: 'config.import', payload: {} });
    assert.ok(r.agents.some(x => x.name === TEST_LEAD && x.skipped), 'existing agent skipped by default');
    assert.equal(svc.db.prepare('SELECT base_prompt FROM agents WHERE id=?').get(leadId).base_prompt, '库里的提示词', 'prompt untouched');
    assert.ok(r.workflows.some(x => x.key === g.key && x.skipped), 'existing workflow skipped by default');
    assert.equal(svc.db.prepare('SELECT name FROM graphs WHERE id=?').get(g.id).name, '既有流');

    r = svc.action({ sessionId: SESSION, type: 'config.import', payload: { overwrite: true } });
    assert.ok(r.agents.some(x => x.name === TEST_LEAD && x.updated), 'agent overwritten');
    assert.equal(svc.db.prepare('SELECT base_prompt FROM agents WHERE id=?').get(leadId).base_prompt, '文件里的提示词');
    const wf = r.workflows.find(x => x.key === g.key);
    assert.ok(wf && wf.imported, 'workflow overwritten');
    assert.equal(svc.db.prepare('SELECT name FROM graphs WHERE id=?').get(g.id).name, '文件版名字');
    close(svc);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('config files: config.status 读数', () => {
  const root = tmp();
  try {
    const { svc, close } = open(root);
    svc.state(SESSION);
    svc.action({ sessionId: SESSION, type: 'agent.create', payload: { name: 'st_agent' } });
    svc.action({ sessionId: SESSION, type: 'graph.create', payload: { name: 'st-flow' } });
    svc.action({ sessionId: SESSION, type: 'config.export', payload: {} });
    const status = svc.action({ sessionId: SESSION, type: 'config.status', payload: {} });
    assert.equal(status.dir, join(root, 'ws', '.piline', 'config'));
    assert.equal(status.agents.count, 4, 'seeded test agents (test_lead/test_dev/Boss) + st_agent');
    assert.equal(status.workflows.count, 1);
    assert.ok(status.agents.files.includes('st_agent.json'));
    assert.ok(status.lastExportAt, 'export timestamp recorded');
    assert.equal(status.lastError, null);
    close(svc);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('config files: 导出失败时保存仍成功，状态里有警告', () => {
  const root = tmp();
  try {
    const { svc, close } = open(root);
    svc.state(SESSION);
    svc.syncAgentFile = () => { throw new Error('disk on fire'); };
    const r = svc.action({ sessionId: SESSION, type: 'agent.create', payload: { name: 'doomed_file' } });
    assert.ok(r.agents.some(a => a.name === 'doomed_file'), 'agent create still succeeds');
    assert.ok(svc.db.prepare('SELECT 1 FROM agents WHERE name=?').get('doomed_file'), 'row committed');
    const status = svc.action({ sessionId: SESSION, type: 'config.status', payload: {} });
    assert.ok(status.lastError, 'warning surfaced');
    assert.match(status.lastError.message, /agent\.create/);
    assert.match(status.lastError.message, /disk on fire/);
    /* 下一次成功的同步清掉警告。 */
    svc.syncAgentFile = PilineService.prototype.syncAgentFile;
    svc.action({ sessionId: SESSION, type: 'config.export', payload: {} });
    const after = svc.action({ sessionId: SESSION, type: 'config.status', payload: {} });
    assert.equal(after.lastError, null, 'warning cleared by successful export');
    assert.ok(existsSync(join(agentsDir(root), 'doomed_file.json')));
    close(svc);
  } finally { rmSync(root, { recursive: true, force: true }); }
});


test('config files: 设置页配置文件区块与两个按钮进了客户端构建产物', () => {
  const bundle = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');
  for (const token of [
    'pl-ws-sec-config', 'ws.configTitle', 'ws.configExportBtn', 'ws.configImportBtn',
    'ws.configImportConfirmBtn', 'config.export', 'config.import', 'toast.configExported', 'toast.configImported',
  ]) assert.ok(bundle.includes(token), `bundle missing ${token}`);
  /* 导入默认不覆盖：payload 明确 overwrite:false（产物引号风格随打包器变化）。 */
  assert.match(bundle, /['"]config\.import['"], \{ overwrite: false \}/);
});
