// Agent 直接对话（v0.4.0）的数据访问：solo 会话行、Agent 解析、按 Agent 记住的模型。
// 全仓 SQL 只许出现在 repo/；业务规则在 domain/agent-chat.ts。
import { SqlDb, SqlRow } from './sql-types.js';
import { type WorkspaceContext } from '../core/store-manager.js';

export const SHARED_AGENT_PREFIX = 'shared:agent:';
export const CHAT_MODEL_KEY_PREFIX = 'agent_chat_model.';
export const CHAT_EFFORT_KEY_PREFIX = 'agent_chat_effort.';
export const SOLO_CHATS_LIMIT = 100;

export interface ChatAgentRef { scope: 'workspace' | 'global'; id: string; ref: string; row: SqlRow }

/** 把页面传入的 Agent 标识归一成 { scope, id, ref }：
 *  scope='global' 或 id 带 `shared:agent:` 前缀 → 全局库 Agent；否则 → 工作区库 Agent。
 *  ref 是落库与「按 Agent 记住模型」用的稳定键：工作区 Agent 用其 id，共享 Agent 用 `shared:agent:<id>`。 */
export function chatAgentRefOf(rawId: SqlRow, rawScope?: SqlRow): { scope: 'workspace' | 'global'; id: string; ref: string } {
  const id = String(rawId ?? '').trim(), global = String(rawScope ?? '').trim() === 'global' || id.startsWith(SHARED_AGENT_PREFIX);
  const bare = id.startsWith(SHARED_AGENT_PREFIX) ? id.slice(SHARED_AGENT_PREFIX.length) : id;
  return { scope: global ? 'global' : 'workspace', id: bare, ref: global ? `${SHARED_AGENT_PREFIX}${bare}` : bare };
}

/** 按 ref 取 Agent 行（只取未删除的）。共享 Agent 直接读全局库配置，不复制到工作区。 */
export function findChatAgent(wctx: WorkspaceContext, ref: { scope: 'workspace' | 'global'; id: string; ref: string }): ChatAgentRef | null {
  if (!ref.id) return null;
  const table = ref.scope === 'global' ? 'global_agents' : 'agents', db = ref.scope === 'global' ? wctx.globalDb : wctx.db;
  const row = db.prepare(`SELECT * FROM ${table} WHERE id=? AND deleted_at IS NULL`).get(ref.id)
    || (ref.scope === 'workspace' ? db.prepare("SELECT * FROM agents WHERE name=? AND deleted_at IS NULL").get(ref.id) : null);
  return row ? { ...ref, row } : null;
}

/* 按 Agent 记住上次选的模型：存 workspace_settings（键值表，无需迁移）。空串＝清除记忆（回到宿主默认）。 */
export const chatModelKey = (ref: string) => `${CHAT_MODEL_KEY_PREFIX}${ref}`;
export const chatModelOf = (wctx: WorkspaceContext, ref: string): string => {
  const v = wctx.db.prepare('SELECT value FROM workspace_settings WHERE key=?').get(chatModelKey(ref))?.value;
  return typeof v === 'string' ? v : '';
};
export const chatModelsOf = (wctx: WorkspaceContext): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const r of wctx.db.prepare("SELECT key, value FROM workspace_settings WHERE key LIKE ?").all(`${CHAT_MODEL_KEY_PREFIX}%`)) out[String(r.key).slice(CHAT_MODEL_KEY_PREFIX.length)] = String(r.value ?? '');
  return out;
};
export const rememberChatModel = (tx: SqlDb, ref: string, model: string) =>
  model ? tx.prepare('INSERT OR REPLACE INTO workspace_settings (key,value,updated_at) VALUES (?,?,?)').run(chatModelKey(ref), model, Date.now())
        : tx.prepare('DELETE FROM workspace_settings WHERE key=?').run(chatModelKey(ref));

/* 思考强度与模型一起记：键 `agent_chat_effort.<agentRef>`，值是适配器定义的 effort 字符串（不是界面词）。
   没有模型就没有强度可谈，因此清除模型时一并清除强度（domain 负责调用顺序，这里只做键值读写）。 */
export const chatEffortKey = (ref: string) => `${CHAT_EFFORT_KEY_PREFIX}${ref}`;
export const chatEffortOf = (wctx: WorkspaceContext, ref: string): string => {
  const v = wctx.db.prepare('SELECT value FROM workspace_settings WHERE key=?').get(chatEffortKey(ref))?.value;
  return typeof v === 'string' ? v : '';
};
export const chatEffortsOf = (wctx: WorkspaceContext): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const r of wctx.db.prepare("SELECT key, value FROM workspace_settings WHERE key LIKE ?").all(`${CHAT_EFFORT_KEY_PREFIX}%`)) out[String(r.key).slice(CHAT_EFFORT_KEY_PREFIX.length)] = String(r.value ?? '');
  return out;
};
export const rememberChatEffort = (tx: SqlDb, ref: string, effort: string) =>
  effort ? tx.prepare('INSERT OR REPLACE INTO workspace_settings (key,value,updated_at) VALUES (?,?,?)').run(chatEffortKey(ref), effort, Date.now())
         : tx.prepare('DELETE FROM workspace_settings WHERE key=?').run(chatEffortKey(ref));

