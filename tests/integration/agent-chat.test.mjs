// Agent 直接对话（v0.4.0 / 迁移 029）：agent.chat.start 落库与校验、系统提示词段、最近对话、
// solo 不进任务 Agent 树、按 Agent 记住模型、v28→v29 迁移三断言。每条守卫都配反向探针。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, readdirSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { newTestService, TEST_DEV, TEST_LEAD, withTopLevelSessions, ALL_TEST_AGENTS } from '../fixtures/seed-fixture.mjs';
import { openDemo } from '../fixtures/demo-fixture.mjs';
import { ensureDatabase, SCHEMA_VERSION, WORKSPACE_SCHEMA_VERSION } from '../../lib/host/core/migrator.js';
import { isReadonlyAction, READONLY_WORKSPACE_ACTIONS } from '../../lib/shared/contracts.js';
import { projectContextSectionText, PROJECT_CONTEXT_SECTION_NAME } from '../../lib/host/prompt-section.js';
import { SOLO_NOTE, SOLO_NOTE_TITLE } from '../../lib/host/domain/agent-chat.js';

const here = new URL('../..', import.meta.url).pathname;
const wsDir = join(here, 'db/workspace');

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-chat-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws, sessionIds: ['main-1'] }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }

/* 假宿主：sessionController（create / rename / prompt / selectModel / resolveAgent）＋ agents.get。
   selectModel 单独记录——它会把所选模型写成宿主默认，直接对话不该走它。 */
function fakeHost(opts = {}) {
  const calls = { create: [], rename: [], prompt: [], selectModel: [], modelSelect: [], resolveAgent: [] };
  let n = 0;
  const agents = new Map();
  const runtime = {
    calls,
    agents: { get: id => (opts.noLiveAgent ? undefined : agents.get(String(id))) },
    sessionController: {
      create: async req => { calls.create.push(req); n += 1; return { sessionId: `solo-session-${n}` }; },
      rename: async req => { calls.rename.push(req); return { title: req.title, seq: 1 }; },
      prompt: async req => { calls.prompt.push(req); if (opts.onPrompt) opts.onPrompt(req); return { accepted: true }; },
      selectModel: async req => { calls.selectModel.push(req); return { selected: req }; },
      resolveAgent: async sid => { calls.resolveAgent.push(sid); if (opts.noLiveAgent) return { agent: undefined }; return { agent: agents.get(String(sid)) }; },
    },
    /* 新建会话后宿主里就有一个在线 Agent，它带会话级模型接口。 */
    onCreateSession: sid => agents.set(String(sid), { id: String(sid), model: { select: async sel => { calls.modelSelect.push({ sid, ...sel }); } } }),
  };
  const origCreate = runtime.sessionController.create;
  runtime.sessionController.create = async req => { const r = await origCreate(req); runtime.onCreateSession(r.sessionId); return r; };
  return runtime;
}
const ready = svc => svc.resolveContext('main-1');
const soloRows = db => db.prepare("SELECT * FROM agent_sessions WHERE role='solo' ORDER BY spawned_at").all();
const start = (svc, payload, sessionId = 'main-1') => svc.action({ sessionId, type: 'agent.chat.start', payload });
const chatsOf = svc => svc.action({ sessionId: 'main-1', type: 'agent.chats', payload: {} }).agentChats;

