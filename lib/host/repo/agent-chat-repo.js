const SHARED_AGENT_PREFIX = "shared:agent:";
const CHAT_MODEL_KEY_PREFIX = "agent_chat_model.";
const CHAT_EFFORT_KEY_PREFIX = "agent_chat_effort.";
const SOLO_CHATS_LIMIT = 100;
function chatAgentRefOf(rawId, rawScope) {
  const id = String(rawId ?? "").trim(), global = String(rawScope ?? "").trim() === "global" || id.startsWith(SHARED_AGENT_PREFIX);
  const bare = id.startsWith(SHARED_AGENT_PREFIX) ? id.slice(SHARED_AGENT_PREFIX.length) : id;
  return { scope: global ? "global" : "workspace", id: bare, ref: global ? `${SHARED_AGENT_PREFIX}${bare}` : bare };
}
function findChatAgent(wctx, ref) {
  if (!ref.id) return null;
  const table = ref.scope === "global" ? "global_agents" : "agents", db = ref.scope === "global" ? wctx.globalDb : wctx.db;
  const row = db.prepare(`SELECT * FROM ${table} WHERE id=? AND deleted_at IS NULL`).get(ref.id) || (ref.scope === "workspace" ? db.prepare("SELECT * FROM agents WHERE name=? AND deleted_at IS NULL").get(ref.id) : null);
  return row ? { ...ref, row } : null;
}
const chatModelKey = (ref) => `${CHAT_MODEL_KEY_PREFIX}${ref}`;
const chatModelOf = (wctx, ref) => {
  const v = wctx.db.prepare("SELECT value FROM workspace_settings WHERE key=?").get(chatModelKey(ref))?.value;
  return typeof v === "string" ? v : "";
};
const chatModelsOf = (wctx) => {
  const out = {};
  for (const r of wctx.db.prepare("SELECT key, value FROM workspace_settings WHERE key LIKE ?").all(`${CHAT_MODEL_KEY_PREFIX}%`)) out[String(r.key).slice(CHAT_MODEL_KEY_PREFIX.length)] = String(r.value ?? "");
  return out;
};
const rememberChatModel = (tx, ref, model) => model ? tx.prepare("INSERT OR REPLACE INTO workspace_settings (key,value,updated_at) VALUES (?,?,?)").run(chatModelKey(ref), model, Date.now()) : tx.prepare("DELETE FROM workspace_settings WHERE key=?").run(chatModelKey(ref));
const chatEffortKey = (ref) => `${CHAT_EFFORT_KEY_PREFIX}${ref}`;
const chatEffortOf = (wctx, ref) => {
  const v = wctx.db.prepare("SELECT value FROM workspace_settings WHERE key=?").get(chatEffortKey(ref))?.value;
  return typeof v === "string" ? v : "";
};
const chatEffortsOf = (wctx) => {
  const out = {};
  for (const r of wctx.db.prepare("SELECT key, value FROM workspace_settings WHERE key LIKE ?").all(`${CHAT_EFFORT_KEY_PREFIX}%`)) out[String(r.key).slice(CHAT_EFFORT_KEY_PREFIX.length)] = String(r.value ?? "");
  return out;
};
const rememberChatEffort = (tx, ref, effort) => effort ? tx.prepare("INSERT OR REPLACE INTO workspace_settings (key,value,updated_at) VALUES (?,?,?)").run(chatEffortKey(ref), effort, Date.now()) : tx.prepare("DELETE FROM workspace_settings WHERE key=?").run(chatEffortKey(ref));
function chatAgentSkills(wctx, agent) {
  const table = agent.scope === "global" ? "global_agent_skills" : "agent_skills", db = agent.scope === "global" ? wctx.globalDb : wctx.db;
  return db.prepare(`SELECT skill_key FROM ${table} WHERE agent_id=? ORDER BY skill_key`).all(agent.id).map((r) => String(r.skill_key));
}
const nextSoloSeq = (db, agentId, globalAgentId) => Number(db.prepare("SELECT count(*) n FROM agent_sessions WHERE role='solo' AND ((? IS NOT NULL AND agent_id=?) OR (? IS NOT NULL AND global_agent_id=?))").get(agentId, agentId, globalAgentId, globalAgentId)?.n || 0) + 1;
function insertSoloSession(tx, row) {
  const keys = Object.keys(row);
  return tx.prepare(`INSERT INTO agent_sessions (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`).run(...keys.map((k) => row[k]));
}
function listSoloChats(wctx, limit = SOLO_CHATS_LIMIT) {
  const rows = wctx.db.prepare(`
    SELECT s.id, s.session_id sessionId, s.agent_id agentId, s.global_agent_id globalAgentId, s.session_key sessionKey, s.status,
           s.model, s.display_name displayName, s.runtime_name runtimeName, s.last_active_at lastActiveAt, s.spawned_at spawnedAt, s.closed_at closedAt,
           s.archived_at archivedAt,
           COALESCE(NULLIF(a.display_name, ''), a.name) agentName, a.avatar_seed avatarSeed, a.avatar_color avatarColor
    FROM agent_sessions s LEFT JOIN agents a ON a.id = s.agent_id
    WHERE s.role = 'solo'
    ORDER BY COALESCE(s.last_active_at, s.spawned_at) DESC, s.spawned_at DESC LIMIT ?`).all(limit);
  const globalIds = [...new Set(rows.filter((r) => r.globalAgentId).map((r) => String(r.globalAgentId)))];
  const globalById = /* @__PURE__ */ new Map();
  if (globalIds.length) {
    for (const g of wctx.globalDb.prepare(`SELECT id, name, display_name, avatar_seed, avatar_color, deleted_at FROM global_agents WHERE id IN (${globalIds.map(() => "?").join(",")})`).all(...globalIds)) {
      globalById.set(String(g.id), { agentName: g.display_name || g.name, avatarSeed: g.avatar_seed, avatarColor: g.avatar_color, agentDeleted: g.deleted_at != null });
    }
  }
  return rows.map((r) => ({
    id: r.id,
    sessionId: r.sessionId,
    sessionKey: r.sessionKey,
    status: r.status,
    model: r.model,
    displayName: r.displayName,
    runtimeName: r.runtimeName,
    lastActiveAt: r.lastActiveAt,
    spawnedAt: r.spawnedAt,
    closedAt: r.closedAt,
    archivedAt: r.archivedAt ?? null,
    agentId: r.globalAgentId ? `${SHARED_AGENT_PREFIX}${r.globalAgentId}` : r.agentId,
    agentRef: r.globalAgentId ? `${SHARED_AGENT_PREFIX}${r.globalAgentId}` : r.agentId,
    scope: r.globalAgentId ? "global" : "workspace",
    agentName: r.globalAgentId ? globalById.get(String(r.globalAgentId))?.agentName || String(r.globalAgentId) : r.agentName,
    avatarSeed: r.globalAgentId ? globalById.get(String(r.globalAgentId))?.avatarSeed || null : r.avatarSeed,
    avatarColor: r.globalAgentId ? globalById.get(String(r.globalAgentId))?.avatarColor || null : r.avatarColor,
    agentGone: r.globalAgentId ? Boolean(globalById.get(String(r.globalAgentId))?.agentDeleted) : !r.agentName
  }));
}
const getAgentSessionById = (wctx, id) => wctx.db.prepare("SELECT id, role, status, archived_at FROM agent_sessions WHERE id=?").get(id) || null;
const setAgentSessionArchivedAt = (wctx, id, archivedAt) => wctx.db.prepare("UPDATE agent_sessions SET archived_at=? WHERE id=?").run(archivedAt, id);
export {
  CHAT_EFFORT_KEY_PREFIX,
  CHAT_MODEL_KEY_PREFIX,
  SHARED_AGENT_PREFIX,
  SOLO_CHATS_LIMIT,
  chatAgentRefOf,
  chatAgentSkills,
  chatEffortKey,
  chatEffortOf,
  chatEffortsOf,
  chatModelKey,
  chatModelOf,
  chatModelsOf,
  findChatAgent,
  getAgentSessionById,
  insertSoloSession,
  listSoloChats,
  nextSoloSeq,
  rememberChatEffort,
  rememberChatModel,
  setAgentSessionArchivedAt
};
