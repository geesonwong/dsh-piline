import { SCOPE_TABLES } from "./design-repo.js";
const bareId = (scope, raw, prefix) => scope === "global" ? (() => {
  const s = String(raw ?? "").trim();
  return s.startsWith(prefix) ? s.slice(prefix.length) : s;
})() : String(raw || "");
const graphRowInScope = (db, scope, rawId) => db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].graphs} WHERE id=?`).get(bareId(scope, rawId, "shared:graph:"));
const versionRowInScope = (db, scope, rawId) => db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].versions} WHERE id=?`).get(bareId(scope, rawId, "shared:version:"));
const latestVersionOfGraph = (db, scope, graphId) => db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].versions} WHERE graph_id=? ORDER BY version DESC LIMIT 1`).get(graphId);
const savedVersionNodes = (db, scope, versionId) => db.prepare(`SELECT n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,n.prompt,n.outcome,n.config_json configJson,n.skills_json skillsJson,a.assignee_kind assigneeKind,a.agent_id agentId,a.session_key sessionKey FROM ${SCOPE_TABLES[scope].nodes} n LEFT JOIN ${SCOPE_TABLES[scope].assignments} a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`).all(versionId);
const savedVersionEdges = (db, scope, versionId) => db.prepare(`SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM ${SCOPE_TABLES[scope].edges} WHERE graph_version_id=?`).all(versionId);
const agentKindOf = (db, scope, id) => db.prepare(`SELECT kind FROM ${SCOPE_TABLES[scope].agents} WHERE id=?`).get(id)?.kind ?? null;
const agentRefRow = (tx, scope, id) => tx.prepare(`SELECT kind,name,display_name FROM ${SCOPE_TABLES[scope].agents} WHERE id=?`).get(id);
const agentKindNameRow = (tx, scope, id) => tx.prepare(`SELECT kind,name FROM ${SCOPE_TABLES[scope].agents} WHERE id=?`).get(id);
const versionRowAny = (db, scope, versionId) => db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].versions} WHERE id=?`).get(String(versionId));
const versionNodeSkillRows = (db, scope, versionId) => db.prepare(`SELECT skills_json, owned_skills_json FROM ${SCOPE_TABLES[scope].nodes} WHERE graph_version_id=?`).all(versionId);
const versionAssignedAgentIds = (db, scope, versionId) => db.prepare(`SELECT agent_id FROM ${SCOPE_TABLES[scope].assignments} WHERE graph_version_id=? AND agent_id IS NOT NULL`).all(versionId).map((a) => a.agent_id);
const liveAgentOwnedJsonOf = (db, scope, id) => db.prepare(`SELECT owned_skills_json FROM ${SCOPE_TABLES[scope].agents} WHERE id=? AND deleted_at IS NULL`).get(id);
const agentSkillKeysOf = (db, scope, id) => db.prepare(`SELECT skill_key FROM ${SCOPE_TABLES[scope].agentSkills} WHERE agent_id=?`).all(id);
const publishVersion = (tx, scope, versionId) => tx.prepare(`UPDATE ${SCOPE_TABLES[scope].versions} SET status='published', published_at=?, published_by=? WHERE id=?`).run(Date.now(), scope === "global" ? "global" : "panel", versionId);
const taskReferenceCount = (db, graphId) => db.prepare("SELECT count(*) n FROM tasks WHERE graph_id=?").get(graphId).n;
const archiveGraphRow = (db, scope, graphId, now) => db.prepare(`UPDATE ${SCOPE_TABLES[scope].graphs} SET archived_at=?, updated_at=? WHERE id=?`).run(now, now, graphId);
const publishedOrLatestVersion = (db, scope, graphId) => db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].versions} WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1`).get(graphId) || db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].versions} WHERE graph_id=? ORDER BY version DESC LIMIT 1`).get(graphId);
const existingGraphKeys = (db, scope, workspaceId) => (SCOPE_TABLES[scope].hasWorkspaceId ? db.prepare(`SELECT key FROM ${SCOPE_TABLES[scope].graphs} WHERE workspace_id=?`).all(workspaceId) : db.prepare(`SELECT key FROM ${SCOPE_TABLES[scope].graphs}`).all()).map((x) => x.key);
const liveAgentRows = (tx, scope) => tx.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].agents} WHERE deleted_at IS NULL`).all();
const createdAgentRow = (tx, scope, id) => tx.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].agents} WHERE id=?`).get(id);
const liveGlobalAgentRow = (gdb, id) => gdb.prepare("SELECT * FROM global_agents WHERE id=? AND deleted_at IS NULL").get(id);
const globalAgentSkillKeys = (gdb, id) => gdb.prepare("SELECT skill_key FROM global_agent_skills WHERE agent_id=?").all(id).map((r) => r.skill_key);
const workspaceAgentByName = (tx, workspaceId, name) => tx.prepare("SELECT * FROM agents WHERE workspace_id=? AND name=? AND deleted_at IS NULL").get(workspaceId, name);
const mergeAgentOwnedJson = (tx, mergedJson, templateId, now, id) => tx.prepare("UPDATE agents SET owned_skills_json=?, origin_template_id=COALESCE(origin_template_id,?), origin_synced_at=?, updated_at=? WHERE id=?").run(mergedJson, templateId, now, now, id);
const workspaceAgentNameTaken = (tx, workspaceId, name) => !!tx.prepare("SELECT 1 FROM agents WHERE workspace_id=? AND name=? AND deleted_at IS NULL").get(workspaceId, name);
const agentRowByIdAny = (tx, id) => tx.prepare("SELECT * FROM agents WHERE id=?").get(id);
const liveGlobalGraphRow = (gdb, id) => gdb.prepare("SELECT * FROM global_graphs WHERE id=? AND archived_at IS NULL").get(id);
const publishedGlobalVersion = (gdb, graphId) => gdb.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(graphId);
const globalNodesOfVersion = (gdb, versionId) => gdb.prepare("SELECT * FROM global_graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(versionId);
const globalAssignmentsOfVersion = (gdb, versionId) => gdb.prepare("SELECT * FROM global_node_assignments WHERE graph_version_id=?").all(versionId);
const globalEdgesOfVersion = (gdb, versionId) => gdb.prepare("SELECT * FROM global_graph_edges WHERE graph_version_id=?").all(versionId);
const globalAgentNameOwned = (gdb, id) => gdb.prepare("SELECT name,owned_skills_json FROM global_agents WHERE id=? AND deleted_at IS NULL").get(id);
const graphKeyTaken = (tx, workspaceId, key) => !!tx.prepare("SELECT 1 FROM graphs WHERE workspace_id=? AND key=?").get(workspaceId, key);
const globalAgentRef = (gdb, id) => gdb.prepare("SELECT id,name,kind,display_name FROM global_agents WHERE id=? AND deleted_at IS NULL").get(id);
const workspaceHumanBy = (tx, workspaceId, col, arg) => tx.prepare(`SELECT * FROM agents WHERE workspace_id=? AND kind='human' AND deleted_at IS NULL AND ${col}=?`).get(workspaceId, arg);
const firstWorkspaceHuman = (tx, workspaceId) => tx.prepare("SELECT * FROM agents WHERE workspace_id=? AND kind='human' AND deleted_at IS NULL ORDER BY created_at LIMIT 1").get(workspaceId);
const globalSessionsOfVersion = (gdb, versionId) => gdb.prepare("SELECT * FROM global_graph_sessions WHERE graph_version_id=? ORDER BY created_at, key").all(versionId);
const globalGraphNameTaken = (gdb, name) => !!gdb.prepare("SELECT 1 FROM global_graphs WHERE name=? AND archived_at IS NULL").get(name);
const globalMetaRow = (gdb) => gdb.prepare("SELECT instance_id, plugin_version FROM global_meta WHERE id=1").get();
const setGlobalMetaInstanceId = (gdb, instanceId) => gdb.prepare("UPDATE global_meta SET instance_id=? WHERE id=1").run(instanceId);
const setGlobalMetaPluginVersion = (gdb, version) => gdb.prepare(`UPDATE global_meta SET plugin_version='${version}' WHERE id=1`).run();
const agentIdByName = (db, name) => db.prepare("SELECT id FROM agents WHERE name=? AND deleted_at IS NULL").get(name) || null;
const graphIdByKey = (db, workspaceId, key) => db.prepare("SELECT id FROM graphs WHERE workspace_id=? AND key=?").get(workspaceId, key) || null;
const latestVersionByGraph = (db, graphId) => db.prepare("SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1").get(graphId) || null;
const liveAgentNameIdMap = (db) => db.prepare("SELECT id,name FROM agents WHERE deleted_at IS NULL").all().map((a) => [a.name, a.id]);
const hasBootstrapContent = (db) => !!db.prepare("SELECT 1 FROM agents WHERE kind='agent' AND deleted_at IS NULL AND id NOT LIKE 'clone:%' LIMIT 1").get() || !!db.prepare("SELECT 1 FROM graphs WHERE archived_at IS NULL AND id NOT LIKE 'clone:%' LIMIT 1").get();
export {
  agentIdByName,
  agentKindNameRow,
  agentKindOf,
  agentRefRow,
  agentRowByIdAny,
  agentSkillKeysOf,
  archiveGraphRow,
  createdAgentRow,
  existingGraphKeys,
  firstWorkspaceHuman,
  globalAgentNameOwned,
  globalAgentRef,
  globalAgentSkillKeys,
  globalAssignmentsOfVersion,
  globalEdgesOfVersion,
  globalGraphNameTaken,
  globalMetaRow,
  globalNodesOfVersion,
  globalSessionsOfVersion,
  graphIdByKey,
  graphKeyTaken,
  graphRowInScope,
  hasBootstrapContent,
  latestVersionByGraph,
  latestVersionOfGraph,
  liveAgentNameIdMap,
  liveAgentOwnedJsonOf,
  liveAgentRows,
  liveGlobalAgentRow,
  liveGlobalGraphRow,
  mergeAgentOwnedJson,
  publishVersion,
  publishedGlobalVersion,
  publishedOrLatestVersion,
  savedVersionEdges,
  savedVersionNodes,
  setGlobalMetaInstanceId,
  setGlobalMetaPluginVersion,
  taskReferenceCount,
  versionAssignedAgentIds,
  versionNodeSkillRows,
  versionRowAny,
  versionRowInScope,
  workspaceAgentByName,
  workspaceAgentNameTaken,
  workspaceHumanBy
};