test('agent.chat.start：建顶层会话（cwd=工作区）→ 落 solo 行（字段齐全）→ 发首条消息，行先于消息落库', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    ready(svc);
    svc.db.prepare("UPDATE agents SET base_prompt=? WHERE id=?").run('DEV BASE PROMPT', TEST_DEV);
    let rowAtPrompt = null;
    svc.attachRuntime(fakeHost({ onPrompt: () => { rowAtPrompt = soloRows(svc.db)[0] || null; } }));
    const r = await start(svc, { agentId: TEST_DEV, message: '帮我看下这个函数' });
    const rows = soloRows(svc.db);
    assert.equal(rows.length, 1);
    const row = rows[0], chat = r.chat;
    assert.equal(chat.sessionId, 'solo-session-1');
    assert.equal(chat.agentId, TEST_DEV); assert.equal(chat.agentScope, 'workspace'); assert.equal(chat.model, ''); assert.equal(chat.messaged, true);
    /* 落库字段 */
    assert.equal(row.role, 'solo'); assert.equal(row.task_id, null); assert.equal(row.parent_session_id, null); assert.equal(row.agent_id, TEST_DEV);
    assert.equal(row.global_agent_id, null); assert.equal(row.session_id, 'solo-session-1'); assert.equal(row.session_key, `solo-${TEST_DEV}-1`);
    assert.equal(row.status, 'running', '发了首条消息：running'); assert.equal(row.model, ''); assert.equal(row.display_name, TEST_DEV);
    assert.equal(row.is_task_owner, 0); assert.equal(row.closed_at, null); assert.equal(row.seq, 1); assert.ok(row.spawned_at > 0 && row.last_active_at > 0 && row.workspace_id);
    assert.match(row.runtime_name, /^solo-test_dev-1-[0-9a-f]{8}$/);
    /* 宿主调用：cwd＝当前工作区（workspaceId 与 cwd 二选一）；命名＝Agent 显示名；首条消息 */
    const c = svc.runtime.calls;
    assert.equal(c.create.length, 1); assert.deepEqual(Object.keys(c.create[0]).sort(), ['workspaceId']); assert.equal(c.create[0].workspaceId, 'ws-1');
    assert.equal(c.rename[0].title, TEST_DEV); assert.equal(c.rename[0].sessionId, 'solo-session-1');
    assert.equal(c.prompt.length, 1); assert.equal(c.prompt[0].sessionId, 'solo-session-1'); assert.equal(c.prompt[0].content[0].text, '帮我看下这个函数');
    assert.equal(c.selectModel.length, 0, '未选模型：不调 selectModel（不改宿主默认）');
    /* 行先于首条消息落库：系统提示词组装时能解析到本 Agent */
    assert.ok(rowAtPrompt && rowAtPrompt.role === 'solo' && rowAtPrompt.session_id === 'solo-session-1', 'solo row exists when the first prompt is sent');
    /* 返回的是完整工作区状态（前端缓存合并用），且带最近对话 */
    assert.ok(Array.isArray(r.agents) && Array.isArray(r.tasks)); assert.ok(r.agentChats.some(x => x.sessionId === 'solo-session-1'));
  } finally { close(svc, root); }
});

test('agent.chat.start：不发消息时状态为 idle；同 Agent 再开一条 seq 递增、键不撞', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    svc.attachRuntime(fakeHost());
    await start(svc, { agentId: TEST_DEV }); await start(svc, { agentId: TEST_DEV });
    const rows = soloRows(svc.db);
    assert.deepEqual(rows.map(r => [r.session_key, r.status, r.seq, r.session_id]), [['solo-test_dev-1', 'idle', 1, 'solo-session-1'], ['solo-test_dev-2', 'idle', 2, 'solo-session-2']]);
    assert.equal(svc.runtime.calls.prompt.length, 0);
  } finally { close(svc, root); }
});

test('agent.chat.start 校验：真人 / 已删除 / 不存在 / 模型格式错 / 宿主无会话接口，均拒绝且不落库、不建会话', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    ready(svc);
    /* 工作区种子自带一个真人；取它的 id（真人恒为 slug human）。 */
    const human = svc.db.prepare("SELECT id FROM agents WHERE kind='human'").get();
    assert.ok(human, 'workspace seed has one human');
    svc.db.prepare("UPDATE agents SET deleted_at=1 WHERE id=?").run(TEST_LEAD);
    svc.attachRuntime(fakeHost());
    const rejects = async (payload, code) => {
      const before = soloRows(svc.db).length, created = svc.runtime.calls.create.length;
      await assert.rejects(() => start(svc, payload), e => { assert.equal(e.code, code); return true; });
      assert.equal(soloRows(svc.db).length, before, `${code}: no row written`); assert.equal(svc.runtime.calls.create.length, created, `${code}: no session created`);
    };
    await rejects({ agentId: human.id }, 'agent/human-chat');
    await rejects({ agentId: TEST_LEAD }, 'agent/not-found');
    await rejects({ agentId: 'nope' }, 'agent/not-found');
    await rejects({ agentId: TEST_DEV, model: 'deepseek-chat' }, 'chat/model-invalid');
    await rejects({}, 'agent/required');
    svc.attachRuntime({});
    await assert.rejects(() => start(svc, { agentId: TEST_DEV }), /顶层会话接口/);
    svc.attachRuntime(fakeHost());
    /* 反向探针：真人若不被拒，这条断言会因落库而红 */
    await rejects({ agentId: human.id, scope: 'global' }, 'agent/not-found');
  } finally { close(svc, root); }
});

