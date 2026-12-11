// Unified dual-scope Workflow domain: CRUD, diff-based draft save + optimistic
// lock, publish + skill gate, export/import, template instantiation with
// lineage, built-in presets, and .piline/config/ Git-tracked import.

import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PilineError } from '../core/errors.js';
import { insertRow, withImmediateTx } from '../core/db.js';
import { syncGlobalSkillPackages } from '../core/migrator.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import {
  embeddedOwnedSkillNames, ownedSkillNames, ownedSkillNamesNeedingCatalog,
  ownedSkillsConflictErrors, parseOwnedSkills,
} from '../../shared/owned-skills.js';
import {
  graphConfigWarnings, mergeSkills, nodeListJson, nodeSkills,
  sanitizeNodeList, validateGraphDefinition,
} from '../../shared/wf-validate.js';
import {
  SCOPE_TABLES, Scope, agentModels, cloneVersionAsDraft, listDesignGraphs,
  loadGraphDefinition, readVersionExportData, sanitizeModels, saveDraftDiff,
  writeVersionContents,
} from '../repo/design-repo.js';
import { getSetting, setSetting } from '../repo/collab-repo.js';
import {
  assertWorkspaceAgentId, createAgentDomain, firstAvailableAgent, globalBareId,
  resolveCreateGraphDefaultL1, saveAgentDomain,
} from './agent.js';
import {
  AGENT_FILE_FORMAT, WORKFLOW_FILE_FORMAT, discoverWorkspaceSkills,
  fallbackReservedSkillNames, findProjectRoot, listConfigFiles, readConfigFile,
  recordConfigError, requireSkillCatalog, resolveConfigDirs,
  validateOwnedSkillListAsync, validateOwnedSkillListSync, writeOwnedSkills,
} from './skills-config.js';
import { reconcileTasks } from './task-engine.js';

const KEY_RE = /^[A-Za-z0-9_-]{1,64}$/;
const BUILTIN_PRESETS_KEY = 'builtin_presets';

export const sharedGraphsProjection = (globalDb: any) =>
  listDesignGraphs(globalDb, 'global', true).map(g => ({
    ...g, id: `shared:graph:${g.id}`, sourceId: g.id, versionId: `shared:version:${g.versionId}`,
    sourceVersionId: g.versionId, defaultL1AgentId: `shared:agent:${g.defaultL1AgentId}`,
    nodes: (g.nodes || []).map((n: any) => ({ ...n, id: `shared:node:${n.id}`, agentId: n.agentId ? `shared:agent:${n.agentId}` : null })),
  }));

export function createGraphDomain(db: any, scope: Scope, workspaceId: string | null, p: any = {}) {
  const t = SCOPE_TABLES[scope];
  const name = String(p.name || '').trim();
  if (!name) throw new PilineError('graph/name', 'Workflow name is required.');
  const graphId = randomUUID(), versionId = randomUUID();
  const key = p.key || `${scope === 'global' ? 'global' : 'graph'}-${Date.now().toString(36)}`;
  withImmediateTx(db, tx => {
    const defaultL1 = scope === 'global' ? firstAvailableAgent(tx, 'global') : resolveCreateGraphDefaultL1(tx, p);
    insertRow(tx, t.graphs, { id: graphId, ...(t.hasWorkspaceId ? { workspace_id: workspaceId } : {}), key, name, description: p.description || '' });
    insertRow(tx, t.versions, { id: versionId, graph_id: graphId, version: 1, status: 'draft', default_l1_agent_id: defaultL1 });
    writeVersionContents(tx, scope, versionId, {
      nodes: [
        { key: 'start', name: '开始', kind: 'marker', node_role: 'start', layout_x: 180, layout_y: 0, sort_order: 0 },
        { key: 'end', name: '完成', kind: 'marker', node_role: 'end', layout_x: 180, layout_y: 272, sort_order: 1 },
      ],
      assignments: [], edges: [],
    });
  });
  return { graphId, versionId, key };
}

export function newDraftDomain(db: any, scope: Scope, graphId: string) {
  const t = SCOPE_TABLES[scope];
  const gid = scope === 'global' ? globalBareId(graphId, 'shared:graph:') : String(graphId || '');
  if (!db.prepare(`SELECT 1 FROM ${t.graphs} WHERE id=?`).get(gid)) {
    throw new PilineError('graph/not-found', scope === 'global' ? 'Shared workflow not found.' : 'Workflow not found.', 404);
  }
  const cur = db.prepare(`SELECT * FROM ${t.versions} WHERE graph_id=? ORDER BY version DESC LIMIT 1`).get(gid);
  if (!cur) throw new PilineError('version/not-found', scope === 'global' ? 'No shared version.' : 'No workflow version.');
  if (cur.status === 'draft') return { graphId: gid, versionId: cur.id, created: false };
  return { graphId: gid, versionId: withImmediateTx(db, tx => cloneVersionAsDraft(tx, scope, gid, cur)), created: true };
}

