/* 测试夹具：种子不再内置任何机器 Agent / 共享工作流（2026-12-11 Geeson 拍板，
   首发前清掉旧看板体系的种子）。用例需要 Agent 或共享工作流时，从这里显式建：
   - newTestService(ctx, config, opts)：建 PilineService，并给**每个**打开的工作区
     装入中性命名的测试 Agent（默认 test_lead / test_dev，可用 opts.agents 指定）；
     opts.globalAgents 给全局库装同名共享 Agent；opts.sharedGraph 再建一张已发布的
     共享测试工作流 g-test-flow。
   - seedTestAgents(db, workspaceId, ids) / seedSharedTestAgents(globalDb, ids) /
     seedSharedTestWorkflow(globalDb)：拿裸库时单独调用。
   所有写入都是幂等的（INSERT OR IGNORE），同一个临时 profile 开多个 service 不重复。 */
import { PilineService } from '../../lib/host/service.js';
import { withImmediateTx } from '../../lib/host/core/db.js';

/* 旧种子名 → 中性测试名。只给迁移用例做对照，夹具本身不写旧名字。 */
export const TEST_LEAD = 'test_lead';
export const TEST_DEV = 'test_dev';
export const ALL_TEST_AGENTS = [TEST_LEAD, TEST_DEV, 'test_arch', 'test_designer', 'test_researcher'];
export const SHARED_TEST_GRAPH = 'g-test-flow';

const AGENT_META = {
  [TEST_LEAD]: { role: '测试负责人', color: '#0b7285', seed: 'lead01', prompt: '你是测试负责人：领取并完成指派给你的节点。' },
  [TEST_DEV]: { role: '测试开发', color: '#2b6cb0', seed: 'dev001', prompt: '你是测试开发：按节点提示词施工并汇报。' },
  'test_arch': { role: '测试架构', color: '#0891b2', seed: 'arch01', prompt: '你是测试架构：给出约束与意见。' },
  'test_designer': { role: '测试设计', color: '#7c3aed', seed: 'design01', prompt: '你是测试设计：给出方案。' },
  'test_researcher': { role: '测试调研', color: '#0f766e', seed: 'research01', prompt: '你是测试调研：收集证据并给结论。' },
};

export function seedTestAgents(db, workspaceId, ids = [TEST_LEAD, TEST_DEV]) {
  const ws = workspaceId ?? db.prepare('SELECT workspace_id FROM workspace_meta WHERE id=1').get()?.workspace_id;
  for (const id of ids) {
    const m = AGENT_META[id];
    if (!m) throw new Error(`unknown test agent: ${id}`);
    db.prepare(`INSERT OR IGNORE INTO agents (id,workspace_id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt)
      VALUES (?,?,'agent',?,?,?,?,?,?)`).run(id, ws, id, id, m.role, m.color, m.seed, m.prompt);
  }
  return ids;
}

export function seedSharedTestAgents(globalDb, ids = ALL_TEST_AGENTS) {
  for (const id of ids) {
    const m = AGENT_META[id];
    if (!m) throw new Error(`unknown test agent: ${id}`);
    globalDb.prepare(`INSERT OR IGNORE INTO global_agents (id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt)
      VALUES (?,'agent',?,?,?,?,?,?)`).run(id, id, id, m.role, m.color, m.seed, m.prompt);
  }
  return ids;
}

