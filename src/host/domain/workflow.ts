import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assertCond, mustGet } from '../core/errors.js';
import { insertRow, table, withImmediateTx, type Row } from '../core/db.js';
import { syncGlobalSkillPackages } from '../core/migrator.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { embeddedOwnedSkillNames, ownedSkillNames, ownedSkillNamesNeedingCatalog, ownedSkillsConflictErrors, parseOwnedSkills, type OwnedSkill } from '../../shared/owned-skills.js';
import { graphConfigWarnings, mergeSkills, nodeListJson, nodeSkills, sanitizeNodeList, validateGraphDefinition } from '../../shared/wf-validate.js';
import { type SqlDb, type SqlRow } from '../repo/sql-types.js';
import { SCOPE_TABLES, Scope, cloneVersionAsDraft, graphRowInScope, latestVersionOfGraph, listDesignGraphs, loadGraphDefinition, publishedGraphByName, publishedGraphVersions, readVersionExportData, savedVersionEdges, savedVersionNodes, saveDraftDiff, sharedGraphExists, sharedGraphVersions, toDbEdgeRow, toDbNodeRow, versionRowInScope, writeVersionContents } from '../repo/design-repo.js';
import { deleteSetting, getSetting, setSetting } from '../repo/collab-repo.js';
import { assertWorkspaceAgentId, createAgentDomain, firstAvailableAgent, globalBareId, resolveCreateGraphDefaultL1, saveAgentDomain } from './agent.js';
import { AGENT_FILE_FORMAT, WORKFLOW_FILE_FORMAT, configExportAllDomain, discoverWorkspaceSkills, fallbackReservedSkillNames, findProjectRoot, listConfigFiles, readConfigFile, recordConfigError, requireSkillCatalog, resolveConfigDirs, validateOwnedSkillListAsync, validateOwnedSkillListSync, writeOwnedSkills } from './skills-config.js';
import { reconcileTasks } from './node-advance.js';

const KEY_RE = /^[A-Za-z0-9_-]{1,64}$/, BUILTIN_PRESETS_KEY = 'builtin_presets';

const resUrl = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

export const GLOBAL_DB_OPTS = { schemaPath: resUrl('../../../db/global/schema.sql'), seedPath: resUrl('../../../db/global/seed.sql') };

export const WORKSPACE_DB_OPTS = { schemaPath: resUrl('../../../db/workspace/schema.sql'), seedPath: resUrl('../../../db/workspace/seed.sql') };

export const BUILTIN_PRESETS_DIR = resUrl('../../../presets/');

const getGraphRow = (db: SqlDb, scope: Scope, rawId: unknown) => mustGet(graphRowInScope(db, scope, rawId), 'graph/not-found', scope === 'global' ? 'Shared workflow not found.' : 'Workflow not found.');

const getVersionRow = (db: SqlDb, scope: Scope, rawId: unknown) => mustGet(versionRowInScope(db, scope, rawId), 'version/not-found', scope === 'global' ? 'Shared version not found.' : 'Version not found.');

export const sharedGraphsProjection = (globalDb: SqlDb) => listDesignGraphs(globalDb, 'global', true).map(g => ({
  ...g, id: `shared:graph:${g.id}`, sourceId: g.id, versionId: `shared:version:${g.versionId}`, sourceVersionId: g.versionId, defaultL1AgentId: `shared:agent:${g.defaultL1AgentId}`,
  nodes: (g.nodes || []).map((n: Row) => ({ ...n, id: `shared:node:${n.id}`, agentId: n.agentId ? `shared:agent:${n.agentId}` : null })),
}));

export function createGraphDomain(db: unknown, scope: Scope, workspaceId: string | null, p: Row = {}) {
  const d = db as SqlDb;
  const t = SCOPE_TABLES[scope], name = String(p.name || '').trim();
  assertCond(name, 'graph/name', 'Workflow name is required.');
  const graphId = randomUUID(), versionId = randomUUID(), key = p.key || `${scope === 'global' ? 'global' : 'graph'}-${Date.now().toString(36)}`;
  withImmediateTx(d, tx => {
    insertRow(tx, t.graphs, { id: graphId, ...(t.hasWorkspaceId ? { workspace_id: workspaceId } : {}), key, name, description: p.description || '' });
    insertRow(tx, t.versions, { id: versionId, graph_id: graphId, version: 1, status: 'draft', default_l1_agent_id: scope === 'global' ? firstAvailableAgent(tx, 'global') : resolveCreateGraphDefaultL1(tx, p) });
    writeVersionContents(tx, scope, versionId, { nodes: [toDbNodeRow({ key: 'start', name: '开始', nodeRole: 'start', x: 180, y: 0 }, 0), toDbNodeRow({ key: 'end', name: '完成', nodeRole: 'end', x: 180, y: 272 }, 1)], assignments: [], edges: [] });
  });
  return { graphId, versionId, key };
}

export function newDraftDomain(db: unknown, scope: Scope, graphId: string) {
  const d = db as SqlDb;
  const g = getGraphRow(d, scope, graphId);
  const cur = mustGet(latestVersionOfGraph(d, scope, g.id), 'version/not-found', scope === 'global' ? 'No shared version.' : 'No workflow version.', 400);
  return cur.status === 'draft' ? { graphId: g.id, versionId: cur.id, created: false } : { graphId: g.id, versionId: withImmediateTx(d, tx => cloneVersionAsDraft(tx, scope, g.id, cur)), created: true };
}