export function saveGraphDomain(db: any, scope: Scope, p: any = {}) {
  const t = SCOPE_TABLES[scope];
  const vid = scope === 'global' ? globalBareId(p.versionId, 'shared:version:') : String(p.versionId || '');
  const v = db.prepare(`SELECT * FROM ${t.versions} WHERE id=?`).get(vid);
  if (!v) throw new PilineError('version/not-found', scope === 'global' ? 'Shared version not found.' : 'Version not found.', 404);
  if (v.status !== 'draft') throw new PilineError('version/published', scope === 'global' ? 'Published shared versions are immutable; create a new draft.' : 'Published versions are immutable; create a new draft.');

  const nodes = (Array.isArray(p.nodes) ? p.nodes : db.prepare(
    `SELECT n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,n.prompt,n.outcome,n.config_json configJson,
       n.skills_json skillsJson,n.models_json modelsJson,a.assignee_kind assigneeKind,a.agent_id agentId
     FROM ${t.nodes} n LEFT JOIN ${t.assignments} a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key
     WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`,
  ).all(v.id).map((n: any) => ({ ...n, skills: sanitizeNodeList(n.skillsJson), models: sanitizeNodeList(n.modelsJson), ownedSkills: undefined })))
    .map((n: any) => ({ ...n, agentId: n.agentId ?? n.assigneeAgentId }));

  const edges = Array.isArray(p.edges) ? p.edges : db.prepare(
    `SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM ${t.edges} WHERE graph_version_id=?`,
  ).all(v.id);

  if (nodes.filter((n: any) => n.nodeRole === 'start').length !== 1 || nodes.filter((n: any) => n.nodeRole === 'end').length !== 1) {
    throw new PilineError('graph/endpoints', 'Exactly one Start and one End are required.');
  }
  const keys = new Set<string>(), ownedByKey = new Map<string, any[]>();
  for (const n of nodes) {
    if (!n.key || !KEY_RE.test(String(n.key)) || keys.has(n.key)) throw new PilineError('graph/key', 'Node keys must be unique 1-64 safe characters.');
    keys.add(n.key);
    if (n.nodeRole === 'normal' && !['agent', 'human', 'collab'].includes(n.kind || 'agent')) throw new PilineError('graph/kind', 'Normal nodes must be agent, human or collab.');
    if (n.ownedSkills !== undefined) ownedByKey.set(n.key, validateOwnedSkillListSync(n.ownedSkills, `节点 ${n.key}`, scope === 'workspace'));
  }
  const nodeByKey = new Map<string, any>(nodes.map((n: any) => [n.key, n]));
  const edgeSigs = new Set<string>();
  for (const e of edges) {
    if (!KEY_RE.test(String(e.fromKey)) || !KEY_RE.test(String(e.toKey)) || !keys.has(e.fromKey) || !keys.has(e.toKey) || e.fromKey === e.toKey) {
      throw new PilineError('graph/edge', 'Edge endpoints must be distinct safe existing nodes.');
    }
    if (scope === 'global') {
      if (e.kind === 'rework' && (!e.guardJson || !String(e.guardJson).trim() || !(Number(e.maxIterations) >= 1))) throw new PilineError('graph/rework', 'Rework edges need a guard and max iterations.');
      if (nodeByKey.get(e.fromKey)?.nodeRole === 'end' || nodeByKey.get(e.toKey)?.nodeRole === 'start') throw new PilineError('graph/edge', 'Edges cannot leave End or enter Start.');
      if ((e.kind || 'flow') === 'rework' && nodeByKey.get(e.toKey)?.nodeRole !== 'normal') throw new PilineError('graph/edge', 'Rework edges must target a normal node.');
    }
    const sig = `${e.fromKey}>${e.toKey}>${e.kind || 'flow'}`;
    if (edgeSigs.has(sig)) throw new PilineError('graph/edge', 'Duplicate edges are not allowed.');
    edgeSigs.add(sig);
  }

  let defaultL1AgentId: string | undefined;
  if (p.defaultL1AgentId) {
    const candidate = scope === 'workspace' ? assertWorkspaceAgentId(p.defaultL1AgentId) : String(p.defaultL1AgentId);
    const ag = db.prepare(`SELECT kind FROM ${t.agents} WHERE id=?`).get(candidate);
    if (!ag || ag.kind !== 'agent') throw new PilineError('graph/l1', scope === 'global' ? 'Default L1 must be a shared Agent.' : 'Default L1 must be an Agent.');
    defaultL1AgentId = candidate;
  }

  const draftRevision = withImmediateTx(db, tx => saveDraftDiff(tx, scope, v, {
    nodes, edges, name: p.name, description: p.description, defaultL1AgentId,
    expectedDraftRevision: p.expectedDraftRevision, ownedByKey,
    resolveAssignment: (tx2: any, n: any, kind: string) => {
      const assigneeKind = n.assigneeKind || (kind === 'human' ? 'human' : 'agent');
      if (assigneeKind === 'l1_owner') return { assigneeKind, agentId: null, snapshotJson: '{}' };
      const agentId = scope === 'workspace' && n.agentId ? assertWorkspaceAgentId(n.agentId) : (n.agentId || null);
      if (!agentId) throw new PilineError('graph/assignment', `Node ${n.key} needs an agent.`);
      const agent = tx2.prepare(`SELECT kind,name FROM ${t.agents} WHERE id=?`).get(agentId);
      const wantKind = kind === 'human' ? 'human' : 'agent';
      if (!agent || agent.kind !== wantKind) throw new PilineError('graph/assignment', `Node ${n.key} needs a matching ${wantKind} assignee.`);
      return { assigneeKind, agentId, snapshotJson: scope === 'workspace' ? JSON.stringify({ name: agent.name }) : '{}' };
    },
  }));
  return { graphId: v.graph_id, versionId: v.id, draftRevision };
}

export function validateGraphDomain(db: any, scope: Scope, rawVersionId: string, reservedSkillNames = fallbackReservedSkillNames()) {
  const t = SCOPE_TABLES[scope];
  const id = scope === 'global' ? globalBareId(rawVersionId, 'shared:version:') : String(rawVersionId);
  const v = db.prepare(`SELECT * FROM ${t.versions} WHERE id=?`).get(id);
  if (!v) throw new PilineError('version/not-found', scope === 'global' ? 'Shared version not found.' : 'Version not found.', 404);
  const def = loadGraphDefinition(db, scope, v, reservedSkillNames);
  const errors = validateGraphDefinition(def);
  return { versionId: v.id, status: v.status, ok: errors.length === 0, errors, warnings: graphConfigWarnings(def) };
}

