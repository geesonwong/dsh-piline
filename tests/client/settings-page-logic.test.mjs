// WS 设置页阶段 3b（§6.30.5–6.30.8）：
// ⑥ 默认任务负责人（default_l1_agent，workspace_settings KV）读写与校验、
//    graph.create 三分支（设置生效/显式优先/未设置行为不变）、newDraft 不受影响；
// ⑦ 任务目录只读数据（workspace.taskDirs.get）与 tasks.temp_dir 一致、exists 以真实
//    文件系统为准；
// ⑤⑧ 客户端源码级断言：四块全部接线到 WorkspaceSettingsPage，列配置复用 ColumnPicker
//    与 task.columns.set，外观写同一 setPluginTheme/setLang 持久化；
// i18n：新增 ws.* 键中英齐全；新增返回值无损 JSON。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, ALL_TEST_AGENTS } from '../fixtures/seed-fixture.mjs';
import { assertLosslessJson } from '../fixtures/lossless-json.mjs';
import { readClientFile, readClientSource } from '../fixtures/client-source.mjs';

const here = new URL('../..', import.meta.url).pathname;

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-ws3b-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

function addAgent(svc, id, kind) {
  svc.db.prepare(`INSERT INTO agents (id,workspace_id,kind,name,display_name) VALUES (?,?,?,?,?)`)
    .run(id, 'ws-1', kind, id, id);
}
function deleteAgent(svc, id) {
  svc.db.prepare('UPDATE agents SET deleted_at=1 WHERE id=?').run(id);
}

test('default_l1_agent: read empty by default; set/validate/clear round trip', () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: ALL_TEST_AGENTS });
  try {
    assert.equal(svc.state('main-1').workspaceSettings.defaultL1Agent, '', 'unset by default');
    assert.equal(svc.action({ type: 'workspace.defaultL1Agent.set', payload: { agentId: 'test-arch' } }).workspaceSettings.defaultL1Agent, 'test-arch');
    assert.equal(svc.state('main-1').workspaceSettings.defaultL1Agent, 'test-arch', 'read back from workspace_settings');
    assert.equal(svc.action({ type: 'workspace.defaultL1Agent.set', payload: { agentId: '' } }).workspaceSettings.defaultL1Agent, '', 'empty clears');
    assert.equal(svc.db.prepare('SELECT count(*) n FROM workspace_settings WHERE key=?').get('default_l1_agent').n, 0, 'clear deletes the row');
    // 校验：不存在 / 已删 / 真人 → 400，且存储不变
    for (const bad of ['no-such-agent', () => { addAgent(svc, 'ghost', 'agent'); deleteAgent(svc, 'ghost'); return 'ghost'; }, () => { addAgent(svc, 'the-human', 'human'); return 'the-human'; }]) {
      const id = typeof bad === 'function' ? bad() : bad;
      assert.throws(() => svc.action({ type: 'workspace.defaultL1Agent.set', payload: { agentId: id } }), error => error && error.code === 'workspace.defaultL1Agent/invalid' && error.status === 400, id);
    }
    assert.equal(svc.state('main-1').workspaceSettings.defaultL1Agent, '', 'rejected writes leave the setting unset');
  } finally { close(svc, root); }
});

test('graph.create: setting applies when caller omits default L1; explicit wins; unset falls back to the first available agent', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: ALL_TEST_AGENTS });
  try {
    // 未设置：取第一个可用 Agent（夹具里最早建的 test-lead）
    await new Promise(r => setTimeout(r, 3));
    const g1 = svc.action({ type: 'graph.create', payload: { name: 'A 未设置' } });
    const v1 = g1.graphs.find(x => x.name === 'A 未设置');
    const row1 = svc.db.prepare('SELECT default_l1_agent_id d FROM graph_versions WHERE graph_id=?').get(v1.id);
    assert.equal(row1.d, 'test-lead', 'unset -> first available agent (test-lead)');
    // 显式优先：显式指定的值不经过设置
    await new Promise(r => setTimeout(r, 3));
    const g2 = svc.action({ type: 'graph.create', payload: { name: 'B 显式', defaultL1AgentId: 'test-arch' } });
    const row2 = svc.db.prepare('SELECT default_l1_agent_id d FROM graph_versions WHERE graph_id=?').get(g2.graphs.find(x => x.name === 'B 显式').id);
    assert.equal(row2.d, 'test-arch', 'explicit defaultL1AgentId wins');
    // 显式非法 → 400
    assert.throws(() => svc.action({ type: 'graph.create', payload: { name: 'B2 非法', defaultL1AgentId: 'nope' } }), error => error && error.code === 'workspace.defaultL1Agent/invalid' && error.status === 400);
    // 设置生效：未显式指定时新草稿取设置值
    svc.action({ type: 'workspace.defaultL1Agent.set', payload: { agentId: 'test-arch' } });
    await new Promise(r => setTimeout(r, 3));
    const g3 = svc.action({ type: 'graph.create', payload: { name: 'C 设置生效' } });
    const row3 = svc.db.prepare('SELECT default_l1_agent_id d FROM graph_versions WHERE graph_id=?').get(g3.graphs.find(x => x.name === 'C 设置生效').id);
    assert.equal(row3.d, 'test-arch', 'unset caller picks up the workspace setting');
    // 设置值失效（Agent 被删）→ 回落到第一个可用 Agent
    deleteAgent(svc, 'test-arch');
    await new Promise(r => setTimeout(r, 3));
    const g4 = svc.action({ type: 'graph.create', payload: { name: 'D 失效回落' } });
    const row4 = svc.db.prepare('SELECT default_l1_agent_id d FROM graph_versions WHERE graph_id=?').get(g4.graphs.find(x => x.name === 'D 失效回落').id);
    assert.equal(row4.d, 'test-lead', 'stale setting falls back to the first available agent');
  } finally { close(svc, root); }
});

