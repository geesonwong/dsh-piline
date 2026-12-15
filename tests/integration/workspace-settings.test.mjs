/* WS 设置页（阶段 3a，interaction-spec-v1 §6.30）门禁用例。
   覆盖：workspaceInfo 字段与计数（未归档任务/工作流、未删除 Agent 分 kind 计）；
   workspace.prompt.preview 的层序与标题、缺省 nodeId、非法 nodeId/agentId 报 400、
   预览与 promptLayers 输出一致；WS 页签与页面接线存在（源码级断言，沿用既有写法）；
   新增文案键中英齐全。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService, agentBasePrompt } from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';
import { promptLayers, PROMPT_LAYER_PROJECT_TITLE, PROMPT_LAYER_AGENT_TITLE, PROMPT_LAYER_NODE_TITLE } from '../../lib/host/domain/task-engine.js';
import { SCHEMA_VERSION } from '../../lib/host/core/migrator.js';
import { readClientFile, readClientSource } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-ws-settings-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

const PROJ = 'PROJ-MARKER-本项目只许用简体中文汇报';
const NODE = 'NODE-MARKER-只做黑盒施工，完成后 piline_node_complete。';

function insertPublishedGraph(svc, { graphId = 'g1', versionId = 'gv1', nodeId = 'gn1', status = 'published' } = {}) {
  const db = svc.db;
  db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES (?,?,?,?)").run(graphId, svc.workspaceId, `key-${graphId}`, `工作流-${graphId}`);
  /* 已发布版本不可变（触发器），先以草稿插入节点再发布。 */
  db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,'draft','test_lead')")
    .run(versionId, graphId, 1);
  db.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,prompt) VALUES (?,?,?,?,?,?,?)")
    .run(nodeId, versionId, 'n1', '实现节点', 'agent', 'normal', NODE);
  if (status === 'published') {
    db.prepare("UPDATE graph_versions SET status='published', published_at=?, published_by='ui' WHERE id=?").run(Date.now(), versionId);
  }
}

test('workspaceInfo: 字段与计数正确（未归档任务/工作流、Agent 分 kind 计）', () => {
  const { root, ws, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const db = svc.db;
    const before = svc.state('main-1').workspaceInfo;
    assert.equal(before.workspacePath, ws);
    assert.ok(before.dbPath.endsWith('piline.db'), `dbPath: ${before.dbPath}`);
    assert.equal(before.schemaVersion, SCHEMA_VERSION);
    assert.equal(before.taskCount, db.prepare('SELECT count(*) n FROM tasks WHERE archived_at IS NULL').get().n, 'taskCount matches live SQL');
    assert.equal(before.graphCount, db.prepare('SELECT count(*) n FROM graphs WHERE archived_at IS NULL').get().n, 'graphCount matches live SQL');
    const seededAgents = db.prepare("SELECT count(*) n FROM agents WHERE deleted_at IS NULL AND kind='agent'").get().n;
    const seededHumans = db.prepare("SELECT count(*) n FROM agents WHERE deleted_at IS NULL AND kind='human'").get().n;
    assert.equal(before.agentCount, seededAgents);
    assert.equal(before.humanCount, seededHumans);
    assert.ok(before.agentCount > 0, 'fixture provides agent-kind agents');

    insertPublishedGraph(svc);
    db.prepare("INSERT INTO tasks (id,workspace_id,graph_id,graph_version_id,display_id,root_session_id,title,l1_agent_id,status) VALUES (?,?,?,?,?,?,?,'test_lead','not_started')")
      .run('t1', svc.workspaceId, 'g1', 'gv1', 'T001', 'main-1', '计数用任务');
    db.prepare("INSERT INTO tasks (id,workspace_id,graph_id,graph_version_id,display_id,root_session_id,title,l1_agent_id,status,archived_at) VALUES (?,?,?,?,?,?,?,'test_lead','not_started',?)")
      .run('t2', svc.workspaceId, 'g1', 'gv1', 'T002', 'main-1', '已归档任务', Date.now());

    const after = svc.state('main-1').workspaceInfo;
    assert.equal(after.taskCount, db.prepare('SELECT count(*) n FROM tasks WHERE archived_at IS NULL').get().n, 'seed baseline + 1 unarchived, archived excluded');
    assert.equal(after.graphCount, db.prepare('SELECT count(*) n FROM graphs WHERE archived_at IS NULL').get().n);
    assert.equal(after.agentCount, seededAgents);
    assert.equal(after.humanCount, seededHumans);
  } finally { close(svc, root); }
});