export function publishWantedSkills(db: any, scope: Scope, versionId: string): Set<string> {
  const t = SCOPE_TABLES[scope];
  const v = db.prepare(`SELECT * FROM ${t.versions} WHERE id=?`).get(String(versionId));
  if (!v) return new Set();
  const wanted = new Set<string>(), embedded = new Set<string>();
  for (const n of db.prepare(`SELECT skills_json, owned_skills_json FROM ${t.nodes} WHERE graph_version_id=?`).all(v.id)) {
    for (const s of sanitizeNodeList(n.skills_json)) wanted.add(s);
    for (const s of ownedSkillNamesNeedingCatalog(n.owned_skills_json)) wanted.add(s);
    for (const s of embeddedOwnedSkillNames(n.owned_skills_json)) embedded.add(s);
  }
  const aids = new Set<string>([
    ...(v.default_l1_agent_id ? [v.default_l1_agent_id] : []),
    ...db.prepare(`SELECT agent_id FROM ${t.assignments} WHERE graph_version_id=? AND agent_id IS NOT NULL`).all(v.id).map((a: any) => a.agent_id),
  ]);
  for (const id of aids) {
    const row = db.prepare(`SELECT owned_skills_json FROM ${t.agents} WHERE id=? AND deleted_at IS NULL`).get(id);
    if (!row) continue;
    for (const s of ownedSkillNamesNeedingCatalog(row.owned_skills_json)) wanted.add(s);
    for (const s of embeddedOwnedSkillNames(row.owned_skills_json)) embedded.add(s);
    for (const r of db.prepare(`SELECT skill_key FROM ${t.agentSkills} WHERE agent_id=?`).all(id)) if (r.skill_key) wanted.add(String(r.skill_key));
  }
  for (const s of embedded) wanted.delete(s);
  return wanted;
}

export function publishSkillsCheck(hostCtx: any, db: any, scope: Scope, versionId: string, workspacePath?: string): Promise<void> | null {
  const wanted = publishWantedSkills(db, scope, versionId);
  if (!wanted.size) return null;
  const reserved = new Set(fallbackReservedSkillNames());
  if (scope === 'workspace' && workspacePath) for (const s of discoverWorkspaceSkills(findProjectRoot(workspacePath).root)) reserved.add(s.name);
  const pending = [...wanted].filter(n => !reserved.has(n));
  if (!pending.length) return null;
  const purpose = scope === 'global' ? '共享工作流不能发布' : '工作流不能发布';
  return (async () => {
    const avail = await requireSkillCatalog(hostCtx, purpose, scope === 'global' ? {} : { cwd: workspacePath });
    const missing = pending.filter(n => !avail.has(n));
    if (missing.length) throw new PilineError('skills/missing', `${purpose}：宿主 Skill 清单里找不到以下 Skill：${missing.join('、')}。请先补齐 Skill，或修正节点/Agent 的 Skill 配置。`, 400);
  })();
}

export function commitPublishVersion(db: any, scope: Scope, versionId: string, reservedSkillNames = fallbackReservedSkillNames()) {
  const t = SCOPE_TABLES[scope];
  const vid = scope === 'global' ? globalBareId(versionId, 'shared:version:') : String(versionId || '');
  const v = db.prepare(`SELECT * FROM ${t.versions} WHERE id=?`).get(vid);
  if (!v) throw new PilineError('version/not-found', scope === 'global' ? 'Shared version not found.' : 'Version not found.', 404);
  if (v.status === 'published') return { graphId: v.graph_id, versionId: v.id, alreadyPublished: true };
  const errors = validateGraphDefinition(loadGraphDefinition(db, scope, v, reservedSkillNames));
  if (errors.length) throw new PilineError('graph/invalid', errors.join('；'));
  withImmediateTx(db, tx => {
    tx.prepare(`UPDATE ${t.versions} SET status='published', published_at=?, published_by=? WHERE id=?`).run(Date.now(), scope === 'global' ? 'global' : 'panel', v.id);
  });
  return { graphId: v.graph_id, versionId: v.id, alreadyPublished: false };
}

export function archiveGraphDomain(db: any, scope: Scope, p: any = {}) {
  const t = SCOPE_TABLES[scope];
  const raw = String(p.graphId || '');
  if (scope === 'workspace' && raw.startsWith('clone:')) throw new PilineError('graph/shared', 'Shared workflow snapshots are read-only; copy the global workflow into the workspace first.', 409);
  const g = db.prepare(`SELECT * FROM ${t.graphs} WHERE id=?`).get(scope === 'global' ? globalBareId(raw, 'shared:graph:') : raw);
  if (!g) throw new PilineError('graph/not-found', scope === 'global' ? 'Shared workflow not found.' : 'Workflow not found.', 404);
  if (!p.confirm) return { confirmationNeeded: true, message: scope === 'global' ? `将归档共享工作流 ${g.name}；请向用户确认后带 confirm:true 重试。` : `将归档工作流 ${g.name}；请确认后带 confirm:true 重试。` };
  const referencedTasks = scope === 'workspace' ? db.prepare('SELECT count(*) n FROM tasks WHERE graph_id=?').get(g.id).n : 0;
  const now = Date.now();
  db.prepare(`UPDATE ${t.graphs} SET archived_at=?, updated_at=? WHERE id=?`).run(now, now, g.id);
  return { archived: g.id, key: g.key, referencedTasks, onlyArchive: referencedTasks > 0 };
}