test('共享 Agent 直接聊：读全局库配置不复制，走 global_agent_id，提示词段注入共享 Agent 提示词', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV], globalAgents: ALL_TEST_AGENTS });
  try {
    svc.global.prepare("UPDATE global_agents SET base_prompt='ARCH BASE' WHERE id='test_arch'").run();
    svc.attachRuntime(fakeHost());
    const r = await start(svc, { agentId: 'test_arch', scope: 'global', message: 'hi' });
    const row = soloRows(svc.db)[0];
    assert.equal(row.global_agent_id, 'test_arch'); assert.equal(row.agent_id, null); assert.equal(row.session_key, 'solo-test_arch-1');
    assert.equal(r.chat.agentId, 'shared:agent:test_arch'); assert.equal(r.chat.agentScope, 'global');
    assert.equal(svc.db.prepare("SELECT count(*) n FROM agents WHERE id LIKE '%arch%'").get().n, 0, 'not copied into the workspace');
    /* 工作区页面里的共享 Agent id 带 shared:agent: 前缀，同样能解析 */
    await start(svc, { agentId: 'shared:agent:test_researcher' });
    assert.equal(soloRows(svc.db)[1].global_agent_id, 'test_researcher');
    /* 系统提示词段：项目提示词 → 共享 Agent 提示词 → 直接对话说明 */
    const text = projectContextSectionText(svc, { session: { id: 'solo-session-1', header: { cwd: svc.resolveContext('main-1').workspace.path } } });
    assert.match(text, /ARCH BASE/); assert.ok(text.includes(SOLO_NOTE)); assert.ok(text.includes(SOLO_NOTE_TITLE));
    assert.ok(text.indexOf('ARCH BASE') < text.indexOf(SOLO_NOTE_TITLE), 'agent prompt before the solo note');
    /* 反向探针：不存在的会话 id 不产出任何提示词 */
    assert.equal(projectContextSectionText(svc, { session: { id: 'no-such-session', header: { cwd: svc.resolveContext('main-1').workspace.path } } }), '');
  } finally { close(svc, root); }
});

test('系统提示词段：工作区 Agent 的直接对话 = 项目提示词 → Agent 提示词 → 直接对话说明，无环节层', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    ready(svc);
    svc.db.prepare("UPDATE agents SET base_prompt='DEV PROMPT X' WHERE id=?").run(TEST_DEV);
    svc.setProjectPrompt({ prompt: 'PROJECT PROMPT Y' });
    svc.attachRuntime(fakeHost());
    await start(svc, { agentId: TEST_DEV });
    {
      const text = projectContextSectionText(svc, { session: { id: 'solo-session-1', header: { cwd: svc.resolveContext('main-1').workspace.path } } });
      assert.match(text, /PROJECT PROMPT Y/); assert.match(text, /DEV PROMPT X/); assert.ok(text.includes(SOLO_NOTE));
      assert.ok(!text.includes('## 环节提示词'), 'no node layer for a solo session');
      assert.ok(text.indexOf('PROJECT PROMPT Y') < text.indexOf('DEV PROMPT X') && text.indexOf('DEV PROMPT X') < text.indexOf(SOLO_NOTE_TITLE));
      assert.equal(PROJECT_CONTEXT_SECTION_NAME, 'piline/project-context');
    }
  } finally { close(svc, root); }
});

test('模型：指定则只改本会话（走 agent.model.select，不走会改宿主默认的 selectModel）并按 Agent 记住；省略沿用；空串回默认并清记忆', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV], globalAgents: ALL_TEST_AGENTS });
  try {
    svc.attachRuntime(fakeHost());
    const a = await start(svc, { agentId: TEST_DEV, model: 'bailian/qwen-max' });
    assert.equal(a.chat.model, 'bailian/qwen-max'); assert.equal(a.chat.modelApplied, true);
    assert.deepEqual(svc.runtime.calls.modelSelect, [{ sid: 'solo-session-1', provider: 'bailian', model: 'qwen-max' }]);
    assert.equal(svc.runtime.calls.selectModel.length, 0, 'sessionController.selectModel would overwrite the host default');
    assert.equal(soloRows(svc.db)[0].model, 'bailian/qwen-max');
    assert.equal(svc.state('main-1').agentChatModels[TEST_DEV], 'bailian/qwen-max');
    /* 同一 Agent 省略 model → 沿用记住的；另一个 Agent 省略 → 默认 */
    const b = await start(svc, { agentId: TEST_DEV });
    assert.equal(b.chat.model, 'bailian/qwen-max'); assert.equal(svc.runtime.calls.modelSelect[1].sid, 'solo-session-2');
    const c = await start(svc, { agentId: TEST_LEAD });
    assert.equal(c.chat.model, ''); assert.equal(svc.runtime.calls.modelSelect.length, 2, 'other agent: host default, no selection');
    /* 共享 Agent 的记忆按 shared:agent:<id> 单独存 */
    await start(svc, { agentId: 'test_dev', scope: 'global', model: 'zai/glm-5.4' });
    assert.equal(svc.state('main-1').agentChatModels['shared:agent:test_dev'], 'zai/glm-5.4');
    assert.equal(svc.state('main-1').agentChatModels[TEST_DEV], 'bailian/qwen-max', 'shared and workspace agents with the same slug do not share memory');
    /* 显式空串 → 回宿主默认并清除记忆 */
    const d = await start(svc, { agentId: TEST_DEV, model: '' });
    assert.equal(d.chat.model, ''); assert.equal(svc.state('main-1').agentChatModels[TEST_DEV], undefined);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM workspace_settings WHERE key=?").get(`agent_chat_model.${TEST_DEV}`).n, 0);
  } finally { close(svc, root); }
});

