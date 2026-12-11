// Parameterized repository over the 7 symmetric design tables shared by
// Global (global_*) and Workspace schemas.

import { randomUUID } from 'node:crypto';
import { PilineError } from '../core/errors.js';
import { insertRow } from '../core/db.js';
import { syncGlobalSkillPackages } from '../core/migrator.js';
import { compactOwnedSkills, ownedSkillNames, parseOwnedSkills } from '../../shared/owned-skills.js';
import { nodeExportView, nodeListJson, nodeView } from '../../shared/wf-validate.js';

export type Scope = 'global' | 'workspace';

export interface ScopeTables {
  scope: Scope;
  agents: string;
  agentSkills: string;
  graphs: string;
  versions: string;
  nodes: string;
  edges: string;
  assignments: string;
  hasWorkspaceId: boolean;
}

export const SCOPE_TABLES: Record<Scope, ScopeTables> = {
  global: {
    scope: 'global', agents: 'global_agents', agentSkills: 'global_agent_skills',
    graphs: 'global_graphs', versions: 'global_graph_versions', nodes: 'global_graph_nodes',
    edges: 'global_graph_edges', assignments: 'global_node_assignments', hasWorkspaceId: false,
  },
  workspace: {
    scope: 'workspace', agents: 'agents', agentSkills: 'agent_skills',
    graphs: 'graphs', versions: 'graph_versions', nodes: 'graph_nodes',
    edges: 'graph_edges', assignments: 'node_assignments', hasWorkspaceId: true,
  },
};

export const iso = (ms: any) => (ms ? new Date(Number(ms)).toISOString() : null);

export function groupBy<T>(rows: any[], keyOf: (r: any) => string | null | undefined, mapFn: (r: any) => T = r => r): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const k = keyOf(r);
    if (!k) continue;
    let list = map.get(k);
    if (!list) { list = []; map.set(k, list); }
    list.push(mapFn(r));
  }
  return map;
}

export function sanitizeModels(input: any): string[] {
  const list = Array.isArray(input) ? input : (input == null || input === '' ? [] : [input]);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const v = String(raw || '').trim();
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v.slice(0, 120));
    if (out.length >= 12) break;
  }
  return out;
}

export function agentModels(row: any): string[] {
  let models: string[] = [];
  try {
    const v = JSON.parse(String(row?.models_json ?? row?.modelsJson ?? '[]'));
    if (Array.isArray(v)) models = v.map(x => String(x || '').trim()).filter(Boolean);
  } catch {}
  if (!models.length && row?.model) models.push(String(row.model));
  return models;
}

export function toDbNodeRow(n: any, sortOrder: number, overrides: Record<string, any> = {}) {
  const role = n.nodeRole ?? n.node_role ?? 'normal';
  const kind = role === 'normal' ? (n.kind || 'agent') : 'marker';
  return {
    key: n.key, name: n.name || n.key, kind, node_role: role,
    layout_x: Number(n.x ?? n.layout_x) || 0, layout_y: Number(n.y ?? n.layout_y) || 0,
    prompt: n.prompt || '', outcome: n.outcome || null, config_json: n.configJson ?? n.config_json ?? '{}',
    skills_json: nodeListJson(n.skills ?? n.skills_json), models_json: nodeListJson(n.models ?? n.models_json),
    owned_skills_json: n.owned_skills_json ?? JSON.stringify(parseOwnedSkills(n.ownedSkills)),
    sort_order: sortOrder,
    ...overrides,
  };
}

export const toDbEdgeRow = (e: any) => ({
  from_key: e.fromKey ?? e.from_key, to_key: e.toKey ?? e.to_key, kind: e.kind || 'flow',
  guard_json: e.guardJson ?? e.guard_json ?? null,
  max_iterations: e.maxIterations ?? e.max_iterations ?? null,
  label: e.label || '',
});

export function globalStateView(db: any, ctx: any, paths: { globalDbPath: (c: any) => string; profileDir: (c: any) => string; workspaceDbPath: (w: string) => string }) {
  return {
    global: {
      meta: db.prepare('SELECT schema_version schemaVersion,instance_id instanceId,plugin_version pluginVersion,created_at createdAt,updated_at updatedAt FROM global_meta WHERE id=1').get(),
      settings: db.prepare('SELECT key,value,updated_at updatedAt FROM global_settings ORDER BY key').all(),
      dbPath: paths.globalDbPath(ctx), profileDir: paths.profileDir(ctx),
    },
    workspaces: (ctx.workspaceRegistry?.list?.() || []).map((w: any) => ({
      id: w.id, title: w.title, path: w.path, sessions: w.sessionIds?.length || 0, dbPath: paths.workspaceDbPath(w.path),
    })),
    serverTime: iso(Date.now()),
  };
}