export function exportWorkflowDomain(db: any, scope: Scope, graphId: string) {
  const t = SCOPE_TABLES[scope];
  const g = db.prepare(`SELECT * FROM ${t.graphs} WHERE id=?`).get(scope === 'global' ? globalBareId(graphId, 'shared:graph:') : String(graphId || ''));
  if (!g) throw new PilineError('graph/not-found', scope === 'global' ? 'Shared workflow not found.' : 'Workflow not found.', 404);
  const v = db.prepare(`SELECT * FROM ${t.versions} WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1`).get(g.id)
    || db.prepare(`SELECT * FROM ${t.versions} WHERE graph_id=? ORDER BY version DESC LIMIT 1`).get(g.id);
  if (!v) throw new PilineError('version/not-found', scope === 'global' ? 'No shared workflow version.' : 'No workflow version.');
  const snap = readVersionExportData(db, scope, v);
  return {
    format: 'piline.workflow', formatVersion: 1, exportedAt: new Date().toISOString(),
    graph: { key: g.key, name: g.name, description: g.description },
    version: { number: snap.number, defaultL1Agent: snap.defaultL1Agent },
    defaultL1Agent: snap.defaultL1Agent, nodes: snap.nodes, edges: snap.edges, assignments: snap.assignments, agents: snap.agents,
    ...(scope === 'global' ? { sourceScope: 'global' } : {}),
  };
}

export function importWorkflowDomain(db: any, scope: Scope, workspaceId: string | null, rawInput: any) {
  const t = SCOPE_TABLES[scope];
  const data = rawInput?.workflow || rawInput;
  if (!data || data.format !== 'piline.workflow' || data.formatVersion !== 1) throw new PilineError('import/format', 'Unsupported workflow file.');
  if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)) throw new PilineError('import/nodes', 'Workflow has no nodes/edges.');
  if (!data.nodes.some((n: any) => n.nodeRole === 'start') || !data.nodes.some((n: any) => n.nodeRole === 'end')) throw new PilineError('import/endpoints', 'Workflow needs exactly one Start and one End.');
  const importedKeys = new Set<string>();
  for (const n of data.nodes) {
    if (!n.key || !KEY_RE.test(String(n.key)) || importedKeys.has(n.key)) throw new PilineError('import/key', 'Imported node keys must be unique safe 1-64 characters.');
    importedKeys.add(n.key);
  }
  for (const e of data.edges) if (!importedKeys.has(e.fromKey) || !importedKeys.has(e.toKey)) throw new PilineError('import/edge', 'Imported edge endpoints are missing.');

  const existingKeys = new Set((t.hasWorkspaceId ? db.prepare(`SELECT key FROM ${t.graphs} WHERE workspace_id=?`).all(workspaceId) : db.prepare(`SELECT key FROM ${t.graphs}`).all()).map((x: any) => x.key));
  let key = String(data.graph?.key || 'imported').replace(/[^A-Za-z0-9_-]/g, '-') || 'imported';
  if (existingKeys.has(key)) { let i = 2; while (existingKeys.has(`${key}-${i}`)) i++; key = `${key}-${i}`; }

  const graphId = randomUUID(), versionId = randomUUID();
  withImmediateTx(db, tx => {
    const byName = new Map<string, any>(tx.prepare(`SELECT * FROM ${t.agents} WHERE deleted_at IS NULL`).all().map((a: any) => [a.name, a]));
    const human = [...byName.values()].find(a => a.kind === 'human');
    const ensureAgent = (snap: any, fallbackKind?: string) => {
      if (!snap) return null;
      if (snap.name && byName.has(snap.name)) return byName.get(snap.name);
      if (scope === 'workspace' && fallbackKind === 'human' && human) return human;
      const id = scope === 'workspace' ? `import-${randomUUID()}` : randomUUID();
      const kind = snap.kind === 'human' || fallbackKind === 'human' ? 'human' : 'agent';
      const name = snap.name || `${scope === 'global' ? 'shared-' : ''}agent-${id.slice(-6)}`;
      const models = kind === 'human' ? [] : sanitizeModels(snap.models ?? (snap.model ? [snap.model] : []));
      insertRow(tx, t.agents, {
        id, ...(t.hasWorkspaceId ? { workspace_id: workspaceId } : {}), kind, name, display_name: snap.displayName || name,
        role: snap.role || '', avatar_color: snap.avatarColor || '#64748b', avatar_seed: snap.avatarSeed || name,
        base_prompt: snap.basePrompt || '', model: models[0] || '', models_json: JSON.stringify(models),
        owned_skills_json: JSON.stringify(parseOwnedSkills(snap.ownedSkills)),
      });
      const created = tx.prepare(`SELECT * FROM ${t.agents} WHERE id=?`).get(id);
      byName.set(name, created);
      return created;
    };
    const defaultAgent = ensureAgent(data.agents?.find((a: any) => a.name === data.defaultL1Agent), 'agent') || [...byName.values()].find(a => a.kind === 'agent');
    if (!defaultAgent) {
      throw new PilineError('import/l1', scope === 'global'
        ? '导入失败：文件里没有可用的负责人 Agent。请先新建一个共享 Agent，再重新导入。'
        : '导入失败：文件里没有可用的负责人 Agent，本工作区也没有机器 Agent。请先新建一个 Agent，再重新导入。');
    }
    insertRow(tx, t.graphs, { id: graphId, ...(t.hasWorkspaceId ? { workspace_id: workspaceId } : {}), key, name: data.graph?.name || (scope === 'global' ? '导入的共享工作流' : '导入的工作流'), description: data.graph?.description || '' });
    insertRow(tx, t.versions, { id: versionId, graph_id: graphId, version: 1, status: 'draft', default_l1_agent_id: defaultAgent.id });
    writeVersionContents(tx, scope, versionId, {
      nodes: data.nodes.map((n: any, i: number) => ({
        key: n.key, name: n.name || n.key, kind: n.kind || (n.nodeRole === 'normal' ? 'agent' : 'marker'), node_role: n.nodeRole || 'normal',
        layout_x: n.x || 0, layout_y: n.y || 0, prompt: n.prompt || '', outcome: n.outcome || null, config_json: n.configJson || '{}',
        skills_json: nodeListJson(n.skills), models_json: nodeListJson(n.models), owned_skills_json: JSON.stringify(parseOwnedSkills(n.ownedSkills)), sort_order: i,
      })),
      assignments: (data.assignments || []).map((a: any) => {
        const snap = data.agents?.find((x: any) => x.name === a.agentName) || (a.agentName ? { name: a.agentName, kind: a.nodeKind } : null);
        const agent = a.assigneeKind === 'l1_owner' ? null : ensureAgent(snap, a.nodeKind);
        return { node_key: a.nodeKey, node_kind: a.nodeKind, assignee_kind: a.assigneeKind, agent_id: agent?.id || null, agent_snapshot_json: scope === 'workspace' && agent ? JSON.stringify({ name: agent.name, avatarSeed: agent.avatar_seed }) : '{}' };
      }),
      edges: data.edges.map((e: any) => ({ from_key: e.fromKey, to_key: e.toKey, kind: e.kind || 'flow', guard_json: e.guardJson || null, max_iterations: e.maxIterations || null, label: e.label || '' })),
    });
    if (scope === 'global') syncGlobalSkillPackages(tx);
  });
  return { graphId, versionId, key };
}