/** 某个 Agent 已挂的 Skill 键（按名字排序）。共享 Agent 读全局库的 global_agent_skills，不复制到工作区。 */
export function chatAgentSkills(wctx: WorkspaceContext, agent: { scope: 'workspace' | 'global'; id: string }): string[] {
  const table = agent.scope === 'global' ? 'global_agent_skills' : 'agent_skills', db = agent.scope === 'global' ? wctx.globalDb : wctx.db;
  return db.prepare(`SELECT skill_key FROM ${table} WHERE agent_id=? ORDER BY skill_key`).all(agent.id).map((r: SqlRow) => String(r.skill_key));
}

/** 同一 Agent 名下第几条直接对话（从 1 起），用于 session_key / runtime_name。 */
export const nextSoloSeq = (db: SqlDb, agentId: SqlRow, globalAgentId: SqlRow): number => Number(db.prepare("SELECT count(*) n FROM agent_sessions WHERE role='solo' AND ((? IS NOT NULL AND agent_id=?) OR (? IS NOT NULL AND global_agent_id=?))").get(agentId, agentId, globalAgentId, globalAgentId)?.n || 0) + 1;

export function insertSoloSession(tx: SqlDb, row: Record<string, any>) {
  const keys = Object.keys(row);
  return tx.prepare(`INSERT INTO agent_sessions (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map(k => row[k]));
}

/** 本工作区的直接对话会话列表（最新在前），供 Agent 页「最近对话」。
 *  Agent 显示名 / 头像：工作区 Agent 一次 JOIN 取到；共享 Agent 在另一个库，按 id 集合一次批量查。 */
export function listSoloChats(wctx: WorkspaceContext, limit = SOLO_CHATS_LIMIT) {
  const rows = wctx.db.prepare(`
    SELECT s.id, s.session_id sessionId, s.agent_id agentId, s.global_agent_id globalAgentId, s.session_key sessionKey, s.status,
           s.model, s.display_name displayName, s.runtime_name runtimeName, s.last_active_at lastActiveAt, s.spawned_at spawnedAt, s.closed_at closedAt,
           s.archived_at archivedAt,
           COALESCE(NULLIF(a.display_name, ''), a.name) agentName, a.avatar_seed avatarSeed, a.avatar_color avatarColor
    FROM agent_sessions s LEFT JOIN agents a ON a.id = s.agent_id
    WHERE s.role = 'solo'
    ORDER BY COALESCE(s.last_active_at, s.spawned_at) DESC, s.spawned_at DESC LIMIT ?`).all(limit);
  const globalIds = [...new Set(rows.filter((r: SqlRow) => r.globalAgentId).map((r: SqlRow) => String(r.globalAgentId)))];
  const globalById = new Map<string, any>();
  if (globalIds.length) {
    for (const g of wctx.globalDb.prepare(`SELECT id, name, display_name, avatar_seed, avatar_color, deleted_at FROM global_agents WHERE id IN (${globalIds.map(() => '?').join(',')})`).all(...globalIds)) {
      globalById.set(String(g.id), { agentName: g.display_name || g.name, avatarSeed: g.avatar_seed, avatarColor: g.avatar_color, agentDeleted: g.deleted_at != null });
    }
  }
  return rows.map((r: SqlRow) => ({
    id: r.id, sessionId: r.sessionId, sessionKey: r.sessionKey, status: r.status, model: r.model, displayName: r.displayName, runtimeName: r.runtimeName,
    lastActiveAt: r.lastActiveAt, spawnedAt: r.spawnedAt, closedAt: r.closedAt, archivedAt: r.archivedAt ?? null,
    agentId: r.globalAgentId ? `${SHARED_AGENT_PREFIX}${r.globalAgentId}` : r.agentId,
    agentRef: r.globalAgentId ? `${SHARED_AGENT_PREFIX}${r.globalAgentId}` : r.agentId,
    scope: r.globalAgentId ? 'global' : 'workspace',
    agentName: r.globalAgentId ? (globalById.get(String(r.globalAgentId))?.agentName || String(r.globalAgentId)) : r.agentName,
    avatarSeed: r.globalAgentId ? globalById.get(String(r.globalAgentId))?.avatarSeed || null : r.avatarSeed,
    avatarColor: r.globalAgentId ? globalById.get(String(r.globalAgentId))?.avatarColor || null : r.avatarColor,
    agentGone: r.globalAgentId ? Boolean(globalById.get(String(r.globalAgentId))?.agentDeleted) : !r.agentName,
  }));
}

/* ===== v30 会话归档（显示标记，不改 status）：按 agent_sessions.id 行 id 读写 archived_at ===== */
/** 按行 id 取会话（校验归档入参用；覆盖 L1 / L2 / solo）。 */
export const getAgentSessionById = (wctx: WorkspaceContext, id: string) =>
  wctx.db.prepare('SELECT id, role, status, archived_at FROM agent_sessions WHERE id=?').get(id) || null;

/** 写归档标记：archivedAt 为毫秒时间戳或 null（取消归档）。只动 archived_at，不碰 status。 */
export const setAgentSessionArchivedAt = (wctx: WorkspaceContext, id: string, archivedAt: number | null) =>
  wctx.db.prepare('UPDATE agent_sessions SET archived_at=? WHERE id=?').run(archivedAt, id);
