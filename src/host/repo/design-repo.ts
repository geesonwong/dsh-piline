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

/* Global DB meta + settings view surfaced by the settings page. */
export function globalStateView(db: any, ctx: any, paths: { globalDbPath: (ctx: any) => string; profileDir: (ctx: any) => string; workspaceDbPath: (ws: string) => string }) {
  return {
    global: {
      meta: db.prepare('SELECT schema_version schemaVersion,instance_id instanceId,plugin_version pluginVersion,created_at createdAt,updated_at updatedAt FROM global_meta WHERE id=1').get(),
      settings: db.prepare('SELECT key,value,updated_at updatedAt FROM global_settings ORDER BY key').all(),
      dbPath: paths.globalDbPath(ctx), profileDir: paths.profileDir(ctx),
    },
    workspaces: (ctx.workspaceRegistry?.list?.() || []).map((w: any) => ({ id: w.id, title: w.title, path: w.path, sessions: w.sessionIds?.length || 0, dbPath: paths.workspaceDbPath(w.path) })),
    serverTime: iso(Date.now()),
  };
}

export function parseModels(raw: any): string[] {
  try {
    const v = JSON.parse(String(raw || '[]'));
    return Array.isArray(v) ? v.map(x => String(x || '').trim()).filter(Boolean) : [];
  } catch { return []; }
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
  const models = parseModels(row?.models_json ?? row?.modelsJson);
  if (!models.length && row?.model) models.push(String(row.model));
  return models;
}

