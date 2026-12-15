import { SCOPE_TABLES } from "./design-repo.js";
const bareId = (raw, prefix) => {
  const s = String(raw ?? "").trim();
  return s.startsWith(prefix) ? s.slice(prefix.length) : s;
};
const agentRowInScope = (db, scope, id, onlyLive = false) => db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].agents} WHERE id=?${onlyLive ? " AND deleted_at IS NULL" : ""}`).get(scope === "global" ? bareId(id, "shared:agent:") : String(id || ""));
const firstAvailableAgentId = (db, scope = "workspace") => {
  const sql = scope === "global" ? "SELECT id FROM global_agents WHERE deleted_at IS NULL AND kind='agent' ORDER BY created_at, rowid" : "SELECT id FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id NOT LIKE 'clone:%' ORDER BY created_at, rowid";
  return db.prepare(sql).get()?.id ?? null;
};
const liveWorkspaceAgentKindOf = (db, id) => db.prepare("SELECT kind FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(String(id))?.kind ?? null;
const liveWorkspaceAgentExists = (db, id) => !!db.prepare("SELECT 1 FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(id);
const updateAgentRow = (tx, table, v) => tx.prepare(`UPDATE ${table} SET name=?,display_name=?,role=?,avatar_color=?,avatar_seed=?,base_prompt=?,owned_skills_json=COALESCE(?,owned_skills_json),updated_at=? WHERE id=?`).run(v.name, v.displayName, v.role, v.avatarColor, v.avatarSeed, v.basePrompt, v.ownedJson, v.now, v.id);
const agentSkillKeysOf = (tx, table, agentId) => tx.prepare(`SELECT skill_key FROM ${table} WHERE agent_id=?`).all(agentId).map((r) => r.skill_key);
const setAgentAvatar = (db, table, seed, id) => db.prepare(`UPDATE ${table} SET avatar_seed=?, updated_at=? WHERE id=?`).run(seed, Date.now(), id);
const softDeleteAgent = (db, table, id) => db.prepare(`UPDATE ${table} SET deleted_at=? WHERE id=?`).run(Date.now(), id);
export {
  agentRowInScope,
  agentSkillKeysOf,
  firstAvailableAgentId,
  liveWorkspaceAgentExists,
  liveWorkspaceAgentKindOf,
  setAgentAvatar,
  softDeleteAgent,
  updateAgentRow
};