export function instantiateGlobalAgentInTx(tx: any, globalDb: any, workspaceId: string, globalAgentId: string) {
  const a = globalDb.prepare('SELECT * FROM global_agents WHERE id=? AND deleted_at IS NULL').get(globalAgentId);
  if (!a) throw new PilineError('agent/not-found', `共享 Agent 不存在：${globalAgentId}`, 404);
  if (a.kind === 'human') throw new PilineError('agent/human-template', `真人「${a.display_name || a.name}」不是模板，工作区里直接指派即可，不需要复制。`, 400);
  const ownedNames = ownedSkillNames(a.owned_skills_json);
  const gSkillKeys = globalDb.prepare('SELECT skill_key FROM global_agent_skills WHERE agent_id=?').all(a.id).map((r: any) => r.skill_key);
  const now = Date.now();
  const existing = tx.prepare('SELECT * FROM agents WHERE workspace_id=? AND name=? AND deleted_at IS NULL').get(workspaceId, a.name);
  if (existing && existing.kind === a.kind) {
    const merged = [...new Set([...ownedSkillNames(existing.owned_skills_json), ...ownedNames])];
    tx.prepare('UPDATE agents SET owned_skills_json=?, origin_template_id=COALESCE(origin_template_id,?), origin_synced_at=?, updated_at=? WHERE id=?')
      .run(JSON.stringify(merged.map(name => ({ name }))), globalAgentId, now, now, existing.id);
    for (const sk of new Set([...ownedNames, ...gSkillKeys])) insertRow(tx, 'agent_skills', { id: randomUUID(), agent_id: existing.id, skill_key: sk }, true);
    return { agent: tx.prepare('SELECT * FROM agents WHERE id=?').get(existing.id), reused: true };
  }
  let name = a.name, n = 2;
  while (tx.prepare('SELECT 1 FROM agents WHERE workspace_id=? AND name=? AND deleted_at IS NULL').get(workspaceId, name)) name = `${a.name}-copy${n++}`;
  const id = randomUUID(), models = agentModels(a);
  insertRow(tx, 'agents', {
    id, workspace_id: workspaceId, kind: a.kind, name, display_name: a.display_name || name, role: a.role || '',
    avatar_color: a.avatar_color || '#64748b', avatar_seed: a.avatar_seed || name, base_prompt: a.base_prompt || '',
    model: models[0] || a.model || '', models_json: JSON.stringify(models),
    owned_skills_json: JSON.stringify(ownedNames.map(on => ({ name: on }))),
    origin_template_id: globalAgentId, origin_synced_at: now,
  });
  for (const sk of new Set([...gSkillKeys, ...ownedNames])) insertRow(tx, 'agent_skills', { id: randomUUID(), agent_id: id, skill_key: sk }, true);
  return { agent: tx.prepare('SELECT * FROM agents WHERE id=?').get(id), reused: false };
}

