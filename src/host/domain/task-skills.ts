// 运行时解析（Agent/会话/模型）与 Skill 可用性预检（拆分自 task-engine.ts，函数体逐字未变）。
import { assertCond } from '../core/errors.js';
import { table, type Row } from '../core/db.js';
import { type SqlDb } from '../repo/sql-types.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { mergeSkills, nodeSkills, splitProviderModel } from '../../shared/wf-validate.js';
import { fallbackReservedSkillNames, requireSkillCatalog } from './skills-config.js';

const skillKeysOf = (db: SqlDb, tableName: string, id: string) => table(db, tableName).findAll('agent_id=? ORDER BY skill_key', id).map((r: { skill_key: string }) => r.skill_key);

const dropReserved = (wanted: Set<string>) => { const r = new Set(fallbackReservedSkillNames()); return [...wanted].filter(n => !r.has(n)); };

export const liveAgentId = (db: SqlDb, candidate: unknown) => table(db, 'agents').findOne("id=? AND deleted_at IS NULL AND kind='agent'", candidate)?.id || null;

function agentRuntimeRow(tx: SqlDb, globalDb: SqlDb, agentId: Row) {
  const id = agentId ? String(agentId) : '';
  if (!id) return { id: null, name: null, skills: [] as string[] };
  if (id.startsWith('shared:agent:') && globalDb) {
    const gid = id.slice(13), row = table(globalDb, 'global_agents').byId(gid);
    return { id, name: row?.name || null, skills: row ? skillKeysOf(globalDb, 'global_agent_skills', gid) : [] };
  }
  const row = table(tx, 'agents').byId(id);
  let skills = row ? skillKeysOf(tx, 'agent_skills', id) : [];
  if (id.startsWith('clone:agent:') && globalDb) {
    const gid = id.slice(12);
    if (!skills.length) skills = skillKeysOf(globalDb, 'global_agent_skills', gid);
  }
  return { id: row?.id || id, name: row?.name || null, skills };
}
/** 读取工作流版本内指定会话的默认模型（空串表示沿用默认 → 返回 null）。 */

export function sessionModelOf(tx: SqlDb, versionId: Row, sessionKey: Row): string | null {
  if (!versionId || !sessionKey) return null;
  const row = table(tx, 'graph_sessions').findOne('graph_version_id=? AND key=?', String(versionId), String(sessionKey));
  const m = String(row?.model || '').trim();
  return m || null;
}
/** 读取任务实例的模型（行存在时直接以 row.model 为准，空串返回 null 不回退工作流默认；行不存在时回退 sessionModelOf）。 */

function instanceModelOf(tx: SqlDb, instanceId: Row, versionId: Row, sessionKey: Row): string | null {
  if (instanceId) {
    const row = table(tx, 'agent_sessions').byId(String(instanceId));
    if (row) {
      const m = String(row.model || '').trim();
      return m || null;
    }
  }
  return sessionModelOf(tx, versionId, sessionKey);
}