export function saveGraphDomain(db: unknown, scope: Scope, p: Row = {}) {
  const d = db as SqlDb;
  const v = getVersionRow(d, scope, p.versionId);
  assertCond(v.status === 'draft', 'version/published', scope === 'global' ? 'Published shared versions are immutable; create a new draft.' : 'Published versions are immutable; create a new draft.');
  const nodes: Row[] = (Array.isArray(p.nodes) ? p.nodes : savedVersionNodes(d, scope, v.id).map((n: Row) => ({ ...n, skills: sanitizeNodeList(n.skillsJson), ownedSkills: undefined })))
    .map((n: Row) => ({ ...n, agentId: n.agentId ?? n.assigneeAgentId }));
  const edges = Array.isArray(p.edges) ? p.edges : savedVersionEdges(d, scope, v.id);
  assertCond(nodes.filter((n: Row) => n.nodeRole === 'start').length === 1 && nodes.filter((n: Row) => n.nodeRole === 'end').length === 1, 'graph/endpoints', 'Exactly one Start and one End are required.');
  const keys = new Set<string>(), ownedByKey = new Map<string, any[]>(), nodeByKey = new Map<string, any>(), edgeSigs = new Set<string>();
  for (const n of nodes) {
    assertCond(n.key && KEY_RE.test(String(n.key)) && !keys.has(n.key), 'graph/key', 'Node keys must be unique 1-64 safe characters.');
    keys.add(n.key); nodeByKey.set(n.key, n);
    if (n.nodeRole === 'normal') assertCond(['agent', 'human', 'collab'].includes(n.kind || 'agent'), 'graph/kind', 'Normal nodes must be agent, human or collab.');
    if (n.ownedSkills !== undefined) ownedByKey.set(n.key, validateOwnedSkillListSync(n.ownedSkills, `节点 ${n.key}`, scope === 'workspace'));
  }
  for (const e of edges) {
    assertCond(KEY_RE.test(String(e.fromKey)) && KEY_RE.test(String(e.toKey)) && keys.has(e.fromKey) && keys.has(e.toKey) && e.fromKey !== e.toKey, 'graph/edge', 'Edge endpoints must be distinct safe existing nodes.');
    if (scope === 'global') {
      if (e.kind === 'rework') {
        assertCond(e.guardJson && String(e.guardJson).trim() && Number(e.maxIterations) >= 1, 'graph/rework', 'Rework edges need a guard and max iterations.');
        assertCond(nodeByKey.get(e.toKey)?.nodeRole === 'normal', 'graph/edge', 'Rework edges must target a normal node.');
      }
      assertCond(nodeByKey.get(e.fromKey)?.nodeRole !== 'end' && nodeByKey.get(e.toKey)?.nodeRole !== 'start', 'graph/edge', 'Edges cannot leave End or enter Start.');
    }
    const sig = `${e.fromKey}>${e.toKey}>${e.kind || 'flow'}`;
    assertCond(!edgeSigs.has(sig), 'graph/edge', 'Duplicate edges are not allowed.');
    edgeSigs.add(sig);
  }
  let defaultL1AgentId: string | undefined;
  if (p.defaultL1AgentId) {
    const candidate = scope === 'workspace' ? assertWorkspaceAgentId(p.defaultL1AgentId) : String(p.defaultL1AgentId);
    assertCond(table(d, SCOPE_TABLES[scope].agents).byId(candidate)?.kind === 'agent', 'graph/l1', scope === 'global' ? 'Default L1 must be a shared Agent.' : 'Default L1 must be an Agent.');
    defaultL1AgentId = candidate;
  }
  const draftRevision = withImmediateTx(d, tx => saveDraftDiff(tx, scope, v, {
    nodes, edges, name: p.name, description: p.description, defaultL1AgentId, expectedDraftRevision: p.expectedDraftRevision, ownedByKey, sessions: p.sessions,
    resolveAssignment: (tx2: Row, n: Row, kind: string) => {
      const assigneeKind = n.assigneeKind || (kind === 'human' ? 'human' : 'agent');
      if (assigneeKind === 'l1_owner') return { assigneeKind, agentId: null, sessionKey: 'l1', snapshotJson: '{}' };
      /* v0.3.0 v20：全局库不允许出现真人——global 的人工节点只落 assignee_kind='human'
         与 agent_snapshot_json（名字来自指派对象或调用方 agentName），agent_id 一律 NULL；
         复制到工作区时再映射到本地真人。 */
      if (scope === 'global' && kind === 'human') {
        const ref = n.agentId ? table(tx2, SCOPE_TABLES[scope].agents).byId(n.agentId) : null;
        assertCond(!ref || ref.kind === 'human', 'graph/assignment', `Node ${n.key} needs a matching human assignee.`);
        return { assigneeKind: 'human', agentId: null, sessionKey: 'human', snapshotJson: JSON.stringify({ name: ref?.display_name || ref?.name || n.agentName || '' }) };
      }
      /* 真人不是模板：v19 迁移把保留下来的工作区真人沿用了旧克隆 id（clone:agent:Geeson），
         走 assertWorkspaceAgentId 会被误判成「全局 Agent 模板」而拒绝保存整张图。
         真人一律按 id 直查；只有机器 Agent 才做模板校验。 */
      const agentId = scope === 'workspace' && n.agentId && kind !== 'human' ? assertWorkspaceAgentId(n.agentId) : (n.agentId || null);
      assertCond(agentId, 'graph/assignment', `Node ${n.key} needs an agent.`);
      const agent = table(tx2, SCOPE_TABLES[scope].agents).byId(agentId), wantKind = kind === 'human' ? 'human' : 'agent';
      assertCond(agent?.kind === wantKind, 'graph/assignment', `Node ${n.key} needs a matching ${wantKind} assignee.`);
      /* v0.4 M1：节点显式带 sessionKey 就落库（M3 会话选择器），否则留 NULL 由写路径回填。 */
      return { assigneeKind, agentId, sessionKey: n.sessionKey ? String(n.sessionKey) : undefined, snapshotJson: scope === 'workspace' ? JSON.stringify({ name: agent.name }) : '{}' };
    },
  }));
  return { graphId: v.graph_id, versionId: v.id, draftRevision };
}

export function validateGraphDomain(db: unknown, scope: Scope, rawVersionId: string, reservedSkillNames = fallbackReservedSkillNames()) {
  const d = db as SqlDb;
  const v = getVersionRow(d, scope, rawVersionId), def = loadGraphDefinition(d, scope, v, reservedSkillNames), errors = validateGraphDefinition(def);
  return { versionId: v.id, status: v.status, ok: errors.length === 0, errors, warnings: graphConfigWarnings(def) };
}