export function listDesignAgents(db: any, scope: Scope): any[] {
  const t = SCOPE_TABLES[scope];
  const where = scope === 'workspace' ? "deleted_at IS NULL AND id NOT LIKE 'clone:%'" : 'deleted_at IS NULL';
  const rows = db.prepare(`SELECT id,name,display_name,role,kind,avatar_color,avatar_seed,base_prompt,model,models_json modelsJson,owned_skills_json ownedSkillsJson,created_at createdAt FROM ${t.agents} WHERE ${where} ORDER BY created_at DESC, name`).all();
  const skillsByAgent = groupBy<string>(db.prepare(`SELECT agent_id, skill_key FROM ${t.agentSkills} ORDER BY skill_key`).all(), r => r.agent_id, r => r.skill_key);
  return rows.map((a: any) => {
    const models = agentModels(a);
    return {
      id: a.id, name: a.name, displayName: a.display_name, role: a.role, kind: a.kind,
      avatarColor: a.avatar_color, avatarSeed: a.avatar_seed, basePrompt: a.base_prompt,
      model: models[0] || a.model, models, createdAt: iso(a.createdAt),
      ownedSkills: parseOwnedSkills(a.ownedSkillsJson), skills: skillsByAgent.get(a.id) || [],
      ...(scope === 'global' ? { scope: 'global', shared: true } : {}),
    };
  });
}

export function listDesignGraphs(db: any, scope: Scope, publishedOnly = false): any[] {
  const t = SCOPE_TABLES[scope];
  const gWhere = scope === 'workspace' ? "g.archived_at IS NULL AND g.id NOT LIKE 'clone:%'" : 'g.archived_at IS NULL';
  const vWhere = publishedOnly ? "AND status='published'" : '';
  const rows = db.prepare(
    `SELECT g.id,g.key,g.name,g.description,g.updated_at updatedAt,
       gv.id versionId,gv.version,gv.status versionStatus,gv.draft_revision draftRevision,gv.default_l1_agent_id defaultL1AgentId,ag.display_name defaultL1Name
     FROM ${t.graphs} g LEFT JOIN ${t.versions} gv ON gv.id=(SELECT id FROM ${t.versions} WHERE graph_id=g.id ${vWhere} ORDER BY version DESC LIMIT 1)
     LEFT JOIN ${t.agents} ag ON ag.id=gv.default_l1_agent_id WHERE ${gWhere} ORDER BY g.created_at, g.key`,
  ).all();
  const vids = rows.map((g: any) => g.versionId).filter(Boolean);
  let nodesByVer = new Map<string, any[]>();
  let edgesByVer = new Map<string, any[]>();
  if (vids.length) {
    const ph = vids.map(() => '?').join(',');
    nodesByVer = groupBy(
      db.prepare(`SELECT n.id,n.graph_version_id versionId,n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,n.prompt,n.outcome,n.config_json configJson,n.skills_json skillsJson,n.models_json modelsJson,n.owned_skills_json ownedSkillsJson,a.assignee_kind assigneeKind,a.agent_id agentId,ag.display_name agentName FROM ${t.nodes} n LEFT JOIN ${t.assignments} a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key LEFT JOIN ${t.agents} ag ON ag.id=a.agent_id WHERE n.graph_version_id IN (${ph}) ORDER BY n.sort_order, n.id`).all(...vids),
      r => r.versionId,
      ({ versionId: _v, ...rest }) => nodeView(rest),
    );
    edgesByVer = groupBy(
      db.prepare(`SELECT id,graph_version_id versionId,from_key fromKey,to_key toKey,kind,label,guard_json guardJson,max_iterations maxIterations FROM ${t.edges} WHERE graph_version_id IN (${ph}) ORDER BY created_at`).all(...vids),
      r => r.versionId,
      ({ versionId: _v, ...rest }) => rest,
    );
  }
  return rows.filter((g: any) => !publishedOnly || g.versionId).map((g: any) => ({
    ...g, updatedAt: iso(g.updatedAt),
    nodes: g.versionId ? (nodesByVer.get(g.versionId) || []) : [],
    edges: g.versionId ? (edgesByVer.get(g.versionId) || []) : [],
    ...(scope === 'global' ? { scope: 'global', shared: true, taskCount: null } : {}),
  }));
}

