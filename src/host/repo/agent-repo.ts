// Agent dual-scope data access (repo layer; T014 S2 从 domain/agent.ts 收口). SQL 原样搬移。
import { SqlDb, SqlRow } from './sql-types.js';
import { SCOPE_TABLES, Scope } from './design-repo.js';

/* 与 domain/agent.ts 的 globalBareId 同义（前缀剥离）；S6 去重时合并。 */
const bareId = (raw: SqlRow, prefix: string) => { const s = String(raw ?? '').trim(); return s.startsWith(prefix) ? s.slice(prefix.length) : s; };

export const agentRowInScope = (db: SqlDb, scope: Scope, id: SqlRow, onlyLive = false) =>
  db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].agents} WHERE id=?${onlyLive ? ' AND deleted_at IS NULL' : ''}`)
    .get(scope === 'global' ? bareId(id, 'shared:agent:') : String(id || ''));
export const firstAvailableAgentId = (db: SqlDb, scope: Scope = 'workspace') => {
  const sql = scope === 'global' ? "SELECT id FROM global_agents WHERE deleted_at IS NULL AND kind='agent' ORDER BY created_at, rowid" : "SELECT id FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id NOT LIKE 'clone:%' ORDER BY created_at, rowid";
  return db.prepare(sql).get()?.id ?? null;
};
export const liveWorkspaceAgentKindOf = (db: SqlDb, id: SqlRow) => db.prepare("SELECT kind FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(String(id))?.kind ?? null;
export const liveWorkspaceAgentExists = (db: SqlDb, id: SqlRow) => !!db.prepare("SELECT 1 FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(id);
export const updateAgentRow = (tx: SqlDb, table: string, v: { name: string; displayName: SqlRow; role: SqlRow; avatarColor: SqlRow; avatarSeed: SqlRow; basePrompt: SqlRow; ownedJson: SqlRow; now: number; id: string }) =>
  tx.prepare(`UPDATE ${table} SET name=?,display_name=?,role=?,avatar_color=?,avatar_seed=?,base_prompt=?,owned_skills_json=COALESCE(?,owned_skills_json),updated_at=? WHERE id=?`)
    .run(v.name, v.displayName, v.role, v.avatarColor, v.avatarSeed, v.basePrompt, v.ownedJson, v.now, v.id);
export const agentSkillKeysOf = (tx: SqlDb, table: string, agentId: string) => tx.prepare(`SELECT skill_key FROM ${table} WHERE agent_id=?`).all(agentId).map((r: SqlRow) => r.skill_key);
export const setAgentAvatar = (db: SqlDb, table: string, seed: string, id: string) => db.prepare(`UPDATE ${table} SET avatar_seed=?, updated_at=? WHERE id=?`).run(seed, Date.now(), id);
export const softDeleteAgent = (db: SqlDb, table: string, id: string) => db.prepare(`UPDATE ${table} SET deleted_at=? WHERE id=?`).run(Date.now(), id);
