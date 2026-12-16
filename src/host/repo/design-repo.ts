// Parameterized repository over the 7 symmetric design tables shared by Global and Workspace schemas.
import { SqlDb, SqlRow } from './sql-types.js';
import { randomUUID } from 'node:crypto';
import { PilineError } from '../core/errors.js';
import { table, insertRow } from '../core/db.js';
import { syncGlobalSkillPackages } from '../core/migrator.js';
import { compactOwnedSkills, ownedSkillNames, parseOwnedSkills } from '../../shared/owned-skills.js';
import { nodeExportView, nodeListJson, nodeView } from '../../shared/wf-validate.js';
import { sessionKeyOf } from '../../shared/contracts.js';
export { sessionKeyBase, sessionKeyOf } from '../../shared/contracts.js';

export type Scope = 'global' | 'workspace';
export interface ScopeTables { scope: Scope; agents: string; agentSkills: string; graphs: string; versions: string; nodes: string; edges: string; assignments: string; sessions: string; hasWorkspaceId: boolean; }
export const SCOPE_TABLES: Record<Scope, ScopeTables> = {
  global: { scope: 'global', agents: 'global_agents', agentSkills: 'global_agent_skills', graphs: 'global_graphs', versions: 'global_graph_versions', nodes: 'global_graph_nodes', edges: 'global_graph_edges', assignments: 'global_node_assignments', sessions: 'global_graph_sessions', hasWorkspaceId: false },
  workspace: { scope: 'workspace', agents: 'agents', agentSkills: 'agent_skills', graphs: 'graphs', versions: 'graph_versions', nodes: 'graph_nodes', edges: 'graph_edges', assignments: 'node_assignments', sessions: 'graph_sessions', hasWorkspaceId: true },
};
export const graphRowInScope = (db: SqlDb, scope: Scope, rawId: SqlRow) => table(db, SCOPE_TABLES[scope].graphs).byId(scope === 'global' ? globalBareId(rawId, 'shared:graph:') : String(rawId || ''));
export const versionRowInScope = (db: SqlDb, scope: Scope, rawId: SqlRow) => table(db, SCOPE_TABLES[scope].versions).byId(scope === 'global' ? globalBareId(rawId, 'shared:version:') : String(rawId || ''));
export const latestVersionOfGraph = (db: SqlDb, scope: Scope, graphId: string) => table(db, SCOPE_TABLES[scope].versions).findOne('graph_id=? ORDER BY version DESC LIMIT 1', graphId) || null;
export const savedVersionNodes = (db: SqlDb, scope: Scope, versionId: string) =>
  db.prepare(`SELECT n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,n.prompt,n.outcome,n.config_json configJson,n.skills_json skillsJson,a.assignee_kind assigneeKind,a.agent_id agentId,a.session_key sessionKey FROM ${SCOPE_TABLES[scope].nodes} n LEFT JOIN ${SCOPE_TABLES[scope].assignments} a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`).all(versionId);
export const savedVersionEdges = (db: SqlDb, scope: Scope, versionId: string) =>
  db.prepare(`SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM ${SCOPE_TABLES[scope].edges} WHERE graph_version_id=?`).all(versionId);
const globalBareId = (raw: SqlRow, prefix: string) => { const s = String(raw ?? '').trim(); return s.startsWith(prefix) ? s.slice(prefix.length) : s; };
export const iso = (ms: SqlRow) => (ms ? new Date(Number(ms)).toISOString() : null);
export function groupBy<T>(rows: SqlRow[], keyOf: (r: SqlRow) => string | null | undefined, mapFn: (r: SqlRow) => T = r => r): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const r of rows) { const k = keyOf(r); if (!k) continue; const list = map.get(k); if (list) list.push(mapFn(r)); else map.set(k, [mapFn(r)]); }
  return map;
}
/** SQL fragment：克隆件（shared_*）沿 display_name 解析到主 Agent 的 slug；找不到退回自身 name。 */
export const agentSlugExpr = (agentsTable: string, alias = 'a') => `CASE WHEN ${alias}.name GLOB 'shared_*'
      THEN COALESCE((SELECT p.name FROM ${agentsTable} p WHERE p.display_name = ${alias}.display_name AND p.name NOT GLOB 'shared_*' AND p.deleted_at IS NULL ORDER BY p.created_at, p.rowid LIMIT 1), ${alias}.name)
      ELSE ${alias}.name END`;
const inClause = (ids: string[]) => ids.map(() => '?').join(',');

export function toDbNodeRow(n: SqlRow, sortOrder: number, overrides: Record<string, any> = {}) {
  const role = n.nodeRole ?? n.node_role ?? 'normal';
  return {
    key: n.key, name: n.name || n.key, kind: role === 'normal' ? (n.kind || 'agent') : 'marker', node_role: role,
    layout_x: Number(n.x ?? n.layout_x) || 0, layout_y: Number(n.y ?? n.layout_y) || 0,
    prompt: n.prompt || '', outcome: n.outcome || null, config_json: n.configJson ?? n.config_json ?? '{}',
    skills_json: nodeListJson(n.skills ?? n.skills_json),
    owned_skills_json: n.owned_skills_json ?? JSON.stringify(parseOwnedSkills(n.ownedSkills)), sort_order: sortOrder, ...overrides,
  };
}
export const toDbEdgeRow = (e: SqlRow) => ({ from_key: e.fromKey ?? e.from_key, to_key: e.toKey ?? e.to_key, kind: e.kind || 'flow', guard_json: e.guardJson ?? e.guard_json ?? null, max_iterations: e.maxIterations ?? e.max_iterations ?? null, label: e.label || '' });