export function listDesignAgents(db: any, scope: Scope): any[] {
  const t = SCOPE_TABLES[scope];
  const where = scope === 'workspace' ? "deleted_at IS NULL AND id NOT LIKE 'clone:%'" : 'deleted_at IS NULL';
  const rows = db.prepare(
    `SELECT id,name,display_name,role,kind,avatar_color,avatar_seed,base_prompt,model,models_json modelsJson,owned_skills_json ownedSkillsJson,created_at createdAt
     FROM ${t.agents} WHERE ${where} ORDER BY created_at DESC, name`,
  ).all();
  const skillsByAgent = new Map<string, string[]>();
  for (const r of db.prepare(`SELECT agent_id, skill_key FROM ${t.agentSkills} ORDER BY skill_key`).all()) {
    const list = skillsByAgent.get(r.agent_id) || [];
    list.push(r.skill_key);
    skillsByAgent.set(r.agent_id, list);
  }
  return rows.map((a: any) => {
    const models = agentModels(a);
    return {
      id: a.id, name: a.name, displayName: a.display_name, role: a.role, kind: a.kind,
      avatarColor: a.avatar_color, avatarSeed: a.avatar_seed, basePrompt: a.base_prompt,
      model: models[0] || a.model, models, createdAt: iso(a.createdAt),
      ownedSkills: parseOwnedSkills(a.ownedSkillsJson),
      skills: skillsByAgent.get(a.id) || [],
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
       gv.id versionId,gv.version,gv.status versionStatus,gv.draft_revision draftRevision,gv.default_l1_agent_id defaultL1AgentId,
       ag.display_name defaultL1Name
     FROM ${t.graphs} g
     LEFT JOIN ${t.versions} gv ON gv.id=(SELECT id FROM ${t.versions} WHERE graph_id=g.id ${vWhere} ORDER BY version DESC LIMIT 1)
     LEFT JOIN ${t.agents} ag ON ag.id=gv.default_l1_agent_id
     WHERE ${gWhere} ORDER BY g.created_at, g.key`,
  ).all();

  const vids = rows.map((g: any) => g.versionId).filter(Boolean);
  const nodesByVer = new Map<string, any[]>();
  const edgesByVer = new Map<string, any[]>();
  if (vids.length) {
    const ph = vids.map(() => '?').join(',');
    for (const r of db.prepare(
      `SELECT n.id,n.graph_version_id versionId,n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,
         n.prompt,n.outcome,n.config_json configJson,n.skills_json skillsJson,n.models_json modelsJson,n.owned_skills_json ownedSkillsJson,
         a.assignee_kind assigneeKind,a.agent_id agentId,ag.display_name agentName
       FROM ${t.nodes} n
       LEFT JOIN ${t.assignments} a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key
       LEFT JOIN ${t.agents} ag ON ag.id=a.agent_id
       WHERE n.graph_version_id IN (${ph}) ORDER BY n.sort_order, n.id`,
    ).all(...vids)) {
      const { versionId, ...rest } = r;
      const list = nodesByVer.get(versionId) || [];
      list.push(nodeView(rest));
      nodesByVer.set(versionId, list);
    }
    for (const r of db.prepare(
      `SELECT id,graph_version_id versionId,from_key fromKey,to_key toKey,kind,label,guard_json guardJson,max_iterations maxIterations
       FROM ${t.edges} WHERE graph_version_id IN (${ph}) ORDER BY created_at`,
    ).all(...vids)) {
      const { versionId, ...rest } = r;
      const list = edgesByVer.get(versionId) || [];
      list.push(rest);
      edgesByVer.set(versionId, list);
    }
  }
  return rows.filter((g: any) => !publishedOnly || g.versionId).map((g: any) => ({
    ...g,
    updatedAt: iso(g.updatedAt),
    nodes: g.versionId ? (nodesByVer.get(g.versionId) || []) : [],
    edges: g.versionId ? (edgesByVer.get(g.versionId) || []) : [],
    ...(scope === 'global' ? { scope: 'global', shared: true, taskCount: null } : {}),
  }));
}

export function loadGraphDefinition(db: any, scope: Scope, version: any, reservedSkillNames: string[] = []) {
  const t = SCOPE_TABLES[scope];
  const nodes = db.prepare(
    `SELECT n.key,n.name,n.kind,n.node_role nodeRole,n.prompt,n.skills_json skillsJson,n.models_json modelsJson,n.owned_skills_json ownedSkillsJson,
       a.assignee_kind assigneeKind,a.agent_id agentId,ag.kind agentKind,ag.display_name agentName,ag.owned_skills_json agentOwnedSkillsJson
     FROM ${t.nodes} n LEFT JOIN ${t.assignments} a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key
     LEFT JOIN ${t.agents} ag ON ag.id=a.agent_id WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`,
  ).all(version.id);
  const edges = db.prepare(`SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations FROM ${t.edges} WHERE graph_version_id=?`).all(version.id);
  const l1 = db.prepare(`SELECT kind,name,owned_skills_json ownedSkillsJson FROM ${t.agents} WHERE id=?`).get(version.default_l1_agent_id);
  return {
    nodes, edges, defaultL1Kind: l1 ? l1.kind : null, defaultL1AgentId: version.default_l1_agent_id,
    defaultL1Name: l1?.name || '', defaultL1OwnedSkillsJson: l1?.ownedSkillsJson,
    reservedSkillNames, ownedSkillsRefs: scope === 'workspace',
  };
}

export function replaceAgentSkills(tx: any, scope: Scope, agentId: string, keys: Iterable<string>) {
  const t = SCOPE_TABLES[scope];
  tx.prepare(`DELETE FROM ${t.agentSkills} WHERE agent_id=?`).run(agentId);
  const seen = new Set<string>();
  for (const raw of keys) {
    const key = String(raw || '').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    insertRow(tx, t.agentSkills, { id: randomUUID(), agent_id: agentId, skill_key: key });
  }
}

export function countAgentReferences(db: any, scope: Scope, agentId: string): number {
  if (scope === 'global') {
    return db.prepare('SELECT (SELECT count(*) FROM global_graph_versions WHERE default_l1_agent_id=?)+(SELECT count(*) FROM global_node_assignments WHERE agent_id=?) n').get(agentId, agentId).n;
  }
  return db.prepare(
    `SELECT (SELECT count(*) FROM graph_versions WHERE default_l1_agent_id=?)
      +(SELECT count(*) FROM tasks WHERE l1_agent_id=?)
      +(SELECT count(*) FROM node_assignments WHERE agent_id=?)
      +(SELECT count(*) FROM nodes WHERE assignee_agent_id=?)
      +(SELECT count(*) FROM agent_instances WHERE agent_id=?) n`,
  ).get(agentId, agentId, agentId, agentId, agentId).n;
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
    nodes: tx.prepare(`SELECT * FROM ${t.nodes} WHERE graph_version_id=? ORDER BY sort_order, id`).all(current.id).map((n: any) => ({
      key: n.key, name: n.name, kind: n.kind, node_role: n.node_role, layout_x: n.layout_x, layout_y: n.layout_y,
      prompt: n.prompt, outcome: n.outcome, config_json: n.config_json, skills_json: nodeListJson(n.skills_json),
      models_json: nodeListJson(n.models_json), owned_skills_json: n.owned_skills_json || '[]', sort_order: n.sort_order || 0,
    })),
    assignments: tx.prepare(`SELECT * FROM ${t.assignments} WHERE graph_version_id=?`).all(current.id).map((a: any) => ({
      node_key: a.node_key, node_kind: a.node_kind, assignee_kind: a.assignee_kind, agent_id: a.agent_id, agent_snapshot_json: a.agent_snapshot_json,
    })),
    edges: tx.prepare(`SELECT * FROM ${t.edges} WHERE graph_version_id=?`).all(current.id).map((e: any) => ({
      from_key: e.from_key, to_key: e.to_key, kind: e.kind, guard_json: e.guard_json, max_iterations: e.max_iterations, label: e.label,
    })),
  });
  return id;
}

export function saveDraftDiff(
  tx: any,
  scope: Scope,
  version: any,
  { nodes, edges, name, description, defaultL1AgentId, expectedDraftRevision, ownedByKey, resolveAssignment }: any,
): number {
  const t = SCOPE_TABLES[scope];
  const curRev = Number(version.draft_revision || 1);
  if (expectedDraftRevision !== undefined && Number(expectedDraftRevision) !== curRev) {
    throw new PilineError('graph/conflict', `草稿版本冲突：当前 draftRevision=${curRev}，提交的 expectedDraftRevision=${expectedDraftRevision}。`, 409);
  }
  const existingNodes = new Map<string, any>(
    tx.prepare(`SELECT id, key, owned_skills_json FROM ${t.nodes} WHERE graph_version_id=?`).all(version.id).map((r: any) => [r.key, r]),
  );
  const nextKeys = new Set(nodes.map((n: any) => n.key));
  tx.prepare(`DELETE FROM ${t.edges} WHERE graph_version_id=?`).run(version.id);
  tx.prepare(`DELETE FROM ${t.assignments} WHERE graph_version_id=?`).run(version.id);
  for (const [key, row] of existingNodes) if (!nextKeys.has(key)) tx.prepare(`DELETE FROM ${t.nodes} WHERE id=?`).run(row.id);

  const now = Date.now();
  const updNode = tx.prepare(
    `UPDATE ${t.nodes} SET name=?,kind=?,node_role=?,layout_x=?,layout_y=?,prompt=?,outcome=?,config_json=?,skills_json=?,models_json=?,owned_skills_json=?,sort_order=?,updated_at=? WHERE id=?`,
  );
  const assignments: any[] = [];
  for (const [i, n] of nodes.entries()) {
    const role = n.nodeRole || 'normal';
    const kind = role === 'normal' ? (n.kind || 'agent') : 'marker';
    const prev = existingNodes.get(n.key);
    const ownedJson = n.ownedSkills === undefined
      ? (prev?.owned_skills_json || '[]')
      : JSON.stringify(scope === 'workspace' ? compactOwnedSkills(ownedByKey.get(n.key) || []) : (ownedByKey.get(n.key) || []));
    const ownedNames = ownedSkillNames(ownedJson);
    const baseSkills = Array.isArray(n.skills) ? n.skills : [];
    const skillsJson = nodeListJson(scope === 'workspace' ? [...new Set([...baseSkills, ...ownedNames])] : baseSkills);
    const modelsJson = nodeListJson(n.models);
    if (prev) {
      updNode.run(n.name || n.key, kind, role, Number(n.x) || 0, Number(n.y) || 0, n.prompt || '', n.outcome || null,
        n.configJson || '{}', skillsJson, modelsJson, ownedJson, i, now, prev.id);
    } else {
      insertRow(tx, t.nodes, {
        id: randomUUID(), graph_version_id: version.id, key: n.key, name: n.name || n.key, kind, node_role: role,
        layout_x: Number(n.x) || 0, layout_y: Number(n.y) || 0, prompt: n.prompt || '', outcome: n.outcome || null,
        config_json: n.configJson || '{}', skills_json: skillsJson, models_json: modelsJson, owned_skills_json: ownedJson, sort_order: i,
      });
    }
    if (role === 'normal') {
      const r = resolveAssignment(tx, n, kind);
      assignments.push({ node_key: n.key, node_kind: kind, assignee_kind: r.assigneeKind, agent_id: r.agentId, agent_snapshot_json: r.snapshotJson });
    }
  }
  writeVersionContents(tx, scope, version.id, {
    nodes: [],
    assignments,
    edges: edges.map((e: any) => ({ from_key: e.fromKey, to_key: e.toKey, kind: e.kind || 'flow', guard_json: e.guardJson || null, max_iterations: e.maxIterations || null, label: e.label || '' })),
  });
  if (name || description !== undefined) {
    tx.prepare(`UPDATE ${t.graphs} SET name=COALESCE(?,name), description=COALESCE(?,description), updated_at=? WHERE id=?`).run(name || null, description ?? null, now, version.graph_id);
  }
  const nextRev = curRev + 1;
  tx.prepare(`UPDATE ${t.versions} SET default_l1_agent_id=COALESCE(?,default_l1_agent_id), draft_revision=?, updated_at=? WHERE id=?`)
    .run(defaultL1AgentId || null, nextRev, now, version.id);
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
