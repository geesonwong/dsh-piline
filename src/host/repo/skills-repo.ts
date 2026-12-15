// Skills/config export data access: owner projections and cross-table skill queries.
import { SqlDb, SqlRow } from './sql-types.js';
import { SCOPE_TABLES, Scope } from './design-repo.js';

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