export const globalStateView = (db: SqlDb, ctx: SqlRow, paths: { globalDbPath: (c: SqlRow) => string; profileDir: (c: SqlRow) => string; workspaceDbPath: (w: string) => string }) => ({
  global: {
    meta: db.prepare('SELECT schema_version schemaVersion,instance_id instanceId,plugin_version pluginVersion,created_at createdAt,updated_at updatedAt FROM global_meta WHERE id=1').get(),
    settings: db.prepare('SELECT key,value,updated_at updatedAt FROM global_settings ORDER BY key').all(),
    dbPath: paths.globalDbPath(ctx), profileDir: paths.profileDir(ctx),
  },
  workspaces: (ctx.workspaceRegistry?.list?.() || []).map((w: SqlRow) => ({ id: w.id, title: w.title, path: w.path, sessions: w.sessionIds?.length || 0, dbPath: paths.workspaceDbPath(w.path) })),
  serverTime: iso(Date.now()),
});
export function listDesignAgents(db: SqlDb, scope: Scope): SqlRow[] {
  /* 工作区：克隆形态的机器 Agent 是模板复制残留，不进列表；但真人必须显示——
     v19 迁移把保留下来的真人沿用旧克隆 id（clone:agent:...），不豁免会被整条过滤掉。 */
  const t = SCOPE_TABLES[scope], where = scope === 'workspace' ? "deleted_at IS NULL AND (id NOT LIKE 'clone:%' OR kind='human')" : 'deleted_at IS NULL';
  const rows = db.prepare(`SELECT id,name,display_name,role,kind,avatar_color,avatar_seed,base_prompt,owned_skills_json ownedSkillsJson,created_at createdAt FROM ${t.agents} WHERE ${where} ORDER BY created_at DESC, name`).all();
  const skillsByAgent = groupBy<string>(db.prepare(`SELECT agent_id, skill_key FROM ${t.agentSkills} ORDER BY skill_key`).all(), r => r.agent_id, r => r.skill_key);
  return rows.map((a: SqlRow) => ({
    id: a.id, name: a.name, displayName: a.display_name, role: a.role, kind: a.kind, avatarColor: a.avatar_color, avatarSeed: a.avatar_seed,
    basePrompt: a.base_prompt, createdAt: iso(a.createdAt), ownedSkills: parseOwnedSkills(a.ownedSkillsJson),
    skills: skillsByAgent.get(a.id) || [], ...(scope === 'global' ? { scope: 'global', shared: true } : {}),
  }));
}
function versionContentSnapshot(defaultL1AgentId: SqlRow, nodes: SqlRow[], edges: SqlRow[], sessions: SqlRow[]): string {
  const normNodes = [...(nodes || [])].map((n: SqlRow) => ({
    key: String(n.key || ''), name: String(n.name || ''), kind: String(n.kind || ''), nodeRole: String(n.nodeRole || ''),
    x: Number(n.x || 0), y: Number(n.y || 0), prompt: String(n.prompt || ''), outcome: n.outcome ?? null,
    configJson: String(n.configJson || '{}'), skills: Array.isArray(n.skills) ? n.skills : [],
    ownedSkills: Array.isArray(n.ownedSkills) ? n.ownedSkills : [], assigneeKind: n.assigneeKind ?? null,
    agentId: n.agentId ?? null, sessionKey: n.sessionKey ?? null,
  })).sort((a, b) => a.key.localeCompare(b.key));
  const normEdges = [...(edges || [])].map((e: SqlRow) => ({
    fromKey: String(e.fromKey || ''), toKey: String(e.toKey || ''), kind: String(e.kind || 'flow'), label: String(e.label || ''),
    guardJson: e.guardJson ?? null, maxIterations: e.maxIterations ?? null,
  })).sort((a, b) => `${a.fromKey}\0${a.toKey}\0${a.kind}`.localeCompare(`${b.fromKey}\0${b.toKey}\0${b.kind}`));
  const normSessions = [...(sessions || [])].map((s: SqlRow) => ({
    key: String(s.key || ''), name: String(s.name || ''), kind: String(s.kind || ''), agentId: s.agentId ?? null, model: String(s.model || ''),
  })).sort((a, b) => a.key.localeCompare(b.key));
  return JSON.stringify({ defaultL1AgentId: defaultL1AgentId ?? null, nodes: normNodes, edges: normEdges, sessions: normSessions });
}