export async function instantiateWorkflowDomain(hostCtx: any, wctx: WorkspaceContext, rawGraphId: string) {
  const globalId = globalBareId(rawGraphId, 'shared:graph:');
  const g = wctx.globalDb.prepare('SELECT * FROM global_graphs WHERE id=? AND archived_at IS NULL').get(globalId);
  if (!g) throw new PilineError('graph/not-found', '共享工作流不存在。', 404);
  const v = wctx.globalDb.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(globalId);
  if (!v) throw new PilineError('graph/unpublished', '共享工作流还没有已发布版本，不能复制。', 409);

  const gNodes = wctx.globalDb.prepare('SELECT * FROM global_graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id').all(v.id);
  const gAssigns = wctx.globalDb.prepare('SELECT * FROM global_node_assignments WHERE graph_version_id=?').all(v.id);
  const gEdges = wctx.globalDb.prepare('SELECT * FROM global_graph_edges WHERE graph_version_id=?').all(v.id);
  const agentIds = [...new Set([v.default_l1_agent_id, ...gAssigns.filter((a: any) => a.assignee_kind !== 'l1_owner' && a.agent_id).map((a: any) => a.agent_id)].filter(Boolean))];

  const owners = gNodes.map((n: any) => ({ label: `节点 ${n.key}`, raw: n.owned_skills_json }));
  for (const aid of agentIds) {
    const ag = wctx.globalDb.prepare('SELECT name,owned_skills_json FROM global_agents WHERE id=? AND deleted_at IS NULL').get(aid);
    if (ag) owners.push({ label: `Agent ${ag.name}`, raw: ag.owned_skills_json });
  }
  const validated: Array<{ label: string; skills: any[] }> = [];
  for (const owner of owners) {
    const skills = await validateOwnedSkillListAsync(hostCtx, owner.raw, owner.label, false, wctx.workspace.path);
    if (skills.length) validated.push({ label: owner.label, skills });
  }
  const conflicts = ownedSkillsConflictErrors(validated);
  if (conflicts.length) throw new PilineError('skills/conflict', conflicts.join('；'), 400);
  const mergedSkills = new Map<string, any>();
  for (const o of validated) for (const s of o.skills) if (!mergedSkills.has(s.name)) mergedSkills.set(s.name, s);

  const copied = new Map<string, any>(), humans: Array<{ name: string; agentId: string | null }> = [];
  const localGraphId = randomUUID(), localVersionId = randomUUID(), now = Date.now(), graphName = `${g.name}（工作区副本）`;
  withImmediateTx(wctx.db, tx => {
    const agentFor = (gid: string) => { const res = instantiateGlobalAgentInTx(tx, wctx.globalDb, wctx.workspaceId, gid); if (!copied.has(gid)) copied.set(gid, res); return res.agent; };
    const defaultAgent = agentFor(v.default_l1_agent_id);
    let key = `shared-${g.key}-copy`, n = 2;
    while (tx.prepare('SELECT 1 FROM graphs WHERE workspace_id=? AND key=?').get(wctx.workspaceId, key)) key = `shared-${g.key}-copy-${n++}`;
    insertRow(tx, 'graphs', { id: localGraphId, workspace_id: wctx.workspaceId, key, name: graphName, description: g.description || '', origin_template_id: globalId, origin_template_version: v.version, origin_synced_at: now });
    insertRow(tx, 'graph_versions', { id: localVersionId, graph_id: localGraphId, version: v.version, status: 'draft', default_l1_agent_id: defaultAgent.id });

    const assignMap = new Map<string, any>(gAssigns.map((a: any) => [a.node_key, a]));
    const assignments: any[] = [];
    for (const node of gNodes) {
      const a = assignMap.get(node.key);
      if (node.node_role !== 'normal' || !a) continue;
      if (a.assignee_kind === 'l1_owner') { assignments.push({ node_key: node.key, node_kind: node.kind, assignee_kind: 'l1_owner', agent_id: null, agent_snapshot_json: '{}' }); continue; }
      const ga = a.agent_id ? wctx.globalDb.prepare('SELECT id,name,kind,display_name FROM global_agents WHERE id=? AND deleted_at IS NULL').get(a.agent_id) : null;
      if (ga?.kind === 'human' || a.assignee_kind === 'human') {
        let gname = ga?.name || '';
        if (!gname) { try { gname = JSON.parse(a.agent_snapshot_json || '{}').name || ''; } catch {} }
        const disp = ga?.display_name || gname;
        const findH = (cond: string, arg: any) => tx.prepare(`SELECT * FROM agents WHERE workspace_id=? AND kind='human' AND deleted_at IS NULL AND ${cond}`).get(wctx.workspaceId, arg);
        const local = (ga && findH('id=?', `clone:agent:${ga.id}`)) || (disp ? findH('display_name=?', disp) : null) || (gname ? findH('name=?', gname) : null);
        if (!local) throw new PilineError('agent/human-missing', `工作区里没有真人「${disp || gname}」，请先在 Agent 页新建该真人，再复制工作流。`, 400);
        humans.push({ name: local.name, agentId: local.id });
        assignments.push({ node_key: node.key, node_kind: node.kind, assignee_kind: 'human', agent_id: local.id, agent_snapshot_json: JSON.stringify({ name: local.name }) });
      } else {
        const localAgent = agentFor(a.agent_id);
        assignments.push({ node_key: node.key, node_kind: node.kind, assignee_kind: localAgent?.kind === 'human' ? 'human' : 'agent', agent_id: localAgent?.id || null, agent_snapshot_json: JSON.stringify(localAgent ? { name: localAgent.name } : {}) });
      }
    }
    writeVersionContents(tx, 'workspace', localVersionId, {
      nodes: gNodes.map((node: any) => ({
        key: node.key, name: node.name, kind: node.kind, node_role: node.node_role, layout_x: node.layout_x || 0, layout_y: node.layout_y || 0,
        prompt: node.prompt || '', outcome: node.outcome || null, config_json: node.config_json || '{}',
        skills_json: nodeListJson(mergeSkills(nodeSkills(node), ownedSkillNames(node.owned_skills_json))), models_json: nodeListJson(node.models_json),
        owned_skills_json: JSON.stringify(ownedSkillNames(node.owned_skills_json).map(name => ({ name }))), sort_order: node.sort_order || 0,
      })),
      assignments,
      edges: gEdges.map((e: any) => ({ from_key: e.from_key, to_key: e.to_key, kind: e.kind, guard_json: e.guard_json || null, max_iterations: e.max_iterations || null, label: e.label || '' })),
    });
  });

  const target = findProjectRoot(wctx.workspace.path);
  const written = writeOwnedSkills(target.root, [...mergedSkills.values()]);
  return {
    graphId: localGraphId, versionId: localVersionId, graphName,
    agents: [...copied.entries()].map(([templateId, r]) => ({ templateId, agentId: r.agent.id, reused: r.reused, name: r.agent.display_name || r.agent.name })),
    humans, skills: written.written, skipped: written.skipped,
    warnings: target.found ? [] : [`未找到含 .git 的项目根，归属 Skill 改用工作区路径落盘：${target.root}`],
  };
}