test('宿主取不到在线 Agent 时：不设模型、如实报 modelApplied=false，会话照常建立', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    svc.attachRuntime(fakeHost({ noLiveAgent: true }));
    const r = await start(svc, { agentId: TEST_DEV, model: 'bailian/qwen-max' });
    assert.equal(r.chat.modelApplied, false); assert.equal(r.chat.model, 'bailian/qwen-max'); assert.equal(svc.runtime.calls.modelSelect.length, 0);
    assert.equal(svc.runtime.calls.selectModel.length, 0, 'never falls back to the host-default-changing selectModel');
  } finally { close(svc, root); }
});

test('宿主在 prompt 时回填规范会话 id：以回填值为准并修正 solo 行', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    svc.attachRuntime(fakeHost({ onPrompt: req => { req.sessionId = 'canonical-uuid-1'; } }));
    const r = await start(svc, { agentId: TEST_DEV, message: 'x' });
    assert.equal(r.chat.sessionId, 'canonical-uuid-1'); assert.equal(soloRows(svc.db)[0].session_id, 'canonical-uuid-1');
  } finally { close(svc, root); }
});

test('agent.chats 是只读动作：只返回 solo、最新在前、带 Agent 名与状态；不推 revision', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    assert.ok(READONLY_WORKSPACE_ACTIONS.has('agent.chats')); assert.equal(isReadonlyAction('workspace', 'agent.chats'), true);
    assert.equal(isReadonlyAction('workspace', 'agent.chat.start'), false, 'start is a write action');
    svc.attachRuntime(withTopLevelSessions(fakeHost()));
    const s0 = openDemo(svc), graph = s0.graphs[0];
    const run = await svc.runTask({ graphId: graph.id, title: '带任务的会话', description: 'x' }, { id: 'main-1' });
    assert.ok(run.l1SessionId, 'task L1 top-level session exists');
    const c1 = (await start(svc, { agentId: TEST_DEV, model: 'bailian/qwen-max' })).chat.sessionId, c2 = (await start(svc, { agentId: TEST_LEAD })).chat.sessionId;
    svc.db.prepare("UPDATE agent_sessions SET last_active_at=? WHERE session_id=?").run(5, c1);
    svc.db.prepare("UPDATE agent_sessions SET last_active_at=?, status='failed' WHERE session_id=?").run(9, c2);
    const rev = svc.currentRevision(), chats = chatsOf(svc);
    assert.equal(svc.currentRevision(), rev);
    assert.deepEqual(chats.map(c => [c.sessionId, c.agentId, c.agentName, c.status, c.model]), [[c2, TEST_LEAD, TEST_LEAD, 'failed', ''], [c1, TEST_DEV, TEST_DEV, 'idle', 'bailian/qwen-max']]);
    assert.ok(!chats.some(c => c.sessionId === run.l1SessionId), 'task L1 session is not a direct chat');
    assert.ok(chats.every(c => c.scope === 'workspace' && c.agentRef === c.agentId && typeof c.agentGone === 'boolean' && c.spawnedAt > 0));
    /* 任务 Agent 树不含 solo；任务实例列表不含 solo */
    const tree = svc.state('main-1').agentTree;
    assert.ok(tree.flat.some(n => n.sessionId === run.l1SessionId && n.role === 'L1'));
    assert.ok(!tree.flat.some(n => n.role === 'solo' || [c1, c2].includes(n.sessionId)), 'agent tree excludes solo');
    assert.ok(!svc.state('main-1').instances.some(i => i.kind === 'solo'), 'instances exclude solo');
    /* solo 会话的角色是 solo，不是任何任务角色：任务类工具的执行守卫会拒绝它 */
    assert.equal(svc.roleOf(c1).role, 'solo'); assert.equal(svc.roleOf(c1).taskId, null);
    assert.throws(() => svc.requireTaskActor(c1, ['L1', 'L2']), /requires role/);
    /* 会话状态事件对 solo 行同样落库 */
    svc.onAgentStatus({ agent: { id: c1 }, status: 'running' });
    assert.equal(svc.db.prepare("SELECT status FROM agent_sessions WHERE session_id=?").get(c1).status, 'running');
    svc.onAgentStatus({ agent: { id: c1 }, status: 'idle' });
    assert.equal(svc.db.prepare("SELECT status FROM agent_sessions WHERE session_id=?").get(c1).status, 'idle');
  } finally { close(svc, root); }
});

