// Skills/config export data access (repo layer; T014 S2 从 domain/skills-config.ts 收口). SQL 原样搬移。
import { SCOPE_TABLES, Scope } from './design-repo.js';

export const scopeOwnerRows = (db: any, scope: Scope, wsId: string | null) => {
  const t = SCOPE_TABLES[scope], params = t.hasWorkspaceId ? [wsId] : [];
  const agents = db.prepare(`SELECT id,name,display_name,owned_skills_json FROM ${t.agents} WHERE ${t.hasWorkspaceId ? 'workspace_id=? AND ' : ''}deleted_at IS NULL ORDER BY name`).all(...params);
  const nodes = db.prepare(`SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.skills_json,n.owned_skills_json FROM ${t.nodes} n JOIN ${t.versions} v ON v.id=n.graph_version_id JOIN ${t.graphs} g ON g.id=v.graph_id WHERE ${t.hasWorkspaceId ? 'g.workspace_id=? AND ' : ''}g.archived_at IS NULL ORDER BY g.name, n.sort_order, n.id`).all(...params);
  const skillsByAgent = new Map<string, string[]>();
  for (const r of db.prepare(`SELECT agent_id,skill_key FROM ${t.agentSkills}`).all()) { const arr = skillsByAgent.get(r.agent_id) || []; arr.push(String(r.skill_key)); skillsByAgent.set(r.agent_id, arr); }
  return { agents, nodes, skillsByAgent };
};
export const liveAgentOwnedJson = (db: any, id: string) => db.prepare('SELECT id,owned_skills_json FROM agents WHERE id=? AND deleted_at IS NULL').get(id);
export const setAgentOwnedJson = (db: any, id: string, json: string) => db.prepare('UPDATE agents SET owned_skills_json=? WHERE id=?').run(json, id);
export const deleteAgentSkillRow = (db: any, agentId: string, skillKey: string) => db.prepare('DELETE FROM agent_skills WHERE agent_id=? AND skill_key=?').run(agentId, skillKey);
export const nodeSkillRowsOf = (db: any, wsId: any, graphName: string, nodeKey: string) =>
  db.prepare('SELECT n.id,n.skills_json,n.owned_skills_json,v.graph_id FROM graph_nodes n JOIN graph_versions v ON v.id=n.graph_version_id JOIN graphs g ON g.id=v.graph_id WHERE g.workspace_id=? AND g.archived_at IS NULL AND g.name=? AND n.key=?').all(wsId, graphName, nodeKey);
export const setGraphNodeSkills = (db: any, id: string, skillsJson: string, ownedSkillsJson: string) => db.prepare('UPDATE graph_nodes SET skills_json=?, owned_skills_json=? WHERE id=?').run(skillsJson, ownedSkillsJson, id);
export const liveAgentRowOf = (db: any, agentId: string) => db.prepare("SELECT * FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(agentId);
export const publishedNodePromptOf = (db: any, nodeId: string, wsId: any) =>
  db.prepare("SELECT n.prompt FROM graph_nodes n JOIN graph_versions gv ON gv.id=n.graph_version_id JOIN graphs g ON g.id=gv.graph_id WHERE n.id=? AND gv.status='published' AND g.workspace_id=? AND g.archived_at IS NULL").get(nodeId, wsId);
export const recentTaskDirs = (db: any) => db.prepare('SELECT id,display_id,title,status,temp_dir FROM tasks WHERE archived_at IS NULL ORDER BY created_at DESC LIMIT 10').all();
export const taskTempDirRow = (db: any, taskId: string) => db.prepare('SELECT id,temp_dir FROM tasks WHERE id=?').get(taskId);
export const agentSkillKeysSorted = (db: any, agentId: string) => db.prepare('SELECT skill_key FROM agent_skills WHERE agent_id=? ORDER BY skill_key').all(agentId).map((x: any) => x.skill_key);
export const agentRowAny = (db: any, agentId: string) => db.prepare('SELECT * FROM agents WHERE id=?').get(agentId);
export const graphRowOf = (db: any, graphId: string) => db.prepare('SELECT * FROM graphs WHERE id=?').get(graphId);
export const graphVersionsOf = (db: any, graphId: string) => db.prepare('SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version').all(graphId);
export const liveAgentsOrdered = (db: any) => db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY name").all();
export const workspaceGraphsOrdered = (db: any, wsId: any) => db.prepare("SELECT * FROM graphs WHERE workspace_id=? AND archived_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY key").all(wsId);