export async function instantiateAgentDomain(hostCtx: any, wctx: WorkspaceContext, rawAgentId: string) {
  const globalId = globalBareId(rawAgentId, 'shared:agent:');
  const agent = wctx.globalDb.prepare('SELECT * FROM global_agents WHERE id=? AND deleted_at IS NULL').get(globalId);
  if (!agent) throw new PilineError('agent/not-found', '共享 Agent 不存在。', 404);
  const validated = await validateOwnedSkillListAsync(hostCtx, agent.owned_skills_json, `Agent ${agent.name}`, false, wctx.workspace.path);
  const result = withImmediateTx(wctx.db, tx => instantiateGlobalAgentInTx(tx, wctx.globalDb, wctx.workspaceId, globalId));
  const target = findProjectRoot(wctx.workspace.path);
  const written = writeOwnedSkills(target.root, validated);
  return {
    agentId: result.agent.id, agentName: result.agent.display_name || result.agent.name,
    agents: [{ templateId: globalId, agentId: result.agent.id, reused: result.reused, name: result.agent.display_name || result.agent.name }],
    skills: written.written, skipped: written.skipped,
    warnings: target.found ? [] : [`未找到含 .git 的项目根，归属 Skill 改用工作区路径落盘：${target.root}`],
  };
}

export function applyBuiltinPresetsDomain(globalDb: any, presetsDir: string) {
  if (getSetting(globalDb, 'global_settings', BUILTIN_PRESETS_KEY)) return null;
  const outcome = { applied: [] as string[], skipped: [] as string[], at: new Date().toISOString() };
  for (const file of (existsSync(presetsDir) ? readdirSync(presetsDir) : []).filter(f => f.endsWith('.json')).sort()) {
    try {
      const workflow = JSON.parse(readFileSync(`${presetsDir}/${file}`, 'utf8'));
      const name = String(workflow.graph?.name || '');
      if (!name) throw new Error('preset has no workflow name');
      if (globalDb.prepare('SELECT 1 FROM global_graphs WHERE name=? AND archived_at IS NULL').get(name)) { outcome.skipped.push(file); continue; }
      const imported = importWorkflowDomain(globalDb, 'global', null, { workflow });
      commitPublishVersion(globalDb, 'global', imported.versionId);
      outcome.applied.push(file);
    } catch (e: any) { outcome.skipped.push(file); console.warn(`[piline] built-in preset ${file} not imported: ${e?.message || e}`); }
  }
  setSetting(globalDb, 'global_settings', BUILTIN_PRESETS_KEY, JSON.stringify(outcome));
  return outcome;
}

/* First-open global DB bootstrap: normalize meta to the running profile and
   import built-in presets exactly once. */
export function bootstrapGlobalDb(globalDb: any, instanceId: string, presetsDir: string) {
  const meta = globalDb.prepare('SELECT instance_id, plugin_version FROM global_meta WHERE id=1').get();
  if (meta && String(meta.instance_id || '').startsWith('/')) globalDb.prepare('UPDATE global_meta SET instance_id=? WHERE id=1').run(instanceId);
  if (meta && meta.plugin_version !== '0.9.0') globalDb.prepare("UPDATE global_meta SET plugin_version='0.9.0' WHERE id=1").run();
  return applyBuiltinPresetsDomain(globalDb, presetsDir);
}

export const GLOBAL_DB_OPTS = { schemaPath: fileURLToPath(new URL('../../../db/global/schema.sql', import.meta.url)), seedPath: fileURLToPath(new URL('../../../db/global/seed.sql', import.meta.url)) };
export const WORKSPACE_DB_OPTS = { schemaPath: fileURLToPath(new URL('../../../db/workspace/schema.sql', import.meta.url)), seedPath: fileURLToPath(new URL('../../../db/workspace/seed.sql', import.meta.url)) };
export const BUILTIN_PRESETS_DIR = fileURLToPath(new URL('../../../presets/', import.meta.url));

/* First-open workspace bootstrap: reconcile interrupted tasks, seed the config
   file diagnostics slot, then run the one-time config/ import on an empty library. */
export function openWorkspaceDomain(storeManager: any, ws: any) {
  const store = storeManager.openWorkspace(ws, {
    ...WORKSPACE_DB_OPTS,
    onOpened: (s: any) => {
      reconcileTasks(s.db);
      s.configDiag = { dir: resolveConfigDirs(ws.path).dir, agentFiles: 0, workflowFiles: 0, errors: [], lastExportAt: null, lastImportAt: null, bootstrappedAt: null };
    },
  });
  try { bootstrapConfigImportDomain(storeManager.contextFor(store, null)); } catch {}
  return store;
}

function importConfigAgent(wctx: WorkspaceContext, data: any, overwrite = false) {
  if (!data || data.format !== AGENT_FILE_FORMAT || data.formatVersion !== 1) throw new PilineError('config/format', 'Unsupported agent config file.');
  const a = data.agent || {}, name = String(a.name || '').trim();
  if (!name) throw new PilineError('config/agent-name', 'Agent config file has no name.');
  const fields = {
    name, displayName: a.displayName || name, role: a.role || '', kind: a.kind === 'human' ? 'human' : 'agent',
    avatarColor: a.avatarColor || undefined, avatarSeed: a.avatarSeed || undefined, basePrompt: a.basePrompt || '',
    models: Array.isArray(a.models) ? a.models : (a.model ? [a.model] : []),
    skills: (Array.isArray(a.skills) ? a.skills : []).map((s: any) => (typeof s === 'string' ? s : s?.skillKey)).filter(Boolean),
    ownedSkills: Array.isArray(a.ownedSkills) ? a.ownedSkills : [],
  };
  const existing = wctx.db.prepare('SELECT id FROM agents WHERE name=? AND deleted_at IS NULL').get(name);
  if (existing && !overwrite) return { name, skipped: true };
  if (existing) { saveAgentDomain(wctx.db, 'workspace', { agentId: existing.id, ...fields }); return { name, updated: true }; }
  createAgentDomain(wctx.db, 'workspace', wctx.workspaceId, fields);
  return { name, created: true };
}