/* ===== 迁移 029：v28 → v29 三断言 ===== */
function buildV28(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys=OFF');
  db.exec(readFileSync(join(wsDir, 'schema-v1.sql'), 'utf8'));
  db.prepare("INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,'mig-ws','/tmp/piline-mig',1)").run();
  for (const name of readdirSync(wsDir).filter(n => /^\d+_.*\.sql$/.test(n)).map(n => ({ n, v: Number(n.split('_')[0]) })).filter(e => e.v > 1 && e.v <= 28).sort((a, b) => a.v - b.v)) {
    db.exec('BEGIN IMMEDIATE'); db.exec(readFileSync(join(wsDir, name.n), 'utf8')); db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(name.v); db.exec('COMMIT');
  }
  db.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a1','mig-ws','agent','a1','s1')").run();
  db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','mig-ws','k1','G')").run();
  db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','a1')").run();
  db.prepare("UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'").run();
  db.prepare("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t1','mig-ws','T001','r1','g1','gv1','T','a1')").run();
  db.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('l1','mig-ws','t1','l1','L1',NULL,'a1','s-l1','idle','zai/glm-5.4','L1','rt1',0,1)").run();
  db.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('l2','mig-ws','t1','s_l2','L2','s-l1','a1','s-l2','running','','L2','rt2',0,0)").run();
  db.exec('PRAGMA foreign_keys=ON');
  return db;
}
const cols = (db, t) => db.prepare(`PRAGMA table_info('${t}')`).all().map(c => c.name);