export function listDesignGraphs(db: SqlDb, scope: Scope, publishedOnly = false): SqlRow[] {
  const t = SCOPE_TABLES[scope], gWhere = scope === 'workspace' ? "g.archived_at IS NULL AND g.id NOT LIKE 'clone:%'" : 'g.archived_at IS NULL', vWhere = publishedOnly ? "AND status='published'" : '';
  const rows = db.prepare(`SELECT g.id,g.key,g.name,g.description,g.updated_at updatedAt,gv.id versionId,gv.version,gv.status versionStatus,gv.draft_revision draftRevision,gv.default_l1_agent_id defaultL1AgentId,ag.display_name defaultL1Name,(SELECT MAX(v.version) FROM ${t.versions} v WHERE v.graph_id=g.id AND v.status='published') publishedVersion,(SELECT v.id FROM ${t.versions} v WHERE v.graph_id=g.id AND v.status='published' ORDER BY v.version DESC LIMIT 1) publishedVersionId FROM ${t.graphs} g LEFT JOIN ${t.versions} gv ON gv.id=(SELECT id FROM ${t.versions} WHERE graph_id=g.id ${vWhere} ORDER BY version DESC LIMIT 1) LEFT JOIN ${t.agents} ag ON ag.id=gv.default_l1_agent_id WHERE ${gWhere} ORDER BY g.created_at, g.key`).all();
  const filtered = rows.filter((g: SqlRow) => !publishedOnly || g.versionId);
  const vids = [...new Set(filtered.map((g: SqlRow) => g.versionId).filter(Boolean))] as string[];
  const extraPubVids = [...new Set(filtered.filter((g: SqlRow) => g.publishedVersionId && g.publishedVersionId !== g.versionId).map((g: SqlRow) => g.publishedVersionId))] as string[];
  const comparePubVids = [...new Set(filtered.filter((g: SqlRow) => g.versionStatus === 'draft' && g.publishedVersionId && g.publishedVersionId !== g.versionId && Number(g.draftRevision || 1) <= 1).map((g: SqlRow) => g.publishedVersionId))] as string[];
  const nodeEdgeVids = [...new Set([...vids, ...comparePubVids])];
  const sessionVids = [...new Set([...vids, ...extraPubVids])];
  let nodesByVer = new Map<string, any[]>(), edgesByVer = new Map<string, any[]>(), sessionsByVer = new Map<string, any[]>();
  const pubMetaByVer = new Map<string, { defaultL1AgentId: string | null; defaultL1Name: string | null }>();
  if (nodeEdgeVids.length) {
    const ph = inClause(nodeEdgeVids);
    nodesByVer = groupBy(db.prepare(`SELECT n.id,n.graph_version_id versionId,n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,n.prompt,n.outcome,n.config_json configJson,n.skills_json skillsJson,n.owned_skills_json ownedSkillsJson,a.assignee_kind assigneeKind,a.agent_id agentId,a.session_key sessionKey,ag.display_name agentName FROM ${t.nodes} n LEFT JOIN ${t.assignments} a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key LEFT JOIN ${t.agents} ag ON ag.id=a.agent_id WHERE n.graph_version_id IN (${ph}) ORDER BY n.sort_order, n.id`).all(...nodeEdgeVids), r => r.versionId, ({ versionId: _v, ...rest }) => nodeView(rest));
    edgesByVer = groupBy(db.prepare(`SELECT id,graph_version_id versionId,from_key fromKey,to_key toKey,kind,label,guard_json guardJson,max_iterations maxIterations FROM ${t.edges} WHERE graph_version_id IN (${ph}) ORDER BY created_at`).all(...nodeEdgeVids), r => r.versionId, ({ versionId: _v, ...rest }) => rest);
  }
  if (sessionVids.length) {
    const ph = inClause(sessionVids);
    const sessRows = db.prepare(`SELECT gs.id,gs.graph_version_id versionId,gs.key,gs.name,gs.kind,gs.agent_id agentId,gs.model,ag.display_name agentName,gs.created_at FROM ${t.sessions} gs LEFT JOIN ${t.agents} ag ON ag.id=gs.agent_id WHERE gs.graph_version_id IN (${ph}) ORDER BY (gs.kind='l1_owner') DESC, gs.created_at, gs.key`).all(...sessionVids);
    sessionsByVer = groupBy(sessRows, (r: SqlRow) => r.versionId, ({ versionId: _v, ...r }: SqlRow) => ({ ...r, model: String(r.model || ''), agentName: r.agentName || r.agentId || null }));
  }
  if (extraPubVids.length) {
    const ph = inClause(extraPubVids);
    for (const r of db.prepare(`SELECT gv.id versionId,gv.default_l1_agent_id defaultL1AgentId,ag.display_name defaultL1Name FROM ${t.versions} gv LEFT JOIN ${t.agents} ag ON ag.id=gv.default_l1_agent_id WHERE gv.id IN (${ph})`).all(...extraPubVids)) {
      pubMetaByVer.set(r.versionId, { defaultL1AgentId: r.defaultL1AgentId ?? null, defaultL1Name: r.defaultL1Name ?? null });
    }
  }
  return filtered.map((g: SqlRow) => {
    const nodes = g.versionId ? (nodesByVer.get(g.versionId) || []) : [];
    const edges = g.versionId ? (edgesByVer.get(g.versionId) || []) : [];
    const sessions = g.versionId ? (sessionsByVer.get(g.versionId) || []) : [];
    const pubVid: string | null = g.publishedVersionId ?? null;
    let publishedDefaultL1AgentId: string | null = null;
    let publishedDefaultL1Name: string | null = null;
    let publishedSessions: SqlRow[] = [];
    if (pubVid) {
      if (pubVid === g.versionId) {
        publishedDefaultL1AgentId = g.defaultL1AgentId ?? null;
        publishedDefaultL1Name = g.defaultL1Name ?? null;
        publishedSessions = sessions;
      } else {
        const pm = pubMetaByVer.get(pubVid);
        publishedDefaultL1AgentId = pm?.defaultL1AgentId ?? null;
        publishedDefaultL1Name = pm?.defaultL1Name ?? null;
        publishedSessions = sessionsByVer.get(pubVid) || [];
      }
    }
    let hasUnpublishedChanges = false;
    if (g.versionStatus === 'draft' && pubVid) {
      if (Number(g.draftRevision || 1) > 1) {
        hasUnpublishedChanges = true;
      } else if (pubVid !== g.versionId) {
        const draftSnap = versionContentSnapshot(g.defaultL1AgentId, nodes, edges, sessions);
        const pubSnap = versionContentSnapshot(publishedDefaultL1AgentId, nodesByVer.get(pubVid) || [], edgesByVer.get(pubVid) || [], publishedSessions);
        hasUnpublishedChanges = draftSnap !== pubSnap;
      }
    }
    return {
      ...g,
      publishedVersion: g.publishedVersion ?? null,
      publishedVersionId: pubVid,
      publishedDefaultL1AgentId,
      publishedDefaultL1Name,
      publishedSessions,
      hasUnpublishedChanges,
      updatedAt: iso(g.updatedAt),
      nodes,
      edges,
      sessions,
      ...(scope === 'global' ? { scope: 'global', shared: true, taskCount: null } : {}),
    };
  });
}
export function loadGraphDefinition(db: SqlDb, scope: Scope, version: SqlRow, reservedSkillNames: string[] = []) {
  const t = SCOPE_TABLES[scope];
  const nodes = db.prepare(`SELECT n.key,n.name,n.kind,n.node_role nodeRole,n.prompt,n.skills_json skillsJson,n.owned_skills_json ownedSkillsJson,a.assignee_kind assigneeKind,a.agent_id agentId,a.session_key sessionKey,ag.kind agentKind,ag.display_name agentName,ag.owned_skills_json agentOwnedSkillsJson FROM ${t.nodes} n LEFT JOIN ${t.assignments} a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key LEFT JOIN ${t.agents} ag ON ag.id=a.agent_id WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`).all(version.id);
  const edges = db.prepare(`SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations FROM ${t.edges} WHERE graph_version_id=?`).all(version.id);
  const l1 = db.prepare(`SELECT kind,name,owned_skills_json ownedSkillsJson FROM ${t.agents} WHERE id=?`).get(version.default_l1_agent_id);
  return { nodes, edges, sessions: listGraphSessions(db, scope, version.id), defaultL1Kind: l1?.kind || null, defaultL1AgentId: version.default_l1_agent_id, defaultL1Name: l1?.name || '', defaultL1OwnedSkillsJson: l1?.ownedSkillsJson, reservedSkillNames, ownedSkillsRefs: scope === 'workspace', scope };
}