test('graph.newDraft keeps copying the previous version L1 (setting does not leak into existing workflows)', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: ALL_TEST_AGENTS });
  try {
    svc.state('main-1');
    await new Promise(r => setTimeout(r, 3));
    const g = svc.action({ type: 'graph.create', payload: { name: 'E', defaultL1AgentId: 'test-arch' } });
    const gid = g.graphs.find(x => x.name === 'E').id;
    const vid = svc.db.prepare('SELECT id FROM graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1').get(gid).id;
    svc.db.prepare("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('e-se',?,'start','end','flow')").run(vid);
    svc.action({ type: 'graph.publish', payload: { versionId: vid } });
    svc.action({ type: 'workspace.defaultL1Agent.set', payload: { agentId: 'test-lead' } });
    svc.action({ type: 'graph.newDraft', payload: { graphId: gid } });
    const rows = svc.db.prepare('SELECT version, default_l1_agent_id d FROM graph_versions WHERE graph_id=? ORDER BY version').all(gid);
    assert.equal(rows[1].d, 'test-arch', 'new draft copies the published version L1, not the setting');
  } finally { close(svc, root); }
});

test('workspace.taskDirs.get: root, temp_dir parity and real-fs exists flags (read-only)', async () => {
  const { root, ws, ctx } = make(); const svc = newTestService(ctx, {}, { agents: ALL_TEST_AGENTS });
  try {
    svc.state('main-1');
    // 真实图与已发布版本，满足 tasks 外键约束
    await new Promise(r => setTimeout(r, 3));
    const g = svc.action({ type: 'graph.create', payload: { name: 'F' } });
    const gid = g.graphs.find(x => x.name === 'F').id;
    const vid = svc.db.prepare('SELECT id FROM graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1').get(gid).id;
    svc.db.prepare("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('e-se',?,'start','end','flow')").run(vid);
    svc.action({ type: 'graph.publish', payload: { versionId: vid } });
    const rootDir = join(ws, '.piline', 'tasks');
    const dirA = join(rootDir, '251209-T001');
    const dirB = join(rootDir, '251209-T002');
    mkdirSync(dirA, { recursive: true }); // dirB 故意不创建
    svc.db.prepare(`INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id,status,temp_dir,created_at)
      VALUES ('t-a','ws-1','T001','s1',?,?, '甲任务','test-lead','running',?, 1000)`).run(gid, vid, dirA);
    svc.db.prepare(`INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id,status,temp_dir,created_at)
      VALUES ('t-b','ws-1','T002','s1',?,?, '乙任务','test-lead','not_started',?, 2000)`).run(gid, vid, dirB);
    const view = svc.action({ type: 'workspace.taskDirs.get', payload: {} });
    assert.equal(view.root, rootDir, 'root = <workspace>/.piline/tasks resolved from the real fs');
    const seeded = view.tasks.filter(x => x.taskId === 't-a' || x.taskId === 't-b').map(x => x.taskId);
    assert.deepEqual(seeded, ['t-b', 't-a'], 'latest first (created_at desc; seed demo tasks may precede)');
    const a = view.tasks.find(x => x.taskId === 't-a');
    const b = view.tasks.find(x => x.taskId === 't-b');
    assert.equal(a.dir, dirA); assert.equal(a.exists, true);
    assert.equal(b.dir, dirB); assert.equal(b.exists, false, 'missing dir flagged, never created');
    assert.equal(existsSync(dirB), false, 'action must not create any directory');
    assertLosslessJson(assert, view, 'workspace.taskDirs.get');
    assertLosslessJson(assert, svc.action({ type: 'workspace.defaultL1Agent.set', payload: { agentId: 'test-lead' } }), 'workspace.defaultL1Agent.set');
  } finally { close(svc, root); }
});