test('迁移 029：v28 → v29 老库升级保留 L1/L2 行、可重跑幂等、FK 0 残留', () => {
  const { root } = make(), p = join(root, 'ws-v28.db'); buildV28(p).close();
  assert.equal(WORKSPACE_SCHEMA_VERSION, 34); assert.equal(SCHEMA_VERSION, 34);
  const up = ensureDatabase(p, { kind: 'workspace', schemaPath: join(wsDir, 'schema.sql'), workspaceId: 'mig-ws', workspacePath: '/tmp/piline-mig' });
  try {
    assert.equal(up.schemaVersion, 34); assert.deepEqual(up.upgradedVersions, [29, 30, 31, 32, 33, 34]);
    const l1 = up.db.prepare("SELECT * FROM agent_sessions WHERE id='l1'").get(), l2 = up.db.prepare("SELECT * FROM agent_sessions WHERE id='l2'").get();
    assert.equal(l1.role, 'L1'); assert.equal(l1.task_id, 't1'); assert.equal(l1.model, 'zai/glm-5.4'); assert.equal(l1.global_agent_id, null);
    assert.equal(l2.role, 'L2'); assert.equal(l2.parent_session_id, 's-l1'); assert.equal(l2.status, 'running');
    assert.ok(cols(up.db, 'agent_sessions').includes('task_id')); assert.ok(cols(up.db, 'agent_sessions').includes('global_agent_id'));
    assert.equal(up.db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='agent_sessions_new'").get().n, 0);
    assert.equal(up.db.prepare('PRAGMA foreign_key_check').all().length, 0);
    for (const i of ['ux_ai_session', 'ux_ai_owner', 'ix_ai_task', 'ix_agent_sessions_task', 'ix_agent_sessions_parent', 'ix_agent_sessions_solo', 'ix_agent_sessions_solo_global']) assert.ok(up.db.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name=?").get(i), `index ${i} rebuilt`);
    assert.equal(up.db.prepare("SELECT count(*) n FROM schema_migrations WHERE version=29").get().n, 1);
  } finally { up.db.close(); }
  /* 重跑幂等：版本不变、不再升级 */
  const again = ensureDatabase(p, { kind: 'workspace', schemaPath: join(wsDir, 'schema.sql'), workspaceId: 'mig-ws', workspacePath: '/tmp/piline-mig' });
  try { assert.equal(again.schemaVersion, 34); assert.deepEqual(again.upgradedVersions || [], []); assert.equal(again.db.prepare("SELECT count(*) n FROM agent_sessions").get().n, 2); }
  finally { again.db.close(); }
  rmSync(root, { recursive: true, force: true });
});

test('迁移 029：回滚一步——029 中途失败则整步回滚停在 v28（表结构原样），修复后续跑到位', () => {
  const { root } = make(), migDir = join(root, 'migs'); cpSync(wsDir, migDir, { recursive: true });
  const p = join(root, 'rb.db'); buildV28(p).close();
  const file = join(migDir, '029_agent_solo_sessions.sql'), original = readFileSync(file, 'utf8');
  writeFileSync(file, `${original}\nINSERT INTO __piline_injected_boom__ VALUES (1);\n`);
  const opts = { kind: 'workspace', schemaPath: join(wsDir, 'schema.sql'), migrationsDir: migDir, workspaceId: 'mig-ws', workspacePath: '/tmp/piline-mig' };
  assert.throws(() => ensureDatabase(p, opts), /__piline_injected_boom__/);
  const after = new DatabaseSync(p);
  try {
    assert.equal(after.prepare('SELECT schema_version FROM workspace_meta WHERE id=1').get().schema_version, 28);
    assert.ok(!cols(after, 'agent_sessions').includes('global_agent_id'), '029 fully rolled back (no leaked column)');
    assert.equal(after.prepare("SELECT count(*) n FROM sqlite_master WHERE name='agent_sessions_new'").get().n, 0, 'temp table dropped by rollback');
    assert.equal(after.prepare("SELECT count(*) n FROM schema_migrations WHERE version=29").get().n, 0);
    assert.equal(after.prepare('SELECT count(*) n FROM agent_sessions').get().n, 2);
  } finally { after.close(); }
  writeFileSync(file, original);
  const resumed = ensureDatabase(p, opts);
  try {
    assert.equal(resumed.schemaVersion, 34); assert.ok(cols(resumed.db, 'agent_sessions').includes('global_agent_id'));
    assert.equal(resumed.db.prepare("SELECT count(*) n FROM agent_sessions").get().n, 2);
  } finally { resumed.db.close(); }
  rmSync(root, { recursive: true, force: true });
});

test('迁移 029 不变量（库层）：solo 行 task_id 必空、L1/L2 行 task_id 必非空、共享 Agent 与工作区 Agent 恰一个', () => {
  const { root } = make(); const svc = newTestService(ctxOf(root), {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    ready(svc);
    const db = svc.db, base = "INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,global_agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ";
    const solo = (id, agent, global, task = 'NULL', owner = 0) => db.exec(`${base}('${id}','ws',${task},'k-${id}','solo',NULL,${agent},${global},'s-${id}','idle','','N','rt-${id}',0,${owner})`);
    /* 一条真实任务行：反向探针要靠它造出「solo 却挂任务」的违规行。 */
    db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','ws','k1','G')").run();
    db.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','test_lead')").run();
    db.prepare("UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'").run();
    db.prepare("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t1','ws','T001','r1','g1','gv1','T','test_lead')").run();
    solo('ok1', "'test_dev'", 'NULL'); solo('ok2', 'NULL', "'shared-x'");
    assert.throws(() => solo('bad-both', "'test_dev'", "'shared-x'"), /CHECK constraint failed/);
    assert.throws(() => solo('bad-none', 'NULL', 'NULL'), /CHECK constraint failed/);
    assert.throws(() => solo('bad-task', "'test_dev'", 'NULL', "'no-such-task'"), /CHECK constraint failed/);
    assert.throws(() => solo('bad-owner', "'test_dev'", 'NULL', 'NULL', 1), /CHECK constraint failed/);
    /* verify.mjs 的全表不变量查询：当前 0 违规 */
    assert.equal(db.prepare("SELECT count(*) n FROM agent_sessions WHERE (role = 'solo') != (task_id IS NULL)").get().n, 0);
    /* 反向探针：绕过 CHECK 塞一条「solo 却挂任务」的行，不变量必须抓到 */
    db.exec('PRAGMA ignore_check_constraints=ON');
    db.exec(`${base}('leak','ws',(SELECT id FROM tasks LIMIT 1),'k-leak','solo',NULL,'test_dev',NULL,'s-leak','idle','','N','rt-leak',0,0)`);
    db.exec('PRAGMA ignore_check_constraints=OFF');
    const bad = db.prepare("SELECT count(*) n FROM agent_sessions WHERE (role = 'solo') != (task_id IS NULL)").get().n;
    assert.equal(bad, 1, 'invariant catches a solo row carrying task_id');
    db.prepare("DELETE FROM agent_sessions WHERE id='leak'").run();
    assert.equal(db.prepare("SELECT count(*) n FROM agent_sessions WHERE (role = 'solo') != (task_id IS NULL)").get().n, 0);
  } finally { close(svc, root); }
});
function ctxOf(root) {
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  return { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws', path: ws, sessionIds: ['main-1'] }] } };
}

/* ===== v29 第二轮：思考强度（模型目录→会话选择→记忆）与对话抽屉的只读预览 ===== */

test('思考强度：选了模型 + 强度 → agent.model.select 收到 reasoningEffort；不选强度时该字段根本不出现', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    svc.attachRuntime(fakeHost());
    /* 没有强度（也没记忆）：下发的选择里连这个键都没有——适配器默认值与「显式等于默认值」在会话日志里必须可区分。 */
    await start(svc, { agentId: TEST_LEAD, model: 'bailian/qwen-max' });
    assert.deepEqual(svc.runtime.calls.modelSelect, [{ sid: 'solo-session-1', provider: 'bailian', model: 'qwen-max' }]);
    assert.ok(!('reasoningEffort' in svc.runtime.calls.modelSelect[0]), 'omitted effort is not sent at all');
    const a = await start(svc, { agentId: TEST_DEV, model: 'bailian/qwen-max', reasoningEffort: 'high' });
    assert.equal(a.chat.reasoningEffort, 'high');
    assert.deepEqual(svc.runtime.calls.modelSelect[1], { sid: 'solo-session-2', provider: 'bailian', model: 'qwen-max', reasoningEffort: 'high' });
    assert.equal(svc.runtime.calls.selectModel.length, 0, 'still never sessionController.selectModel (it would rewrite the host default)');
  } finally { close(svc, root); }
});

test('思考强度记忆：按 Agent 与模型一起记（workspace_settings 双键），省略沿用、显式空串清除、无模型时强度必须为空', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV], globalAgents: ALL_TEST_AGENTS });
  try {
    svc.attachRuntime(fakeHost());
    await start(svc, { agentId: TEST_DEV, model: 'bailian/qwen-max', reasoningEffort: 'high' });
    assert.equal(svc.state('main-1').agentChatEfforts[TEST_DEV], 'high', 'effort is exposed in the workspace state');
    assert.equal(svc.state('main-1').agentChatModels[TEST_DEV], 'bailian/qwen-max', 'model memory is untouched');
    const setting = db => db.prepare('SELECT value FROM workspace_settings WHERE key=?').get(`agent_chat_effort.${TEST_DEV}`)?.value;
    assert.equal(setting(svc.db), 'high', 'stored under agent_chat_effort.<agentRef>');
    /* 省略两个字段 → 沿用记住的模型与强度 */
    const b = await start(svc, { agentId: TEST_DEV });
    assert.deepEqual([b.chat.model, b.chat.reasoningEffort], ['bailian/qwen-max', 'high']);
    assert.deepEqual(svc.runtime.calls.modelSelect.at(-1), { sid: 'solo-session-2', provider: 'bailian', model: 'qwen-max', reasoningEffort: 'high' });
    /* 共享 Agent 的记忆按 shared:agent:<id> 单独存，和工作区同名 Agent 不串 */
    await start(svc, { agentId: 'test_dev', scope: 'global', model: 'zai/glm-5.4', reasoningEffort: 'low' });
    assert.equal(svc.state('main-1').agentChatEfforts['shared:agent:test_dev'], 'low');
    assert.equal(svc.state('main-1').agentChatEfforts[TEST_DEV], 'high');
    /* 显式空强度 → 回适配器默认并清掉这条记忆（模型记忆保留） */
    const c = await start(svc, { agentId: TEST_DEV, model: 'bailian/qwen-max', reasoningEffort: '' });
    assert.equal(c.chat.reasoningEffort, '');
    assert.equal(setting(svc.db), undefined);
    assert.ok(!('reasoningEffort' in svc.runtime.calls.modelSelect.at(-1)));
    assert.equal(svc.state('main-1').agentChatModels[TEST_DEV], 'bailian/qwen-max');
    /* 回宿主默认模型：强度不生效并清掉（默认模型的强度由宿主决定、接口里无法指定）。
       省略强度（带陈旧的强度记忆）也必须能回到默认，不因陈旧记忆而失败。 */
    await start(svc, { agentId: TEST_DEV, model: 'bailian/qwen-max', reasoningEffort: 'high' });
    const d = await start(svc, { agentId: TEST_DEV, model: '' });
    assert.deepEqual([d.chat.model, d.chat.reasoningEffort], ['', ''], 'no model → no effort');
    assert.equal(setting(svc.db), undefined);
    assert.equal(svc.db.prepare("SELECT count(*) n FROM workspace_settings WHERE key=?").get(`agent_chat_model.${TEST_DEV}`).n, 0);
    /* 显式给了强度却没给模型 → 拒（不静默丢弃用户意图）。非法强度：带空白 → 拒。两者都不落库、不建会话。 */
    const before = soloRows(svc.db).length, created = svc.runtime.calls.create.length;
    await assert.rejects(() => start(svc, { agentId: TEST_DEV, model: 'bailian/qwen-max', reasoningEffort: 'h i' }), e => e.code === 'chat/effort-invalid');
    await assert.rejects(() => start(svc, { agentId: TEST_DEV, model: '', reasoningEffort: 'high' }), e => e.code === 'chat/effort-model-required');
    assert.equal(soloRows(svc.db).length, before); assert.equal(svc.runtime.calls.create.length, created);
  } finally { close(svc, root); }
});

