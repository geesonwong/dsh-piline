import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { basename, join } from "node:path";
import { withImmediateTx } from "./db.js";
import { acquireLock } from "./lock.js";
import { seedDemo } from "./demo.js";
import { ensureDatabase } from "./lifecycle.js";
import { enqueueDispatch, recordRevision } from "./dispatch.js";
import { buildAgentTree } from "./tree.js";
import {
  ensureTaskDir,
  normalizePriority,
  normalizeCycle,
  normalizeDescription,
  pickTaskPatch,
  taskTempPrompt,
  taskMissionPrompt,
  l1ProtocolLines,
  l2HandoffLines
} from "./tasks.js";
import {
  ensureWorkspaceDataDir,
  resolveGlobalDataDir,
  resolveGlobalDbPath,
  resolveProfileDir,
  resolveWorkspaceDataDir,
  resolveWorkspaceDbPath
} from "./paths.js";
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const GLOBAL_SCHEMA = join(ROOT, "db/global/schema.sql");
const WORKSPACE_SCHEMA = join(ROOT, "db/workspace/schema.sql");
const WORKSPACE_SEED = join(ROOT, "db/workspace/seed.sql");
const GLOBAL_DESIGN = join(ROOT, "db/global/design.sql");
const GLOBAL_SEED = join(ROOT, "db/global/seed.sql");
const iso = (ms) => ms ? new Date(Number(ms)).toISOString() : null;
const statusOf = (s) => ({ not_started: "todo", running: "running", blocked: "blocked", completed: "done", terminated: "terminated" })[s] || s;
class PilineError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = "PilineError";
    this.code = code;
    this.status = status;
  }
}
function reconcileTasks(db) {
  let changed = 0;
  withImmediateTx(db, (tx) => {
    const tasks = tx.prepare("SELECT id FROM tasks WHERE status IN ('running','not_started')").all();
    for (const task of tasks) {
      const nodes = tx.prepare("SELECT * FROM nodes WHERE task_id=?").all(task.id);
      for (const n of nodes) {
        if (n.node_role === "normal" && n.status === "not_started" && !n.is_ready) {
          const incoming = tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(task.id, n.id);
          if (incoming.length > 0 && incoming.every((x) => x.status === "completed")) {
            if (n.kind === "human") tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
            else tx.prepare("UPDATE nodes SET is_ready=1, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
            changed++;
          }
        }
        if (n.node_role === "end" && n.status !== "completed") {
          const incoming = tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(task.id, n.id);
          if (incoming.length > 0 && incoming.every((x) => x.status === "completed")) {
            tx.prepare("UPDATE nodes SET status='completed', is_ready=0, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
            tx.prepare("UPDATE tasks SET status='completed', outcome='success', completed_end_node_id=?, closed_at=CAST(strftime('%s','now') AS INTEGER)*1000, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id, task.id);
            tx.prepare("INSERT INTO events (id,task_id,node_id,subject_kind,type,note) VALUES (?,?,?,?,?,?)").run(randomUUID(), task.id, n.id, "task", "task.reconciled", "\u91CD\u542F\u6062\u590D\uFF1AEnd \u81EA\u52A8\u5B8C\u6210");
            changed++;
          }
        }
      }
    }
  });
  return changed;
}
function assertFlowConnected(db, nodesTable, edgesTable, versionId) {
  const nodes = db.prepare(`SELECT key,node_role FROM ${nodesTable} WHERE graph_version_id=?`).all(versionId);
  const start = nodes.find((n) => n.node_role === "start");
  const end = nodes.find((n) => n.node_role === "end");
  if (!nodes.length || !start || !end) throw new PilineError("graph/disconnected", "Workflow needs Start and End.");
  const edges = db.prepare(`SELECT from_key fromKey,to_key toKey FROM ${edgesTable} WHERE graph_version_id=? AND kind='flow'`).all(versionId);
  const out = new Map(nodes.map((n) => [n.key, []]));
  const back = new Map(nodes.map((n) => [n.key, []]));
  for (const e of edges) {
    if (!out.has(e.fromKey) || !out.has(e.toKey)) continue;
    out.get(e.fromKey).push(e.toKey);
    back.get(e.toKey).push(e.fromKey);
  }
  const visit = (map, root) => {
    const seen = /* @__PURE__ */ new Set([root]);
    const queue = [root];
    while (queue.length) for (const next of map.get(queue.shift()) || []) if (!seen.has(next)) {
      seen.add(next);
      queue.push(next);
    }
    return seen;
  };
  const fromStart = visit(out, start.key);
  const toEnd = visit(back, end.key);
  if (fromStart.size !== nodes.length) throw new PilineError("graph/disconnected", "Every node must be reachable from Start.");
  if (toEnd.size !== nodes.length) throw new PilineError("graph/disconnected", "Every node must reach End.");
}
class PilineService {
  constructor(ctx, config = {}) {
    this.ctx = ctx;
    this.config = config;
    this.globalReady = false;
    this.closed = false;
    this.db = null;
    this.global = null;
    this.locks = [];
    this.stores = /* @__PURE__ */ new Map();
    this.currentSessionId = null;
    this.changeListeners = /* @__PURE__ */ new Set();
    this.revision = 0;
    this.runtime = null;
    this.dshChildren = /* @__PURE__ */ new Map();
    this.dshActivity = /* @__PURE__ */ new Map();
    this.auditSeen = /* @__PURE__ */ new Map();
    this.dispatcher = null;
  }
  /* Attach live DSH service handles (real runtime or a test fake). Tools and
     the dispatcher degrade gracefully when a handle is absent. */
  attachRuntime(runtime) {
    this.runtime = runtime || null;
    return this;
  }
  workspace(sessionId) {
    const list = this.ctx.workspaceRegistry?.list?.() || [];
    const valid = list.filter((w) => typeof w?.path === "string" && w.path.trim() !== "");
    if (valid.length === 0) throw new PilineError("workspace/none", "Open a workspace first; PiLine needs a workspace for task data.", 503);
    if (sessionId) {
      const bySession = valid.find((w) => Array.isArray(w.sessionIds) && w.sessionIds.includes(sessionId));
      if (bySession) return bySession;
      for (const store of this.stores.values()) {
        const bound = store.db.prepare("SELECT 1 FROM agent_sessions WHERE session_id=?").get(String(sessionId));
        if (bound) return store.workspace;
      }
      throw new PilineError("workspace/session", "This session is not attached to a workspace.", 404);
    }
    return valid[0];
  }
  ensureGlobal() {
    if (this.closed) throw new PilineError("plugin/closed", "PiLine is shutting down.", 503);
    if (this.globalReady) return this;
    const profileDir = resolveProfileDir(this.ctx);
    const globalDir = resolveGlobalDataDir(this.ctx);
    this.locks.push(acquireLock(globalDir, { owner: { owner: "piline-global" } }));
    const g = ensureDatabase(resolveGlobalDbPath(this.ctx), { kind: "global", schemaPath: GLOBAL_SCHEMA, instanceId: this.ctx.profileContext?.name || "local", pluginVersion: "0.9.0" });
    this.global = g.db;
    this.global.exec(readFileSync(GLOBAL_DESIGN, "utf8"));
    this.global.exec(readFileSync(GLOBAL_SEED, "utf8"));
    this.global.prepare("UPDATE global_meta SET instance_id=? WHERE id=1 AND instance_id LIKE '/%'").run(this.ctx.profileContext?.name || "local");
    this.global.prepare("UPDATE global_meta SET plugin_version='0.9.0' WHERE id=1").run();
    this.globalReady = true;
    return this;
  }
  openWorkspace(ws) {
    ensureWorkspaceDataDir(ws.path);
    const dataDir = resolveWorkspaceDataDir(ws.path);
    const lock = acquireLock(dataDir, { owner: { owner: "piline-workspace", workspace: ws.path } });
    this.locks.push(lock);
    try {
      const w = ensureDatabase(resolveWorkspaceDbPath(ws.path), {
        kind: "workspace",
        schemaPath: WORKSPACE_SCHEMA,
        seedPath: WORKSPACE_SEED,
        workspaceId: ws.id,
        workspacePath: ws.path
      });
      seedDemo(w.db);
      reconcileTasks(w.db);
      const workspaceId = w.db.prepare("SELECT workspace_id FROM workspace_meta WHERE id=1").get()?.workspace_id;
      const store = { db: w.db, workspace: ws, workspaceId };
      this.stores.set(ws.path, store);
      return store;
    } catch (error) {
      try {
        lock.release();
      } catch {
      }
      this.locks = this.locks.filter((l) => l !== lock);
      throw error;
    }
  }
  ensure(sessionId) {
    if (this.closed) throw new PilineError("plugin/closed", "PiLine is shutting down.", 503);
    this.currentSessionId = sessionId ?? null;
    this.ensureGlobal();
    const ws = this.workspace(this.currentSessionId);
    let store = this.stores.get(ws.path);
    if (!store) store = this.openWorkspace(ws);
    this.db = store.db;
    this.workspaceObj = store.workspace;
    this.workspaceId = store.workspaceId;
    return this;
  }
  globalState() {
    this.ensureGlobal();
    const meta = this.global.prepare("SELECT schema_version schemaVersion,instance_id instanceId,plugin_version pluginVersion,created_at createdAt,updated_at updatedAt FROM global_meta WHERE id=1").get();
    const settings = this.global.prepare("SELECT key,value,updated_at updatedAt FROM global_settings ORDER BY key").all();
    const workspaces = (this.ctx.workspaceRegistry?.list?.() || []).map((w) => ({
      id: w.id,
      title: w.title,
      path: w.path,
      sessions: w.sessionIds?.length || 0,
      dbPath: resolveWorkspaceDbPath(w.path)
    }));
    return {
      global: { meta, settings, dbPath: resolveGlobalDbPath(this.ctx), profileDir: resolveProfileDir(this.ctx) },
      workspaces,
      serverTime: iso(Date.now())
    };
  }
  globalAgentsRaw() {
    this.ensureGlobal();
    return this.global.prepare(`SELECT id,name,display_name,role,tier,kind,avatar_color,avatar_seed,base_prompt,model
      FROM global_agents WHERE deleted_at IS NULL ORDER BY kind DESC, tier, name`).all().map((a) => ({
      id: a.id,
      name: a.name,
      displayName: a.display_name,
      role: a.role,
      tier: a.tier,
      kind: a.kind,
      avatarColor: a.avatar_color,
      avatarSeed: a.avatar_seed,
      basePrompt: a.base_prompt,
      model: a.model,
      skills: this.global.prepare("SELECT skill_key FROM global_agent_skills WHERE agent_id=? ORDER BY skill_key").all(a.id).map((x) => x.skill_key),
      scope: "global",
      shared: true
    }));
  }
  globalGraphsRaw(publishedOnly = false) {
    this.ensureGlobal();
    const rows = this.global.prepare(`SELECT g.id,g.key,g.name,g.description,
        gv.id versionId,gv.version,gv.status versionStatus,gv.default_l1_agent_id defaultL1AgentId,gv.created_at updatedAt
      FROM global_graphs g LEFT JOIN global_graph_versions gv ON gv.id=(
        SELECT id FROM global_graph_versions WHERE graph_id=g.id ${publishedOnly ? "AND status='published'" : ""} ORDER BY version DESC LIMIT 1)
      WHERE g.archived_at IS NULL ORDER BY g.created_at, g.key`).all();
    for (const g of rows) {
      g.scope = "global";
      g.shared = true;
      g.updatedAt = iso(g.updatedAt);
      g.nodes = g.versionId ? this.global.prepare(`SELECT n.id,n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,n.prompt,n.outcome,
          a.assignee_kind assigneeKind,a.agent_id agentId, ag.display_name agentName
        FROM global_graph_nodes n LEFT JOIN global_node_assignments a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key
        LEFT JOIN global_agents ag ON ag.id=a.agent_id
        WHERE n.graph_version_id=? ORDER BY n.node_role='start' DESC, n.layout_y, n.created_at`).all(g.versionId).map((n) => ({ ...n, role: n.nodeRole })) : [];
      g.edges = g.versionId ? this.global.prepare("SELECT id,from_key fromKey,to_key toKey,kind,label,guard_json guardJson,max_iterations maxIterations FROM global_graph_edges WHERE graph_version_id=? ORDER BY created_at").all(g.versionId) : [];
    }
    return rows.filter((g) => !publishedOnly || g.versionId);
  }
  globalDesignState() {
    this.ensureGlobal();
    return {
      scope: "global",
      workspace: { id: "global", name: "\u5168\u5C40\u5171\u4EAB", path: "" },
      agents: this.globalAgentsRaw(),
      graphs: this.globalGraphsRaw(false),
      tasks: [],
      instances: [],
      serverTime: iso(Date.now())
    };
  }
  sharedAgents() {
    return this.globalAgentsRaw().map((a) => ({ ...a, id: `shared:agent:${a.id}`, sourceId: a.id }));
  }
  sharedGraphs() {
    return this.globalGraphsRaw(true).map((g) => ({
      ...g,
      id: `shared:graph:${g.id}`,
      sourceId: g.id,
      versionId: `shared:version:${g.versionId}`,
      sourceVersionId: g.versionId,
      defaultL1AgentId: `shared:agent:${g.defaultL1AgentId}`,
      nodes: (g.nodes || []).map((n) => ({
        ...n,
        id: `shared:node:${n.id}`,
        agentId: n.agentId ? `shared:agent:${n.agentId}` : null
      }))
    }));
  }
  ensureCloneAgent(tx, globalAgentId) {
    if (!globalAgentId) return null;
    const id = `clone:agent:${globalAgentId}`;
    const a = this.global.prepare("SELECT * FROM global_agents WHERE id=? AND deleted_at IS NULL").get(globalAgentId);
    if (!a) return null;
    const existing = tx.prepare("SELECT * FROM agents WHERE id=?").get(id);
    if (existing) {
      tx.prepare(`UPDATE agents SET display_name=?,role=?,tier=?,model=?,avatar_color=?,avatar_seed=?,base_prompt=?,updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?`).run(a.display_name || a.name, a.role || "", a.tier, a.model || "", a.avatar_color || "#64748b", a.avatar_seed || a.name, a.base_prompt || "", id);
      tx.prepare("DELETE FROM agent_skills WHERE agent_id=?").run(id);
      for (const sk of this.global.prepare("SELECT skill_key FROM global_agent_skills WHERE agent_id=?").all(globalAgentId)) {
        tx.prepare("INSERT INTO agent_skills (id,agent_id,skill_key) VALUES (?,?,?)").run(randomUUID(), id, sk.skill_key);
      }
      return tx.prepare("SELECT * FROM agents WHERE id=?").get(id);
    }
    const localName = `shared-${globalAgentId}`;
    tx.prepare(`INSERT INTO agents (id,workspace_id,kind,tier,name,display_name,role,avatar_color,avatar_seed,base_prompt,model)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
      id,
      this.workspaceId,
      a.kind,
      a.tier,
      localName,
      a.display_name || a.name,
      a.role || "",
      a.avatar_color || "#64748b",
      a.avatar_seed || a.name,
      a.base_prompt || "",
      a.model || ""
    );
    for (const sk of this.global.prepare("SELECT skill_key FROM global_agent_skills WHERE agent_id=?").all(globalAgentId)) {
      tx.prepare("INSERT INTO agent_skills (id,agent_id,skill_key) VALUES (?,?,?)").run(randomUUID(), id, sk.skill_key);
    }
    return tx.prepare("SELECT * FROM agents WHERE id=?").get(id);
  }
  cloneGlobalGraph(globalGraphId, visible = false) {
    this.ensureGlobal();
    const g = this.global.prepare("SELECT * FROM global_graphs WHERE id=? AND archived_at IS NULL").get(globalGraphId);
    if (!g) throw new PilineError("graph/not-found", "Shared workflow not found.", 404);
    const v = this.global.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(g.id);
    if (!v) throw new PilineError("graph/unpublished", "Shared workflow has no published version.");
    const localGraphId = visible ? randomUUID() : `clone:graph:${g.id}`;
    const localVersionId = visible ? randomUUID() : `clone:version:${v.id}`;
    const exists = !visible && this.db.prepare("SELECT * FROM graphs WHERE id=?").get(localGraphId);
    if (exists) {
      const same = this.db.prepare("SELECT * FROM graph_versions WHERE graph_id=? AND version=?").get(localGraphId, v.version);
      if (same) return { graphId: localGraphId, versionId: same.id };
      return withImmediateTx(this.db, (tx) => {
        const defaultAgent = this.ensureCloneAgent(tx, v.default_l1_agent_id);
        if (!defaultAgent) throw new PilineError("agent/not-found", "Shared default L1 agent is missing.");
        tx.prepare("UPDATE graphs SET name=?,description=?,updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(g.name, g.description || "", localGraphId);
        tx.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,?,?)").run(localVersionId, localGraphId, v.version, "draft", defaultAgent.id);
        const nodes = this.global.prepare("SELECT * FROM global_graph_nodes WHERE graph_version_id=? ORDER BY created_at").all(v.id);
        const assigns = new Map(this.global.prepare("SELECT * FROM global_node_assignments WHERE graph_version_id=?").all(v.id).map((a) => [a.node_key, a]));
        for (const node of nodes) {
          const a = assigns.get(node.key);
          let localAgent = null;
          if (node.node_role === "normal" && a && a.assignee_kind !== "l1_owner") localAgent = this.ensureCloneAgent(tx, a.agent_id);
          tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
            randomUUID(),
            localVersionId,
            node.key,
            node.name,
            node.kind,
            node.node_role,
            node.layout_x || 0,
            node.layout_y || 0,
            node.prompt || "",
            node.outcome || null,
            node.config_json || "{}"
          );
          if (node.node_role === "normal" && a) {
            const assigneeKind = a.assignee_kind === "l1_owner" ? "l1_owner" : localAgent?.kind === "human" ? "human" : "agent";
            tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
              VALUES (?,?,?,?,?,?,?)`).run(
              randomUUID(),
              localVersionId,
              node.key,
              node.kind,
              assigneeKind,
              a.assignee_kind === "l1_owner" ? null : localAgent?.id || null,
              JSON.stringify(localAgent ? { name: localAgent.name } : {})
            );
          }
        }
        for (const e of this.global.prepare("SELECT * FROM global_graph_edges WHERE graph_version_id=?").all(v.id)) {
          tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
            VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), localVersionId, e.from_key, e.to_key, e.kind, e.guard_json || null, e.max_iterations || null, e.label || "");
        }
        tx.prepare("UPDATE graph_versions SET status='published', published_at=CAST(strftime('%s','now') AS INTEGER)*1000, published_by='shared' WHERE id=?").run(localVersionId);
        return { graphId: localGraphId, versionId: localVersionId };
      });
    }
    return withImmediateTx(this.db, (tx) => {
      const defaultAgent = this.ensureCloneAgent(tx, v.default_l1_agent_id);
      if (!defaultAgent) throw new PilineError("agent/not-found", "Shared default L1 agent is missing.");
      let key = visible ? `shared-${g.key}-copy` : `shared-${g.key}`;
      let n = 2;
      while (tx.prepare("SELECT 1 FROM graphs WHERE workspace_id=? AND key=?").get(this.workspaceId, key)) key = `shared-${g.key}${visible ? "-copy" : ""}-${n++}`;
      tx.prepare("INSERT INTO graphs (id,workspace_id,key,name,description) VALUES (?,?,?,?,?)").run(localGraphId, this.workspaceId, key, visible ? `${g.name}\uFF08\u5DE5\u4F5C\u533A\u526F\u672C\uFF09` : g.name, g.description || "");
      tx.prepare(`INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id)
        VALUES (?,?,?,?,?)`).run(localVersionId, localGraphId, v.version, "draft", defaultAgent.id);
      const nodes = this.global.prepare("SELECT * FROM global_graph_nodes WHERE graph_version_id=? ORDER BY created_at").all(v.id);
      const assigns = new Map(this.global.prepare("SELECT * FROM global_node_assignments WHERE graph_version_id=?").all(v.id).map((a) => [a.node_key, a]));
      const ids = /* @__PURE__ */ new Map();
      for (const node of nodes) {
        const id = randomUUID();
        ids.set(node.key, id);
        const a = assigns.get(node.key);
        let localAgent = null;
        if (node.node_role === "normal" && a && a.assignee_kind !== "l1_owner") localAgent = this.ensureCloneAgent(tx, a.agent_id);
        tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
          id,
          localVersionId,
          node.key,
          node.name,
          node.kind,
          node.node_role,
          node.layout_x || 0,
          node.layout_y || 0,
          node.prompt || "",
          node.outcome || null,
          node.config_json || "{}"
        );
        if (node.node_role === "normal" && a) {
          const assigneeKind = a.assignee_kind === "l1_owner" ? "l1_owner" : localAgent?.kind === "human" ? "human" : "agent";
          tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
            VALUES (?,?,?,?,?,?,?)`).run(
            randomUUID(),
            localVersionId,
            node.key,
            node.kind,
            assigneeKind,
            a.assignee_kind === "l1_owner" ? null : localAgent?.id || null,
            JSON.stringify(localAgent ? { name: localAgent.name } : {})
          );
        }
      }
      for (const e of this.global.prepare("SELECT * FROM global_graph_edges WHERE graph_version_id=?").all(v.id)) {
        tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), localVersionId, e.from_key, e.to_key, e.kind, e.guard_json || null, e.max_iterations || null, e.label || "");
      }
      if (!visible) tx.prepare("UPDATE graph_versions SET status='published', published_at=CAST(strftime('%s','now') AS INTEGER)*1000, published_by='shared' WHERE id=?").run(localVersionId);
      return { graphId: localGraphId, versionId: localVersionId };
    });
  }
  newGlobalDraft(p) {
    this.ensureGlobal();
    const gid = p.graphId;
    const g = this.global.prepare("SELECT * FROM global_graphs WHERE id=?").get(gid);
    if (!g) throw new PilineError("graph/not-found", "Shared workflow not found.", 404);
    const current = this.global.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1").get(gid);
    if (!current) throw new PilineError("version/not-found", "No shared version.");
    if (current.status === "draft") return this.globalDesignState();
    return withImmediateTx(this.global, (tx) => {
      const id = randomUUID();
      const version = current.version + 1;
      tx.prepare(`INSERT INTO global_graph_versions (id,graph_id,version,status,based_on_version_id,default_l1_agent_id)
        VALUES (?,?,?, 'draft', ?, ?)`).run(id, gid, version, current.id, current.default_l1_agent_id);
      for (const n of tx.prepare("SELECT * FROM global_graph_nodes WHERE graph_version_id=?").all(current.id)) {
        tx.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(), id, n.key, n.name, n.kind, n.node_role, n.layout_x, n.layout_y, n.prompt, n.outcome, n.config_json);
      }
      for (const a of tx.prepare("SELECT * FROM global_node_assignments WHERE graph_version_id=?").all(current.id)) {
        tx.prepare(`INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
          VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), id, a.node_key, a.node_kind, a.assignee_kind, a.agent_id, a.agent_snapshot_json);
      }
      for (const e of tx.prepare("SELECT * FROM global_graph_edges WHERE graph_version_id=?").all(current.id)) {
        tx.prepare(`INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), id, e.from_key, e.to_key, e.kind, e.guard_json, e.max_iterations, e.label);
      }
      return this.globalDesignState();
    });
  }
  exportGlobalWorkflow(p) {
    this.ensureGlobal();
    const g = this.global.prepare("SELECT * FROM global_graphs WHERE id=?").get(p.graphId);
    if (!g) throw new PilineError("graph/not-found", "Shared workflow not found.", 404);
    const v = this.global.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(g.id) || this.global.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1").get(g.id);
    if (!v) throw new PilineError("version/not-found", "No shared workflow version.");
    const nodes = this.global.prepare("SELECT key,name,kind,node_role nodeRole,layout_x x,layout_y y,prompt,outcome,config_json configJson FROM global_graph_nodes WHERE graph_version_id=? ORDER BY created_at").all(v.id);
    const edges = this.global.prepare("SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM global_graph_edges WHERE graph_version_id=? ORDER BY created_at").all(v.id);
    const assignments = this.global.prepare(`SELECT a.node_key nodeKey,a.node_kind nodeKind,a.assignee_kind assigneeKind,a.agent_id agentId,ag.name agentName
      FROM global_node_assignments a LEFT JOIN global_agents ag ON ag.id=a.agent_id WHERE a.graph_version_id=?`).all(v.id);
    const names = new Set(assignments.map((a) => a.agentName).filter(Boolean));
    names.add((this.global.prepare("SELECT name FROM global_agents WHERE id=?").get(v.default_l1_agent_id) || {}).name || "auditor");
    const agents = [...names].map((name) => this.global.prepare("SELECT * FROM global_agents WHERE name=? AND deleted_at IS NULL").get(name)).filter(Boolean).map((a) => ({
      name: a.name,
      displayName: a.display_name,
      role: a.role,
      tier: a.tier,
      kind: a.kind,
      model: a.model,
      avatarColor: a.avatar_color,
      avatarSeed: a.avatar_seed,
      basePrompt: a.base_prompt,
      skills: this.global.prepare("SELECT skill_key skillKey, required FROM global_agent_skills WHERE agent_id=? ORDER BY skill_key").all(a.id)
    }));
    const defaultL1 = this.global.prepare("SELECT name FROM global_agents WHERE id=?").get(v.default_l1_agent_id)?.name || "auditor";
    return {
      format: "piline.workflow",
      formatVersion: 1,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      graph: { key: g.key, name: g.name, description: g.description },
      version: { number: v.version, defaultL1Agent: defaultL1 },
      defaultL1Agent: defaultL1,
      nodes,
      edges,
      assignments,
      agents,
      sourceScope: "global"
    };
  }
  importGlobalWorkflow(p) {
    this.ensureGlobal();
    const data = p?.workflow || p;
    if (!data || data.format !== "piline.workflow" || data.formatVersion !== 1) throw new PilineError("import/format", "Unsupported workflow file.");
    if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)) throw new PilineError("import/nodes", "Workflow has no nodes/edges.");
    if (!data.nodes.some((n) => n.nodeRole === "start") || !data.nodes.some((n) => n.nodeRole === "end")) throw new PilineError("import/endpoints", "Workflow needs exactly one Start and one End.");
    const keyRe = /^[A-Za-z0-9_-]{1,64}$/;
    const importedKeys = /* @__PURE__ */ new Set();
    for (const n of data.nodes) {
      if (!n.key || !keyRe.test(String(n.key)) || importedKeys.has(n.key)) throw new PilineError("import/key", "Imported node keys must be unique safe 1-64 characters.");
      importedKeys.add(n.key);
    }
    for (const e of data.edges) if (!importedKeys.has(e.fromKey) || !importedKeys.has(e.toKey)) throw new PilineError("import/edge", "Imported edge endpoints are missing.");
    const existing = new Set(this.global.prepare("SELECT key FROM global_graphs").all().map((x) => x.key));
    let key = String(data.graph?.key || "imported").replace(/[^A-Za-z0-9_-]/g, "-") || "imported";
    if (existing.has(key)) {
      let i = 2;
      while (existing.has(`${key}-${i}`)) i++;
      key = `${key}-${i}`;
    }
    const byName = new Map(this.global.prepare("SELECT * FROM global_agents WHERE deleted_at IS NULL").all().map((a) => [a.name, a]));
    const ensureAgent = (snap) => {
      if (!snap) return null;
      if (snap.name && byName.has(snap.name)) return byName.get(snap.name);
      const id = randomUUID();
      const kind = snap.kind === "human" ? "human" : "agent";
      const tier = kind === "human" ? "human" : snap.tier || "L2";
      const name = snap.name || `shared-agent-${id.slice(-6)}`;
      this.global.prepare(`INSERT INTO global_agents (id,kind,tier,name,display_name,role,avatar_color,avatar_seed,base_prompt,model)
        VALUES (?,?,?,?,?,?,?,?,?,?)`).run(
        id,
        kind,
        tier,
        name,
        snap.displayName || name,
        snap.role || "",
        snap.avatarColor || "#64748b",
        snap.avatarSeed || name,
        snap.basePrompt || "",
        snap.model || ""
      );
      const a = this.global.prepare("SELECT * FROM global_agents WHERE id=?").get(id);
      byName.set(name, a);
      return a;
    };
    const defaultAgent = ensureAgent(data.agents?.find((a) => a.name === data.defaultL1Agent) || { name: data.defaultL1Agent || "auditor", kind: "agent", tier: "L1" }) || [...byName.values()].find((a) => a.kind === "agent" && ["L1", "both"].includes(a.tier));
    if (!defaultAgent) throw new PilineError("import/l1", "No shared L1 agent for the imported workflow.");
    const graphId = randomUUID();
    const versionId = randomUUID();
    return withImmediateTx(this.global, (tx) => {
      tx.prepare("INSERT INTO global_graphs (id,key,name,description) VALUES (?,?,?,?)").run(graphId, key, data.graph?.name || "\u5BFC\u5165\u7684\u5171\u4EAB\u5DE5\u4F5C\u6D41", data.graph?.description || "");
      tx.prepare("INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,?,?)").run(versionId, graphId, 1, "draft", defaultAgent.id);
      for (const n of data.nodes) {
        tx.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
          randomUUID(),
          versionId,
          n.key,
          n.name || n.key,
          n.kind || (n.nodeRole === "normal" ? "agent" : "marker"),
          n.nodeRole || "normal",
          n.x || 0,
          n.y || 0,
          n.prompt || "",
          n.outcome || null,
          n.configJson || "{}"
        );
      }
      for (const a of data.assignments || []) {
        const snap = data.agents?.find((x) => x.name === a.agentName) || (a.agentName ? { name: a.agentName, kind: a.nodeKind } : null);
        const agent = a.assigneeKind === "l1_owner" ? null : ensureAgent(snap);
        tx.prepare(`INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
          VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), versionId, a.nodeKey, a.nodeKind, a.assigneeKind, agent?.id || null, "{}");
      }
      for (const e of data.edges) {
        tx.prepare(`INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), versionId, e.fromKey, e.toKey, e.kind || "flow", e.guardJson || null, e.maxIterations || null, e.label || "");
      }
      return this.globalDesignState();
    });
  }
  globalAction(body) {
    this.ensureGlobal();
    const type = body?.type;
    const p = body?.payload || {};
    if (!type) throw new PilineError("action/missing", "Missing action type.");
    if (type === "agent.avatar") {
      const a = this.global.prepare("SELECT * FROM global_agents WHERE id=?").get(p.agentId);
      if (!a) throw new PilineError("agent/not-found", "Shared agent not found.", 404);
      const seed = String(p.seed || "").trim();
      if (!seed) throw new PilineError("agent/seed", "Seed is required.");
      this.global.prepare("UPDATE global_agents SET avatar_seed=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(seed, a.id);
      return this.globalDesignState();
    }
    if (type === "agent.save") {
      const a = this.global.prepare("SELECT * FROM global_agents WHERE id=?").get(p.agentId);
      if (!a) throw new PilineError("agent/not-found", "Shared agent not found.", 404);
      const name = String(p.name || a.name).trim();
      if (!name) throw new PilineError("agent/name", "Agent name is required.");
      const tier = p.tier === "human" ? "human" : ["L1", "L2", "both"].includes(p.tier) ? p.tier : a.tier;
      if (a.kind === "agent" && !["L1", "both"].includes(tier)) {
        const used = this.global.prepare("SELECT 1 FROM global_graph_versions WHERE default_l1_agent_id=? LIMIT 1").get(a.id);
        if (used) throw new PilineError("agent/tier", "This shared agent is a default L1; keep tier L1 or both.", 409);
      }
      this.global.prepare(`UPDATE global_agents SET name=?,display_name=?,role=?,tier=?,model=?,avatar_color=?,avatar_seed=?,base_prompt=?,updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?`).run(
        name,
        p.displayName || name,
        p.role ?? a.role,
        tier,
        p.model ?? a.model,
        p.avatarColor || a.avatar_color,
        p.avatarSeed || a.avatar_seed,
        p.basePrompt ?? a.base_prompt,
        a.id
      );
      if (Array.isArray(p.skills)) {
        this.global.prepare("DELETE FROM global_agent_skills WHERE agent_id=?").run(a.id);
        for (const key of p.skills) if (String(key || "").trim()) this.global.prepare("INSERT INTO global_agent_skills (id,agent_id,skill_key) VALUES (?,?,?)").run(randomUUID(), a.id, String(key).trim());
      }
      return this.globalDesignState();
    }
    if (type === "agent.create") {
      const name = String(p.name || "").trim();
      if (!name) throw new PilineError("agent/name", "Agent name is required.");
      const kind = p.kind === "human" ? "human" : "agent";
      const tier = kind === "human" ? "human" : ["L1", "L2", "both"].includes(p.tier) ? p.tier : "L2";
      this.global.prepare(`INSERT INTO global_agents (id,kind,tier,name,display_name,role,avatar_color,avatar_seed,base_prompt,model)
        VALUES (?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(), kind, tier, name, p.displayName || name, p.role || "", p.avatarColor || "#64748b", p.avatarSeed || name, p.basePrompt || "", p.model || "");
      return this.globalDesignState();
    }
    if (type === "graph.create") {
      const name = String(p.name || "").trim();
      if (!name) throw new PilineError("graph/name", "Workflow name is required.");
      return withImmediateTx(this.global, (tx) => {
        const id = randomUUID();
        const key = p.key || `global-${Date.now().toString(36)}`;
        tx.prepare("INSERT INTO global_graphs (id,key,name,description) VALUES (?,?,?,?)").run(id, key, name, p.description || "");
        const v = randomUUID();
        tx.prepare(`INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,?,?)`).run(v, id, 1, "draft", "auditor");
        tx.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y) VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), v, "start", "\u5F00\u59CB", "marker", "start", 180, 0);
        tx.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y) VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), v, "end", "\u5B8C\u6210", "marker", "end", 180, 180);
        return this.globalDesignState();
      });
    }
    if (type === "graph.newDraft") return this.newGlobalDraft(p);
    if (type === "graph.save") {
      const v = this.global.prepare("SELECT * FROM global_graph_versions WHERE id=?").get(p.versionId);
      if (!v) throw new PilineError("version/not-found", "Shared version not found.", 404);
      if (v.status !== "draft") throw new PilineError("version/published", "Published shared versions are immutable; create a new draft.");
      const nodes = Array.isArray(p.nodes) ? p.nodes : [];
      const edges = Array.isArray(p.edges) ? p.edges : [];
      if (nodes.filter((n) => n.nodeRole === "start").length !== 1 || nodes.filter((n) => n.nodeRole === "end").length !== 1) throw new PilineError("graph/endpoints", "Exactly one Start and one End are required.");
      const keys = /* @__PURE__ */ new Set();
      const keyRe = /^[A-Za-z0-9_-]{1,64}$/;
      for (const n of nodes) {
        if (!n.key || !keyRe.test(String(n.key)) || keys.has(n.key)) throw new PilineError("graph/key", "Node keys must be unique 1-64 safe characters.");
        keys.add(n.key);
      }
      for (const e of edges) {
        if (!keyRe.test(String(e.fromKey)) || !keyRe.test(String(e.toKey)) || !keys.has(e.fromKey) || !keys.has(e.toKey) || e.fromKey === e.toKey) throw new PilineError("graph/edge", "Edge endpoints must be distinct safe existing nodes.");
        if (e.kind === "rework" && (!e.guardJson || !String(e.guardJson).trim() || !e.maxIterations || Number(e.maxIterations) < 1)) throw new PilineError("graph/rework", "Rework edges need a guard and max iterations.");
      }
      const nodeByKey = new Map(nodes.map((n) => [n.key, n]));
      for (const e of edges) if (nodeByKey.get(e.fromKey)?.nodeRole === "end" || nodeByKey.get(e.toKey)?.nodeRole === "start") throw new PilineError("graph/edge", "Edges cannot leave End or enter Start.");
      for (const n of nodes) {
        if (n.nodeRole !== "normal") continue;
        const kind = n.kind || "agent";
        const assigneeKind = n.assigneeKind || (kind === "human" ? "human" : "agent");
        if (assigneeKind === "l1_owner") continue;
        const agent = n.agentId ? this.global.prepare("SELECT kind FROM global_agents WHERE id=?").get(n.agentId) : null;
        if (!agent || agent.kind !== kind) throw new PilineError("graph/assignment", `Node ${n.key} needs a matching ${kind} assignee.`);
      }
      return withImmediateTx(this.global, (tx) => {
        tx.prepare("DELETE FROM global_graph_edges WHERE graph_version_id=?").run(v.id);
        tx.prepare("DELETE FROM global_node_assignments WHERE graph_version_id=?").run(v.id);
        tx.prepare("DELETE FROM global_graph_nodes WHERE graph_version_id=?").run(v.id);
        for (const n of nodes) {
          const role = n.nodeRole || "normal";
          const kind = role === "normal" ? n.kind : "marker";
          tx.prepare(`INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(), v.id, n.key, n.name || n.key, kind, role, Number(n.x) || 0, Number(n.y) || 0, n.prompt || "", n.outcome || null, n.configJson || "{}");
          if (role === "normal") {
            const assigneeKind = n.assigneeKind || (kind === "human" ? "human" : "agent");
            const agentId = assigneeKind === "l1_owner" ? null : n.agentId || null;
            if (assigneeKind !== "l1_owner" && !agentId) throw new PilineError("graph/assignment", `Node ${n.key} needs an agent.`);
            tx.prepare(`INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
              VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), v.id, n.key, kind, assigneeKind, agentId, "{}");
          }
        }
        for (const e of edges) {
          tx.prepare(`INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
            VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), v.id, e.fromKey, e.toKey, e.kind || "flow", e.guardJson || null, e.maxIterations || null, e.label || "");
        }
        if (p.name || p.description !== void 0) tx.prepare("UPDATE global_graphs SET name=COALESCE(?,name), description=COALESCE(?,description), updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(p.name || null, p.description ?? null, v.graph_id);
        if (p.defaultL1AgentId) {
          const defAgent = tx.prepare("SELECT kind,tier FROM global_agents WHERE id=?").get(p.defaultL1AgentId);
          if (!defAgent || defAgent.kind !== "agent" || !["L1", "both"].includes(defAgent.tier)) throw new PilineError("graph/l1", "Default L1 must be a shared Agent with tier L1 or both.");
          tx.prepare("UPDATE global_graph_versions SET default_l1_agent_id=? WHERE id=?").run(p.defaultL1AgentId, v.id);
        }
        return this.globalDesignState();
      });
    }
    if (type === "graph.publish") {
      const v = this.global.prepare("SELECT * FROM global_graph_versions WHERE id=?").get(p.versionId);
      if (!v) throw new PilineError("version/not-found", "Shared version not found.", 404);
      if (v.status !== "published") assertFlowConnected(this.global, "global_graph_nodes", "global_graph_edges", v.id);
      if (v.status !== "published") this.global.prepare("UPDATE global_graph_versions SET status='published', published_at=CAST(strftime('%s','now') AS INTEGER)*1000, published_by='global' WHERE id=?").run(v.id);
      return this.globalDesignState();
    }
    throw new PilineError("action/unknown", `Unknown shared action: ${type}`);
  }
  /* ===== Automation control plane (protocol v0.1) =====
     Deterministic advancement: after every node completion the engine computes
     the ready set, writes dispatch rows for L1 and the next node's agent inside
     the SAME transaction, and bumps tasks.revision. The dispatcher (dispatch.mjs)
     delivers pending rows after commit. */
  dispatchForTargets(tx, task, targets, { completedNode, evidence } = {}) {
    const sessionIdOfInstance = (instId) => instId ? tx.prepare("SELECT session_id FROM agent_instances WHERE id=?").get(instId)?.session_id : null;
    const l1Session = sessionIdOfInstance(task.l1_agent_instance_id) || tx.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L1' AND status='active' ORDER BY bound_at LIMIT 1").get(task.id)?.session_id || null;
    for (const passed of targets) {
      const target = tx.prepare("SELECT * FROM nodes WHERE id=?").get(passed.id) || passed;
      const isOpen = target.node_role !== "end" && target.kind !== "human" && (target.is_ready === 1 || target.status === "running");
      const isHuman = target.kind === "human" && target.status === "blocked";
      const isEnd = target.node_role === "end";
      if (!isOpen && !isHuman && !isEnd) continue;
      const payload = { nodeName: target.name, requires: isEnd ? "none" : isHuman ? "human" : "L2" };
      if (isHuman || isEnd || !target.assignee_agent_instance_id) {
        if (l1Session) enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: l1Session, targetRole: "L1", type: isEnd ? "task.nearing-end" : "node.ready", payload: { ...payload, requires: isHuman ? "human" : payload.requires } });
        continue;
      }
      const assigneeSession = sessionIdOfInstance(target.assignee_agent_instance_id);
      const role = target.assignee_agent_instance_id === task.l1_agent_instance_id ? "L1" : "L2";
      if (assigneeSession) {
        enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: assigneeSession, targetRole: role, type: "node.ready", payload: { nodeName: target.name, requires: "self" } });
        if (l1Session && assigneeSession !== l1Session) {
          enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: l1Session, targetRole: "L1", type: "node.progress", payload: { nodeName: target.name, note: "\u4E0B\u4E00\u8282\u70B9\u5DF2\u5C31\u7EEA\u5E76\u5DF2\u6307\u6D3E" } });
        }
      } else if (l1Session) {
        enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: l1Session, targetRole: "L1", type: "node.ready", payload: { nodeName: target.name, requires: "L2" } });
      }
    }
    if (completedNode) {
      recordRevision(tx, {
        taskId: task.id,
        eventType: `node.completed:${completedNode.display_id || ""}`,
        payload: { nodeId: completedNode.id, name: completedNode.name, evidence: String(evidence || "").slice(0, 500) }
      });
    } else {
      recordRevision(tx, { taskId: task.id, eventType: "task.start", payload: {} });
    }
  }
  roleOf(sessionId) {
    this.ensure(sessionId);
    const row = this.db.prepare("SELECT role,status,task_id,node_id,agent_id,agent_instance_id FROM agent_sessions WHERE session_id=?").get(String(sessionId));
    if (!row) return { role: "L0", sessionId: String(sessionId), taskId: null };
    return { role: row.role, sessionId: String(sessionId), taskId: row.task_id, nodeId: row.node_id, agentId: row.agent_id, agentInstanceId: row.agent_instance_id, status: row.status };
  }
  /* Publish dry-run for piline_workflow_validate: same graph checks as
     publishGraph without mutating anything. */
  validateGraph(versionId) {
    const db = this.db;
    const v = db.prepare("SELECT * FROM graph_versions WHERE id=?").get(String(versionId));
    if (!v) throw new PilineError("version/not-found", "Version not found.", 404);
    const errors = [];
    try {
      assertFlowConnected(db, "graph_nodes", "graph_edges", v.id);
    } catch (error) {
      errors.push(error.message);
    }
    const nodes = db.prepare("SELECT * FROM graph_nodes WHERE graph_version_id=?").all(v.id);
    const assign = new Map(db.prepare("SELECT * FROM node_assignments WHERE graph_version_id=?").all(v.id).map((a) => [a.node_key, a]));
    for (const n of nodes) {
      if (n.node_role !== "normal") continue;
      const a = assign.get(n.key);
      if (!a) {
        errors.push(`node ${n.key} has no assignment`);
        continue;
      }
      if (a.assignee_kind === "l1_owner") continue;
      const agent = db.prepare("SELECT kind FROM agents WHERE id=?").get(a.agent_id);
      if (!agent) errors.push(`node ${n.key}: assignee agent missing`);
      else if (a.assignee_kind === "human" && agent.kind !== "human") errors.push(`node ${n.key}: human node needs a human assignee`);
      else if (a.assignee_kind === "agent" && agent.kind !== "agent") errors.push(`node ${n.key}: agent node needs an agent assignee`);
    }
    const def = db.prepare("SELECT kind,tier FROM agents WHERE id=?").get(v.default_l1_agent_id);
    if (!def || def.kind !== "agent" || !["L1", "both"].includes(def.tier)) errors.push("default L1 agent is missing or not L1/both");
    return { versionId: v.id, status: v.status, ok: errors.length === 0, errors };
  }
  /* Tool callers are identified by exec.agent.id; argument taskIds are only
     accepted when they match the caller's own binding (never trusted). */
  requireTaskActor(sessionId, roles, taskId = null) {
    const actor = this.roleOf(sessionId);
    if (actor.status === "closed" || actor.status === "failed") {
      throw new PilineError("actor/inactive", "This session binding is closed or failed.", 403);
    }
    if (!roles.includes(actor.role)) throw new PilineError("actor/role", `This tool requires role ${roles.join(" or ")}.`, 403);
    if (actor.role !== "L0") {
      if (!actor.taskId) throw new PilineError("actor/unbound", "This session is not bound to a task.", 403);
      if (taskId && taskId !== actor.taskId) throw new PilineError("actor/task", "Cross-task access is forbidden.", 403);
    }
    return actor;
  }
  taskById(taskId) {
    const t = this.db.prepare("SELECT * FROM tasks WHERE id=?").get(String(taskId));
    if (!t) throw new PilineError("task/not-found", "Task not found.", 404);
    return t;
  }
  l1SessionOf(taskId) {
    return this.db.prepare(`SELECT ai.session_id FROM agent_instances ai JOIN tasks t ON t.l1_agent_instance_id=ai.id
      WHERE t.id=? AND ai.session_id IS NOT NULL`).get(taskId)?.session_id || this.db.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L1' AND status='active' ORDER BY bound_at LIMIT 1").get(taskId)?.session_id || null;
  }
  /* One-click run: create (or reuse) a task, start it, bind the calling L0
     session, then spawn a continuable L1 subagent under the caller and bind
     childId + role=L1. Honest degradation: when no continuable subagent
     provider exists the task is still created and the result carries
     l1Pending with the reason (never a fabricated session id). */
  async runTask(p = {}, callerAgent = null, signal = null) {
    this.ensure(callerAgent?.id ?? this.currentSessionId);
    if (callerAgent?.id) {
      const actor = this.roleOf(callerAgent.id);
      if (actor.role !== "L0") {
        throw new PilineError("actor/role", "piline_run requires the L0/main session; L1/L2 cannot start tasks.", 403);
      }
    }
    const t = p.taskId ? this.taskById(p.taskId) : this.createTaskRow(p);
    this.bindTaskSession({ taskId: t.id, role: "L0", sessionId: callerAgent?.id || this.currentSessionId || null, agentId: null });
    this.startTask({ taskId: t.id });
    const task = this.taskById(t.id);
    const l1Instance = task.l1_agent_instance_id ? this.db.prepare("SELECT * FROM agent_instances WHERE id=?").get(task.l1_agent_instance_id) : null;
    const result = { taskId: task.id, displayId: task.display_id, tempDir: task.temp_dir, l1SessionId: null, provider: null, l1Pending: false };
    const subagents = this.runtime?.subagents;
    if (!callerAgent || !subagents?.startActivation) {
      result.l1Pending = true;
      result.reason = "\u6CA1\u6709\u53EF\u7528\u7684 live \u8C03\u7528\u8005\u6216 subagent \u670D\u52A1\uFF0CTask \u5DF2\u521B\u5EFA\u5E76\u542F\u52A8\uFF0CL1 \u5F85\u7ED1\u5B9A";
      return result;
    }
    const provider = this.resolveContinuableProvider();
    if (!provider) {
      result.l1Pending = true;
      result.reason = "\u672A\u53D1\u73B0\u652F\u6301 continuable child \u7684 subagent provider\uFF0CL1 \u672A\u542F\u52A8\uFF08\u5F85\u8BC1\u9879\uFF09";
      return result;
    }
    const l1AgentRow = this.db.prepare("SELECT * FROM agents WHERE id=?").get(task.l1_agent_id);
    const promptText = taskMissionPrompt(
      task,
      task.temp_dir,
      "L1",
      l1AgentRow?.display_name || l1AgentRow?.name || "L1",
      l1ProtocolLines()
    );
    let activation;
    try {
      activation = await subagents.startActivation({
        provider,
        label: `piline ${task.display_id}`,
        name: `${l1Instance?.runtime_name || `aud-${task.display_id.toLowerCase()}`}-${task.id.slice(0, 4)}`,
        prompt: [{ type: "text", text: promptText }],
        parent: callerAgent,
        signal: signal || this.runtime?.signal || AbortSignal.timeout(3e4),
        delivery: "parent",
        cwd: this.workspaceObj.path
      });
    } catch (error) {
      result.l1Pending = true;
      result.reason = `L1 subagent \u542F\u52A8\u5931\u8D25\uFF1A${String(error?.message || error).slice(0, 300)}`;
      return result;
    }
    result.l1SessionId = String(activation.childId);
    result.provider = provider;
    this.bindTaskSession({
      taskId: task.id,
      role: "L1",
      sessionId: result.l1SessionId,
      parentSessionId: callerAgent.id,
      agentId: task.l1_agent_id,
      agentInstanceId: task.l1_agent_instance_id
    });
    this.db.prepare("UPDATE agent_instances SET session_id=?, status='active' WHERE id=? AND session_id IS NULL").run(result.l1SessionId, task.l1_agent_instance_id);
    withImmediateTx(this.db, (tx) => {
      const ready = tx.prepare("SELECT * FROM nodes WHERE task_id=? AND is_ready=1 AND status='not_started'").all(task.id);
      this.dispatchForTargets(tx, task, ready, { completedNode: null });
    });
    this.noteChange();
    return result;
  }
  resolveContinuableProvider() {
    const subagents = this.runtime?.subagents;
    if (!subagents) return null;
    if (this.runtime.continuableProvider && subagents.getProvider?.(this.runtime.continuableProvider)?.prepareContinuable) {
      return this.runtime.continuableProvider;
    }
    for (const name of ["spawn", "local", "default", "anthropic"]) {
      try {
        const provider = subagents.getProvider?.(name);
        if (provider?.prepareContinuable) {
          this.runtime.continuableProvider = name;
          return name;
        }
      } catch {
      }
    }
    return null;
  }
  bindTaskSession({ taskId, role, sessionId, parentSessionId = null, agentId = null, agentInstanceId = null, nodeId = null }) {
    if (!sessionId) return null;
    const existing = this.db.prepare("SELECT * FROM agent_sessions WHERE session_id=?").get(String(sessionId));
    return withImmediateTx(this.db, (tx) => {
      if (existing) {
        tx.prepare(`UPDATE agent_sessions SET role=?, task_id=COALESCE(?, task_id), node_id=COALESCE(?, node_id),
            parent_session_id=COALESCE(?, parent_session_id), agent_id=COALESCE(?, agent_id),
            agent_instance_id=COALESCE(?, agent_instance_id), status='active',
            updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?`).run(role, taskId ?? null, nodeId, parentSessionId, agentId, agentInstanceId, existing.id);
        return existing.id;
      }
      const id = randomUUID();
      tx.prepare(`INSERT INTO agent_sessions (id,workspace_id,task_id,node_id,role,session_id,parent_session_id,agent_id,agent_instance_id,status)
        VALUES (?,?,?,?,?,?,?,?,?, 'active')`).run(id, this.workspaceId, taskId ?? null, nodeId, role, String(sessionId), parentSessionId, agentId, agentInstanceId);
      return id;
    });
  }
  /* UI path for the task form; the Agent tool path adds an optimistic lock. */
  updateTaskUI(p) {
    const t = this.taskById(p.taskId);
    const { taskId, sessionId, type, ...rest } = p;
    return this.applyTaskPatch(t, pickTaskPatch(rest), "ui");
  }
  updateTaskFields(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    const t = this.taskById(actor.taskId);
    if (p.baseRevision !== void 0 && Number(p.baseRevision) !== t.revision) {
      throw new PilineError("task/conflict", `Revision conflict: task is at ${t.revision}, baseRevision was ${p.baseRevision}.`, 409);
    }
    return this.applyTaskPatch(t, pickTaskPatch(p), actor.role);
  }
  applyTaskPatch(task, patch, by) {
    const keys = Object.keys(patch);
    if (!keys.length) throw new PilineError("task/noop", "No editable fields supplied.");
    withImmediateTx(this.db, (tx) => {
      const sets = keys.map((k) => `${k}=?`).join(", ");
      tx.prepare(`UPDATE tasks SET ${sets}, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?`).run(...keys.map((k) => patch[k]), task.id);
      recordRevision(tx, { taskId: task.id, eventType: "task.update", payload: { by, fields: keys } });
      this.event(tx, { taskId: task.id, type: "task.update", note: `${by} \u4FEE\u6539\uFF1A${keys.join(", ")}` });
    });
    return this.state(this.currentSessionId);
  }
  archiveTaskUI(p) {
    const t = this.taskById(p.taskId);
    withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE tasks SET archived_at=CAST(strftime('%s','now') AS INTEGER)*1000, status='terminated', outcome=COALESCE(outcome,'cancel'), closed_at=COALESCE(closed_at,CAST(strftime('%s','now') AS INTEGER)*1000), updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
      tx.prepare("UPDATE dispatches SET state='dead', last_error='task archived', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE task_id=? AND state='pending'").run(t.id);
      recordRevision(tx, { taskId: t.id, eventType: "task.archive", payload: {} });
      this.event(tx, { taskId: t.id, type: "task.archive", note: "\u5F52\u6863\uFF08\u8F6F\u5220\uFF0C\u4E0D\u7269\u7406\u5220\u9664\uFF09" });
    });
    return this.state(this.currentSessionId);
  }
  pauseTask(p) {
    const t = this.taskById(p.taskId);
    withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE tasks SET status='blocked', status_reason='paused', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=? AND status IN ('not_started','running')").run(t.id);
      recordRevision(tx, { taskId: t.id, eventType: "task.pause", payload: {} });
      this.event(tx, { taskId: t.id, type: "task.pause", note: "\u6682\u505C" });
    });
    return this.state(this.currentSessionId);
  }
  resumeTask(p) {
    const t = this.taskById(p.taskId);
    withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE tasks SET status='running', status_reason=NULL, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=? AND status='blocked' AND status_reason='paused'").run(t.id);
      recordRevision(tx, { taskId: t.id, eventType: "task.resume", payload: {} });
      this.event(tx, { taskId: t.id, type: "task.resume", note: "\u6062\u590D" });
    });
    return this.state(this.currentSessionId);
  }
  /* Human gate: verdict enters ONLY from the UI or an L1-initiated gate card
     that asks the real user; agents can never complete a human node directly. */
  applyHumanGate(p) {
    const verdict = String(p.verdict || "").trim();
    if (!["approve", "rework", "abort"].includes(verdict)) {
      throw new PilineError("gate/verdict", "verdict must be approve | rework | abort.");
    }
    this.taskById(p.taskId);
    if (verdict === "approve") return this.completeTask({ taskId: p.taskId, nodeId: p.nodeId, evidence: p.note || "human gate approved" });
    if (verdict === "abort") return this.terminateTask({ taskId: p.taskId });
    const n = this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(p.nodeId, p.taskId);
    if (!n) throw new PilineError("node/not-found", "Node not found.", 404);
    const upstream = this.db.prepare("SELECT from_node_id FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='flow'").all(p.taskId, n.id);
    for (const row of upstream) {
      const edge = this.db.prepare("SELECT 1 FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(p.taskId, row.from_node_id);
      if (edge) return this.reworkTask({ taskId: p.taskId, nodeId: row.from_node_id });
    }
    throw new PilineError("gate/rework", "\u5DE5\u4F5C\u6D41\u6CA1\u6709\u6307\u5411\u4E0A\u6E38\u8282\u70B9\u7684 rework \u8FB9\uFF0C\u65E0\u6CD5\u6253\u56DE\uFF1B\u8BF7\u6539\u7528\u901A\u8FC7\u6216\u7EC8\u6B62\u3002", 409);
  }
  claimNode(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    const t = this.taskById(actor.taskId);
    if (["completed", "terminated"].includes(t.status)) throw new PilineError("task/closed", "Task is already closed.", 409);
    const n = this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(p.nodeId, actor.taskId);
    if (!n) throw new PilineError("node/not-found", "Node not found.", 404);
    if (n.node_role !== "normal") throw new PilineError("node/not-claimable", "Start/End markers are not claimable.", 409);
    if (n.kind === "human") throw new PilineError("node/human-gate", "Human nodes are confirmed by the user, not claimed by agents.", 403);
    if (n.status === "completed") throw new PilineError("node/done", "Node is already completed.", 409);
    if (!n.is_ready && n.status !== "running") throw new PilineError("node/not-ready", "Node is not ready (dependencies pending).", 409);
    if (actor.role === "L2" && actor.nodeId && actor.nodeId !== n.id) {
      throw new PilineError("actor/node", "L2 can only claim its bound node.", 403);
    }
    const now = Date.now();
    const leaseMs = Number(p.leaseMs) > 0 ? Number(p.leaseMs) : 30 * 60 * 1e3;
    withImmediateTx(this.db, (tx) => {
      const lease = tx.prepare("SELECT * FROM node_leases WHERE node_id=?").get(n.id);
      if (lease && lease.session_id !== actor.sessionId && lease.expires_at > now) {
        throw new PilineError("node/lease-held", `Node is leased by another session until ${new Date(lease.expires_at).toISOString()}.`, 409);
      }
      if (lease) tx.prepare("DELETE FROM node_leases WHERE id=?").run(lease.id);
      tx.prepare("INSERT INTO node_leases (id,task_id,node_id,session_id,acquired_at,expires_at) VALUES (?,?,?,?,?,?)").run(randomUUID(), t.id, n.id, actor.sessionId, now, now + leaseMs);
      tx.prepare("UPDATE nodes SET status='running', is_ready=0, updated_at=? WHERE id=?").run(now, n.id);
      recordRevision(tx, { taskId: t.id, eventType: `node.claimed:${n.display_id}`, payload: { nodeId: n.id, by: actor.role } });
      this.event(tx, { taskId: t.id, nodeId: n.id, type: "node.claim", to: "running", note: `${actor.role} \u9886\u53D6\u79DF\u7EA6` });
    });
    this.noteChange();
    const node = this.db.prepare("SELECT * FROM nodes WHERE id=?").get(n.id);
    return { node: { ...node, statusLabel: statusOf(node.status) }, lease: { expiresAt: now + leaseMs }, by: actor.role };
  }
  completeNode(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    const t = this.taskById(actor.taskId);
    if (["completed", "terminated"].includes(t.status)) throw new PilineError("task/closed", "Task is already closed.", 409);
    const n = this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(p.nodeId, actor.taskId);
    if (!n) throw new PilineError("node/not-found", "Node not found.", 404);
    if (n.status === "completed") throw new PilineError("node/done", "Node is already completed.", 409);
    if (n.kind === "human") throw new PilineError("node/human-gate", "\u4EBA\u5DE5 Node \u53EA\u80FD\u7531\u7528\u6237\u901A\u8FC7 UI \u786E\u8BA4\uFF1BAgent \u8C03\u7528\u4E00\u5F8B\u62D2\u7EDD\u3002", 403);
    const evidence = String(p.evidence || "").trim();
    if (!evidence) throw new PilineError("node/evidence", "evidence is required to complete a node.");
    const lease = this.db.prepare("SELECT * FROM node_leases WHERE node_id=?").get(n.id);
    if (!lease || lease.session_id !== actor.sessionId || lease.expires_at <= Date.now()) {
      throw new PilineError("node/lease", "Claim the node first (piline_node_claim); the lease must be held by the caller.", 409);
    }
    const result = this.completeTask({ taskId: actor.taskId, nodeId: n.id, evidence });
    return { done: true, nodeId: n.id, evidenceBytes: evidence.length, state: result };
  }
  blockNode(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    const t = this.taskById(actor.taskId);
    if (["completed", "terminated"].includes(t.status)) throw new PilineError("task/closed", "Task is already closed.", 409);
    const n = this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(p.nodeId, actor.taskId);
    if (!n) throw new PilineError("node/not-found", "Node not found.", 404);
    const reason = String(p.reason || "").trim();
    if (!["external", "failed"].includes(reason)) {
      throw new PilineError("node/block-reason", "reason must be external | failed; human gates belong to the user.", 400);
    }
    if (n.kind === "human") throw new PilineError("node/human-gate", "Human gates cannot be blocked by agents.", 403);
    return withImmediateTx(this.db, (tx) => {
      tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(reason, n.id);
      tx.prepare("DELETE FROM node_leases WHERE node_id=?").run(n.id);
      recordRevision(tx, { taskId: t.id, eventType: `node.blocked:${n.display_id}`, payload: { nodeId: n.id, reason, note: String(p.note || "").slice(0, 300) } });
      this.event(tx, { taskId: t.id, nodeId: n.id, type: "node.block", from: n.status, to: "blocked", note: reason });
    });
    const l1 = this.l1SessionOf(t.id);
    if (l1) enqueueDispatch(this.db, { taskId: t.id, nodeId: n.id, targetSessionId: l1, targetRole: "L1", type: "node.blocked", payload: { nodeName: n.name, reason } });
    this.noteChange();
    return this.state(this.currentSessionId);
  }
  reworkNode(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1"], p.taskId || null);
    return this.reworkTask({ taskId: actor.taskId, nodeId: p.nodeId });
  }
  putArtifact(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    const t = this.taskById(actor.taskId);
    const kind = String(p.kind || "evidence").trim() || "evidence";
    const value = String(p.value ?? "");
    if (!value) throw new PilineError("artifact/value", "value is required.");
    const id = randomUUID();
    this.db.prepare(`INSERT INTO task_artifacts (id,task_id,node_id,kind,title,value,created_by_agent_instance_id)
      VALUES (?,?,?,?,?,?,?)`).run(id, t.id, p.nodeId || null, kind.slice(0, 64), String(p.title || "").slice(0, 200), value.slice(0, 2e5), actor.agentInstanceId || null);
    this.noteChange();
    return { id, taskId: t.id };
  }
  listArtifacts(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"], p.taskId || null);
    return this.db.prepare(`SELECT id,node_id nodeId,kind,title,value,created_at createdAt FROM task_artifacts
      WHERE task_id=? ORDER BY created_at DESC LIMIT ?`).all(actor.taskId, Math.min(Number(p.limit) > 0 ? Number(p.limit) : 50, 200));
  }
  taskDirFor(sessionId) {
    const actor = this.requireTaskActor(sessionId, ["L1", "L2"]);
    const t = this.taskById(actor.taskId);
    let dir = t.temp_dir;
    if (!dir) {
      dir = ensureTaskDir(this.workspaceObj.path, t);
      this.db.prepare("UPDATE tasks SET temp_dir=? WHERE id=?").run(dir, t.id);
      this.noteChange();
    }
    return { taskId: t.id, dir, prompt: taskTempPrompt(t, dir, actor.role, "") };
  }
  /* L1 binds a derived L2 child session to its task (+ optionally node/agent). */
  async bindL2(sessionId, p) {
    const actor = this.requireTaskActor(sessionId, ["L1"]);
    const t = this.taskById(actor.taskId);
    const childId = String(p.childSessionId || "").trim();
    if (!childId) throw new PilineError("bind/child", "childSessionId is required.");
    const known = (this.dshChildren.get(actor.sessionId) || []).some((c) => c.id === childId) || this.db.prepare("SELECT 1 FROM agent_sessions WHERE session_id=? AND parent_session_id=?").get(childId, actor.sessionId);
    if (!known && this.runtime?.subagents?.listDescendants) {
      try {
        const descendants = await this.runtime.subagents.listDescendants(this.workspaceObj.sessionIds?.[0] || actor.sessionId);
        if (!descendants.some((d) => String(d.id) === childId)) {
          throw new PilineError("bind/unknown-child", "childSessionId is not a known child of this L1.", 403);
        }
      } catch (error) {
        if (error instanceof PilineError) throw error;
        throw new PilineError("bind/unknown-child", "childSessionId is not a known child of this L1.", 403);
      }
    } else if (!known) {
      throw new PilineError("bind/unknown-child", "childSessionId is not a known child of this L1.", 403);
    }
    let agentRow = null;
    if (p.agentId) {
      agentRow = this.db.prepare("SELECT * FROM agents WHERE id=? AND deleted_at IS NULL").get(String(p.agentId));
      if (!agentRow || agentRow.kind !== "agent" || !["L2", "both"].includes(agentRow.tier)) {
        throw new PilineError("bind/agent", "agentId must be a workspace agent with tier L2 or both.", 400);
      }
    }
    let nodeId = p.nodeId ? String(p.nodeId) : null;
    if (nodeId) {
      const n = this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(nodeId, t.id);
      if (!n || n.kind !== "agent") throw new PilineError("bind/node", "nodeId must be an agent node of this task.", 400);
    }
    const instance = agentRow ? this.db.prepare("SELECT * FROM agent_instances WHERE task_id=? AND agent_id=?").get(t.id, agentRow.id) : null;
    this.bindTaskSession({
      taskId: t.id,
      role: "L2",
      sessionId: childId,
      parentSessionId: actor.sessionId,
      agentId: agentRow?.id || null,
      agentInstanceId: instance?.id || null,
      nodeId
    });
    if (instance && !instance.session_id) {
      this.db.prepare("UPDATE agent_instances SET session_id=?, status='active' WHERE id=?").run(childId, instance.id);
    }
    let refilled = [];
    if (instance) {
      const candidates = nodeId ? this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").all(nodeId, t.id) : this.db.prepare(`SELECT * FROM nodes WHERE task_id=? AND assignee_agent_instance_id=? AND kind='agent' AND node_role='normal'`).all(t.id, instance.id);
      refilled = candidates.filter((n) => n && n.kind !== "human" && n.node_role !== "end" && n.status !== "completed" && (n.is_ready === 1 || n.status === "running"));
      if (refilled.length) {
        withImmediateTx(this.db, (tx) => {
          for (const n of refilled) {
            enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: childId, targetRole: "L2", type: "node.ready", payload: { nodeName: n.name, requires: "self" } });
          }
        });
      }
    }
    this.noteChange();
    const dir = t.temp_dir || ensureTaskDir(this.workspaceObj.path, t);
    const nodeRow = nodeId ? this.db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(nodeId, t.id) : null;
    const l2Prompt = taskMissionPrompt(
      t,
      dir,
      "L2",
      agentRow?.display_name || agentRow?.name || "L2",
      l2HandoffLines(nodeRow)
    );
    return {
      taskId: t.id,
      childSessionId: childId,
      nodeId,
      agentId: agentRow?.id || null,
      readyNodeIds: refilled.map((n) => n.id),
      l2Prompt
    };
  }
  auditWrite(sessionId, tool, args, ok, error = "", callId = null) {
    if (callId) this.auditSeen.set(callId, true);
    try {
      this.ensure(sessionId || void 0);
      this.db.prepare("INSERT INTO agent_tool_audit (id,session_id,role,tool,args_json,ok,error) VALUES (?,?,?,?,?,?,?)").run(
        randomUUID(),
        String(sessionId || ""),
        this.roleOf(sessionId || this.currentSessionId)?.role || "",
        String(tool),
        JSON.stringify(args ?? {}).slice(0, 2e3),
        ok ? 1 : 0,
        String(error).slice(0, 400)
      );
    } catch {
    }
  }
  onSubagentStart(info) {
    if (!info?.id) return;
    const childId = String(info.id);
    const parentCandidate = [
      info.parentSessionId,
      info.parentId,
      typeof info.parent === "string" ? info.parent : info.parent?.sessionId ?? info.parent?.id,
      info.agent?.parentSessionId,
      info.session?.parentSessionId
    ].find((v) => typeof v === "string" && v);
    const parent = parentCandidate ? String(parentCandidate) : null;
    if (parent) {
      if (!this.dshChildren.has(parent)) this.dshChildren.set(parent, []);
      const kids = this.dshChildren.get(parent);
      if (!kids.some((c) => c.id === childId)) kids.push({ id: childId, name: "", at: Date.now() });
    }
    this.dshActivity.set(childId, { running: true, at: Date.now() });
    if (!parent) return;
    for (const store of this.stores.values()) {
      const row = store.db.prepare("SELECT * FROM agent_sessions WHERE session_id=?").get(parent);
      if (!row) continue;
      const childRole = row.role === "L1" ? "L2" : row.role === "L0" ? "L1" : "L2";
      store.db.prepare(`INSERT OR IGNORE INTO agent_sessions (id,workspace_id,task_id,role,session_id,parent_session_id,status)
        VALUES (?,?,?,?,?,?, 'active')`).run(randomUUID(), store.workspaceId, row.task_id ?? null, childRole, childId, parent);
      this.noteChange();
      return;
    }
  }
  onSubagentEnd(info) {
    if (!info?.id) return;
    const childId = String(info.id);
    this.dshActivity.set(childId, { running: false, at: Date.now() });
    const status = ["completed"].includes(info.stopReason) ? "completed" : ["error", "refusal"].includes(info.stopReason) ? "failed" : "closed";
    for (const store of this.stores.values()) {
      const db = store.db;
      const row = db.prepare("SELECT * FROM agent_sessions WHERE session_id=?").get(childId);
      if (!row) continue;
      withImmediateTx(db, (tx) => {
        tx.prepare("UPDATE agent_sessions SET status=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(status, row.id);
        if (row.role === "L1" && row.task_id) {
          const t = tx.prepare("SELECT * FROM tasks WHERE id=?").get(row.task_id);
          if (t && !["completed", "terminated"].includes(t.status)) {
            tx.prepare("UPDATE tasks SET status='blocked', status_reason='l1-exited', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
            recordRevision(tx, { taskId: t.id, eventType: "agent.exited", payload: { role: "L1", stopReason: info.stopReason || "" } });
            this.event(tx, { taskId: t.id, type: "agent.exited", note: `L1 \u63D0\u524D\u9000\u51FA\uFF08${info.stopReason || "unknown"}\uFF09\uFF0CTask blocked` });
            const l0 = tx.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L0' ORDER BY bound_at LIMIT 1").get(t.id)?.session_id;
            if (l0) enqueueDispatch(tx, { taskId: t.id, targetSessionId: l0, targetRole: "L0", type: "task.blocked", payload: { reason: "l1-exited", stopReason: info.stopReason || "" } });
          }
        }
        if (row.role === "L2" && row.task_id) {
          const l1 = tx.prepare("SELECT session_id FROM agent_sessions WHERE task_id=? AND role='L1' AND status='active' ORDER BY bound_at LIMIT 1").get(row.task_id)?.session_id;
          if (l1) enqueueDispatch(tx, { taskId: row.task_id, targetSessionId: l1, targetRole: "L1", type: "agent.exited", payload: { role: "L2", stopReason: info.stopReason || "" } });
        }
      });
      this.noteChange();
      return;
    }
  }
  onAgentStatus(payload) {
    const id = payload?.agent?.id;
    if (!id) return;
    this.dshActivity.set(String(id), { running: payload.status === "running", at: Date.now() });
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    try {
      this.dispatcher?.stop();
    } catch {
    }
    for (const fn of this.changeListeners) {
      try {
        fn(this.revision);
      } catch {
      }
    }
    this.changeListeners.clear();
    for (const store of this.stores.values()) {
      try {
        store.db.close();
      } catch {
      }
    }
    this.stores.clear();
    for (const lock of this.locks.reverse()) {
      try {
        lock.release();
      } catch {
      }
    }
    this.locks = [];
    try {
      this.global?.close();
    } catch {
    }
    this.global = null;
    this.db = null;
  }
  /* Change feed for the SSE route: a monotone revision bumped after every
     committed write, so any writer (UI, Agent tool, external HTTP) can wake
     every connected client. Pure in-memory notification; no state semantics. */
  currentRevision() {
    return this.revision;
  }
  noteChange() {
    this.revision += 1;
    for (const fn of [...this.changeListeners]) {
      try {
        fn(this.revision);
      } catch {
      }
    }
    return this.revision;
  }
  subscribeChanges(fn) {
    this.changeListeners.add(fn);
    return () => this.changeListeners.delete(fn);
  }
  state(sessionId) {
    this.ensure(sessionId);
    const db = this.db;
    const localAgents = db.prepare(`SELECT id,name,display_name,role,tier,kind,avatar_color,avatar_seed,base_prompt,model
      FROM agents WHERE deleted_at IS NULL AND id NOT LIKE 'clone:%' ORDER BY kind DESC, tier, name`).all().map((a) => ({
      id: a.id,
      name: a.name,
      displayName: a.display_name,
      role: a.role,
      tier: a.tier,
      kind: a.kind,
      avatarColor: a.avatar_color,
      avatarSeed: a.avatar_seed,
      basePrompt: a.base_prompt,
      model: a.model,
      skills: db.prepare("SELECT skill_key FROM agent_skills WHERE agent_id=? ORDER BY skill_key").all(a.id).map((x) => x.skill_key)
    }));
    const agents = [...localAgents, ...this.sharedAgents()];
    const localGraphs = db.prepare(`SELECT g.id,g.key,g.name,g.description,
        gv.id versionId,gv.version,gv.status versionStatus,gv.default_l1_agent_id defaultL1AgentId
      FROM graphs g LEFT JOIN graph_versions gv ON gv.id=(
        SELECT id FROM graph_versions WHERE graph_id=g.id ORDER BY version DESC LIMIT 1)
      WHERE g.archived_at IS NULL AND g.id NOT LIKE 'clone:%' ORDER BY g.created_at, g.key`).all();
    for (const g of localGraphs) {
      g.nodes = db.prepare(`SELECT n.id,n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,n.prompt,n.outcome,
          a.assignee_kind assigneeKind,a.agent_id agentId, ag.display_name agentName
        FROM graph_nodes n LEFT JOIN node_assignments a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key
        LEFT JOIN agents ag ON ag.id=a.agent_id
        WHERE n.graph_version_id=? ORDER BY n.node_role='start' DESC, n.layout_y, n.created_at`).all(g.versionId).map((n) => ({ ...n, role: n.nodeRole }));
      g.edges = db.prepare("SELECT id,from_key fromKey,to_key toKey,kind,label,guard_json guardJson,max_iterations maxIterations FROM graph_edges WHERE graph_version_id=? ORDER BY created_at").all(g.versionId);
    }
    const graphs = [...localGraphs, ...this.sharedGraphs()];
    const tasks = db.prepare(`SELECT t.id,t.display_id displayId,t.title,t.description,t.graph_id graphId,t.graph_version_id graphVersionId,t.l1_agent_id l1AgentId,
        t.status,t.status_reason statusReason,t.outcome,t.priority,t.cycle,t.temp_dir tempDir,t.revision,t.archived_at archivedAt,
        t.created_at createdAt,t.updated_at updatedAt,
        g.name graphName, gv.version graphVersion, ag.display_name ownerName
      FROM tasks t JOIN graphs g ON g.id=t.graph_id JOIN graph_versions gv ON gv.id=t.graph_version_id
      LEFT JOIN agents ag ON ag.id=t.l1_agent_id
      ORDER BY t.created_at DESC, t.display_id DESC`).all();
    for (const t of tasks) {
      t.status = statusOf(t.status);
      t.statusLabel = t.status;
      t.nodes = db.prepare(`SELECT n.id,n.display_id displayId,n.template_node_key templateKey,n.name,n.kind,n.node_role nodeRole,
          n.status,n.is_ready isReady,n.assignee_agent_id assigneeAgentId,n.blocked_reason blockedReason,
          n.layout_x x,n.layout_y y,n.updated_at updatedAt,ag.display_name assigneeName,ag.kind assigneeKind
        FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id
        WHERE n.task_id=? ORDER BY CASE n.node_role WHEN 'start' THEN 0 WHEN 'end' THEN 3 ELSE 1 END, n.display_id`).all(t.id).map((n) => ({ ...n, status: statusOf(n.status), statusLabel: statusOf(n.status) }));
      t.edges = db.prepare("SELECT id,from_node_id fromId,to_node_id toId,kind,label,current_iterations currentIterations,max_iterations maxIterations FROM node_edges WHERE task_id=? ORDER BY created_at").all(t.id);
      if (String(t.graphId).startsWith("clone:graph:")) t.graphId = `shared:graph:${String(t.graphId).slice("clone:graph:".length)}`;
    }
    const instances = db.prepare(`SELECT ai.id,ai.kind,ai.runtime_name runtimeName,ai.display_name displayName,ai.status,
        ai.session_id sessionId,ai.task_id taskId,ai.agent_id agentId, ai.is_task_owner isTaskOwner,
        COALESCE(NULLIF(a.display_name,''),a.name) agentName, t.display_id taskDisplay
      FROM agent_instances ai JOIN agents a ON a.id=ai.agent_id LEFT JOIN tasks t ON t.id=ai.task_id
      ORDER BY ai.spawned_at DESC`).all();
    return {
      instances,
      agentTree: buildAgentTree(this),
      workspace: { id: this.workspaceId, name: basename(this.workspaceObj.path), path: this.workspaceObj.path },
      agents,
      graphs,
      tasks,
      serverTime: iso(Date.now())
    };
  }
  action(body) {
    this.ensure(body?.sessionId);
    const type = body?.type;
    const p = body?.payload || {};
    if (!type) throw new PilineError("action/missing", "Missing action type.");
    if (type === "task.create") return this.createTask(p);
    if (type === "task.run") {
      const live = this.runtime?.agents?.get?.(body?.sessionId) || null;
      return (async () => {
        const run = await this.runTask(p, live);
        const state = this.state(this.currentSessionId);
        return { ...state, run };
      })();
    }
    if (type === "task.start") return this.startTask(p);
    if (type === "task.update") return this.updateTaskUI(p);
    if (type === "task.archive") return this.archiveTaskUI(p);
    if (type === "task.pause") return this.pauseTask(p);
    if (type === "task.resume") return this.resumeTask(p);
    if (type === "task.gate") return this.applyHumanGate(p);
    if (type === "task.complete") return this.completeTask(p);
    if (type === "task.terminate") return this.terminateTask(p);
    if (type === "task.rework") return this.reworkTask(p);
    if (type === "agent.avatar") return this.setAvatar(p);
    if (type === "graph.create") return this.createGraph(p);
    if (type === "graph.publish") return this.publishGraph(p);
    if (type === "graph.save") return this.saveGraph(p);
    if (type === "graph.newDraft") return this.newDraft(p);
    if (type === "graph.copyGlobal") {
      const source = String(p.globalId || p.graphId || "").replace(/^shared:graph:/, "");
      this.cloneGlobalGraph(source, true);
      return this.state(this.currentSessionId);
    }
    if (type === "agent.save") return this.setAgent(p);
    if (type === "agent.create") return this.createAgent(p);
    if (type === "agent.delete") return this.deleteAgent(p);
    if (type === "agent.copyGlobal") {
      const source = String(p.globalId || p.agentId || "").replace(/^shared:agent:/, "");
      const a = this.global.prepare("SELECT * FROM global_agents WHERE id=? AND deleted_at IS NULL").get(source);
      if (!a) throw new PilineError("agent/not-found", "Shared agent not found.", 404);
      const id = randomUUID();
      let name = a.name;
      let n = 2;
      while (this.db.prepare("SELECT 1 FROM agents WHERE workspace_id=? AND name=? AND deleted_at IS NULL").get(this.workspaceId, name)) name = `${a.name}-copy${n++}`;
      this.db.prepare(`INSERT INTO agents (id,workspace_id,kind,tier,name,display_name,role,avatar_color,avatar_seed,base_prompt,model)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
        id,
        this.workspaceId,
        a.kind,
        a.tier,
        name,
        a.display_name || name,
        a.role || "",
        a.avatar_color || "#64748b",
        a.avatar_seed || name,
        a.base_prompt || "",
        a.model || ""
      );
      for (const sk of this.global.prepare("SELECT skill_key FROM global_agent_skills WHERE agent_id=?").all(source)) {
        this.db.prepare("INSERT INTO agent_skills (id,agent_id,skill_key) VALUES (?,?,?)").run(randomUUID(), id, sk.skill_key);
      }
      return this.state(this.currentSessionId);
    }
    throw new PilineError("action/unknown", `Unknown action: ${type}`);
  }
  event(tx, { taskId, nodeId, type, note = "", from = null, to = null } = {}) {
    tx.prepare("INSERT INTO events (id,task_id,node_id,subject_kind,type,from_status,to_status,note) VALUES (?,?,?,?,?,?,?,?)").run(randomUUID(), taskId, nodeId ?? null, nodeId ? "node" : "task", type, from ?? null, to ?? null, note);
  }
  createTask(p) {
    this.createTaskRow(p);
    return this.state(this.currentSessionId);
  }
  /* Shared insert used by the panel action and by piline_run; returns the row. */
  createTaskRow(p) {
    const db = this.db;
    let graphId = p.graphId;
    const title = String(p.title || "").trim();
    if (!graphId || !title) throw new PilineError("task/invalid", "Graph and title are required.");
    if (String(graphId).startsWith("shared:graph:")) {
      graphId = this.cloneGlobalGraph(String(graphId).slice("shared:graph:".length)).graphId;
    }
    const version = db.prepare(`SELECT * FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1`).get(graphId);
    if (!version) throw new PilineError("graph/unpublished", "Publish a workflow version before creating a task.");
    const g = db.prepare("SELECT * FROM graphs WHERE id=?").get(graphId);
    const priority = normalizePriority(p.priority);
    const cycle = normalizeCycle(p.cycle);
    const description = normalizeDescription(p.description);
    if (!description.trim()) {
      throw new PilineError("task/invalid", "description is required: \u5B83\u4F1A\u4F5C\u4E3A\u4EFB\u52A1\u6B63\u6587\u5199\u8FDB L1/L2 \u6D3E\u5DE5 prompt\u3002");
    }
    const taskId = randomUUID();
    return withImmediateTx(db, (tx) => {
      const meta = tx.prepare("SELECT next_task_seq FROM workspace_meta WHERE id=1").get();
      const seq = meta.next_task_seq;
      tx.prepare("UPDATE workspace_meta SET next_task_seq=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=1").run(seq + 1);
      const displayId = `T${String(seq).padStart(2, "0")}`;
      tx.prepare(`INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,description,l1_agent_id,priority,cycle)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(taskId, this.workspaceId, displayId, "piline", g.id, version.id, title, description, version.default_l1_agent_id, priority, cycle);
      const dir = ensureTaskDir(this.workspaceObj.path, { id: taskId, display_id: displayId, title, graph_version_id: version.id, temp_dir: null });
      tx.prepare("UPDATE tasks SET temp_dir=? WHERE id=?").run(dir, taskId);
      const rootSession = `piline:${taskId}`;
      const l1Agent = tx.prepare("SELECT * FROM agents WHERE id=?").get(version.default_l1_agent_id);
      const l1InstanceId = randomUUID();
      tx.prepare(`INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,kind,is_task_owner,depth,seq,runtime_name,display_name,path,status)
        VALUES (?,?,?,?,?, 'L1', 1, 1, 0, ?, ?, 'root', 'active')`).run(
        l1InstanceId,
        this.workspaceId,
        rootSession,
        taskId,
        version.default_l1_agent_id,
        `aud-${displayId.toLowerCase()}`,
        l1Agent?.display_name || l1Agent?.name || "L1"
      );
      tx.prepare("UPDATE tasks SET l1_agent_instance_id=? WHERE id=?").run(l1InstanceId, taskId);
      const l2ByAgent = /* @__PURE__ */ new Map();
      const l2Instance = (agentId) => {
        if (!agentId || agentId === version.default_l1_agent_id) return l1InstanceId;
        if (l2ByAgent.has(agentId)) return l2ByAgent.get(agentId);
        const a = tx.prepare("SELECT * FROM agents WHERE id=?").get(agentId);
        if (!a || a.kind !== "agent" || !["L2"].includes(a.tier)) return l1InstanceId;
        const id = randomUUID();
        tx.prepare(`INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,parent_agent_instance_id,kind,is_task_owner,depth,seq,runtime_name,display_name,path,status)
          VALUES (?,?,?,?,?,?, 'L2', 0, 2, 1, ?, ?, ?, 'active')`).run(
          id,
          this.workspaceId,
          rootSession,
          taskId,
          agentId,
          l1InstanceId,
          `dev-${a.name}`,
          a.display_name || a.name,
          `root/dev-${a.name}`
        );
        l2ByAgent.set(agentId, id);
        return id;
      };
      const nodes = tx.prepare("SELECT * FROM graph_nodes WHERE graph_version_id=? ORDER BY created_at").all(version.id);
      const assign = new Map(tx.prepare("SELECT * FROM node_assignments WHERE graph_version_id=?").all(version.id).map((a) => [a.node_key, a]));
      const ids = /* @__PURE__ */ new Map();
      let normal = 0;
      for (const n of nodes) {
        const id = randomUUID();
        ids.set(n.key, id);
        const display = n.node_role === "start" ? "S" : n.node_role === "end" ? "E" : String(++normal);
        const a = assign.get(n.key);
        let agentId = null;
        if (n.node_role === "normal") {
          if (!a) throw new PilineError("graph/assignment", `Node ${n.key} has no assignment.`);
          agentId = a.assignee_kind === "l1_owner" ? version.default_l1_agent_id : a.agent_id;
        }
        const instanceId = agentId ? l2Instance(agentId) : null;
        tx.prepare(`INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,assignee_agent_instance_id,prompt,layout_x,layout_y)
          VALUES (?,?,?,?,?,?,?, 'not_started', 0, ?,?,?,?,?)`).run(id, taskId, display, n.key, n.name, n.kind, n.node_role, agentId, instanceId, n.prompt, n.layout_x, n.layout_y);
      }
      for (const e of tx.prepare("SELECT * FROM graph_edges WHERE graph_version_id=?").all(version.id)) {
        tx.prepare(`INSERT INTO node_edges (id,task_id,from_node_id,to_node_id,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), taskId, ids.get(e.from_key), ids.get(e.to_key), e.kind, e.guard_json, e.max_iterations, e.label);
      }
      this.event(tx, { taskId, type: "task.create", note: `\u4ECE ${g.name} \u521B\u5EFA` });
      return tx.prepare("SELECT * FROM tasks WHERE id=?").get(taskId);
    });
  }
  startTask(p) {
    const db = this.db;
    const t = db.prepare("SELECT * FROM tasks WHERE id=?").get(p.taskId);
    if (!t) throw new PilineError("task/not-found", "Task not found.", 404);
    return withImmediateTx(db, (tx) => {
      if (t.status === "not_started") tx.prepare("UPDATE tasks SET status='running', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
      const start = tx.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(t.id);
      if (start && start.status !== "completed") tx.prepare("UPDATE nodes SET status='completed', is_ready=0, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(start.id);
      const targets = start ? tx.prepare("SELECT n.* FROM node_edges e JOIN nodes n ON n.id=e.to_node_id WHERE e.task_id=? AND e.from_node_id=? AND e.kind='flow'").all(t.id, start.id) : [];
      for (const target of targets) {
        if (target.kind === "human") tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=? AND status='not_started'").run(target.id);
        else tx.prepare("UPDATE nodes SET is_ready=1 WHERE id=? AND status='not_started'").run(target.id);
      }
      const ready = targets.filter((target) => target.kind !== "human");
      this.dispatchForTargets(tx, { ...t, status: "running" }, ready, { completedNode: null });
      this.event(tx, { taskId: t.id, nodeId: targets[0]?.id, type: "task.start", note: "\u5F00\u59CB\u63A8\u8FDB" });
      return this.state(this.currentSessionId);
    });
  }
  completeTask(p) {
    const db = this.db;
    const t = db.prepare("SELECT * FROM tasks WHERE id=?").get(p.taskId);
    const n = db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(p.nodeId, p.taskId);
    if (!t || !n) throw new PilineError("node/not-found", "Task or node not found.", 404);
    return withImmediateTx(db, (tx) => {
      tx.prepare("UPDATE nodes SET status='completed', is_ready=0, blocked_reason=NULL, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
      this.event(tx, { taskId: t.id, nodeId: n.id, type: "node.complete", from: n.status, to: "completed" });
      const outs = tx.prepare("SELECT e.to_node_id toId, n.* FROM node_edges e JOIN nodes n ON n.id=e.to_node_id WHERE e.task_id=? AND e.from_node_id=? AND e.kind='flow'").all(t.id, n.id);
      const advanced = [];
      for (const target of outs) {
        const incoming = tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(t.id, target.id);
        if (incoming.every((x) => x.status === "completed")) {
          advanced.push(target);
          if (target.node_role === "end") {
            tx.prepare("UPDATE nodes SET status='completed', is_ready=0, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(target.id);
            tx.prepare("UPDATE tasks SET status='completed', outcome='success', completed_end_node_id=?, closed_at=CAST(strftime('%s','now') AS INTEGER)*1000, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(target.id, t.id);
            this.event(tx, { taskId: t.id, nodeId: target.id, type: "task.complete", note: "End \u81EA\u52A8\u5B8C\u6210" });
          } else if (target.kind === "human") {
            tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=? AND status='not_started'").run(target.id);
          } else {
            tx.prepare("UPDATE nodes SET is_ready=1 WHERE id=? AND status='not_started'").run(target.id);
          }
        }
      }
      const fresh = tx.prepare("SELECT * FROM tasks WHERE id=?").get(t.id);
      this.dispatchForTargets(tx, fresh, advanced, { completedNode: n, evidence: p.evidence || "" });
      tx.prepare("UPDATE tasks SET updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
      return this.state(this.currentSessionId);
    });
  }
  terminateTask(p) {
    const db = this.db;
    const t = db.prepare("SELECT * FROM tasks WHERE id=?").get(p.taskId);
    if (!t) throw new PilineError("task/not-found", "Task not found.", 404);
    return withImmediateTx(db, (tx) => {
      tx.prepare("UPDATE tasks SET status='terminated', outcome='cancel', closed_at=CAST(strftime('%s','now') AS INTEGER)*1000, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
      tx.prepare("UPDATE nodes SET status='not_started', is_ready=0, blocked_reason=NULL WHERE task_id=? AND status IN ('running','blocked')").run(t.id);
      tx.prepare("UPDATE dispatches SET state='dead', last_error='task terminated', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE task_id=? AND state='pending'").run(t.id);
      recordRevision(tx, { taskId: t.id, eventType: "task.terminate", payload: {} });
      this.event(tx, { taskId: t.id, type: "task.terminate", note: "\u624B\u52A8\u7EC8\u6B62" });
      return this.state(this.currentSessionId);
    });
  }
  reworkTask(p) {
    const db = this.db;
    const n = db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(p.nodeId, p.taskId);
    if (!n) throw new PilineError("node/not-found", "Node not found.", 404);
    const edge = db.prepare("SELECT * FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(p.taskId, n.id);
    if (!edge) throw new PilineError("rework/edge", "Node has no incoming rework edge.", 409);
    if (edge.current_iterations >= edge.max_iterations) throw new PilineError("rework/limit", "Rework iteration limit reached.", 409);
    withImmediateTx(db, (tx) => {
      tx.prepare("UPDATE nodes SET status='not_started', is_ready=1, blocked_reason=NULL, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
      tx.prepare("UPDATE tasks SET status='running', outcome=NULL, closed_at=NULL, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=? AND status='completed'").run(p.taskId);
      tx.prepare("UPDATE node_edges SET current_iterations=current_iterations+1 WHERE id=?").run(edge.id);
      recordRevision(tx, { taskId: p.taskId, eventType: "task.rework", payload: { nodeId: n.id, name: n.name } });
      this.event(tx, { taskId: p.taskId, nodeId: n.id, type: "task.rework", note: "\u663E\u5F0F\u8FD4\u5DE5" });
    });
    reconcileTasks(db);
    return this.state(this.currentSessionId);
  }
  setAvatar(p) {
    const db = this.db;
    const a = db.prepare("SELECT * FROM agents WHERE id=?").get(p.agentId);
    if (!a) throw new PilineError("agent/not-found", "Agent not found.", 404);
    const seed = String(p.seed || "").trim();
    if (!seed) throw new PilineError("agent/seed", "Seed is required.");
    db.prepare("UPDATE agents SET avatar_seed=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(seed, a.id);
    return this.state(this.currentSessionId);
  }
  deleteAgent(p) {
    const db = this.db;
    const a = db.prepare("SELECT * FROM agents WHERE id=? AND deleted_at IS NULL").get(String(p.agentId || ""));
    if (!a) throw new PilineError("agent/not-found", "Agent not found.", 404);
    if (String(a.id).startsWith("clone:") || String(a.id).startsWith("shared:")) throw new PilineError("agent/shared", "Shared agents are read-only; copy them into the workspace first.", 409);
    if (!p.confirm) return { confirmationNeeded: true, message: `\u5C06\u8F6F\u5220 Agent ${a.name}\uFF1B\u8BF7\u786E\u8BA4\u540E\u5E26 confirm:true \u91CD\u8BD5\u3002` };
    const refs = db.prepare("SELECT (SELECT count(*) FROM graph_versions WHERE default_l1_agent_id=?)+(SELECT count(*) FROM tasks WHERE l1_agent_id=?)+(SELECT count(*) FROM node_assignments WHERE agent_id=?) n").get(a.id, a.id, a.id).n;
    if (refs) throw new PilineError("agent/in-use", `\u88AB ${refs} \u5904\u5F15\u7528\uFF08\u7248\u672C\u9ED8\u8BA4 L1/Task/\u8282\u70B9\u6307\u6D3E\uFF09\uFF0C\u7981\u6B62\u5220\u9664\u3002`, 409);
    db.prepare("UPDATE agents SET deleted_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(a.id);
    return this.state(this.currentSessionId);
  }
  setAgent(p) {
    const db = this.db;
    const a = db.prepare("SELECT * FROM agents WHERE id=?").get(p.agentId);
    if (!a) throw new PilineError("agent/not-found", "Agent not found.", 404);
    if (String(a.id).startsWith("clone:")) throw new PilineError("agent/shared", "Shared agents are read-only; copy them into the workspace first.", 409);
    const name = String(p.name || a.name).trim();
    if (!name) throw new PilineError("agent/name", "Agent name is required.");
    const tier = a.kind === "human" ? "human" : ["L1", "L2", "both"].includes(p.tier) ? p.tier : a.tier;
    if (a.kind === "agent" && !["L1", "both"].includes(tier)) {
      const used = db.prepare("SELECT 1 FROM graph_versions WHERE default_l1_agent_id=? UNION ALL SELECT 1 FROM tasks WHERE l1_agent_id=? LIMIT 1").get(a.id, a.id);
      if (used) throw new PilineError("agent/tier", "This agent is an L1 owner/default; keep tier L1 or both.", 409);
    }
    db.prepare(`UPDATE agents SET name=?,display_name=?,role=?,tier=?,model=?,avatar_color=?,avatar_seed=?,base_prompt=?,updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?`).run(name, p.displayName || name, p.role ?? a.role, tier, p.model ?? a.model, p.avatarColor || a.avatar_color, p.avatarSeed || a.avatar_seed, p.basePrompt ?? a.base_prompt, a.id);
    if (Array.isArray(p.skills)) {
      db.prepare("DELETE FROM agent_skills WHERE agent_id=?").run(a.id);
      for (const key of p.skills) if (String(key || "").trim()) db.prepare("INSERT INTO agent_skills (id,agent_id,skill_key) VALUES (?,?,?)").run(randomUUID(), a.id, String(key).trim());
    }
    return this.state(this.currentSessionId);
  }
  newDraft(p) {
    const db = this.db;
    const gid = p.graphId;
    const g = db.prepare("SELECT * FROM graphs WHERE id=?").get(gid);
    if (!g) throw new PilineError("graph/not-found", "Workflow not found.", 404);
    const current = db.prepare("SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1").get(gid);
    if (!current) throw new PilineError("version/not-found", "No workflow version.");
    if (current.status === "draft") return this.state(this.currentSessionId);
    return withImmediateTx(db, (tx) => {
      const id = randomUUID();
      const version = current.version + 1;
      tx.prepare(`INSERT INTO graph_versions (id,graph_id,version,status,based_on_version_id,default_l1_agent_id)
        VALUES (?,?,?, 'draft', ?, ?)`).run(id, gid, version, current.id, current.default_l1_agent_id);
      for (const n of tx.prepare("SELECT * FROM graph_nodes WHERE graph_version_id=?").all(current.id)) {
        tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(), id, n.key, n.name, n.kind, n.node_role, n.layout_x, n.layout_y, n.prompt, n.outcome, n.config_json);
      }
      for (const a of tx.prepare("SELECT * FROM node_assignments WHERE graph_version_id=?").all(current.id)) {
        tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
          VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), id, a.node_key, a.node_kind, a.assignee_kind, a.agent_id, a.agent_snapshot_json);
      }
      for (const e of tx.prepare("SELECT * FROM graph_edges WHERE graph_version_id=?").all(current.id)) {
        tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), id, e.from_key, e.to_key, e.kind, e.guard_json, e.max_iterations, e.label);
      }
      return this.state(this.currentSessionId);
    });
  }
  createAgent(p) {
    const name = String(p.name || "").trim();
    if (!name) throw new PilineError("agent/name", "Agent name is required.");
    const kind = p.kind === "human" ? "human" : "agent";
    const tier = kind === "human" ? "human" : ["L1", "L2", "both"].includes(p.tier) ? p.tier : "L2";
    this.db.prepare(`INSERT INTO agents (id,workspace_id,kind,tier,name,display_name,role,avatar_color,avatar_seed,base_prompt,model)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(), this.workspaceId, kind, tier, name, p.displayName || name, p.role || "", p.avatarColor || "#64748b", p.avatarSeed || name, p.basePrompt || "", p.model || "");
    return this.state(this.currentSessionId);
  }
  createGraph(p) {
    const name = String(p.name || "").trim();
    if (!name) throw new PilineError("graph/name", "Workflow name is required.");
    const db = this.db;
    const key = `graph-${Date.now().toString(36)}`;
    return withImmediateTx(db, (tx) => {
      tx.prepare("INSERT INTO graphs (id,workspace_id,key,name,description) VALUES (?,?,?,?,?)").run(randomUUID(), this.workspaceId, key, name, p.description || "");
      const g = tx.prepare("SELECT id FROM graphs WHERE workspace_id=? AND key=?").get(this.workspaceId, key);
      const v = randomUUID();
      tx.prepare(`INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,?,?)`).run(v, g.id, 1, "draft", "auditor");
      tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y) VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), v, "start", "\u5F00\u59CB", "marker", "start", 180, 0);
      tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y) VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), v, "end", "\u5B8C\u6210", "marker", "end", 180, 180);
      return this.state(this.currentSessionId);
    });
  }
  saveGraph(p) {
    const db = this.db;
    const v = db.prepare("SELECT * FROM graph_versions WHERE id=?").get(p.versionId);
    if (!v) throw new PilineError("version/not-found", "Version not found.", 404);
    if (v.status !== "draft") throw new PilineError("version/published", "Published versions are immutable; create a new draft.");
    const nodes = Array.isArray(p.nodes) ? p.nodes : [];
    const edges = Array.isArray(p.edges) ? p.edges : [];
    if (nodes.filter((n) => n.nodeRole === "start").length !== 1 || nodes.filter((n) => n.nodeRole === "end").length !== 1) throw new PilineError("graph/endpoints", "Exactly one Start and one End are required.");
    const keys = /* @__PURE__ */ new Set();
    const keyRe = /^[A-Za-z0-9_-]{1,64}$/;
    for (const n of nodes) {
      if (!n.key || !keyRe.test(String(n.key)) || keys.has(n.key)) throw new PilineError("graph/key", "Node keys must be unique 1-64 safe characters.");
      keys.add(n.key);
      if (n.nodeRole === "normal" && !["agent", "human"].includes(n.kind)) throw new PilineError("graph/kind", "Normal nodes must be agent or human.");
    }
    for (const e of edges) {
      if (!keyRe.test(String(e.fromKey)) || !keyRe.test(String(e.toKey)) || !keys.has(e.fromKey) || !keys.has(e.toKey) || e.fromKey === e.toKey) throw new PilineError("graph/edge", "Edge endpoints must be distinct safe existing nodes.");
    }
    return withImmediateTx(db, (tx) => {
      tx.prepare("DELETE FROM graph_edges WHERE graph_version_id=?").run(v.id);
      tx.prepare("DELETE FROM node_assignments WHERE graph_version_id=?").run(v.id);
      tx.prepare("DELETE FROM graph_nodes WHERE graph_version_id=?").run(v.id);
      for (const n of nodes) {
        const role = n.nodeRole || "normal";
        const kind = role === "normal" ? n.kind : "marker";
        tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(), v.id, n.key, n.name || n.key, kind, role, Number(n.x) || 0, Number(n.y) || 0, n.prompt || "", n.outcome || null, n.configJson || "{}");
        if (role === "normal") {
          const assigneeKind = n.assigneeKind || (kind === "human" ? "human" : "agent");
          let agentId = assigneeKind === "l1_owner" ? null : n.agentId || null;
          if (assigneeKind !== "l1_owner" && String(agentId || "").startsWith("shared:agent:")) {
            const cloned = this.ensureCloneAgent(tx, String(agentId).slice("shared:agent:".length));
            agentId = cloned?.id || null;
          }
          if (assigneeKind !== "l1_owner" && !agentId) throw new PilineError("graph/assignment", `Node ${n.key} needs an agent.`);
          const agent = agentId ? tx.prepare("SELECT name FROM agents WHERE id=?").get(agentId) : null;
          tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
            VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), v.id, n.key, kind, assigneeKind, agentId, agent ? JSON.stringify({ name: agent.name }) : "{}");
        }
      }
      for (const e of edges) {
        tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), v.id, e.fromKey, e.toKey, e.kind || "flow", e.guardJson || null, e.maxIterations || null, e.label || "");
      }
      if (p.name || p.description !== void 0) {
        tx.prepare("UPDATE graphs SET name=COALESCE(?,name), description=COALESCE(?,description), updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(p.name || null, p.description ?? null, v.graph_id);
      }
      if (p.defaultL1AgentId) {
        let defaultId = p.defaultL1AgentId;
        if (String(defaultId).startsWith("shared:agent:")) defaultId = this.ensureCloneAgent(tx, String(defaultId).slice("shared:agent:".length))?.id;
        const defAgent = defaultId ? tx.prepare("SELECT kind,tier FROM agents WHERE id=?").get(defaultId) : null;
        if (!defAgent || defAgent.kind !== "agent" || !["L1", "both"].includes(defAgent.tier)) throw new PilineError("graph/l1", "Default L1 must be an Agent with tier L1 or both.");
        tx.prepare("UPDATE graph_versions SET default_l1_agent_id=? WHERE id=?").run(defaultId, v.id);
      }
      return this.state(this.currentSessionId);
    });
  }
  publishGraph(p) {
    const db = this.db;
    const v = db.prepare("SELECT * FROM graph_versions WHERE id=?").get(p.versionId);
    if (!v) throw new PilineError("version/not-found", "Version not found.", 404);
    if (v.status === "published") return this.state(this.currentSessionId);
    assertFlowConnected(db, "graph_nodes", "graph_edges", v.id);
    return withImmediateTx(db, (tx) => {
      tx.prepare("UPDATE graph_versions SET status='published', published_at=CAST(strftime('%s','now') AS INTEGER)*1000, published_by='panel' WHERE id=?").run(v.id);
      return this.state(this.currentSessionId);
    });
  }
  exportWorkflow(p) {
    this.ensure(p.sessionId);
    if (String(p.graphId || "").startsWith("shared:graph:")) return this.exportGlobalWorkflow({ graphId: String(p.graphId).slice("shared:graph:".length) });
    const db = this.db;
    const g = db.prepare("SELECT * FROM graphs WHERE id=?").get(p.graphId);
    if (!g) throw new PilineError("graph/not-found", "Workflow not found.", 404);
    const v = db.prepare("SELECT * FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(g.id) || db.prepare("SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1").get(g.id);
    if (!v) throw new PilineError("version/not-found", "No workflow version.");
    const nodes = db.prepare("SELECT key,name,kind,node_role nodeRole,layout_x x,layout_y y,prompt,outcome,config_json configJson FROM graph_nodes WHERE graph_version_id=? ORDER BY created_at").all(v.id);
    const edges = db.prepare("SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM graph_edges WHERE graph_version_id=? ORDER BY created_at").all(v.id);
    const assignments = db.prepare(`SELECT a.node_key nodeKey,a.node_kind nodeKind,a.assignee_kind assigneeKind,a.agent_id agentId,ag.name agentName
      FROM node_assignments a LEFT JOIN agents ag ON ag.id=a.agent_id WHERE a.graph_version_id=?`).all(v.id);
    const names = new Set(assignments.map((a) => a.agentName).filter(Boolean));
    names.add((db.prepare("SELECT name FROM agents WHERE id=?").get(v.default_l1_agent_id) || {}).name || "auditor");
    const agents = [...names].map((name) => db.prepare("SELECT * FROM agents WHERE name=? AND deleted_at IS NULL").get(name)).filter(Boolean).map((a) => ({
      name: a.name,
      displayName: a.display_name,
      role: a.role,
      tier: a.tier,
      kind: a.kind,
      model: a.model,
      avatarColor: a.avatar_color,
      avatarSeed: a.avatar_seed,
      basePrompt: a.base_prompt,
      skills: db.prepare("SELECT skill_key skillKey, required FROM agent_skills WHERE agent_id=? ORDER BY skill_key").all(a.id)
    }));
    const defaultL1 = db.prepare("SELECT name FROM agents WHERE id=?").get(v.default_l1_agent_id)?.name || "auditor";
    return {
      format: "piline.workflow",
      formatVersion: 1,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      graph: { key: g.key, name: g.name, description: g.description },
      version: { number: v.version, defaultL1Agent: defaultL1 },
      defaultL1Agent: defaultL1,
      nodes,
      edges,
      assignments,
      agents
    };
  }
  importWorkflow(p) {
    this.ensure(p.sessionId);
    const db = this.db;
    const data = p?.workflow || p;
    if (!data || data.format !== "piline.workflow" || data.formatVersion !== 1) throw new PilineError("import/format", "Unsupported workflow file.");
    if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)) throw new PilineError("import/nodes", "Workflow has no nodes/edges.");
    if (!data.nodes.some((n) => n.nodeRole === "start") || !data.nodes.some((n) => n.nodeRole === "end")) throw new PilineError("import/endpoints", "Workflow needs exactly one Start and one End.");
    const keyRe = /^[A-Za-z0-9_-]{1,64}$/;
    const importedKeys = /* @__PURE__ */ new Set();
    for (const n of data.nodes) {
      if (!n.key || !keyRe.test(String(n.key)) || importedKeys.has(n.key)) throw new PilineError("import/key", "Imported node keys must be unique safe 1-64 characters.");
      importedKeys.add(n.key);
    }
    for (const e of data.edges) if (!importedKeys.has(e.fromKey) || !importedKeys.has(e.toKey)) throw new PilineError("import/edge", "Imported edge endpoints are missing.");
    const existing = new Set(db.prepare("SELECT key FROM graphs WHERE workspace_id=?").all(this.workspaceId).map((x) => x.key));
    let key = String(data.graph?.key || "imported").replace(/[^A-Za-z0-9_-]/g, "-") || "imported";
    if (existing.has(key)) {
      let i = 2;
      while (existing.has(`${key}-${i}`)) i++;
      key = `${key}-${i}`;
    }
    const agentByName = new Map(db.prepare("SELECT * FROM agents WHERE deleted_at IS NULL").all().map((a) => [a.name, a]));
    const human = [...agentByName.values()].find((a) => a.kind === "human");
    const ensureAgent = (snap, fallbackKind) => {
      if (!snap) return null;
      if (snap.name && agentByName.has(snap.name)) return agentByName.get(snap.name);
      if (fallbackKind === "human" && human) return human;
      const id = `import-${randomUUID()}`;
      const kind = snap.kind === "human" ? "human" : fallbackKind === "human" ? "human" : "agent";
      const tier = kind === "human" ? "human" : snap.tier || "L2";
      const name = snap.name || `agent-${id.slice(-6)}`;
      db.prepare(`INSERT INTO agents (id,workspace_id,kind,tier,name,display_name,role,avatar_color,avatar_seed,base_prompt,model)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
        id,
        this.workspaceId,
        kind,
        tier,
        name,
        snap.displayName || name,
        snap.role || "",
        snap.avatarColor || "#64748b",
        snap.avatarSeed || name,
        snap.basePrompt || "",
        snap.model || ""
      );
      const a = db.prepare("SELECT * FROM agents WHERE id=?").get(id);
      agentByName.set(name, a);
      return a;
    };
    const defaultAgent = ensureAgent(data.agents?.find((a) => a.name === data.defaultL1Agent) || { name: data.defaultL1Agent }, "agent") || [...agentByName.values()].find((a) => a.kind === "agent" && ["L1", "both"].includes(a.tier));
    if (!defaultAgent) throw new PilineError("import/l1", "No L1 agent for the imported workflow.");
    const graphId = randomUUID();
    const versionId = randomUUID();
    return withImmediateTx(db, (tx) => {
      tx.prepare("INSERT INTO graphs (id,workspace_id,key,name,description) VALUES (?,?,?,?,?)").run(graphId, this.workspaceId, key, data.graph?.name || "\u5BFC\u5165\u7684\u5DE5\u4F5C\u6D41", data.graph?.description || "");
      tx.prepare(`INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,?,?)`).run(versionId, graphId, 1, "draft", defaultAgent.id);
      for (const n of data.nodes) {
        tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
          randomUUID(),
          versionId,
          n.key,
          n.name || n.key,
          n.kind || (n.nodeRole === "normal" ? "agent" : "marker"),
          n.nodeRole || "normal",
          n.x || 0,
          n.y || 0,
          n.prompt || "",
          n.outcome || null,
          n.configJson || "{}"
        );
      }
      for (const a of data.assignments || []) {
        const snap = data.agents?.find((x) => x.name === a.agentName) || (a.agentName ? { name: a.agentName, kind: a.nodeKind } : null);
        const agent = a.assigneeKind === "l1_owner" ? null : ensureAgent(snap, a.nodeKind);
        tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
          VALUES (?,?,?,?,?,?,?)`).run(
          randomUUID(),
          versionId,
          a.nodeKey,
          a.nodeKind,
          a.assigneeKind,
          agent?.id || null,
          JSON.stringify(agent ? { name: agent.name, avatarSeed: agent.avatar_seed } : {})
        );
      }
      for (const e of data.edges) {
        tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), versionId, e.fromKey, e.toKey, e.kind || "flow", e.guardJson || null, e.maxIterations || null, e.label || "");
      }
      return this.state(this.currentSessionId);
    });
  }
}
export {
  PilineError,
  PilineService,
  reconcileTasks
};