/* ===== v0.4 M1: 会话是实体，Agent 是会话的属性 ===== */
/* Agent 会话的稳定 key（与 021 迁移同规则）：s_<agent_id 去连字符前 8 位小写>。 */
/* 会话稳定 key（与 db/{workspace,global}/021_graph_sessions.sql 的 SQL 规则逐字对应，改动必须两边同步）：
   先剥 clone:agent: 前缀，小写后去掉所有非 [a-z0-9] 字符（现实 id 只含 [0-9a-f_-:]，
   与 SQL 的 replace(':','')/replace('-','')/replace('_','') 等价），取前 8 位，空则 'x'。 */
export function listGraphSessions(db: SqlDb, scope: Scope, versionId?: string): SqlRow[] {
  const t = SCOPE_TABLES[scope];
  const rows = db.prepare(`SELECT gs.id,gs.graph_version_id versionId,gs.key,gs.name,gs.kind,gs.agent_id agentId,gs.model,ag.display_name agentName,gs.created_at FROM ${t.sessions} gs LEFT JOIN ${t.agents} ag ON ag.id=gs.agent_id ${versionId ? 'WHERE gs.graph_version_id=?' : ''} ORDER BY (gs.kind='l1_owner') DESC, gs.created_at, gs.key`).all(...(versionId ? [versionId] : []));
  return rows.map((r: SqlRow) => ({ ...r, model: String(r.model || ''), agentName: r.agentName || r.agentId || null }));
}