export function loadGraphDefinition(db: any, scope: Scope, version: any, reservedSkillNames: string[] = []) {
  const t = SCOPE_TABLES[scope];
  const nodes = db.prepare(`SELECT n.key,n.name,n.kind,n.node_role nodeRole,n.prompt,n.skills_json skillsJson,n.models_json modelsJson,n.owned_skills_json ownedSkillsJson,a.assignee_kind assigneeKind,a.agent_id agentId,ag.kind agentKind,ag.display_name agentName,ag.owned_skills_json agentOwnedSkillsJson FROM ${t.nodes} n LEFT JOIN ${t.assignments} a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key LEFT JOIN ${t.agents} ag ON ag.id=a.agent_id WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`).all(version.id);
  const edges = db.prepare(`SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations FROM ${t.edges} WHERE graph_version_id=?`).all(version.id);
  const l1 = db.prepare(`SELECT kind,name,owned_skills_json ownedSkillsJson FROM ${t.agents} WHERE id=?`).get(version.default_l1_agent_id);
  return {
    nodes, edges, defaultL1Kind: l1?.kind || null, defaultL1AgentId: version.default_l1_agent_id,
    defaultL1Name: l1?.name || '', defaultL1OwnedSkillsJson: l1?.ownedSkillsJson,
    reservedSkillNames, ownedSkillsRefs: scope === 'workspace',
  };
}

export function replaceAgentSkills(tx: any, scope: Scope, agentId: string, keys: Iterable<string>) {
  const t = SCOPE_TABLES[scope];
  tx.prepare(`DELETE FROM ${t.agentSkills} WHERE agent_id=?`).run(agentId);
  for (const key of new Set([...keys].map(k => String(k || '').trim()).filter(Boolean))) {
    insertRow(tx, t.agentSkills, { id: randomUUID(), agent_id: agentId, skill_key: key });
  }
}

export function countAgentReferences(db: any, scope: Scope, agentId: string): number {
  const queries = scope === 'global'
    ? ['SELECT count(*) FROM global_graph_versions WHERE default_l1_agent_id=?', 'SELECT count(*) FROM global_node_assignments WHERE agent_id=?']
    : ['SELECT count(*) FROM graph_versions WHERE default_l1_agent_id=?', 'SELECT count(*) FROM tasks WHERE l1_agent_id=?', 'SELECT count(*) FROM node_assignments WHERE agent_id=?', 'SELECT count(*) FROM nodes WHERE assignee_agent_id=?', 'SELECT count(*) FROM agent_instances WHERE agent_id=?'];
  return db.prepare(`SELECT (${queries.join(')+(')}) n`).get(...queries.map(() => agentId)).n;
}

export function writeVersionContents(tx: any, scope: Scope, versionId: string, { nodes, assignments, edges }: { nodes: any[]; assignments: any[]; edges: any[] }) {
  const t = SCOPE_TABLES[scope];
  for (const n of nodes) insertRow(tx, t.nodes, { id: randomUUID(), graph_version_id: versionId, ...n });
  for (const a of assignments) insertRow(tx, t.assignments, { id: randomUUID(), graph_version_id: versionId, ...a });
  for (const e of edges) insertRow(tx, t.edges, { id: randomUUID(), graph_version_id: versionId, ...e });
}

export function cloneVersionAsDraft(tx: any, scope: Scope, graphId: string, current: any): string {
  const t = SCOPE_TABLES[scope];
  const id = randomUUID();
  insertRow(tx, t.versions, { id, graph_id: graphId, version: current.version + 1, status: 'draft', based_on_version_id: current.id, default_l1_agent_id: current.default_l1_agent_id });
  writeVersionContents(tx, scope, id, {
    nodes: tx.prepare(`SELECT * FROM ${t.nodes} WHERE graph_version_id=? ORDER BY sort_order, id`).all(current.id).map((n: any, i: number) => toDbNodeRow(n, n.sort_order ?? i, { owned_skills_json: n.owned_skills_json || '[]' })),
    assignments: tx.prepare(`SELECT node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json FROM ${t.assignments} WHERE graph_version_id=?`).all(current.id),
    edges: tx.prepare(`SELECT * FROM ${t.edges} WHERE graph_version_id=?`).all(current.id).map(toDbEdgeRow),
  });
  return id;
}

