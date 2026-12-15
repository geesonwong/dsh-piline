// Workflow (graph/version) data access (repo layer; T014 S2 从 domain/workflow.ts 收口). SQL 原样搬移。
import { SCOPE_TABLES, Scope } from './design-repo.js';

/* 与 domain/workflow.ts 的 bareScopeId 同义（scope 前缀剥离）；S6 去重时合并。 */
const bareId = (scope: Scope, raw: any, prefix: string) => (scope === 'global' ? (() => { const s = String(raw ?? '').trim(); return s.startsWith(prefix) ? s.slice(prefix.length) : s; })() : String(raw || ''));

export const graphRowInScope = (db: any, scope: Scope, rawId: any) => db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].graphs} WHERE id=?`).get(bareId(scope, rawId, 'shared:graph:'));
export const versionRowInScope = (db: any, scope: Scope, rawId: any) => db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].versions} WHERE id=?`).get(bareId(scope, rawId, 'shared:version:'));
export const latestVersionOfGraph = (db: any, scope: Scope, graphId: string) => db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].versions} WHERE graph_id=? ORDER BY version DESC LIMIT 1`).get(graphId);
export const savedVersionNodes = (db: any, scope: Scope, versionId: string) =>
  db.prepare(`SELECT n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,n.prompt,n.outcome,n.config_json configJson,n.skills_json skillsJson,a.assignee_kind assigneeKind,a.agent_id agentId,a.session_key sessionKey FROM ${SCOPE_TABLES[scope].nodes} n LEFT JOIN ${SCOPE_TABLES[scope].assignments} a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`).all(versionId);
export const savedVersionEdges = (db: any, scope: Scope, versionId: string) =>
  db.prepare(`SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM ${SCOPE_TABLES[scope].edges} WHERE graph_version_id=?`).all(versionId);
export const agentKindOf = (db: any, scope: Scope, id: string) => db.prepare(`SELECT kind FROM ${SCOPE_TABLES[scope].agents} WHERE id=?`).get(id)?.kind ?? null;
export const agentRefRow = (tx: any, scope: Scope, id: any) => tx.prepare(`SELECT kind,name,display_name FROM ${SCOPE_TABLES[scope].agents} WHERE id=?`).get(id);
export const agentKindNameRow = (tx: any, scope: Scope, id: any) => tx.prepare(`SELECT kind,name FROM ${SCOPE_TABLES[scope].agents} WHERE id=?`).get(id);
export const versionRowAny = (db: any, scope: Scope, versionId: string) => db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].versions} WHERE id=?`).get(String(versionId));
export const versionNodeSkillRows = (db: any, scope: Scope, versionId: string) => db.prepare(`SELECT skills_json, owned_skills_json FROM ${SCOPE_TABLES[scope].nodes} WHERE graph_version_id=?`).all(versionId);
export const versionAssignedAgentIds = (db: any, scope: Scope, versionId: string) => db.prepare(`SELECT agent_id FROM ${SCOPE_TABLES[scope].assignments} WHERE graph_version_id=? AND agent_id IS NOT NULL`).all(versionId).map((a: any) => a.agent_id);
export const liveAgentOwnedJsonOf = (db: any, scope: Scope, id: string) => db.prepare(`SELECT owned_skills_json FROM ${SCOPE_TABLES[scope].agents} WHERE id=? AND deleted_at IS NULL`).get(id);
export const agentSkillKeysOf = (db: any, scope: Scope, id: string) => db.prepare(`SELECT skill_key FROM ${SCOPE_TABLES[scope].agentSkills} WHERE agent_id=?`).all(id);
export const publishVersion = (tx: any, scope: Scope, versionId: string) =>
  tx.prepare(`UPDATE ${SCOPE_TABLES[scope].versions} SET status='published', published_at=?, published_by=? WHERE id=?`).run(Date.now(), scope === 'global' ? 'global' : 'panel', versionId);
export const taskReferenceCount = (db: any, graphId: string) => db.prepare('SELECT count(*) n FROM tasks WHERE graph_id=?').get(graphId).n;
export const archiveGraphRow = (db: any, scope: Scope, graphId: string, now: number) => db.prepare(`UPDATE ${SCOPE_TABLES[scope].graphs} SET archived_at=?, updated_at=? WHERE id=?`).run(now, now, graphId);
export const publishedOrLatestVersion = (db: any, scope: Scope, graphId: string) =>
  db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].versions} WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1`).get(graphId) || db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].versions} WHERE graph_id=? ORDER BY version DESC LIMIT 1`).get(graphId);
export const existingGraphKeys = (db: any, scope: Scope, workspaceId: string | null) =>
  (SCOPE_TABLES[scope].hasWorkspaceId ? db.prepare(`SELECT key FROM ${SCOPE_TABLES[scope].graphs} WHERE workspace_id=?`).all(workspaceId) : db.prepare(`SELECT key FROM ${SCOPE_TABLES[scope].graphs}`).all()).map((x: any) => x.key);