export function publishWantedSkills(db: SqlDb, scope: Scope, versionId: string): Set<string> {
  const v = table(db, SCOPE_TABLES[scope].versions).byId(String(versionId));
  if (!v) return new Set();
  const wanted = new Set<string>(), embedded = new Set<string>();
  const collect = (json: Row) => { for (const s of ownedSkillNamesNeedingCatalog(json)) wanted.add(s); for (const s of embeddedOwnedSkillNames(json)) embedded.add(s); };
  for (const n of table(db, SCOPE_TABLES[scope].nodes).findAll('graph_version_id=?', v.id)) { for (const s of sanitizeNodeList(n.skills_json)) wanted.add(s); collect(n.owned_skills_json); }
  const aids = new Set<string>([...(v.default_l1_agent_id ? [v.default_l1_agent_id] : []), ...table(db, SCOPE_TABLES[scope].assignments).findAll('graph_version_id=? AND agent_id IS NOT NULL', v.id).map((a: SqlRow) => a.agent_id)]);
  for (const id of aids) {
    const row = table(db, SCOPE_TABLES[scope].agents).findOne('id=? AND deleted_at IS NULL', id);
    if (!row) continue;
    collect(row.owned_skills_json);
    for (const r of table(db, SCOPE_TABLES[scope].agentSkills).findAll('agent_id=?', id)) if (r.skill_key) wanted.add(String(r.skill_key));
  }
  for (const s of embedded) wanted.delete(s);
  return wanted;
}

export function publishSkillsCheck(hostCtx: Row, db: unknown, scope: Scope, versionId: string, workspacePath?: string): Promise<void> | null {
  const wanted = publishWantedSkills(db as SqlDb, scope, versionId);
  if (!wanted.size) return null;
  const reserved = new Set(fallbackReservedSkillNames());
  if (scope === 'workspace' && workspacePath) for (const s of discoverWorkspaceSkills(findProjectRoot(workspacePath).root)) reserved.add(s.name);
  const pending = [...wanted].filter(n => !reserved.has(n));
  if (!pending.length) return null;
  const purpose = scope === 'global' ? '共享工作流不能发布' : '工作流不能发布';
  return (async () => {
    const avail = await requireSkillCatalog(hostCtx, purpose, scope === 'global' ? {} : { cwd: workspacePath }), missing = pending.filter(n => !avail.has(n));
    assertCond(!missing.length, 'skills/missing', `${purpose}：宿主 Skill 清单里找不到以下 Skill：${missing.join('、')}。请先补齐 Skill，或修正节点/Agent 的 Skill 配置。`);
  })();
}

export function commitPublishVersion(db: unknown, scope: Scope, versionId: string, reservedSkillNames = fallbackReservedSkillNames()) {
  const d = db as SqlDb;
  const v = getVersionRow(d, scope, versionId);
  if (v.status === 'published') return { graphId: v.graph_id, versionId: v.id, alreadyPublished: true };
  const errors = validateGraphDefinition(loadGraphDefinition(d, scope, v, reservedSkillNames));
  assertCond(!errors.length, 'graph/invalid', errors.join('；'));
  withImmediateTx(d, tx => table(tx, SCOPE_TABLES[scope].versions).patch(v.id, { status: 'published', published_at: Date.now(), published_by: scope === 'global' ? 'global' : 'panel' }));
  return { graphId: v.graph_id, versionId: v.id, alreadyPublished: false };
}

export function archiveGraphDomain(db: unknown, scope: Scope, p: Row = {}) {
  const d = db as SqlDb;
  const raw = String(p.graphId || '');
  assertCond(!(scope === 'workspace' && raw.startsWith('clone:')), 'graph/shared', 'Shared workflow snapshots are read-only; copy the global workflow into the workspace first.', 409);
  const g = getGraphRow(d, scope, raw);
  if (!p.confirm) {
    /* v0.6（Geeson 2026-12-18）：删除前把“会删掉什么”讲清楚——工作流本身、它专属且未被别处引用的 Skill；已有任务保留快照。 */
    const owned = scope === 'workspace' ? exclusiveOwnedSkillNames(d, g.id) : [];
    return { confirmationNeeded: true, message: scope === 'global' ? `将删除共享工作流 ${g.name}；请向用户确认后带 confirm:true 重试。` : `将删除工作流 ${g.name}；请确认后带 confirm:true 重试。`,
      graphId: g.id, graphName: g.name, scope, nodeNames: scope === 'workspace' ? table(d, SCOPE_TABLES[scope].nodes).findAll('graph_version_id=?', latestVersionOfGraph(d, scope, g.id)?.id || '').map((n: Row) => n.name) : [],
      referencedTasks: scope === 'workspace' ? table(d, 'tasks').count('graph_id=?', g.id) : 0, skillsToDelete: owned };
  }
  const referencedTasks = scope === 'workspace' ? table(d, 'tasks').count('graph_id=?', g.id) : 0, now = Date.now();
  table(d, SCOPE_TABLES[scope].graphs).patch(g.id, { archived_at: now, updated_at: now });
  return { archived: g.id, key: g.key, referencedTasks, onlyArchive: referencedTasks > 0 };
}

/** v0.6（Geeson 2026-12-18）：删除工作区工作流时，连带删除它“专属”的归属 Skill——
 *  只删这个工作流自己带进来、且没有被其它工作流（任何版本）再引用的名字；被别处引用的通用 Skill 一律保留。
 *  只在 workspace 范围有意义（全局库的 Skill 走 skill_packages，不随单个模板删除）。 */
export function exclusiveOwnedSkillNames(db: unknown, graphId: string): string[] {
  const d = db as SqlDb, t = SCOPE_TABLES.workspace;
  const versionIds = new Set(table(d, t.versions).findAll('graph_id=?', graphId).map((v: Row) => v.id));
  if (!versionIds.size) return [];
  const mine = new Set<string>(), others = new Set<string>();
  for (const n of table(d, t.nodes).findAll('1=1')) {
    const owned = ownedSkillNames(n.owned_skills_json), target = versionIds.has(n.graph_version_id) ? mine : others;
    for (const s of owned) target.add(s);
    if (!versionIds.has(n.graph_version_id)) for (const s of sanitizeNodeList(n.skills_json)) others.add(s);
  }
  for (const a of table(d, t.agents).findAll('deleted_at IS NULL')) for (const s of ownedSkillNames(a.owned_skills_json)) others.add(s);
  return [...mine].filter((s) => !others.has(s)).sort();
}