export function saveDraftDiff(tx: any, scope: Scope, version: any, { nodes, edges, name, description, defaultL1AgentId, expectedDraftRevision, ownedByKey, resolveAssignment }: any): number {
  const t = SCOPE_TABLES[scope];
  const curRev = Number(version.draft_revision || 1);
  if (expectedDraftRevision !== undefined && Number(expectedDraftRevision) !== curRev) {
    throw new PilineError('graph/conflict', `草稿版本冲突：当前 draftRevision=${curRev}，提交的 expectedDraftRevision=${expectedDraftRevision}。`, 409);
  }
  const existing = new Map<string, any>(tx.prepare(`SELECT id, key, owned_skills_json FROM ${t.nodes} WHERE graph_version_id=?`).all(version.id).map((r: any) => [r.key, r]));
  const nextKeys = new Set(nodes.map((n: any) => n.key));
  tx.prepare(`DELETE FROM ${t.edges} WHERE graph_version_id=?`).run(version.id);
  tx.prepare(`DELETE FROM ${t.assignments} WHERE graph_version_id=?`).run(version.id);
  for (const [key, row] of existing) if (!nextKeys.has(key)) tx.prepare(`DELETE FROM ${t.nodes} WHERE id=?`).run(row.id);

  const now = Date.now();
  const updNode = tx.prepare(`UPDATE ${t.nodes} SET name=?,kind=?,node_role=?,layout_x=?,layout_y=?,prompt=?,outcome=?,config_json=?,skills_json=?,models_json=?,owned_skills_json=?,sort_order=?,updated_at=? WHERE id=?`);
  const assignments: any[] = [];
  for (const [i, n] of nodes.entries()) {
    const prev = existing.get(n.key);
    const ownedJson = n.ownedSkills === undefined
      ? (prev?.owned_skills_json || '[]')
      : JSON.stringify(scope === 'workspace' ? compactOwnedSkills(ownedByKey.get(n.key) || []) : (ownedByKey.get(n.key) || []));
    const baseSkills = Array.isArray(n.skills) ? n.skills : [];
    const row = toDbNodeRow(n, i, {
      skills_json: nodeListJson(scope === 'workspace' ? [...new Set([...baseSkills, ...ownedSkillNames(ownedJson)])] : baseSkills),
      owned_skills_json: ownedJson,
    });
    if (prev) {
      updNode.run(row.name, row.kind, row.node_role, row.layout_x, row.layout_y, row.prompt, row.outcome, row.config_json, row.skills_json, row.models_json, row.owned_skills_json, i, now, prev.id);
    } else {
      insertRow(tx, t.nodes, { id: randomUUID(), graph_version_id: version.id, ...row });
    }
    if (row.node_role === 'normal') {
      const r = resolveAssignment(tx, n, row.kind);
      assignments.push({ node_key: n.key, node_kind: row.kind, assignee_kind: r.assigneeKind, agent_id: r.agentId, agent_snapshot_json: r.snapshotJson });
    }
  }
  writeVersionContents(tx, scope, version.id, { nodes: [], assignments, edges: edges.map(toDbEdgeRow) });
  if (name || description !== undefined) {
    tx.prepare(`UPDATE ${t.graphs} SET name=COALESCE(?,name), description=COALESCE(?,description), updated_at=? WHERE id=?`).run(name || null, description ?? null, now, version.graph_id);
  }
  const nextRev = curRev + 1;
  tx.prepare(`UPDATE ${t.versions} SET default_l1_agent_id=COALESCE(?,default_l1_agent_id), draft_revision=?, updated_at=? WHERE id=?`).run(defaultL1AgentId || null, nextRev, now, version.id);
  if (scope === 'global') syncGlobalSkillPackages(tx);
  return nextRev;
}

export function readVersionExportData(db: any, scope: Scope, version: any) {
  const t = SCOPE_TABLES[scope];
  const nodes = db.prepare(`SELECT key,name,kind,node_role nodeRole,layout_x x,layout_y y,prompt,outcome,config_json configJson,skills_json skillsJson,models_json modelsJson,owned_skills_json ownedSkillsJson FROM ${t.nodes} WHERE graph_version_id=? ORDER BY sort_order, id`).all(version.id).map(nodeExportView);
  const edges = db.prepare(`SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM ${t.edges} WHERE graph_version_id=? ORDER BY created_at`).all(version.id);
  const assignments = db.prepare(`SELECT a.node_key nodeKey,a.node_kind nodeKind,a.assignee_kind assigneeKind,a.agent_id agentId,ag.name agentName FROM ${t.assignments} a LEFT JOIN ${t.agents} ag ON ag.id=a.agent_id WHERE a.graph_version_id=?`).all(version.id);
  const defaultL1Name = db.prepare(`SELECT name FROM ${t.agents} WHERE id=?`).get(version.default_l1_agent_id)?.name || '';
  const names = new Set<string>([...assignments.map((a: any) => a.agentName), defaultL1Name].filter(Boolean));
  const agents = [...names]
    .map(name => db.prepare(`SELECT * FROM ${t.agents} WHERE name=? AND deleted_at IS NULL`).get(name))
    .filter(Boolean)
    .map((a: any) => {
      const models = agentModels(a);
      return {
        name: a.name, displayName: a.display_name, role: a.role, kind: a.kind, model: models[0] || a.model, models,
        avatarColor: a.avatar_color, avatarSeed: a.avatar_seed, basePrompt: a.base_prompt,
        skills: db.prepare(`SELECT skill_key skillKey, required FROM ${t.agentSkills} WHERE agent_id=? ORDER BY skill_key`).all(a.id),
        ownedSkills: parseOwnedSkills(a.owned_skills_json),
      };
    });
  return { number: version.version, status: version.status, defaultL1Agent: defaultL1Name, nodes, edges, assignments, agents };
}