export function replaceGraphSessions(tx: SqlDb, scope: Scope, versionId: string, sessions: SqlRow[]) {
  const t = SCOPE_TABLES[scope];
  tx.prepare(`DELETE FROM ${t.sessions} WHERE graph_version_id=?`).run(versionId);
  const ins = tx.prepare(`INSERT INTO ${t.sessions} (id,graph_version_id,key,name,kind,agent_id,model) VALUES (?,?,?,?,?,?,?)`);
  for (const s of sessions || []) {
    const key = String(s?.key || '').trim();
    if (!key) continue;
    const kind = s.kind === 'human' ? 'human' : s.kind === 'l1_owner' ? 'l1_owner' : 'agent';
    const model = kind === 'human' ? '' : String(s.model ?? '').trim().slice(0, 120);
    ins.run(randomUUID(), versionId, key, String(s.name || key), kind, kind === 'l1_owner' ? null : (s.agentId || null), model);
  }
}

/* 未传 sessions 的保存路径（旧客户端兼容）：按指派自动生成——l1 + 同 Agent 合并 + human。 */
export function autoGraphSessions(tx: SqlDb, scope: Scope, versionId: string) {
  const t = SCOPE_TABLES[scope], now = Date.now();
  const ins = tx.prepare(`INSERT OR IGNORE INTO ${t.sessions} (id,graph_version_id,key,name,kind,agent_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)`);
  /* v0.4 M5（Geeson 拍板）：会话默认名 = 层级 + Agent slug id，重复加「 空格 + N」。 */
  const l1 = tx.prepare(`SELECT ${agentSlugExpr(t.agents)} slug FROM ${t.versions} gv LEFT JOIN ${t.agents} a ON a.id=gv.default_l1_agent_id AND a.deleted_at IS NULL WHERE gv.id=?`).get(versionId);
  ins.run(randomUUID(), versionId, 'l1', l1?.slug ? `L1 ${l1.slug}` : 'L1', 'l1_owner', null, now, now);
  /* 撞名兜底：前 8 位相同的 Agent 依次追加 _2/_3…，绝不静默丢会话（与迁移的 ROW_NUMBER 同序：按 agent_id）。 */
  const taken = new Set(tx.prepare(`SELECT key FROM ${t.sessions} WHERE graph_version_id=?`).all(versionId).map((r: SqlRow) => r.key));
  const nextKey = (aid: string) => { let k = sessionKeyOf(aid), i = 2; while (taken.has(k)) k = sessionKeyOf(aid) + '_' + i++; taken.add(k); return k; };
  /* v0.4 M2 返工：显式指派版本 default_l1 Agent 的节点归 l1 会话，不生成多余 agent 会话（与 021 迁移同规则）。 */
  const l1Id = tx.prepare(`SELECT default_l1_agent_id l FROM ${t.versions} WHERE id=?`).get(versionId)?.l || null;
  const nameCount = new Map<string, number>();
  /* slug 解析（与 022 迁移 -- slug-resolve 同规则）：克隆件（shared_ 前缀）解析到同 display_name
     的主 Agent slug；找不到退回自身 name。 */
  for (const r of tx.prepare(`SELECT DISTINCT na.agent_id aid, ${agentSlugExpr(t.agents)} slug
    FROM ${t.assignments} na JOIN ${t.agents} a ON a.id=na.agent_id AND a.deleted_at IS NULL
    WHERE na.graph_version_id=? AND na.assignee_kind='agent' AND na.agent_id IS NOT NULL AND na.agent_id <> ? ORDER BY na.agent_id`).all(versionId, l1Id)) {
    const n = (nameCount.get(r.slug) || 0) + 1; nameCount.set(r.slug, n);
    ins.run(randomUUID(), versionId, nextKey(r.aid), `L2 ${r.slug}` + (n > 1 ? ` ${n}` : ''), 'agent', r.aid, now, now);
  }
  for (const r of tx.prepare(`SELECT DISTINCT na.agent_id aid FROM ${t.assignments} na JOIN ${t.agents} a ON a.id=na.agent_id WHERE na.graph_version_id=? AND na.assignee_kind='human' AND na.agent_id IS NOT NULL`).all(versionId))
    ins.run(randomUUID(), versionId, 'human', 'human', 'human', r.aid, now, now);
  if (scope === 'global') for (const _row of tx.prepare(`SELECT DISTINCT COALESCE(json_extract(agent_snapshot_json,'$.name'),'') name FROM ${t.assignments} WHERE graph_version_id=? AND assignee_kind='human' AND agent_id IS NULL`).all(versionId))
    ins.run(randomUUID(), versionId, 'human', 'human', 'human', null, now, now);
}