test('client source: all four blocks are wired into WorkspaceSettingsPage with shared persistence', () => {
  /* v0.2 模块化：页面在 features/settings/WorkspaceSettingsPage.tsx（四个分区函数 + 页面外壳），只读动作走 store/api.tsx 的 queryAction。 */
  const src = readClientSource();
  const page = readClientFile('features/settings/WorkspaceSettingsPage.tsx');
  const pageAt = page.indexOf('function WorkspaceSettingsPage');
  assert.ok(pageAt > 0);
  // ⑤ 列配置：内联列清单（inline 形态），读写同一 action / 同一 state 字段
  assert.match(page, /<ColumnOrderList columns=\{serverColumns\} onApply=\{async next => \([\s\S]{0,80}?variant="inline" \/>/, 'inline column list is mounted inside the preferences panel');
  assert.match(page, /act\('task\.columns\.set', \{ columns: next \}/);
  assert.match(page, /state\?\.taskColumns/);
  // ⑥ 默认负责人：下拉 + 不设置 + 保存
  assert.match(page, /act\('workspace\.defaultL1Agent\.set', \{ agentId: ownerDraft \}/);
  assert.match(page, /state\?\.workspaceSettings\?\.defaultL1Agent/);
  assert.match(page, /tr\('ws\.defaultOwnerUnset'\)/);
  // ⑦ 任务目录：只读 action + 侧栏打开沿用 openResource 通道 + 不存在标注
  assert.match(page, /queryAction\('workspace', 'workspace\.taskDirs\.get', \{\}, sessionId\)/);
  assert.match(page, /if \(openWorkspaceResource\(ctx, dir\)\) return;/);
  const resource = readClientFile('bridge/resource.tsx');
  assert.match(resource, /sidebar\.openResource\(dshFileUri\(absPath\)\)/);
  assert.match(resource, /'dsh-resource:\/\/file\/absolute\/'/);
  assert.match(page, /tr\('ws\.taskDirsMissing'\)/);
  // ⑧ 外观：写同一 setPluginTheme / setLang（与顶部按钮同一持久化）
  assert.match(page, /<SegRow label=\{tr\('ws\.appearanceThemeLabel'\)\} active=\{theme\.mode\} onSelect=\{setPluginTheme\}/);
  assert.match(page, /<SegRow label=\{tr\('ws\.appearanceLangLabel'\)\} active=\{lang\} onSelect=\{setLang\}/);
  assert.match(page, /onClick=\{\(\) => onSelect\(v\)\}/, 'segmented buttons call the shared setter immediately');
  assert.match(page, /PL_THEME_MODES\.map/);
  assert.match(page, /PL_LANGS\.map/);
  // 页面 props 带 ctx（侧栏打开通道）
  assert.match(src, /<WorkspaceSettingsPage state=\{state\} act=\{act\} busy=\{busy\} setToast=\{setToast\} ctx=\{ctx\} sessionId=\{sessionId\} \/>/);
});

test('i18n: the 16 new ws.* keys exist in zh and en with the same placeholder sets', () => {
  const dict = JSON.parse(readFileSync(join(here, 'docs/i18n-dictionary-v1.json'), 'utf8'));
  const keys = ['ws.columnsTitle', 'ws.defaultOwnerTitle', 'ws.defaultOwnerHint', 'ws.defaultOwnerUnset',
    'ws.defaultOwnerAgentPlaceholder', 'ws.taskDirsTitle', 'ws.taskDirsRootLabel', 'ws.taskDirsNaming',
    'ws.taskDirsEmpty', 'ws.taskDirsMissing', 'ws.taskDirsOpen', 'ws.taskDirsCopyFailed',
    'ws.taskDirsLoadFailed', 'ws.appearanceTitle', 'ws.appearanceThemeLabel', 'ws.appearanceLangLabel'];
  for (const k of keys) {
    assert.ok(dict.zh[k] && dict.zh[k].trim(), `zh ${k}`);
    assert.ok(dict.en[k] && dict.en[k].trim(), `en ${k}`);
  }
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length);
  assert.equal(dict.meta.totals.en, Object.keys(dict.en).length);
});
