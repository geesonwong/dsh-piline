/* 项目提示词（阶段 1：数据层与规格）门禁用例。
   覆盖：建库含新表、v13→v14 迁移、读写往返、超长拒绝（400）、空串清除、
   纯空白视为空、内文不 trim、L1/L2 调用 update 被拒、state 字段、
   agentBasePrompt 行为、verify 反向探针（缺表应红）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { PilineService, agentBasePrompt, normalizeProjectPrompt, PROJECT_PROMPT_MAX_CHARS } from '../lib/host/service.js';
import { newTestService } from './helpers/seed-fixture.mjs';
import { ensureDatabase, SCHEMA_VERSION } from '../lib/host/lifecycle.js';
import { registerAutomation } from '../lib/host/tools.js';

const here = new URL('..', import.meta.url).pathname;
const workspaceSchemaPath = join(here, 'db/workspace/schema.sql');
const workspaceSchema = readFileSync(workspaceSchemaPath, 'utf8');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-wsprompt-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}

test('fresh database includes workspace_settings (v14) and SCHEMA_VERSION is 17', () => {
  const { root, ws } = make();
  try {
    const up = ensureDatabase(join(ws, '.piline', 'piline.db'), { kind: 'workspace', schemaPath: workspaceSchemaPath, workspaceId: 'ws-1', workspacePath: ws });
    assert.equal(up.schemaVersion, SCHEMA_VERSION);
    assert.equal(SCHEMA_VERSION, 17, 'schema bumped to 17 (owned_skills_json)');
    const db = up.db;
    const cols = db.prepare("SELECT name,type,\"notnull\",pk FROM pragma_table_info('workspace_settings') ORDER BY name").all();
    assert.deepEqual(cols.map(c => c.name), ['key', 'updated_at', 'value']);
    const ddl = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='workspace_settings'").get().sql;
    assert.match(ddl, /STRICT/, 'workspace_settings is STRICT');
    db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('migration v13 -> v14 creates workspace_settings', () => {
  const { root, ws } = make();
  const dbPath = join(ws, '.piline', 'piline.db');
  try {
    mkdirSync(join(ws, '.piline'), { recursive: true });
    const old = new DatabaseSync(dbPath);
    old.exec('PRAGMA foreign_keys=ON');
    old.exec(workspaceSchema);
    /* 回到 v13 形态：去掉 v14 的表与 v16 的列，并把版本号拨回去。 */
    old.exec('DROP TABLE workspace_settings');
    old.exec('ALTER TABLE graph_nodes DROP COLUMN sort_order');
    old.exec('ALTER TABLE agents DROP COLUMN owned_skills_json');
    old.exec('ALTER TABLE graph_nodes DROP COLUMN owned_skills_json');
    old.prepare("INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,13,?,?,1)").run('ws-1', ws);
    old.close();
    const up = ensureDatabase(dbPath, { kind: 'workspace', schemaPath: workspaceSchemaPath, workspaceId: 'ws-1', workspacePath: ws });
    assert.equal(up.db.prepare('SELECT schema_version FROM workspace_meta WHERE id=1').get().schema_version, SCHEMA_VERSION, 'migrated all the way to the current version');
    assert.equal(up.db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='workspace_settings'").get().n, 1, '014 migration created the table');
    /* v15：events.subject_kind CHECK 含 'workspace'，且重建后外键完整。 */
    const ddl = up.db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='events'").get().sql;
    assert.match(ddl, /'workspace'/, 'events CHECK accepts workspace after migration');
    up.db.prepare("INSERT INTO events (id,subject_kind,type) VALUES ('mig_ws','workspace','workspace.prompt.save')").run();
    assert.equal(up.db.prepare('PRAGMA foreign_key_check').all().length, 0, 'foreign keys intact after the events rebuild');
    up.db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

function promptSvc() {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  svc.ensure('main-1');
  return { root, svc };
}

test('project prompt round-trips through service and the UI action, untrimmed body kept', () => {
  const { root, svc } = promptSvc();
  try {
    assert.equal(svc.projectPrompt(), '', 'unconfigured returns empty string');
    const body = '\n  第一段保持原样（含前后空白与换行）\n';
    const st = svc.action({ sessionId: 'main-1', type: 'workspace.prompt.save', payload: { prompt: body } });
    assert.equal(st.workspaceSettings.projectPrompt, body, 'body stored verbatim (no trim)');
    assert.equal(st.workspaceSettings.projectPromptChars, [...body].length, 'char count is UTF-16 length');
    assert.equal(svc.projectPrompt(), body, 'read-back equals stored value');
    const ev = svc.db.prepare("SELECT type,note FROM events WHERE type='workspace.prompt.save' ORDER BY created_at DESC, rowid DESC LIMIT 1").get();
    assert.ok(ev, 'a workspace.prompt.save event was written');
    assert.match(ev.note, /字符/, 'event note records the char count');
    assert.ok(!ev.note.includes('第一段'), 'event note never carries the prompt body');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('oversized prompt is rejected with 400', () => {
  const { root, svc } = promptSvc();
  try {
    const tooLong = 'x'.repeat(PROJECT_PROMPT_MAX_CHARS + 1);
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'workspace.prompt.save', payload: { prompt: tooLong } }),
      e => e.code === 'workspace.prompt/invalid' && e.status === 400);
    assert.equal(svc.projectPrompt(), '', 'nothing written on reject');
    const ok = 'x'.repeat(PROJECT_PROMPT_MAX_CHARS);
    svc.setProjectPrompt({ prompt: ok });
    assert.equal(svc.projectPrompt().length, PROJECT_PROMPT_MAX_CHARS, 'exactly at the cap is allowed');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('empty string and pure whitespace clear the prompt; non-string rejected', () => {
  const { root, svc } = promptSvc();
  try {
    svc.setProjectPrompt({ prompt: '有内容' });
    svc.setProjectPrompt({ prompt: '' });
    assert.equal(svc.projectPrompt(), '', 'empty string clears');
    assert.equal(svc.db.prepare('SELECT count(*) n FROM workspace_settings').get().n, 0, 'cleared rows are deleted, not stored as ""');
    svc.setProjectPrompt({ prompt: '   \n\t  ' });
    assert.equal(svc.projectPrompt(), '', 'pure whitespace is treated as empty');
    assert.equal(svc.db.prepare('SELECT count(*) n FROM workspace_settings').get().n, 0, 'pure whitespace also clears the row');
    assert.throws(() => normalizeProjectPrompt(123), e => e.code === 'workspace.prompt/invalid' && e.status === 400, 'non-string rejected');
    assert.throws(() => normalizeProjectPrompt(null), e => e.code === 'workspace.prompt/invalid', 'null rejected');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('state carries workspaceSettings for the client', () => {
  const { root, svc } = promptSvc();
  try {
    assert.deepEqual(svc.state('main-1').workspaceSettings, { projectPrompt: '', projectPromptChars: 0, defaultL1Agent: '' });
    svc.setProjectPrompt({ prompt: '宪法正文' });
    const ws = svc.state('main-1').workspaceSettings;
    assert.equal(ws.projectPrompt, '宪法正文');
    assert.equal(ws.projectPromptChars, 4);
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

function captureTools(ctx) {
  const captured = new Map();
  registerAutomation({ ...ctx, inject: undefined, get: name => (name === 'tools' ? { register: def => { captured.set(def.name, def); } } : undefined) }, ctx.__svc);
  return captured;
}

test('piline_workspace_prompt_get/update are L0-only; L1/L2 are rejected by the role guard', async () => {
  const { root, ctx } = make();
  const svc = newTestService(ctx, {});
  ctx.__svc = svc;
  try {
    const captured = captureTools(ctx);
    assert.ok(captured.has('piline_workspace_prompt_get'), 'get tool registered');
    assert.ok(captured.has('piline_workspace_prompt_update'), 'update tool registered');
    assert.ok(!captured.has('piline_workspace_prompt_get') || JSON.stringify(captured.get('piline_workspace_prompt_get').parameters), 'schema present');

    /* L1 会话：插一行 agent_sessions（role=L1），再走工具包装器的角色闸。 */
    svc.ensure('main-1');
    svc.db.prepare("INSERT INTO agent_sessions (id,workspace_id,role,session_id,status) VALUES ('as-l1',?, 'L1','l1-s','active')").run(svc.workspaceId);

    const getTool = captured.get('piline_workspace_prompt_get');
    const updTool = captured.get('piline_workspace_prompt_update');
    const l0 = { agent: { id: 'main-1' } };
    const l1 = { agent: { id: 'l1-s' } };
    await assert.rejects(() => Promise.resolve(getTool.execute({}, l1)), e => e.code === 'actor/role' && e.status === 403, 'L1 cannot call get');
    await assert.rejects(() => Promise.resolve(updTool.execute({ prompt: 'x' }, l1)), e => e.code === 'actor/role' && e.status === 403, 'L1 cannot call update');
    const got = await getTool.execute({}, l0);
    assert.deepEqual(got, { projectPrompt: '' }, 'L0 read-only get works');
    await updTool.execute({ prompt: '来自工具的宪法' }, l0);
    assert.equal(svc.projectPrompt(), '来自工具的宪法', 'L0 update writes through the UI action path');
    const audit = svc.db.prepare("SELECT tool,ok FROM agent_tool_audit WHERE tool='piline_workspace_prompt_update' ORDER BY created_at DESC LIMIT 1").get();
    assert.ok(audit && audit.ok === 1, 'update is audit-written');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('agentBasePrompt normalizes base_prompt (snake and camel, blank -> empty)', () => {
  assert.equal(agentBasePrompt({ base_prompt: '  你好  ' }), '你好');
  assert.equal(agentBasePrompt({ basePrompt: '\n\t' }), '');
  assert.equal(agentBasePrompt({ base_prompt: '' }), '');
  assert.equal(agentBasePrompt({}), '');
  assert.equal(agentBasePrompt(null), '');
  assert.equal(agentBasePrompt({ base_prompt: 'A\nB' }), 'A\nB', 'inner whitespace kept, only edges trimmed');
});

test('verify.mjs passes on the real schema and fails when workspace_settings is missing (reverse probe)', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-verify-probe-'));
  try {
    /* 复制 db/ 到临时目录，verify.mjs 以自身位置解析 schema 文件。 */
    cpSync(join(here, 'db'), join(root, 'db'), { recursive: true });
    const run = () => execFileSync(process.execPath, [join(root, 'db', 'verify.mjs')], { encoding: 'utf8' });
    const out = run();
    assert.match(out, /ALL PASS/, 'verify passes with the table present');
    /* 反向探针：临时去掉 workspace_settings 的建表语句（做完即丢弃临时副本）。 */
    const schemaPath = join(root, 'db', 'workspace', 'schema.sql');
    const stripped = readFileSync(schemaPath, 'utf8').replace(/CREATE TABLE workspace_settings [\s\S]*?\) STRICT;\n/, '');
    assert.notEqual(stripped, readFileSync(schemaPath, 'utf8'), 'the strip actually removed the table');
    writeFileSync(schemaPath, stripped);
    let failed = false;
    try { run(); } catch { failed = true; }
    assert.ok(failed, 'verify must go red when the table is missing');
  } finally { rmSync(root, { recursive: true, force: true }); }
});


/* ===== 2026-12-09 返修回归 =====
   真机缺陷：event() 曾把缺省 taskId（undefined）直接绑定进 node:sqlite，
   宿主驱动拒绝绑定（"Provided value cannot be bound to SQLite parameter 2"），
   workspace.prompt.save 整笔失败。以下两条走真实 node:sqlite + ensureDatabase 建库。 */
import { withImmediateTx } from '../lib/host/db.js';

test('REGRESSION: workspace.prompt.save persists on a real node:sqlite db (ensureDatabase-built) and records a workspace-subject event', () => {
  const { root, ws } = make();
  const svc = newTestService({ profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } }, {});
  try {
    /* PilineService.openWorkspace 走真实 ensureDatabase（node:sqlite 文件库）。 */
    const body = '真机回归正文（阶段 1 返修）';
    const st = svc.action({ sessionId: 'main-1', type: 'workspace.prompt.save', payload: { prompt: body } });
    assert.equal(st.workspaceSettings.projectPrompt, body, 'prompt persisted through the real db');
    assert.equal(st.workspaceSettings.projectPromptChars, [...body].length, 'state carries the char count');
    assert.equal(svc.projectPrompt(), body, 'read-back hits the same real db');

    const ev = svc.db.prepare("SELECT task_id,subject_kind,type,note FROM events WHERE type='workspace.prompt.save' ORDER BY created_at DESC, rowid DESC LIMIT 1").get();
    assert.ok(ev, 'a workspace.prompt.save event row exists');
    assert.equal(ev.subject_kind, 'workspace', 'workspace-level events are subject_kind=workspace (v15)');
    assert.equal(ev.task_id, null, 'no task binding');
    assert.ok(!ev.note.includes('真机回归正文'), 'event note never carries the prompt body');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});

test('REGRESSION: event() must not throw when taskId is missing (undefined never reaches the binding)', () => {
  const { root, svc } = promptSvc();
  try {
    withImmediateTx(svc.db, tx => svc.event(tx, { type: 'probe.no-task', note: 'no-task event' }));
    const ev = svc.db.prepare("SELECT task_id,subject_kind FROM events WHERE type='probe.no-task'").get();
    assert.ok(ev, 'row inserted');
    assert.equal(ev.task_id, null, 'missing taskId binds as NULL');
    assert.equal(ev.subject_kind, 'task', 'default subject derivation still applies');
  } finally { svc.close(); rmSync(root, { recursive: true, force: true }); }
});