/* 指派行的 session_key 回填：显式传入的保留（IS NULL 守卫），其余按规则推导。 */
export function backfillAssignmentSessionKeys(tx: SqlDb, scope: Scope, versionId: string) {
  const t = SCOPE_TABLES[scope];
  tx.prepare(`UPDATE ${t.assignments} SET session_key='l1' WHERE graph_version_id=? AND assignee_kind='l1_owner' AND session_key IS NULL`).run(versionId);
  /* v0.4 M2 返工：显式指派 default_l1 Agent 的 agent 指派直接归 l1 会话（与 021 迁移同规则）。 */
  tx.prepare(`UPDATE ${t.assignments} SET session_key='l1' WHERE graph_version_id=? AND assignee_kind='agent' AND session_key IS NULL AND agent_id = (SELECT gv.default_l1_agent_id FROM ${t.versions} gv WHERE gv.id=${t.assignments}.graph_version_id)`).run(versionId);
  tx.prepare(`UPDATE ${t.assignments} SET session_key=(SELECT gs.key FROM ${t.sessions} gs WHERE gs.graph_version_id=${t.assignments}.graph_version_id AND gs.agent_id=${t.assignments}.agent_id AND gs.kind='agent' LIMIT 1) WHERE graph_version_id=? AND assignee_kind='agent' AND session_key IS NULL AND agent_id IS NOT NULL`).run(versionId);
  tx.prepare(`UPDATE ${t.assignments} SET session_key=(SELECT gs.key FROM ${t.sessions} gs WHERE gs.graph_version_id=${t.assignments}.graph_version_id AND gs.kind='human' LIMIT 1) WHERE graph_version_id=? AND assignee_kind='human' AND session_key IS NULL`).run(versionId);
}
export function replaceAgentSkills(tx: SqlDb, scope: Scope, agentId: string, keys: Iterable<string>) {
  const t = SCOPE_TABLES[scope];
  tx.prepare(`DELETE FROM ${t.agentSkills} WHERE agent_id=?`).run(agentId);
  for (const key of new Set([...keys].map(k => String(k || '').trim()).filter(Boolean))) insertRow(tx, t.agentSkills, { id: randomUUID(), agent_id: agentId, skill_key: key });
}
/* Agent 删除前的「仍在使用的引用」计数：只有未归档工作流与未结束任务才阻断删除。
   已归档工作流、已结束/已归档任务、已关闭/归档会话属于历史，不再阻断——Agent 删除是软删
   （deleted_at），历史行保留用于回看；活动引用仍在时拒绝，避免正在运行/可启动的流程失去执行者。 */