/** 把一个归属 Skill 名字从指定工作流的所有节点上摘掉（删除工作流前的清理，不改其它工作流）。 */
export function detachOwnedSkillFromGraph(db: unknown, graphId: string, name: string): number {
  const d = db as SqlDb, t = SCOPE_TABLES.workspace;
  const versionIds = new Set(table(d, t.versions).findAll('graph_id=?', graphId).map((v: Row) => v.id));
  const drop = (json: unknown) => { try { const arr = JSON.parse(String(json || '[]')); return JSON.stringify(Array.isArray(arr) ? arr.filter((i: Row) => String(typeof i === 'string' ? i : i?.name || '') !== name) : []); } catch { return String(json ?? '[]'); } };
  let touched = 0;
  for (const n of table(d, t.nodes).findAll('1=1')) if (versionIds.has(n.graph_version_id)) {
    const owned = ownedSkillNames(n.owned_skills_json), skills = sanitizeNodeList(n.skills_json);
    if (!owned.includes(name) && !skills.includes(name)) continue;
    table(d, t.nodes).patch(n.id, { owned_skills_json: drop(n.owned_skills_json), skills_json: nodeListJson(skills.filter((s) => s !== name)) });
    touched++;
  }
  return touched;
}

export function exportWorkflowDomain(db: SqlDb, scope: Scope, graphId: string) {
  const g = getGraphRow(db, scope, graphId);
  const versions = table(db, SCOPE_TABLES[scope].versions);
  const v = mustGet(versions.findOne("graph_id=? AND status='published' ORDER BY version DESC LIMIT 1", g.id) || versions.findOne('graph_id=? ORDER BY version DESC LIMIT 1', g.id), 'version/not-found', scope === 'global' ? 'No shared workflow version.' : 'No workflow version.', 400);
  const snap = readVersionExportData(db, scope, v);
  return {
    format: 'piline.workflow', formatVersion: 1, exportedAt: new Date().toISOString(), graph: { key: g.key, name: g.name, description: g.description },
    version: { number: snap.number, defaultL1Agent: snap.defaultL1Agent }, defaultL1Agent: snap.defaultL1Agent,
    nodes: snap.nodes, edges: snap.edges, assignments: snap.assignments, agents: snap.agents, sessions: snap.sessions || [], ...(scope === 'global' ? { sourceScope: 'global' } : {}),
  };
}

export function importWorkflowDomain(db: SqlDb, scope: Scope, workspaceId: string | null, rawInput: Row) {
  const t = SCOPE_TABLES[scope], data = rawInput?.workflow || rawInput;
  assertCond(data?.format === 'piline.workflow' && data.formatVersion === 1, 'import/format', 'Unsupported workflow file.');
  assertCond(Array.isArray(data.nodes) && Array.isArray(data.edges), 'import/nodes', 'Workflow has no nodes/edges.');
  assertCond(data.nodes.some((n: Row) => n.nodeRole === 'start') && data.nodes.some((n: Row) => n.nodeRole === 'end'), 'import/endpoints', 'Workflow needs exactly one Start and one End.');
  const importedKeys = new Set<string>();
  for (const n of data.nodes) { assertCond(n.key && KEY_RE.test(String(n.key)) && !importedKeys.has(n.key), 'import/key', 'Imported node keys must be unique safe 1-64 characters.'); importedKeys.add(n.key); }
  for (const e of data.edges) assertCond(importedKeys.has(e.fromKey) && importedKeys.has(e.toKey), 'import/edge', 'Imported edge endpoints are missing.');
  const existingKeys = new Set(table(db, SCOPE_TABLES[scope].graphs).findAll(t.hasWorkspaceId ? 'workspace_id=?' : '1=1', ...(t.hasWorkspaceId ? [workspaceId] : [])).map((x: SqlRow) => x.key));
  let key = String(data.graph?.key || 'imported').replace(/[^A-Za-z0-9_-]/g, '-') || 'imported';
  if (existingKeys.has(key)) { let i = 2; while (existingKeys.has(`${key}-${i}`)) i++; key = `${key}-${i}`; }
  const graphId = randomUUID(), versionId = randomUUID();
  withImmediateTx(db, tx => {
    const byName = new Map<string, any>(table(tx, SCOPE_TABLES[scope].agents).findAll('deleted_at IS NULL').map((a: SqlRow) => [a.name, a]));
    const human = [...byName.values()].find(a => a.kind === 'human');
    const ensureAgent = (snap: Row, fallbackKind?: string) => {
      if (!snap) return null;
      if (snap.name && byName.has(snap.name)) return byName.get(snap.name);
      if (fallbackKind === 'human' && human) return human;
      const id = scope === 'workspace' ? `import-${randomUUID()}` : randomUUID(), kind = snap.kind === 'human' || fallbackKind === 'human' ? 'human' : 'agent';
      /* v0.3.0 v20：全局库不允许出现真人——global 导入时 human 节点不建 Agent 行，
         靠 assignee_kind='human' + agent_snapshot_json 表达，复制到工作区时再映射。 */
      if (scope === 'global' && kind === 'human') return null;
      const name = snap.name || `${scope === 'global' ? 'shared-' : ''}agent-${id.slice(-6)}`;
      insertRow(tx, t.agents, { id, ...(t.hasWorkspaceId ? { workspace_id: workspaceId } : {}), kind, name, display_name: snap.displayName || name, avatar_color: snap.avatarColor || '#64748b', avatar_seed: snap.avatarSeed || name, base_prompt: snap.basePrompt || '', owned_skills_json: JSON.stringify(parseOwnedSkills(snap.ownedSkills)) });
      const created = table(tx, SCOPE_TABLES[scope].agents).byId(id);
      return (byName.set(name, created), created);
    };
    const defaultAgent = ensureAgent(data.agents?.find((a: Row) => a.name === data.defaultL1Agent), 'agent') || [...byName.values()].find(a => a.kind === 'agent');
    assertCond(defaultAgent, 'import/l1', scope === 'global' ? '导入失败：文件里没有可用的负责人 Agent。请先新建一个共享 Agent，再重新导入。' : '导入失败：文件里没有可用的负责人 Agent，本工作区也没有机器 Agent。请先新建一个 Agent，再重新导入。');
    insertRow(tx, t.graphs, { id: graphId, ...(t.hasWorkspaceId ? { workspace_id: workspaceId } : {}), key, name: data.graph?.name || (scope === 'global' ? '导入的共享工作流' : '导入的工作流'), description: data.graph?.description || '' });
    insertRow(tx, t.versions, { id: versionId, graph_id: graphId, version: 1, status: 'draft', default_l1_agent_id: defaultAgent.id });
    /* v0.4 M4：导入带会话——按 key 归一化，缺 l1 会话自动补；节点 sessionKey 原样保留（存在才收）。 */
    const rawSessions: Row[] = Array.isArray(data.sessions) ? data.sessions : [];
    const sessByKey = new Map<string, any>();
    for (const x of rawSessions) {
      const key = String(x?.key || '').trim();
      if (!key || sessByKey.has(key)) continue;
      const kind = x.kind === 'human' ? 'human' : x.kind === 'agent' ? 'agent' : 'l1_owner';
      let agentId: string | null = null;
      if (kind !== 'l1_owner') {
        const snap = data.agents?.find((ag: Row) => ag.name === x.agentName) || (x.agentName ? { name: x.agentName, kind: kind === 'human' ? 'human' : 'agent' } : null);
        const local = ensureAgent(snap, kind === 'human' ? 'human' : 'agent');
        agentId = local?.id ?? null;
      }
      sessByKey.set(key, { key, name: String(x.name || key), kind, agentId, model: kind === 'human' ? '' : String(x.model ?? '').trim() });
    }
    if (!sessByKey.has('l1')) sessByKey.set('l1', { key: 'l1', name: '任务负责人', kind: 'l1_owner', agentId: null, model: '' });
    const importedSessions = [...sessByKey.values()];
    writeVersionContents(tx, scope, versionId, {
      nodes: data.nodes.map((n: Row, i: number) => toDbNodeRow(n, i)), edges: data.edges.map(toDbEdgeRow),
      assignments: (data.assignments || []).map((a: Row) => {
        const agent = a.assigneeKind === 'l1_owner' ? null : ensureAgent(data.agents?.find((x: Row) => x.name === a.agentName) || (a.agentName ? { name: a.agentName, kind: a.nodeKind } : null), a.nodeKind);
        return { node_key: a.nodeKey, node_kind: a.nodeKind, assignee_kind: a.assigneeKind, agent_id: agent?.id || null, session_key: a.sessionKey && sessByKey.has(a.sessionKey) ? a.sessionKey : null, agent_snapshot_json: scope === 'workspace' && agent ? JSON.stringify({ name: agent.name, avatarSeed: agent.avatar_seed }) : scope === 'global' && a.assigneeKind === 'human' ? JSON.stringify({ name: a.agentName || '' }) : '{}' };
      }),
      sessions: importedSessions,
    });
    if (scope === 'global') syncGlobalSkillPackages(tx);
  });
  return { graphId, versionId, key };
}