function importConfigWorkflowFile(wctx: WorkspaceContext, data: any, overwrite = false) {
  if (!data || data.format !== WORKFLOW_FILE_FORMAT || data.formatVersion !== 1) throw new PilineError('config/format', 'Unsupported workflow config file.');
  const key = String(data.graph?.key || '').trim();
  if (!key) throw new PilineError('config/graph-key', 'Workflow config file has no key.');
  const existing = wctx.db.prepare('SELECT id FROM graphs WHERE workspace_id=? AND key=?').get(wctx.workspaceId, key);
  if (existing && !overwrite) return { key, skipped: true };
  for (const snap of [...(data.agents || []), ...(data.draft?.agents || [])]) {
    importConfigAgent(wctx, { format: AGENT_FILE_FORMAT, formatVersion: 1, agent: snap }, overwrite);
  }
  const graphId = existing ? existing.id : importWorkflowDomain(wctx.db, 'workspace', wctx.workspaceId, { workflow: data }).graphId;
  const latest = () => wctx.db.prepare('SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1').get(graphId);
  const applySnap = (vid: string, snap: any, extra: any = {}) => {
    const byName = new Map<string, string>(wctx.db.prepare('SELECT id,name FROM agents WHERE deleted_at IS NULL').all().map((a: any) => [a.name, a.id]));
    const amap = new Map<string, any>((snap.assignments || []).map((a: any) => [a.nodeKey, a]));
    const nodes = (snap.nodes || []).map((n: any) => {
      const a = amap.get(n.key), assigneeKind = a?.assigneeKind || (n.kind === 'human' ? 'human' : 'agent');
      return { ...n, assigneeKind, agentId: a && assigneeKind !== 'l1_owner' && a.agentName ? byName.get(a.agentName) : undefined };
    });
    saveGraphDomain(wctx.db, 'workspace', { versionId: vid, nodes, edges: snap.edges || [], defaultL1AgentId: snap.defaultL1Agent ? byName.get(snap.defaultL1Agent) : undefined, ...extra });
  };
  if (existing) {
    let v = latest();
    if (v.status !== 'draft') { newDraftDomain(wctx.db, 'workspace', graphId); v = latest(); }
    applySnap(v.id, data, { name: data.graph.name, description: data.graph.description });
  }
  if (data.status === 'published') commitPublishVersion(wctx.db, 'workspace', latest().id);
  if (data.draft) {
    if (latest().status !== 'draft') newDraftDomain(wctx.db, 'workspace', graphId);
    applySnap(latest().id, data.draft);
  }
  return { key, imported: true };
}

export function bootstrapConfigImportDomain(wctx: WorkspaceContext) {
  const hasAgents = wctx.db.prepare("SELECT 1 FROM agents WHERE kind='agent' AND deleted_at IS NULL AND id NOT LIKE 'clone:%' LIMIT 1").get();
  const hasGraphs = wctx.db.prepare("SELECT 1 FROM graphs WHERE archived_at IS NULL AND id NOT LIKE 'clone:%' LIMIT 1").get();
  if (hasAgents || hasGraphs) return { bootstrapped: false, reason: 'library-not-empty' };
  const dirs = resolveConfigDirs(wctx.workspace.path);
  const aFiles = listConfigFiles(dirs.agents), wFiles = listConfigFiles(dirs.workflows);
  if (!aFiles.length && !wFiles.length) return { bootstrapped: false, reason: 'no-config-files' };
  const summary: any = { agents: [], workflows: [] };
  for (const f of aFiles) { try { summary.agents.push(importConfigAgent(wctx, readConfigFile(dirs.agents, f), false)); } catch (e) { recordConfigError(wctx.store, 'bootstrap.agent', e); } }
  for (const f of wFiles) { try { summary.workflows.push(importConfigWorkflowFile(wctx, readConfigFile(dirs.workflows, f), false)); } catch (e) { recordConfigError(wctx.store, 'bootstrap.workflow', e); } }
  if (wctx.store?.configDiag) wctx.store.configDiag.bootstrappedAt = new Date().toISOString();
  return { bootstrapped: true, ...summary };
}

export function configImportAllDomain(wctx: WorkspaceContext, p: any = {}) {
  const overwrite = p?.overwrite === true, dirs = resolveConfigDirs(wctx.workspace.path);
  const summary: any = { overwrite, agents: [], workflows: [], errors: [] };
  for (const f of listConfigFiles(dirs.agents)) {
    try { summary.agents.push(importConfigAgent(wctx, readConfigFile(dirs.agents, f), overwrite)); }
    catch (e: any) { summary.errors.push({ file: `agents/${f}`, message: String(e?.message || e).slice(0, 300) }); }
  }
  for (const f of listConfigFiles(dirs.workflows)) {
    try { summary.workflows.push(importConfigWorkflowFile(wctx, readConfigFile(dirs.workflows, f), overwrite)); }
    catch (e: any) { summary.errors.push({ file: `workflows/${f}`, message: String(e?.message || e).slice(0, 300) }); }
  }
  if (wctx.store?.configDiag) wctx.store.configDiag.lastImportAt = new Date().toISOString();
  return summary;
}
