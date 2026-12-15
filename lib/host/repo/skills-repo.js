import { SCOPE_TABLES } from "./design-repo.js";
const scopeOwnerRows = (db, scope, wsId) => {
  const t = SCOPE_TABLES[scope], params = t.hasWorkspaceId ? [wsId] : [];
  const agents = db.prepare(`SELECT id,name,display_name,owned_skills_json FROM ${t.agents} WHERE ${t.hasWorkspaceId ? "workspace_id=? AND " : ""}deleted_at IS NULL ORDER BY name`).all(...params);
  const nodes = db.prepare(`SELECT g.name graphName,n.key nodeKey,n.name nodeName,n.skills_json,n.owned_skills_json FROM ${t.nodes} n JOIN ${t.versions} v ON v.id=n.graph_version_id JOIN ${t.graphs} g ON g.id=v.graph_id WHERE ${t.hasWorkspaceId ? "g.workspace_id=? AND " : ""}g.archived_at IS NULL ORDER BY g.name, n.sort_order, n.id`).all(...params);
  const skillsByAgent = /* @__PURE__ */ new Map();
  for (const r of db.prepare(`SELECT agent_id,skill_key FROM ${t.agentSkills}`).all()) {
    const arr = skillsByAgent.get(r.agent_id) || [];
    arr.push(String(r.skill_key));
    skillsByAgent.set(r.agent_id, arr);
  }
  return { agents, nodes, skillsByAgent };
};
const liveAgentOwnedJson = (db, id) => db.prepare("SELECT id,owned_skills_json FROM agents WHERE id=? AND deleted_at IS NULL").get(id);
const setAgentOwnedJson = (db, id, json) => db.prepare("UPDATE agents SET owned_skills_json=? WHERE id=?").run(json, id);
const deleteAgentSkillRow = (db, agentId, skillKey) => db.prepare("DELETE FROM agent_skills WHERE agent_id=? AND skill_key=?").run(agentId, skillKey);
const nodeSkillRowsOf = (db, wsId, graphName, nodeKey) => db.prepare("SELECT n.id,n.skills_json,n.owned_skills_json,v.graph_id FROM graph_nodes n JOIN graph_versions v ON v.id=n.graph_version_id JOIN graphs g ON g.id=v.graph_id WHERE g.workspace_id=? AND g.archived_at IS NULL AND g.name=? AND n.key=?").all(wsId, graphName, nodeKey);
const setGraphNodeSkills = (db, id, skillsJson, ownedSkillsJson) => db.prepare("UPDATE graph_nodes SET skills_json=?, owned_skills_json=? WHERE id=?").run(skillsJson, ownedSkillsJson, id);
const liveAgentRowOf = (db, agentId) => db.prepare("SELECT * FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(agentId);
const publishedNodePromptOf = (db, nodeId, wsId) => db.prepare("SELECT n.prompt FROM graph_nodes n JOIN graph_versions gv ON gv.id=n.graph_version_id JOIN graphs g ON g.id=gv.graph_id WHERE n.id=? AND gv.status='published' AND g.workspace_id=? AND g.archived_at IS NULL").get(nodeId, wsId);
const recentTaskDirs = (db) => db.prepare("SELECT id,display_id,title,status,temp_dir FROM tasks WHERE archived_at IS NULL ORDER BY created_at DESC LIMIT 10").all();
const taskTempDirRow = (db, taskId) => db.prepare("SELECT id,temp_dir FROM tasks WHERE id=?").get(taskId);
const agentSkillKeysSorted = (db, agentId) => db.prepare("SELECT skill_key FROM agent_skills WHERE agent_id=? ORDER BY skill_key").all(agentId).map((x) => x.skill_key);
const agentRowAny = (db, agentId) => db.prepare("SELECT * FROM agents WHERE id=?").get(agentId);
const graphRowOf = (db, graphId) => db.prepare("SELECT * FROM graphs WHERE id=?").get(graphId);
const graphVersionsOf = (db, graphId) => db.prepare("SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version").all(graphId);
const liveAgentsOrdered = (db) => db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY name").all();
const workspaceGraphsOrdered = (db, wsId) => db.prepare("SELECT * FROM graphs WHERE workspace_id=? AND archived_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY key").all(wsId);
export {
  agentRowAny,
  agentSkillKeysSorted,
  deleteAgentSkillRow,
  graphRowOf,
  graphVersionsOf,
  liveAgentOwnedJson,
  liveAgentRowOf,
  liveAgentsOrdered,
  nodeSkillRowsOf,
  publishedNodePromptOf,
  recentTaskDirs,
  scopeOwnerRows,
  setAgentOwnedJson,
  setGraphNodeSkills,
  taskTempDirRow,
  workspaceGraphsOrdered
};