export function instantiateGlobalAgentInTx(tx: SqlDb, globalDb: SqlDb, workspaceId: string, globalAgentId: string) {
  const a = mustGet(table(globalDb, 'global_agents').findOne('id=? AND deleted_at IS NULL', globalAgentId), 'agent/not-found', `共享 Agent 不存在：${globalAgentId}`);
  assertCond(a.kind !== 'human', 'agent/human-template', `真人「${a.display_name || a.name}」不是模板，工作区里直接指派即可，不需要复制。`);
  const ownedNames = ownedSkillNames(a.owned_skills_json), now = Date.now();
  const gSkillKeys = table(globalDb, 'global_agent_skills').findAll('agent_id=?', a.id).map((r: SqlRow) => r.skill_key);
  const existing = table(tx, 'agents').findOne('workspace_id=? AND name=? AND deleted_at IS NULL', workspaceId, a.name);
  let targetId: string, reused = false;
  if (existing && existing.kind === a.kind) {
    reused = true; targetId = existing.id;
    table(tx, 'agents').patch(existing.id, { owned_skills_json: JSON.stringify([...new Set([...ownedSkillNames(existing.owned_skills_json), ...ownedNames])].map(name => ({ name }))), origin_template_id: existing.origin_template_id ?? globalAgentId, origin_synced_at: now, updated_at: now });
  } else {
    let name = a.name, n = 2;
    while (table(tx, 'agents').exists('workspace_id=? AND name=? AND deleted_at IS NULL', workspaceId, name)) name = `${a.name}_copy${n++}`;
    targetId = randomUUID();
    insertRow(tx, 'agents', { id: targetId, workspace_id: workspaceId, kind: a.kind, name, display_name: a.display_name || name, avatar_color: a.avatar_color || '#64748b', avatar_seed: a.avatar_seed || name, base_prompt: a.base_prompt || '', owned_skills_json: JSON.stringify(ownedNames.map(on => ({ name: on }))), origin_template_id: globalAgentId, origin_synced_at: now });
  }
  for (const sk of new Set([...gSkillKeys, ...ownedNames])) insertRow(tx, 'agent_skills', { id: randomUUID(), agent_id: targetId, skill_key: sk }, true);
  return { agent: table(tx, 'agents').byId(targetId), reused };
}

function writeTemplateSkillsToProject(workspacePath: string, skills: OwnedSkill[]) {
  const target = findProjectRoot(workspacePath), written = writeOwnedSkills(target.root, skills);
  return { skills: written.written, skipped: written.skipped, warnings: [] };
}