export function countAgentReferences(db: SqlDb, scope: Scope, agentId: string): number {
  const queries = scope === 'global'
    ? [
        'SELECT count(*) FROM global_graph_versions gv JOIN global_graphs g ON g.id=gv.graph_id WHERE gv.default_l1_agent_id=? AND g.archived_at IS NULL',
        'SELECT count(*) FROM global_graph_versions gv JOIN global_graphs g ON g.id=gv.graph_id JOIN global_node_assignments na ON na.graph_version_id=gv.id WHERE na.agent_id=? AND g.archived_at IS NULL',
      ]
    : [
        'SELECT count(*) FROM graph_versions gv JOIN graphs g ON g.id=gv.graph_id WHERE gv.default_l1_agent_id=? AND g.archived_at IS NULL',
        `SELECT count(*) FROM graph_versions gv JOIN graphs g ON g.id=gv.graph_id JOIN node_assignments na ON na.graph_version_id=gv.id WHERE na.agent_id=? AND g.archived_at IS NULL`,
        "SELECT count(*) FROM tasks WHERE l1_agent_id=? AND archived_at IS NULL AND status IN ('not_started','running','paused')",
        "SELECT count(*) FROM nodes n JOIN tasks t ON t.id=n.task_id WHERE n.assignee_agent_id=? AND t.archived_at IS NULL AND t.status IN ('not_started','running','paused')",
        "SELECT count(*) FROM agent_sessions s JOIN tasks t ON t.id=s.task_id WHERE s.agent_id=? AND s.archived_at IS NULL AND s.closed_at IS NULL AND t.archived_at IS NULL AND t.status IN ('not_started','running','paused')",
      ];
  return db.prepare(`SELECT (${queries.join(')+(')}) n`).get(...queries.map(() => agentId)).n;
}
export function writeVersionContents(tx: SqlDb, scope: Scope, versionId: string, { nodes, assignments, edges, sessions }: { nodes: SqlRow[]; assignments: SqlRow[]; edges: SqlRow[]; sessions?: SqlRow[] }) {
  const t = SCOPE_TABLES[scope];
  for (const [tbl, rows] of [[t.nodes, nodes], [t.assignments, assignments], [t.edges, edges]] as Array<[string, any[]]>) for (const row of rows) insertRow(tx, tbl, { id: randomUUID(), graph_version_id: versionId, ...row });
  /* v0.4 M1：写完版本内容即生成会话（传了 sessions 就整体替换，否则按指派自动生成），再回填指派 session_key。 */
  if (Array.isArray(sessions)) replaceGraphSessions(tx, scope, versionId, sessions); else autoGraphSessions(tx, scope, versionId);
  backfillAssignmentSessionKeys(tx, scope, versionId);
}
export function cloneVersionAsDraft(tx: SqlDb, scope: Scope, graphId: string, current: SqlRow): string {
  const t = SCOPE_TABLES[scope], id = randomUUID();
  insertRow(tx, t.versions, { id, graph_id: graphId, version: current.version + 1, status: 'draft', based_on_version_id: current.id, default_l1_agent_id: current.default_l1_agent_id });
  const prevSessions = tx.prepare(`SELECT key,name,kind,agent_id agentId,model FROM ${t.sessions} WHERE graph_version_id=? ORDER BY created_at, key`).all(current.id);
  writeVersionContents(tx, scope, id, {
    nodes: tx.prepare(`SELECT * FROM ${t.nodes} WHERE graph_version_id=? ORDER BY sort_order, id`).all(current.id).map((n: SqlRow, i: number) => toDbNodeRow(n, n.sort_order ?? i, { owned_skills_json: n.owned_skills_json || '[]' })),
    assignments: tx.prepare(`SELECT node_key,node_kind,assignee_kind,agent_id,session_key,agent_snapshot_json FROM ${t.assignments} WHERE graph_version_id=?`).all(current.id),
    edges: tx.prepare(`SELECT * FROM ${t.edges} WHERE graph_version_id=?`).all(current.id).map(toDbEdgeRow),
    sessions: prevSessions.length ? prevSessions : undefined,
  });
  return id;
}
export function saveDraftDiff(tx: SqlDb, scope: Scope, version: SqlRow, { nodes, edges, name, description, defaultL1AgentId, expectedDraftRevision, ownedByKey, resolveAssignment, sessions }: SqlRow): number {
  const t = SCOPE_TABLES[scope], curRev = Number(version.draft_revision || 1);
  if (expectedDraftRevision !== undefined && Number(expectedDraftRevision) !== curRev) throw new PilineError('graph/conflict', `草稿版本冲突：当前 draftRevision=${curRev}，提交的 expectedDraftRevision=${expectedDraftRevision}。`, 409);
  const existing = new Map<string, any>(tx.prepare(`SELECT id, key, owned_skills_json FROM ${t.nodes} WHERE graph_version_id=?`).all(version.id).map((r: SqlRow) => [r.key, r])), nextKeys = new Set(nodes.map((n: SqlRow) => n.key));
  tx.prepare(`DELETE FROM ${t.edges} WHERE graph_version_id=?`).run(version.id);
  tx.prepare(`DELETE FROM ${t.assignments} WHERE graph_version_id=?`).run(version.id);
  for (const [key, row] of existing) if (!nextKeys.has(key)) tx.prepare(`DELETE FROM ${t.nodes} WHERE id=?`).run(row.id);
  const now = Date.now(), assignments: SqlRow[] = [];
  const updNode = tx.prepare(`UPDATE ${t.nodes} SET name=?,kind=?,node_role=?,layout_x=?,layout_y=?,prompt=?,outcome=?,config_json=?,skills_json=?,owned_skills_json=?,sort_order=?,updated_at=? WHERE id=?`);
  for (const [i, n] of nodes.entries()) {
    const prev = existing.get(n.key);
    const ownedJson = n.ownedSkills === undefined ? (prev?.owned_skills_json || '[]') : JSON.stringify(scope === 'workspace' ? compactOwnedSkills(ownedByKey.get(n.key) || []) : (ownedByKey.get(n.key) || []));
    const baseSkills = Array.isArray(n.skills) ? n.skills : [];
    const row = toDbNodeRow(n, i, { skills_json: nodeListJson(scope === 'workspace' ? [...new Set([...baseSkills, ...ownedSkillNames(ownedJson)])] : baseSkills), owned_skills_json: ownedJson });
    if (prev) updNode.run(row.name, row.kind, row.node_role, row.layout_x, row.layout_y, row.prompt, row.outcome, row.config_json, row.skills_json, row.owned_skills_json, i, now, prev.id);
    else insertRow(tx, t.nodes, { id: randomUUID(), graph_version_id: version.id, ...row });
    if (row.node_role === 'normal') { const r = resolveAssignment(tx, n, row.kind); assignments.push({ node_key: n.key, node_kind: row.kind, assignee_kind: r.assigneeKind, agent_id: r.agentId, session_key: r.sessionKey ?? null, agent_snapshot_json: r.snapshotJson }); }
  }
  writeVersionContents(tx, scope, version.id, { nodes: [], assignments, edges: edges.map(toDbEdgeRow), sessions });
  if (name || description !== undefined) tx.prepare(`UPDATE ${t.graphs} SET name=COALESCE(?,name), description=COALESCE(?,description), updated_at=? WHERE id=?`).run(name || null, description ?? null, now, version.graph_id);
  const nextRev = curRev + 1;
  tx.prepare(`UPDATE ${t.versions} SET default_l1_agent_id=COALESCE(?,default_l1_agent_id), draft_revision=?, updated_at=? WHERE id=?`).run(defaultL1AgentId || null, nextRev, now, version.id);
  if (scope === 'global') syncGlobalSkillPackages(tx);
  return nextRev;
}
export function readVersionExportData(db: SqlDb, scope: Scope, version: SqlRow) {
  const t = SCOPE_TABLES[scope];
  const nodes = db.prepare(`SELECT key,name,kind,node_role nodeRole,layout_x x,layout_y y,prompt,outcome,config_json configJson,skills_json skillsJson,owned_skills_json ownedSkillsJson FROM ${t.nodes} WHERE graph_version_id=? ORDER BY sort_order, id`).all(version.id).map(nodeExportView);
  const edges = db.prepare(`SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM ${t.edges} WHERE graph_version_id=? ORDER BY created_at`).all(version.id);
  const assignments = db.prepare(`SELECT a.node_key nodeKey,a.node_kind nodeKind,a.assignee_kind assigneeKind,a.agent_id agentId,a.session_key sessionKey,ag.name agentName FROM ${t.assignments} a LEFT JOIN ${t.agents} ag ON ag.id=a.agent_id WHERE a.graph_version_id=?`).all(version.id);
  const defaultL1Name = db.prepare(`SELECT name FROM ${t.agents} WHERE id=?`).get(version.default_l1_agent_id)?.name || '';
  const names = new Set<string>([...assignments.map((a: SqlRow) => a.agentName), defaultL1Name].filter(Boolean));
  const agents = [...names].map(name => db.prepare(`SELECT * FROM ${t.agents} WHERE name=? AND deleted_at IS NULL`).get(name)).filter(Boolean).map((a: SqlRow) => ({
    name: a.name, displayName: a.display_name, role: a.role, kind: a.kind, avatarColor: a.avatar_color, avatarSeed: a.avatar_seed, basePrompt: a.base_prompt,
    skills: db.prepare(`SELECT skill_key skillKey, required FROM ${t.agentSkills} WHERE agent_id=? ORDER BY skill_key`).all(a.id), ownedSkills: parseOwnedSkills(a.owned_skills_json),
  }));
  /* v0.4 M4/M10：导出带会话与默认模型（agentId 是库内 id，导出用 agentName 供导入侧重新映射）。 */
  const sessions = listGraphSessions(db, scope, version.id).map((s: SqlRow) => ({ key: s.key, name: s.name, kind: s.kind, agentName: s.kind === 'l1_owner' ? null : (s.agentName || null), model: s.model || '' }));
  return { number: version.version, status: version.status, defaultL1Agent: defaultL1Name, nodes, edges, assignments, agents, sessions };
}