test('对话抽屉预览 agent.chat.preview：只读；提示词与宿主 piline/project-context 段同一组装；Skills 按 Agent 取（共享 Agent 读全局库）', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV], globalAgents: ALL_TEST_AGENTS });
  try {
    assert.ok(READONLY_WORKSPACE_ACTIONS.has('agent.chat.preview')); assert.equal(isReadonlyAction('workspace', 'agent.chat.preview'), true);
    ready(svc);
    svc.db.prepare("UPDATE agents SET base_prompt='DEV PROMPT X' WHERE id=?").run(TEST_DEV);
    svc.setProjectPrompt({ prompt: 'PROJECT PROMPT Y' });
    svc.db.prepare("INSERT INTO agent_skills (id,agent_id,skill_key) VALUES ('as1',?,?)").run(TEST_DEV, 'skill-b');
    svc.db.prepare("INSERT INTO agent_skills (id,agent_id,skill_key) VALUES ('as2',?,?)").run(TEST_DEV, 'skill-a');
    svc.global.prepare("UPDATE global_agents SET base_prompt='ARCH BASE' WHERE id='test_arch'").run();
    svc.global.prepare("INSERT INTO global_agent_skills (id,agent_id,skill_key) VALUES ('gas1','test_arch','global-skill')").run();
    const rev = svc.currentRevision();
    const local = svc.action({ sessionId: 'main-1', type: 'agent.chat.preview', payload: { agentId: TEST_DEV } });
    assert.equal(svc.currentRevision(), rev, 'a preview never bumps the revision');
    assert.deepEqual(local.skills, ['skill-a', 'skill-b'], 'own Skills, sorted');
    assert.equal(local.name, TEST_DEV);
    assert.match(local.text, /PROJECT PROMPT Y/); assert.match(local.text, /DEV PROMPT X/); assert.ok(local.text.includes(SOLO_NOTE));
    assert.ok(local.text.indexOf('PROJECT PROMPT Y') < local.text.indexOf('DEV PROMPT X') && local.text.indexOf('DEV PROMPT X') < local.text.indexOf(SOLO_NOTE_TITLE));
    assert.ok(!local.text.includes('## 环节提示词'), 'no node layer in a direct chat');
    /* 与宿主真正注入的那一段逐字一致（同一条 soloPromptText） */
    svc.attachRuntime(fakeHost());
    await start(svc, { agentId: TEST_DEV });
    assert.equal(local.text, projectContextSectionText(svc, { session: { id: 'solo-session-1', header: { cwd: svc.resolveContext('main-1').workspace.path } } }));
    /* 共享 Agent：读全局库的配置与 Skills，不复制到工作区 */
    const shared = svc.action({ sessionId: 'main-1', type: 'agent.chat.preview', payload: { agentId: 'test_arch', scope: 'global' } });
    assert.equal(shared.agentRef, 'shared:agent:test_arch'); assert.deepEqual(shared.skills, ['global-skill']);
    assert.match(shared.text, /ARCH BASE/);
    /* 反向探针：真人 / 不存在的 Agent 仍然拒绝 */
    const human = svc.db.prepare("SELECT id FROM agents WHERE kind='human'").get();
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'agent.chat.preview', payload: { agentId: human.id } }), /真人|agent\/human-chat/);
    assert.throws(() => svc.action({ sessionId: 'main-1', type: 'agent.chat.preview', payload: { agentId: 'nope' } }), /不存在/);
  } finally { close(svc, root); }
});