export const liveAgentRows = (tx: any, scope: Scope) => tx.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].agents} WHERE deleted_at IS NULL`).all();
export const createdAgentRow = (tx: any, scope: Scope, id: string) => tx.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].agents} WHERE id=?`).get(id);
/* —— 全局模板复制（global_* 直查） —— */
export const liveGlobalAgentRow = (gdb: any, id: string) => gdb.prepare('SELECT * FROM global_agents WHERE id=? AND deleted_at IS NULL').get(id);
export const globalAgentSkillKeys = (gdb: any, id: string) => gdb.prepare('SELECT skill_key FROM global_agent_skills WHERE agent_id=?').all(id).map((r: any) => r.skill_key);
export const workspaceAgentByName = (tx: any, workspaceId: any, name: string) => tx.prepare('SELECT * FROM agents WHERE workspace_id=? AND name=? AND deleted_at IS NULL').get(workspaceId, name);
export const mergeAgentOwnedJson = (tx: any, mergedJson: string, templateId: string, now: number, id: string) =>
  tx.prepare('UPDATE agents SET owned_skills_json=?, origin_template_id=COALESCE(origin_template_id,?), origin_synced_at=?, updated_at=? WHERE id=?').run(mergedJson, templateId, now, now, id);
export const workspaceAgentNameTaken = (tx: any, workspaceId: any, name: string) => !!tx.prepare('SELECT 1 FROM agents WHERE workspace_id=? AND name=? AND deleted_at IS NULL').get(workspaceId, name);
export const agentRowByIdAny = (tx: any, id: string) => tx.prepare('SELECT * FROM agents WHERE id=?').get(id);
export const liveGlobalGraphRow = (gdb: any, id: string) => gdb.prepare('SELECT * FROM global_graphs WHERE id=? AND archived_at IS NULL').get(id);
export const publishedGlobalVersion = (gdb: any, graphId: string) => gdb.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(graphId);
export const globalNodesOfVersion = (gdb: any, versionId: string) => gdb.prepare('SELECT * FROM global_graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id').all(versionId);
export const globalAssignmentsOfVersion = (gdb: any, versionId: string) => gdb.prepare('SELECT * FROM global_node_assignments WHERE graph_version_id=?').all(versionId);
export const globalEdgesOfVersion = (gdb: any, versionId: string) => gdb.prepare('SELECT * FROM global_graph_edges WHERE graph_version_id=?').all(versionId);
export const globalAgentNameOwned = (gdb: any, id: string) => gdb.prepare('SELECT name,owned_skills_json FROM global_agents WHERE id=? AND deleted_at IS NULL').get(id);
export const graphKeyTaken = (tx: any, workspaceId: any, key: string) => !!tx.prepare('SELECT 1 FROM graphs WHERE workspace_id=? AND key=?').get(workspaceId, key);
export const globalAgentRef = (gdb: any, id: string) => gdb.prepare('SELECT id,name,kind,display_name FROM global_agents WHERE id=? AND deleted_at IS NULL').get(id);
export const workspaceHumanBy = (tx: any, workspaceId: any, col: 'id' | 'display_name' | 'name', arg: any) =>
  tx.prepare(`SELECT * FROM agents WHERE workspace_id=? AND kind='human' AND deleted_at IS NULL AND ${col}=?`).get(workspaceId, arg);
export const firstWorkspaceHuman = (tx: any, workspaceId: any) => tx.prepare("SELECT * FROM agents WHERE workspace_id=? AND kind='human' AND deleted_at IS NULL ORDER BY created_at LIMIT 1").get(workspaceId);
export const globalSessionsOfVersion = (gdb: any, versionId: string) => gdb.prepare('SELECT * FROM global_graph_sessions WHERE graph_version_id=? ORDER BY created_at, key').all(versionId);
export const globalGraphNameTaken = (gdb: any, name: string) => !!gdb.prepare('SELECT 1 FROM global_graphs WHERE name=? AND archived_at IS NULL').get(name);
export const globalMetaRow = (gdb: any) => gdb.prepare('SELECT instance_id, plugin_version FROM global_meta WHERE id=1').get();
export const setGlobalMetaInstanceId = (gdb: any, instanceId: string) => gdb.prepare('UPDATE global_meta SET instance_id=? WHERE id=1').run(instanceId);
export const setGlobalMetaPluginVersion = (gdb: any, version: string) => gdb.prepare(`UPDATE global_meta SET plugin_version='${version}' WHERE id=1`).run();
/* —— 配置镜像导入 —— */
export const agentIdByName = (db: any, name: string) => db.prepare('SELECT id FROM agents WHERE name=? AND deleted_at IS NULL').get(name) || null;
export const graphIdByKey = (db: any, workspaceId: any, key: string) => db.prepare('SELECT id FROM graphs WHERE workspace_id=? AND key=?').get(workspaceId, key) || null;
export const latestVersionByGraph = (db: any, graphId: string) => db.prepare('SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1').get(graphId) || null;
export const liveAgentNameIdMap = (db: any) => db.prepare('SELECT id,name FROM agents WHERE deleted_at IS NULL').all().map((a: any) => [a.name, a.id] as [string, string]);
export const hasBootstrapContent = (db: any) =>
  !!db.prepare("SELECT 1 FROM agents WHERE kind='agent' AND deleted_at IS NULL AND id NOT LIKE 'clone:%' LIMIT 1").get() || !!db.prepare("SELECT 1 FROM graphs WHERE archived_at IS NULL AND id NOT LIKE 'clone:%' LIMIT 1").get();