/* 一张已发布的共享测试工作流：开始 → 执行（Agent test_dev）→ 完成，默认负责人 test_lead。 */
export function seedSharedTestWorkflow(globalDb) {
  seedSharedTestAgents(globalDb, [TEST_LEAD, TEST_DEV]);
  const gid = SHARED_TEST_GRAPH;
  const vid = 'g-test-flow-v1';
  const has = globalDb.prepare('SELECT count(*) n FROM global_graphs WHERE id=?').get(gid).n;
  if (!has) {
    withImmediateTx(globalDb, tx => {
      tx.prepare('INSERT INTO global_graphs (id,key,name,description) VALUES (?,?,?,?)').run(gid, 'test-flow', '测试流程', '测试夹具：开始 → 执行 → 完成。');
      tx.prepare(`INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id,published_by)
        VALUES (?,?,1,'draft',?,'test-fixture')`).run(vid, gid, TEST_LEAD);
      const node = tx.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?)`);
      node.run(`${gid}-s`, vid, 'start', '开始', 'marker', 'start', 180, 0, '', 0);
      node.run(`${gid}-n1`, vid, 'n1', '执行', 'agent', 'normal', 120, 136, '按测试流程完成并汇报。', 1);
      node.run(`${gid}-e`, vid, 'end', '完成', 'marker', 'end', 180, 272, '', 2);
      tx.prepare(`INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
        VALUES (?,?, 'n1','agent','agent',?,?)`).run(`${gid}-a1`, vid, TEST_DEV, JSON.stringify({ name: TEST_DEV }));
      const edge = tx.prepare(`INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES (?,?,?,?,'flow')`);
      edge.run(`${gid}-e1`, vid, 'start', 'n1');
      edge.run(`${gid}-e2`, vid, 'n1', 'end');
      tx.prepare("UPDATE global_graph_versions SET status='published', published_at=? WHERE id=?").run(Date.now(), vid);
    });
  }
  return { graphId: gid, versionId: vid };
}

/* 全局即模板（v17 阶段 4）：建任务只能用本工作区的工作流。给用例一张最小已发布
   工作区图（开始 → 执行 Agent → 完成），幂等。 */
export function seedLocalTestWorkflow(db) {
  const workspaceId = db.prepare('SELECT workspace_id FROM workspace_meta WHERE id=1').get()?.workspace_id;
  const gid = 'local-test-flow';
  const has = db.prepare('SELECT count(*) n FROM graphs WHERE id=?').get(gid).n;
  if (!workspaceId || has) return gid;
  withImmediateTx(db, tx => {
    tx.prepare('INSERT INTO graphs (id,workspace_id,key,name,description) VALUES (?,?,?,?,?)').run(gid, workspaceId, gid, '本地测试流程', '测试夹具：开始 → 执行 → 完成。');
    tx.prepare(`INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id,published_by)
      VALUES (?,?,1,'draft',?, 'test-fixture')`).run(`${gid}-v1`, gid, TEST_LEAD);
    const node = tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?)`);
    node.run(`${gid}-s`, `${gid}-v1`, 'start', '开始', 'marker', 'start', 180, 0, '', 0);
    node.run(`${gid}-n1`, `${gid}-v1`, 'n1', '执行', 'agent', 'normal', 120, 136, '按测试流程完成并汇报。', 1);
    node.run(`${gid}-e`, `${gid}-v1`, 'end', '完成', 'marker', 'end', 180, 272, '', 2);
    tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
      VALUES (?,?, 'n1','agent','agent',?,?)`).run(`${gid}-a1`, `${gid}-v1`, TEST_DEV, JSON.stringify({ name: TEST_DEV }));
    const edge = tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES (?,?,?,?,'flow')`);
    edge.run(`${gid}-e1`, `${gid}-v1`, 'start', 'n1');
    edge.run(`${gid}-e2`, `${gid}-v1`, 'n1', 'end');
    tx.prepare("UPDATE graph_versions SET status='published', published_at=? WHERE id=?").run(Date.now(), `${gid}-v1`);
  });
  return gid;
}

export function newTestService(ctx, config = {}, opts = {}) {
  const svc = new PilineService(ctx, config);
  const agents = opts.agents === undefined ? [TEST_LEAD, TEST_DEV] : opts.agents;
  if (agents.length) {
    const open = svc.openWorkspace.bind(svc);
    svc.openWorkspace = ws => {
      const store = open(ws);
      seedTestAgents(store.db, store.workspaceId, agents);
      return store;
    };
  }
  /* 全局夹具只写测试自己的临时 profile。ctx 没有 profileContext 时绝不碰全局库
     （那会回落到真实的 ~/.dsh，并和运行中的 DSH 抢同一把锁）。 */
  if (opts.globalAgents || opts.sharedGraph) {
    if (!ctx?.profileContext?.dir) throw new Error('newTestService: global fixtures need ctx.profileContext.dir (a temp profile)');
    svc.ensureGlobal();
    if (opts.globalAgents) seedSharedTestAgents(svc.global, opts.globalAgents === true ? ALL_TEST_AGENTS : opts.globalAgents);
    if (opts.sharedGraph) seedSharedTestWorkflow(svc.global);
  }
  return svc;
}

/* v0.4.0：L1 是同工作区的顶层会话（宿主 sessionController），不再是子代理。
   测试里既有的假运行时都用 subagents.startActivation 模拟「派出 L1」并断言 activations 的 prompt / agentOptions。
   这个包装器补上 sessionController，并保持那些断言不变：
   - selectModel 被调用时记下模型（v0.4.0 模型经会话设置，不再走 agentOptions）；
   - prompt（首条派工单）把带原文的派工单交给用例的 startActivation，返回的 childId 作为真正的会话 id；
   - create 返回占位 id，占位 id 在 prompt 时被回填成 childId（生产代码在 prompt 之后才读会话 id）。
   用法：svc.attachRuntime(withTopLevelSessions(fakeRuntime()))。 */