test('模型目录：把宿主声明的 reasoning.efforts 投影给前端（没声明 / 单个解析失败都不给，也不拖垮整个目录）', async () => {
  const { root, ctx } = make();
  /* 假 llm：zai 声明了 effort；plain 没声明；boom 单模型解析抛错。 */
  ctx.llm = {
    listProviders: () => [{ id: 'zai', name: 'ZAI' }, { id: 'plain', name: 'Plain' }],
    listModels: async p => (p === 'zai' ? [{ id: 'glm-5.4', name: 'GLM 5.4' }, { id: 'boom', name: 'Boom' }] : [{ id: 'm1', name: 'M1' }]),
    resolveModelInfo: async (p, m) => {
      if (m === 'boom') throw new Error('adapter exploded');
      return p === 'zai'
        ? { provider: p, id: m, name: 'GLM 5.4', reasoning: { defaultEffort: 'high', efforts: [{ id: 'low', name: '低' }, { id: 'high', name: '高' }] } }
        : { provider: p, id: m, name: 'M1' };
    },
  };
  const svc = newTestService(ctx, {}, { agents: [TEST_LEAD, TEST_DEV] });
  try {
    const cat = await svc.catalog('main-1'), zai = cat.providers.find(p => p.id === 'zai'), plain = cat.providers.find(p => p.id === 'plain');
    assert.deepEqual(zai.models[0].reasoning, { efforts: [{ id: 'low', name: '低' }, { id: 'high', name: '高' }], defaultEffort: 'high' });
    assert.equal(zai.models[1].reasoning, undefined, 'a model whose resolution throws simply carries no reasoning metadata');
    assert.equal(plain.models[0].reasoning, undefined, 'no declared efforts → no field (the client hides the effort dropdown)');
    /* 旧字段原样保留：新建任务向导同用这份目录。 */
    assert.deepEqual(zai.models[0], { id: 'glm-5.4', name: 'GLM 5.4', description: '', reasoning: { efforts: [{ id: 'low', name: '低' }, { id: 'high', name: '高' }], defaultEffort: 'high' } });
    /* 反向探针：宿主不给 llm 服务时目录只是没有 provider，不抛错。 */
    const bare = make(), bareSvc = newTestService(bare.ctx, {}, { agents: [TEST_LEAD] });
    try { assert.deepEqual((await bareSvc.catalog('main-1')).providers, []); } finally { close(bareSvc, bare.root); }
  } finally { close(svc, root); }
});