test('workspace.prompt.preview: 层序/标题与 promptLayers 逐字节一致；缺省 nodeId 只有两层', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    svc.setProjectPrompt({ prompt: PROJ });
    const agentRow = svc.db.prepare("SELECT * FROM agents WHERE id='test_lead'").get();
    const agentPrompt = agentBasePrompt(agentRow);

    const noNode = svc.action({ sessionId: 'main-1', type: 'workspace.prompt.preview', payload: { agentId: 'test_lead' } });
    const expectedNoNode = promptLayers({ projectPrompt: PROJ, agentPrompt });
    assert.equal(noNode.text, expectedNoNode, 'matches promptLayers verbatim (no node)');
    const i1 = noNode.text.indexOf(PROMPT_LAYER_PROJECT_TITLE);
    const i2 = noNode.text.indexOf(PROMPT_LAYER_AGENT_TITLE);
    assert.ok(i1 >= 0 && i2 > i1, 'project layer before agent layer');
    assert.ok(!noNode.text.includes(PROMPT_LAYER_NODE_TITLE), 'mission/node layer omitted without nodeId');

    insertPublishedGraph(svc);
    const withNode = svc.action({ sessionId: 'main-1', type: 'workspace.prompt.preview', payload: { agentId: 'test_lead', nodeId: 'gn1' } });
    const expectedNode = promptLayers({ projectPrompt: PROJ, agentPrompt, mission: NODE, missionTitle: PROMPT_LAYER_NODE_TITLE });
    assert.equal(withNode.text, expectedNode, 'matches promptLayers verbatim (with node)');
    const j1 = withNode.text.indexOf(PROMPT_LAYER_PROJECT_TITLE);
    const j2 = withNode.text.indexOf(PROMPT_LAYER_AGENT_TITLE);
    const j3 = withNode.text.indexOf(PROMPT_LAYER_NODE_TITLE);
    assert.ok(j1 >= 0 && j2 > j1 && j3 > j2, `layer order: ${j1},${j2},${j3}`);
    assert.ok(withNode.text.includes(NODE), 'node prompt body present');
  } finally { close(svc, root); }
});

test('workspace.prompt.preview: 非法输入报 400', () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  try {
    svc.ensure('main-1');
    const act = payload => svc.action({ sessionId: 'main-1', type: 'workspace.prompt.preview', payload });
    assert.throws(() => act({}), e => e.status === 400, 'missing agentId');
    assert.throws(() => act({ agentId: 'no-such-agent' }), e => e.status === 400 && e.code === 'workspace.prompt/invalid', 'unknown agent');
    insertPublishedGraph(svc);
    /* 草稿版本的节点不属于已发布工作流 */
    insertPublishedGraph(svc, { graphId: 'g2', versionId: 'gv2', nodeId: 'gn2', status: 'draft' });
    assert.throws(() => act({ agentId: 'test_lead', nodeId: 'gn2' }), e => e.status === 400 && e.code === 'workspace.prompt/invalid', 'draft-version node rejected');
    assert.throws(() => act({ agentId: 'test_lead', nodeId: 'no-such-node' }), e => e.status === 400, 'unknown node');
    const ok = act({ agentId: 'test_lead', nodeId: 'gn1' });
    assert.ok(ok.text.includes(NODE), 'published node still previews');
    /* human Agent 不参与预览 */
    const human = svc.db.prepare("SELECT id FROM agents WHERE deleted_at IS NULL AND kind='human' LIMIT 1").get();
    if (human) assert.throws(() => act({ agentId: human.id }), e => e.status === 400, 'human agent rejected');
  } finally { close(svc, root); }
});

test('客户端源码级断言：WS 页签、页面接线与预览 action 均存在', () => {
  const src = readClientSource();
  assert.ok(src.includes("['tasks', 'workflows', 'agents', 'skills', 'settings']"), 'workspace tab list gains skills and keeps settings');
  /* v0.2 模块化：页签表在 features/shells/WorkspacePanel.tsx（key → 文案键映射），页面在 features/settings/WorkspaceSettingsPage.tsx。 */
  const panel = readClientFile('features/shells/WorkspacePanel.tsx'), page = readClientFile('features/settings/WorkspaceSettingsPage.tsx');
  assert.match(panel, /settings: 'nav\.tabSettings'/, 'settings tab uses nav.tabSettings');
  assert.ok(panel.includes('tr(TAB_I18N[key])'), 'tab labels resolve through tr()');
  assert.ok(panel.includes("tab === 'settings' && state ? <div className=\"pl-page pl-page-settings\"><WorkspaceSettingsPage"), 'WS page rendered');
  assert.ok(page.includes("act('workspace.prompt.save', { prompt: draft }"), 'save wired to workspace.prompt.save');
  assert.ok(page.includes("queryAction('workspace', 'workspace.prompt.preview', {"), 'preview wired to workspace.prompt.preview');
  assert.ok(src.includes("tr('ws.projectPromptEmptyHint')"), 'empty hint key used');
  assert.ok(src.includes('workspaceInfo'), 'workspaceInfo consumed');
});

test('新增文案键 ws.* 中英齐全', () => {
  const dict = JSON.parse(readFileSync(join(here, 'docs/i18n-dictionary-v1.json'), 'utf8'));
  const wsKeys = Object.keys(dict.zh).filter(k => k.startsWith('ws.'));
  assert.ok(wsKeys.length >= 20, `ws.* keys: ${wsKeys.length}`);
  for (const key of wsKeys) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `missing en: ${key}`);
    assert.ok(String(dict.zh[key]).trim().length > 0, `empty zh: ${key}`);
    assert.ok(String(dict.en[key]).trim().length > 0, `empty en: ${key}`);
  }
});