export async function instantiateWorkflowDomain(hostCtx: Row, wctx: WorkspaceContext, rawGraphId: string) {
  const globalId = globalBareId(rawGraphId, 'shared:graph:');
  const g = mustGet(table(wctx.globalDb, 'global_graphs').findOne('id=? AND archived_at IS NULL', globalId), 'graph/not-found', '共享工作流不存在。');
  const gdb = wctx.globalDb;
  const v = mustGet(table(gdb, 'global_graph_versions').findOne("graph_id=? AND status='published' ORDER BY version DESC LIMIT 1", globalId), 'graph/unpublished', '共享工作流还没有已发布版本，不能复制。', 409);
  const gNodes = table(gdb, 'global_graph_nodes').findAll('graph_version_id=? ORDER BY sort_order, id', v.id);
  const gAssigns = table(gdb, 'global_node_assignments').findAll('graph_version_id=?', v.id);
  const gEdges = table(gdb, 'global_graph_edges').findAll('graph_version_id=?', v.id);
  const agentIds = [...new Set([v.default_l1_agent_id, ...gAssigns.filter((a: Row) => a.assignee_kind !== 'l1_owner' && a.agent_id).map((a: Row) => a.agent_id)].filter(Boolean))];
  const owners = [...gNodes.map((n: Row) => ({ label: `节点 ${n.key}`, raw: n.owned_skills_json })), ...agentIds.map(aid => table(gdb, 'global_agents').findOne('id=? AND deleted_at IS NULL', aid)).filter(Boolean).map((ag: Row) => ({ label: `Agent ${ag.name}`, raw: ag.owned_skills_json }))];
  const validated: Array<{ label: string; skills: OwnedSkill[] }> = [], mergedSkills = new Map<string, OwnedSkill>();
  for (const o of owners) {
    const skills = (await validateOwnedSkillListAsync(hostCtx, o.raw, o.label, false, wctx.workspace.path)) as OwnedSkill[];
    if (skills.length) { validated.push({ label: o.label, skills }); for (const s of skills) if (!mergedSkills.has(s.name)) mergedSkills.set(s.name, s); }
  }
  const conflicts = ownedSkillsConflictErrors(validated);
  assertCond(!conflicts.length, 'skills/conflict', conflicts.join('；'));
  const copied = new Map<string, any>(), humans: Array<{ name: string; agentId: string | null }> = [];
  const localGraphId = randomUUID(), localVersionId = randomUUID(), now = Date.now(), graphName = `${g.name}（工作区副本）`;
  withImmediateTx(wctx.db, tx => {
    const agentFor = (gid: string) => { const r = instantiateGlobalAgentInTx(tx, wctx.globalDb, wctx.workspaceId, gid); if (!copied.has(gid)) copied.set(gid, r); return r.agent; };
    const defaultAgent = agentFor(v.default_l1_agent_id);
    let key = `shared-${g.key}-copy`, n = 2;
    while (table(tx, 'graphs').exists('workspace_id=? AND key=?', wctx.workspaceId, key)) key = `shared-${g.key}-copy-${n++}`;
    insertRow(tx, 'graphs', { id: localGraphId, workspace_id: wctx.workspaceId, key, name: graphName, description: g.description || '', origin_template_id: globalId, origin_template_version: v.version, origin_synced_at: now });
    insertRow(tx, 'graph_versions', { id: localVersionId, graph_id: localGraphId, version: v.version, status: 'draft', default_l1_agent_id: defaultAgent.id });
    const assignMap = new Map<string, any>(gAssigns.map((a: Row) => [a.node_key, a])), assignments: Row[] = [];
    for (const node of gNodes) {
      const a = assignMap.get(node.key), base = { node_key: node.key, node_kind: node.kind };
      if (node.node_role !== 'normal' || !a) continue;
      if (a.assignee_kind === 'l1_owner') { assignments.push({ ...base, assignee_kind: 'l1_owner', agent_id: null, session_key: a.session_key || 'l1', agent_snapshot_json: '{}' }); continue; }
      const ga = a.agent_id ? table(gdb, 'global_agents').findOne('id=? AND deleted_at IS NULL', a.agent_id) : null;
      if (ga?.kind === 'human' || a.assignee_kind === 'human') {
        let gname = ga?.name || ''; if (!gname) try { gname = JSON.parse(a.agent_snapshot_json || '{}').name || ''; } catch (e) { console.warn('[piline] workflow best-effort step failed:', (e as Row)?.message || e); }
        const disp = ga?.display_name || gname, findH = (c: 'id' | 'display_name' | 'name', arg: unknown) => table(tx, 'agents').findOne(`workspace_id=? AND kind='human' AND deleted_at IS NULL AND ${c}=?`, wctx.workspaceId, arg);
        /* v0.3.0 M1：真人 slug 恒为 human——既有 clone/display_name/name 匹配链之外，
           兜底映射到工作区唯一的存活真人（真人必然存在且不可新增/删除）。 */
        const humanFallback = () => table(tx, 'agents').findOne("workspace_id=? AND kind='human' AND deleted_at IS NULL ORDER BY created_at LIMIT 1", wctx.workspaceId);
        const local = mustGet((ga && findH('id', `clone:agent:${ga.id}`)) || (disp && findH('display_name', disp)) || (gname && findH('name', gname)) || humanFallback(), 'agent/human-missing', `工作区里没有真人「${disp || gname}」，请先在 Agent 页新建该真人，再复制工作流。`, 400);
        humans.push({ name: local.name, agentId: local.id });
        assignments.push({ ...base, assignee_kind: 'human', agent_id: local.id, session_key: a.session_key || 'human', agent_snapshot_json: JSON.stringify({ name: local.name }) });
      } else {
        const la = agentFor(a.agent_id);
        assignments.push({ ...base, assignee_kind: la?.kind === 'human' ? 'human' : 'agent', agent_id: la?.id || null, session_key: a.session_key || null, agent_snapshot_json: JSON.stringify(la ? { name: la.name } : {}) });
      }
    }
    /* v0.4 M4：模板复制带会话——key 原样保留（版本内稳定标识），Agent 映射到本地副本，
       human 会话映射到工作区唯一真人，l1_owner 会话映射到复制后的 L1 Agent。 */
    const gSessions = table(gdb, 'global_graph_sessions').findAll('graph_version_id=? ORDER BY created_at, key', v.id);
    const localSessions = gSessions.map((s: Row) => {
      if (s.kind === 'l1_owner') return { key: s.key, name: s.name, kind: 'l1_owner', agentId: null, model: s.model || '' };
      if (s.kind === 'human') {
        const h = table(tx, 'agents').findOne("workspace_id=? AND kind='human' AND deleted_at IS NULL ORDER BY created_at LIMIT 1", wctx.workspaceId);
        return { key: s.key, name: s.name || h?.display_name || h?.name || '真人', kind: 'human', agentId: h?.id || null, model: '' };
      }
      const local = s.agent_id ? agentFor(s.agent_id) : null;
      return { key: s.key, name: s.name, kind: 'agent', agentId: local?.id || null, model: s.model || '' };
    });
    writeVersionContents(tx, 'workspace', localVersionId, {
      nodes: gNodes.map((node: Row, i: number) => toDbNodeRow(node, node.sort_order ?? i, { skills_json: nodeListJson(mergeSkills(nodeSkills(node), ownedSkillNames(node.owned_skills_json))), owned_skills_json: JSON.stringify(ownedSkillNames(node.owned_skills_json).map(name => ({ name }))) })),
      assignments, edges: gEdges.map(toDbEdgeRow), sessions: localSessions,
    });
  });
  return { graphId: localGraphId, versionId: localVersionId, graphName, humans, agents: [...copied.entries()].map(([templateId, r]) => ({ templateId, agentId: r.agent.id, reused: r.reused, name: r.agent.display_name || r.agent.name })), ...writeTemplateSkillsToProject(wctx.workspace.path, [...mergedSkills.values()]) };
}