/* 全局派出序号与已用 id：同一进程里所有假运行时共用，保证跨运行时的会话 id 不重复（agent_sessions.session_id 唯一）。 */
let globalL1Seq = 0;
const usedChildIds = new Set();

export function withTopLevelSessions(fake, opts = {}) {
  const calls = { create: [], rename: [], selectModel: [], prompt: [], cancel: [], archive: [], resolveAgent: [] };
  let n = 0;
  /* 同一测试里换一份假运行时再建任务时，用例的假 startActivation 计数会从 1 重来，childId 就会撞车（agent_sessions.session_id 唯一）。
     这里给每次派出加一个全局序号后缀，保证跨运行时会话 id 不重复，同时仍以 child- 开头满足既有断言。 */
  const live = new Map(), realId = new Map();
  let consumedModels = 0; /* 本运行时已配给某次 L1 派出的 selectModel 个数 */
  const customCreate = fake.sessionController?.create; /* 用例可自带 create（例如在新建会话处挂起） */
  if (!fake.calls || typeof fake.calls !== 'object') fake.calls = {};
  fake.calls.sessions = calls;
  fake.sessionController = {
    /* create 只发占位 id；占位 id → childId 的映射在 prompt（首条派工单）时建立。
       生产代码在 prompt 之后读会话 id，所以用例里的 run.l1SessionId 仍是 child-N。 */
    create: async req => {
      /* 与真实宿主一致：workspaceId 与 cwd 不能同时给。 */
      if (req.workspaceId && req.cwd) throw new Error('session.create accepts workspaceId or cwd, not both');
      calls.create.push(req); n += 1;
      if (customCreate) { const r = await customCreate(req); return { sessionId: String(r?.sessionId || `l1-session-${n}`) }; }
      return { sessionId: `l1-session-${n}` };
    },
    rename: async req => { calls.rename.push(req); return { title: req.title, seq: 1 }; },
    selectModel: async req => { calls.selectModel.push(req); if (opts.failModel) throw new Error('model rejected'); return { selected: req }; },
    cancel: async req => { calls.cancel.push(req); return { accepted: true }; },
    resolveAgent: async sessionId => { calls.resolveAgent.push(sessionId); if (opts.noResume) return { error: { code: 'session/not-found' } }; const agent = live.get(String(sessionId)) || { id: String(sessionId) }; live.set(String(sessionId), agent); return { agent }; },
    prompt: async req => {
      calls.prompt.push(req); if (opts.failPrompt) throw new Error('prompt rejected');
      const start = fake.subagents?.startActivation;
      if (start && (String(req.sessionId).startsWith('l1-session-') || customCreate)) {
        const text = (req.content || []).filter(p => p?.type === 'text').map(p => p.text).join('\n');
        /* 每次派出只认「紧挨在它之前」的那次 selectModel（按次序一一对应）；没调过＝沿用默认（不带 agentOptions）。
           不 shift()，保留完整记录供用例断言。 */
        const picked = consumedModels < calls.selectModel.length ? calls.selectModel[consumedModels++] : null;
        /* v0.4.0 模型经 selectModel 设到会话（不再走 agentOptions）：转成 agentOptions 形状交给假的 startActivation，保持既有断言。 */
        const act = await start({ provider: 'spawn', label: 'l1', prompt: [{ type: 'text', text }], ...(picked ? { agentOptions: { provider: picked.provider, model: picked.model } } : {}) });
        if (act?.childId) {
          globalL1Seq += 1;
          /* 只有当这个 childId 已经被用过时才加后缀去重；用例自己返回了互不相同的 id 时不改写。 */
          const base = String(act.childId);
          const childId = !usedChildIds.has(base) ? base : `${base}-r${globalL1Seq}`;
          usedChildIds.add(childId);
          realId.set(String(req.sessionId), childId); live.set(childId, { id: childId }); req.sessionId = childId;
        }
      }
      return { accepted: true };
    },
  };
  fake.workspaceController = fake.workspaceController || (opts.archive === false ? undefined : { archiveSession: async req => { calls.archive.push(req); return { archivedSessionIds: [req.sessionId] }; } });
  fake.resolveL1SessionId = id => realId.get(String(id)) || id;
  return fake;
}