export function effectiveNodeRuntime(tx: SqlDb, globalDb: SqlDb, taskId: string, nodeRow: Row) {
  const task = table(tx, 'tasks').byId(String(taskId)) || null, vid = task?.graph_version_id || null;
  const nodeKey = nodeRow?.template_node_key ?? nodeRow?.templateNodeKey ?? nodeRow?.key ?? null;
  const isMarker = ['start', 'end'].includes(String(nodeRow?.node_role ?? nodeRow?.nodeRole ?? ''));
  const assignment = vid && nodeKey ? table(tx, 'node_assignments').findOne('graph_version_id=? AND node_key=?', vid, nodeKey) || null : null;
  const graphNode = vid && nodeKey ? table(tx, 'graph_nodes').findOne('graph_version_id=? AND key=?', vid, nodeKey) || null : null;
  const l1Owner = isMarker || assignment?.assignee_kind === 'l1_owner';
  const agentId = l1Owner ? (task?.l1_agent_id || null) : (assignment?.agent_id || nodeRow?.assignee_agent_id || nodeRow?.assigneeAgentId || null);
  const instIdRaw = nodeRow?.assignee_session_id ?? nodeRow?.assigneeSessionId ?? null;
  const instSessKey = instIdRaw ? (table(tx, 'agent_sessions').byId(instIdRaw)?.session_key || null) : null;
  const sessionKey = l1Owner ? 'l1' : (assignment?.session_key || instSessKey || (assignment?.assignee_kind === 'agent' && assignment?.agent_id === task?.l1_agent_id ? 'l1' : null));
  const agent = agentRuntimeRow(tx, globalDb, agentId), nSkills = nodeSkills(graphNode || {});
  const isL1Node = l1Owner || sessionKey === 'l1';
  const instanceId = isL1Node ? (task?.l1_session_id || null) : (instIdRaw || (task && sessionKey ? table(tx, 'agent_sessions').findOne('task_id=? AND session_key=?', task.id, sessionKey)?.id || null : null));
  const spec = splitProviderModel(instanceModelOf(tx, instanceId, vid, sessionKey));
  return { agentId: agent.id, agentName: agent.name, sessionKey, skills: mergeSkills(agent.skills, nSkills), model: spec ? `${spec.provider}/${spec.model}` : null, modelProvider: spec?.provider ?? null, modelId: spec?.model ?? null, nodeSkills: nSkills };
}

function collectPendingSkills(db: SqlDb, globalDb: SqlDb, l1AgentId: unknown, add: (wanted: Set<string>) => void): string[] {
  const wanted = new Set<string>(agentRuntimeRow(db, globalDb, l1AgentId as Row).skills);
  add(wanted);
  return dropReserved(wanted);
}

export function pendingSkillsForVersion(db: SqlDb, globalDb: SqlDb, version: Row): string[] {
  const l1Id = liveAgentId(db, version.default_l1_agent_id) || table(db, 'agents').findOne("deleted_at IS NULL AND kind='agent' AND id NOT LIKE 'clone:%' ORDER BY created_at, rowid")?.id || null;
  const assigns = new Map<string, Row>(table(db, 'node_assignments').findAll('graph_version_id=?', version.id).map((a: Row) => [a.node_key, a]));
  return collectPendingSkills(db, globalDb, l1Id, wanted => {
    for (const n of table(db, 'graph_nodes').findAll('graph_version_id=? ORDER BY sort_order, id', version.id)) {
      if (n.kind === 'human') continue;
      const a = assigns.get(n.key);
      for (const s of mergeSkills(agentRuntimeRow(db, globalDb, a?.assignee_kind === 'l1_owner' ? l1Id : (a?.agent_id || null)).skills, nodeSkills(n))) wanted.add(s);
    }
  });
}

export function pendingSkillsForTask(db: SqlDb, globalDb: SqlDb, taskId: string): string[] {
  const task = table(db, 'tasks').byId(String(taskId));
  if (!task) return [];
  return collectPendingSkills(db, globalDb, task.l1_agent_id, wanted => {
    for (const n of table(db, 'nodes').findAll('task_id=?', task.id)) if (n.kind !== 'human') for (const s of effectiveNodeRuntime(db, globalDb, task.id, n).skills) wanted.add(s);
  });
}

export async function assertSkillsAvailable(hostCtx: Row, cwd: string, pending: string[]) {
  if (!pending.length) return;
  const avail = await requireSkillCatalog(hostCtx, '任务不能启动', { cwd }), missing = pending.filter(n => !avail.has(n));
  assertCond(!missing.length, 'skills/missing', `任务不能启动：宿主 Skill 清单里找不到以下 Skill：${missing.join('、')}。请先补齐 Skill，或修正节点/Agent 的 Skill 配置。`);
}

export const assertTaskSkillsAvailableDomain = (hostCtx: Row, wctx: WorkspaceContext, taskId: string) => assertSkillsAvailable(hostCtx, wctx.workspace.path, pendingSkillsForTask(wctx.db, wctx.globalDb, taskId));