export async function instantiateAgentDomain(hostCtx: Row, wctx: WorkspaceContext, rawAgentId: string) {
  const globalId = globalBareId(rawAgentId, 'shared:agent:');
  const agent = mustGet(table(wctx.globalDb, 'global_agents').findOne('id=? AND deleted_at IS NULL', globalId), 'agent/not-found', '共享 Agent 不存在。');
  const validated = await validateOwnedSkillListAsync(hostCtx, agent.owned_skills_json, `Agent ${agent.name}`, false, wctx.workspace.path);
  const result = withImmediateTx(wctx.db, tx => instantiateGlobalAgentInTx(tx, wctx.globalDb, wctx.workspaceId, globalId)), agentName = result.agent.display_name || result.agent.name;
  return { agentId: result.agent.id, agentName, agents: [{ templateId: globalId, agentId: result.agent.id, reused: result.reused, name: agentName }], ...writeTemplateSkillsToProject(wctx.workspace.path, validated) };
}

export function applyBuiltinPresetsDomain(globalDb: SqlDb, presetsDir: string) {
  if (getSetting(globalDb, 'global_settings', BUILTIN_PRESETS_KEY)) return null;
  const outcome = { applied: [] as string[], skipped: [] as string[], at: new Date().toISOString() };
  for (const file of (existsSync(presetsDir) ? readdirSync(presetsDir) : []).filter((f: string) => f.endsWith('.json')).sort()) {
    try {
      const workflow = JSON.parse(readFileSync(`${presetsDir}/${file}`, 'utf8')), name = String(workflow.graph?.name || '');
      if (!name) throw new Error('preset has no workflow name');
      if (table(globalDb, 'global_graphs').exists('name=? AND archived_at IS NULL', name)) { outcome.skipped.push(file); continue; }
      commitPublishVersion(globalDb, 'global', importWorkflowDomain(globalDb, 'global', null, { workflow }).versionId);
      outcome.applied.push(file);
    } catch (e) { outcome.skipped.push(file); console.warn(`[piline] built-in preset ${file} not imported: ${(e as Row)?.message || e}`); }
  }
  setSetting(globalDb, 'global_settings', BUILTIN_PRESETS_KEY, JSON.stringify(outcome));
  return outcome;
}

export function bootstrapGlobalDb(globalDb: SqlDb, instanceId: string, presetsDir: string) {
  const meta = table(globalDb, 'global_meta').byId(1);
  if (meta && String(meta.instance_id || '').startsWith('/')) table(globalDb, 'global_meta').patch(1, { instance_id: instanceId });
  if (meta && meta.plugin_version !== __PLUGIN_VERSION__) table(globalDb, 'global_meta').patch(1, { plugin_version: __PLUGIN_VERSION__ });
  return applyBuiltinPresetsDomain(globalDb, presetsDir);
}