/* —— 跨表投影（设计与 Agent 表） —— */
export const publishedGraphByName = (db: SqlDb, graphName: string) =>
  db.prepare("SELECT g.id graphId, gv.default_l1_agent_id l1 FROM graphs g JOIN graph_versions gv ON gv.graph_id=g.id AND gv.status='published' WHERE g.archived_at IS NULL AND (g.name=? OR g.key=?) ORDER BY gv.version DESC LIMIT 1").get(graphName, graphName);
export const sharedGraphExists = (gdb: SqlDb, graphName: string) =>
  !!gdb.prepare("SELECT 1 FROM global_graphs gg JOIN global_graph_versions gv ON gv.graph_id=gg.id AND gv.status='published' WHERE gg.archived_at IS NULL AND gg.name=? LIMIT 1").get(graphName);
export const publishedGraphVersions = (db: SqlDb) =>
  db.prepare("SELECT g.name,gv.version FROM graphs g JOIN graph_versions gv ON gv.graph_id=g.id AND gv.status='published' WHERE g.archived_at IS NULL ORDER BY g.name").all();
export const sharedGraphVersions = (gdb: SqlDb) =>
  gdb.prepare("SELECT gg.name,gv.version FROM global_graphs gg JOIN global_graph_versions gv ON gv.graph_id=gg.id AND gv.status='published' WHERE gg.archived_at IS NULL ORDER BY gg.name").all();

/* Skills/config export data access: owner projections and cross-table skill queries. */
export const scopeOwnerRows = (db: SqlDb, scope: Scope, wsId: string | null) => {
  const t = SCOPE_TABLES[scope], params = t.hasWorkspaceId ? [wsId] : [];
  const agents = db.prepare(`SELECT id,name,display_name,owned_skills_json FROM ${t.agents} WHERE ${t.hasWorkspaceId ? 'workspace_id=? AND ' : ''}deleted_at IS NULL ORDER BY name`).all(...params);
  const nodes = db.prepare(`SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.skills_json,n.owned_skills_json FROM ${t.nodes} n JOIN ${t.versions} v ON v.id=n.graph_version_id JOIN ${t.graphs} g ON g.id=v.graph_id WHERE ${t.hasWorkspaceId ? 'g.workspace_id=? AND ' : ''}g.archived_at IS NULL ORDER BY g.name, n.sort_order, n.id`).all(...params);
  const skillsByAgent = new Map<string, string[]>();
  for (const r of db.prepare(`SELECT agent_id,skill_key FROM ${t.agentSkills}`).all()) { const arr = skillsByAgent.get(r.agent_id) || []; arr.push(String(r.skill_key)); skillsByAgent.set(r.agent_id, arr); }
  return { agents, nodes, skillsByAgent };
};
export const nodeSkillRowsOf = (db: SqlDb, wsId: SqlRow, graphName: string, nodeKey: string) =>
  db.prepare('SELECT n.id,n.skills_json,n.owned_skills_json,v.graph_id FROM graph_nodes n JOIN graph_versions v ON v.id=n.graph_version_id JOIN graphs g ON g.id=v.graph_id WHERE g.workspace_id=? AND g.archived_at IS NULL AND g.name=? AND n.key=?').all(wsId, graphName, nodeKey);
export const publishedNodePromptOf = (db: SqlDb, nodeId: string, wsId: SqlRow) =>
  db.prepare("SELECT n.prompt FROM graph_nodes n JOIN graph_versions gv ON gv.id=n.graph_version_id JOIN graphs g ON g.id=gv.graph_id WHERE n.id=? AND gv.status='published' AND g.workspace_id=? AND g.archived_at IS NULL").get(nodeId, wsId);