export function openWorkspaceDomain(storeManager: Row, ws: Row) {
  const store = storeManager.openWorkspace(ws, { ...WORKSPACE_DB_OPTS, onOpened: (s: Row) => { reconcileTasks(s.db); s.configDiag = { dir: resolveConfigDirs(ws.path).dir, agentFiles: 0, workflowFiles: 0, errors: [], lastExportAt: null, lastImportAt: null, bootstrappedAt: null }; } });
  try { bootstrapConfigImportDomain(storeManager.contextFor(store, null)); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  /* v0.3.0 M1.5：本次升级跨过 019（真人 slug 改名）的工作区，首次打开自动重建一次配置镜像；
     幂等（只跑一次），失败只记日志不阻断打开，pending 标记保留待下次重试。 */
  try { rebuildConfigMirrorDomain(storeManager.contextFor(store, null)); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  return store;
}

function importConfigAgent(wctx: WorkspaceContext, data: Row, overwrite = false) {
  assertCond(data?.format === AGENT_FILE_FORMAT && data.formatVersion === 1, 'config/format', 'Unsupported agent config file.');
  const a = data.agent || {}, name = String(a.name || '').trim();
  assertCond(name, 'config/agent-name', 'Agent config file has no name.');
  const fields = {
    name, displayName: a.displayName || name, kind: a.kind === 'human' ? 'human' : 'agent',
    avatarColor: a.avatarColor || undefined, avatarSeed: a.avatarSeed || undefined, basePrompt: a.basePrompt || '',
    skills: (Array.isArray(a.skills) ? a.skills : []).map((s: Row) => (typeof s === 'string' ? s : s?.skillKey)).filter(Boolean),
    ownedSkills: Array.isArray(a.ownedSkills) ? a.ownedSkills : [],
  };
  const existing = table(wctx.db, 'agents').findOne('name=? AND deleted_at IS NULL', name);
  if (existing && !overwrite) return { name, skipped: true };
  if (existing) { saveAgentDomain(wctx.db, 'workspace', { agentId: existing.id, ...fields }); return { name, updated: true }; }
  createAgentDomain(wctx.db, 'workspace', wctx.workspaceId, fields);
  return { name, created: true };
}

function importConfigWorkflowFile(wctx: WorkspaceContext, data: Row, overwrite = false) {
  assertCond(data?.format === WORKFLOW_FILE_FORMAT && data.formatVersion === 1, 'config/format', 'Unsupported workflow config file.');
  const key = String(data.graph?.key || '').trim();
  assertCond(key, 'config/graph-key', 'Workflow config file has no key.');
  const existing = table(wctx.db, 'graphs').findOne('workspace_id=? AND key=?', wctx.workspaceId, key);
  if (existing && !overwrite) return { key, skipped: true };
  for (const snap of [...(data.agents || []), ...(data.draft?.agents || [])]) importConfigAgent(wctx, { format: AGENT_FILE_FORMAT, formatVersion: 1, agent: snap }, overwrite);
  const graphId = existing ? existing.id : importWorkflowDomain(wctx.db, 'workspace', wctx.workspaceId, { workflow: data }).graphId;
  const latest = () => table(wctx.db, 'graph_versions').findOne('graph_id=? ORDER BY version DESC LIMIT 1', graphId);
  const ensureDraftAndSave = (snap: Row, extra: Row = {}) => {
    if (latest().status !== 'draft') newDraftDomain(wctx.db, 'workspace', graphId);
    const byName = new Map<string, string>(table(wctx.db, 'agents').findAll('deleted_at IS NULL').map((a: Row) => [a.name, a.id] as [string, string])), amap = new Map<string, any>((snap.assignments || []).map((a: Row) => [a.nodeKey, a]));
    const nodes = (snap.nodes || []).map((n: Row) => { const a = amap.get(n.key), ak = a?.assigneeKind || (n.kind === 'human' ? 'human' : 'agent'); return { ...n, assigneeKind: ak, agentId: a && ak !== 'l1_owner' && a.agentName ? byName.get(a.agentName) : undefined }; });
    /* v0.4 M4：镜像里的会话 agentName 映射回本地 agent_id。 */
    const sessions = (snap.sessions || []).map((x: Row) => x.kind === 'l1_owner' ? { ...x, agentId: null } : { ...x, agentId: x.agentName ? (byName.get(x.agentName) || null) : null });
    saveGraphDomain(wctx.db, 'workspace', { versionId: latest().id, nodes, edges: snap.edges || [], defaultL1AgentId: snap.defaultL1Agent ? byName.get(snap.defaultL1Agent) : undefined, sessions, ...extra });
  };
  if (existing) ensureDraftAndSave(data, { name: data.graph.name, description: data.graph.description });
  if (data.status === 'published') commitPublishVersion(wctx.db, 'workspace', latest().id);
  if (data.draft) ensureDraftAndSave(data.draft);
  return { key, imported: true };
}

function runConfigBatch(wctx: WorkspaceContext, overwrite: boolean, onErr: (kind: string, file: string, e: unknown) => void) {
  const dirs = resolveConfigDirs(wctx.workspace.path), out: Record<string, any[]> = { agents: [], workflows: [] };
  for (const [kind, dir, fn, key] of [['agent', dirs.agents, importConfigAgent, 'agents'], ['workflow', dirs.workflows, importConfigWorkflowFile, 'workflows']] as const) {
    for (const f of listConfigFiles(dir)) { try { out[key].push(fn(wctx, readConfigFile(dir, f), overwrite)); } catch (e) { onErr(kind, f, e); } }
  }
  return out as { agents: Row[]; workflows: Row[] };
}
/* v0.3.0 M1.5：v18→v19 升级会改真人 slug（Boss → human），旧配置镜像文件名会变孤儿。
   迁移在 workspace_settings 里留 pending 标记；本函数在首次打开工作区时消费它：
   用现有 configExportAllDomain 全量重建（写新名 + 剪孤儿），成功后清除标记；
   失败只记日志（configDiag），标记保留，下次打开自动重试。 */

export function rebuildConfigMirrorDomain(wctx: WorkspaceContext) {
  if (getSetting(wctx.db, 'workspace_settings', 'v19_config_mirror_pending') !== '1') return { rebuilt: false };
  try {
    const result = configExportAllDomain(wctx);
    deleteSetting(wctx.db, 'workspace_settings', 'v19_config_mirror_pending');
    return { rebuilt: true, ...result };
  } catch (e) {
    recordConfigError(wctx.store, 'v19.mirror', e);
    return { rebuilt: false, error: String((e as Row)?.message || e).slice(0, 300) };
  }
}

export function bootstrapConfigImportDomain(wctx: WorkspaceContext) {
  if (table(wctx.db, 'agents').exists("kind='agent' AND deleted_at IS NULL AND id NOT LIKE 'clone:%'") || table(wctx.db, 'graphs').exists("archived_at IS NULL AND id NOT LIKE 'clone:%'")) return { bootstrapped: false, reason: 'library-not-empty' };
  const dirs = resolveConfigDirs(wctx.workspace.path);
  if (!listConfigFiles(dirs.agents).length && !listConfigFiles(dirs.workflows).length) return { bootstrapped: false, reason: 'no-config-files' };
  const summary = runConfigBatch(wctx, false, (kind, _f, e) => recordConfigError(wctx.store, `bootstrap.${kind}`, e));
  if (wctx.store?.configDiag) wctx.store.configDiag.bootstrappedAt = new Date().toISOString();
  return { bootstrapped: true, ...summary };
}

export function configImportAllDomain(wctx: WorkspaceContext, p: Row = {}) {
  const overwrite = p?.overwrite === true, errors: Row[] = [];
  const summary = runConfigBatch(wctx, overwrite, (kind, file, e) => errors.push({ file: `${kind}s/${file}`, message: String((e as Row)?.message || e).slice(0, 300) }));
  if (wctx.store?.configDiag) wctx.store.configDiag.lastImportAt = new Date().toISOString();
  return { overwrite, ...summary, errors };
}
