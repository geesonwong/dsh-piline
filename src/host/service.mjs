// PiLine Host data service. It owns the two SQLite files for the current
// workspace and exposes a small JSON surface to the panel. No task/session IDs
// leave through workflow export.

import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { basename, join } from 'node:path';
import { withImmediateTx } from './db.mjs';
import { acquireLock } from './lock.mjs';
import { seedDemo } from './demo.mjs';
import { ensureDatabase } from './lifecycle.mjs';
import {
  ensureWorkspaceDataDir, resolveGlobalDataDir, resolveGlobalDbPath,
  resolveProfileDir, resolveWorkspaceDataDir, resolveWorkspaceDbPath,
} from './paths.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const GLOBAL_SCHEMA = join(ROOT, 'db/global/schema.sql');
const WORKSPACE_SCHEMA = join(ROOT, 'db/workspace/schema.sql');
const WORKSPACE_SEED = join(ROOT, 'db/workspace/seed.sql');

const iso = ms => ms ? new Date(Number(ms)).toISOString() : null;
const statusOf = s => ({ not_started: 'todo', running: 'running', blocked: 'blocked', completed: 'done', terminated: 'terminated' }[s] || s);

export class PilineError extends Error {
  constructor(code, message, status = 400) { super(message); this.name = 'PilineError'; this.code = code; this.status = status; }
}

export function reconcileTasks(db) {
  let changed = 0;
  withImmediateTx(db, tx => {
    const tasks = tx.prepare("SELECT id FROM tasks WHERE status IN ('running','not_started')").all();
    for (const task of tasks) {
      const nodes = tx.prepare('SELECT * FROM nodes WHERE task_id=?').all(task.id);
      for (const n of nodes) {
        if (n.node_role === 'normal' && n.status === 'not_started' && !n.is_ready) {
          const incoming = tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(task.id, n.id);
          if (incoming.length > 0 && incoming.every(x => x.status === 'completed')) {
            tx.prepare("UPDATE nodes SET is_ready=1, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
            changed++;
          }
        }
        if (n.node_role === 'end' && n.status !== 'completed') {
          const incoming = tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(task.id, n.id);
          if (incoming.length > 0 && incoming.every(x => x.status === 'completed')) {
            tx.prepare("UPDATE nodes SET status='completed', is_ready=0, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
            tx.prepare("UPDATE tasks SET status='completed', outcome='success', completed_end_node_id=?, closed_at=CAST(strftime('%s','now') AS INTEGER)*1000, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id, task.id);
            tx.prepare('INSERT INTO events (id,task_id,node_id,subject_kind,type,note) VALUES (?,?,?,?,?,?)')
              .run(randomUUID(), task.id, n.id, 'task', 'task.reconciled', '重启恢复：End 自动完成');
            changed++;
          }
        }
      }
    }
  });
  return changed;
}

export class PilineService {
  constructor(ctx, config = {}) {
    this.ctx = ctx;
    this.config = config;
    this.ready = false;
    this.closed = false;
    this.db = null;
    this.global = null;
    this.locks = [];
  }

  workspace() {
    const list = this.ctx.workspaceRegistry?.list?.() || [];
    const first = list.find(w => typeof w?.path === 'string' && w.path.trim() !== '');
    if (!first) throw new PilineError('workspace/none', 'Open a workspace first; PiLine binds to the current workspace.', 503);
    return first;
  }

  ensure() {
    if (this.closed) throw new PilineError('plugin/closed', 'PiLine is shutting down.', 503);
    if (this.ready) return this;
    const workspace = this.workspace();
    const profileDir = resolveProfileDir(this.ctx);
    const globalDir = resolveGlobalDataDir(this.ctx);
    const workspaceDataDir = resolveWorkspaceDataDir(workspace.path);
    try {
      this.locks.push(acquireLock(globalDir, { owner: { owner: 'piline-global' } }));
      ensureWorkspaceDataDir(workspace.path);
      this.locks.push(acquireLock(workspaceDataDir, { owner: { owner: 'piline-workspace', workspace: workspace.path } }));
      const global = ensureDatabase(resolveGlobalDbPath(this.ctx), { kind: 'global', schemaPath: GLOBAL_SCHEMA, instanceId: profileDir, pluginVersion: '0.8.0' });
      this.global = global.db;
      const w = ensureDatabase(resolveWorkspaceDbPath(workspace.path), {
        kind: 'workspace', schemaPath: WORKSPACE_SCHEMA, seedPath: WORKSPACE_SEED,
        workspaceId: workspace.id, workspacePath: workspace.path,
      });
      this.db = w.db;
      seedDemo(this.db);
      reconcileTasks(this.db);
      this.workspaceId = this.db.prepare('SELECT workspace_id FROM workspace_meta WHERE id=1').get()?.workspace_id;
      this.workspaceObj = workspace;
      this.ready = true;
      return this;
    } catch (error) {
      for (const lock of this.locks.reverse()) { try { lock.release(); } catch {} }
      this.locks = [];
      try { this.global?.close(); } catch {}
      try { this.db?.close(); } catch {}
      this.global = this.db = null;
      throw error;
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    for (const lock of this.locks.reverse()) { try { lock.release(); } catch {} }
    this.locks = [];
    try { this.db?.close(); } catch {}
    try { this.global?.close(); } catch {}
    this.db = this.global = null;
  }

  state() {
    this.ensure();
    const db = this.db;
    const agents = db.prepare(`SELECT id,name,display_name,role,tier,kind,avatar_color,avatar_seed,base_prompt,model
      FROM agents WHERE deleted_at IS NULL ORDER BY kind DESC, tier, name`).all().map(a => ({
      id: a.id, name: a.name, displayName: a.display_name, role: a.role, tier: a.tier, kind: a.kind,
      avatarColor: a.avatar_color, avatarSeed: a.avatar_seed, basePrompt: a.base_prompt, model: a.model,
      skills: db.prepare('SELECT skill_key FROM agent_skills WHERE agent_id=? ORDER BY skill_key').all(a.id).map(x => x.skill_key),
    }));
    const graphs = db.prepare(`SELECT g.id,g.key,g.name,g.description,
        gv.id versionId,gv.version,gv.status versionStatus,gv.default_l1_agent_id defaultL1AgentId
      FROM graphs g LEFT JOIN graph_versions gv ON gv.id=(
        SELECT id FROM graph_versions WHERE graph_id=g.id ORDER BY (status='published') DESC, version DESC LIMIT 1)
      WHERE g.archived_at IS NULL ORDER BY g.created_at, g.key`).all();
    for (const g of graphs) {
      g.nodes = db.prepare(`SELECT n.id,n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,n.prompt,n.outcome,
          a.assignee_kind assigneeKind,a.agent_id agentId, ag.display_name agentName
        FROM graph_nodes n LEFT JOIN node_assignments a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key
        LEFT JOIN agents ag ON ag.id=a.agent_id
        WHERE n.graph_version_id=? ORDER BY n.node_role='start' DESC, n.layout_y, n.created_at`).all(g.versionId).map(n => ({ ...n, role: n.nodeRole }));
      g.edges = db.prepare('SELECT id,from_key fromKey,to_key toKey,kind,label,guard_json guardJson,max_iterations maxIterations FROM graph_edges WHERE graph_version_id=? ORDER BY created_at').all(g.versionId);
    }
    const tasks = db.prepare(`SELECT t.id,t.display_id displayId,t.title,t.description,t.graph_id graphId,t.graph_version_id graphVersionId,
        t.status,t.status_reason statusReason,t.outcome,t.created_at createdAt,t.updated_at updatedAt,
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
        WHERE n.task_id=? ORDER BY CASE n.node_role WHEN 'start' THEN 0 WHEN 'end' THEN 3 ELSE 1 END, n.display_id`).all(t.id).map(n => ({ ...n, status: statusOf(n.status), statusLabel: statusOf(n.status) }));
      t.edges = db.prepare('SELECT id,from_node_id fromId,to_node_id toId,kind,label,current_iterations currentIterations,max_iterations maxIterations FROM node_edges WHERE task_id=? ORDER BY created_at').all(t.id);
    }
    const instances = db.prepare(`SELECT ai.id,ai.kind,ai.runtime_name runtimeName,ai.display_name displayName,ai.status,
        ai.session_id sessionId,ai.task_id taskId,ai.agent_id agentId, ai.is_task_owner isTaskOwner,
        a.name agentName, t.display_id taskDisplay
      FROM agent_instances ai JOIN agents a ON a.id=ai.agent_id LEFT JOIN tasks t ON t.id=ai.task_id
      ORDER BY ai.spawned_at DESC`).all();
    return {
      instances,
      workspace: { id: this.workspaceId, name: basename(this.workspaceObj.path), path: this.workspaceObj.path },
      agents, graphs, tasks, serverTime: iso(Date.now()),
    };
  }

  action(body) {
    this.ensure();
    const type = body?.type;
    const p = body?.payload || {};
    if (!type) throw new PilineError('action/missing', 'Missing action type.');
    if (type === 'task.create') return this.createTask(p);
    if (type === 'task.start') return this.startTask(p);
    if (type === 'task.complete') return this.completeTask(p);
    if (type === 'task.terminate') return this.terminateTask(p);
    if (type === 'task.rework') return this.reworkTask(p);
    if (type === 'agent.avatar') return this.setAvatar(p);
    if (type === 'graph.create') return this.createGraph(p);
    if (type === 'graph.publish') return this.publishGraph(p);
    if (type === 'graph.save') return this.saveGraph(p);
    throw new PilineError('action/unknown', `Unknown action: ${type}`);
  }

  event(tx, { taskId, nodeId, type, note = '', from = null, to = null }) {
    tx.prepare('INSERT INTO events (id,task_id,node_id,subject_kind,type,from_status,to_status,note) VALUES (?,?,?,?,?,?,?,?)')
      .run(randomUUID(), taskId, nodeId ?? null, nodeId ? 'node' : 'task', type, from ?? null, to ?? null, note);
  }

  createTask(p) {
    const db = this.db;
    const graphId = p.graphId;
    const title = String(p.title || '').trim();
    if (!graphId || !title) throw new PilineError('task/invalid', 'Graph and title are required.');
    const version = db.prepare(`SELECT * FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1`).get(graphId);
    if (!version) throw new PilineError('graph/unpublished', 'Publish a workflow version before creating a task.');
    const g = db.prepare('SELECT * FROM graphs WHERE id=?').get(graphId);
    const taskId = randomUUID();
    return withImmediateTx(db, tx => {
      const meta = tx.prepare('SELECT next_task_seq FROM workspace_meta WHERE id=1').get();
      const seq = meta.next_task_seq;
      tx.prepare('UPDATE workspace_meta SET next_task_seq=?, updated_at=CAST(strftime(\'%s\',\'now\') AS INTEGER)*1000 WHERE id=1').run(seq + 1);
      const displayId = `T${String(seq).padStart(2, '0')}`;
      tx.prepare(`INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,description,l1_agent_id)
        VALUES (?,?,?,?,?,?,?,?,?)`).run(taskId, this.workspaceId, displayId, 'piline', g.id, version.id, title, p.description || '', version.default_l1_agent_id);
      const rootSession = `piline:${taskId}`;
      const l1Agent = tx.prepare('SELECT * FROM agents WHERE id=?').get(version.default_l1_agent_id);
      const l1InstanceId = randomUUID();
      tx.prepare(`INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,kind,is_task_owner,depth,seq,runtime_name,display_name,path,status)
        VALUES (?,?,?,?,?, 'L1', 1, 1, 0, ?, ?, 'root', 'active')`).run(l1InstanceId, this.workspaceId, rootSession, taskId,
        version.default_l1_agent_id, `aud-${displayId.toLowerCase()}`, l1Agent?.display_name || l1Agent?.name || 'L1');
      tx.prepare('UPDATE tasks SET l1_agent_instance_id=? WHERE id=?').run(l1InstanceId, taskId);
      const l2ByAgent = new Map();
      const l2Instance = agentId => {
        if (!agentId || agentId === version.default_l1_agent_id) return l1InstanceId;
        if (l2ByAgent.has(agentId)) return l2ByAgent.get(agentId);
        const a = tx.prepare('SELECT * FROM agents WHERE id=?').get(agentId);
        if (!a || a.kind !== 'agent' || !['L2'].includes(a.tier)) return l1InstanceId;
        const id = randomUUID();
        tx.prepare(`INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,parent_agent_instance_id,kind,is_task_owner,depth,seq,runtime_name,display_name,path,status)
          VALUES (?,?,?,?,?,?, 'L2', 0, 2, 1, ?, ?, ?, 'active')`).run(id, this.workspaceId, rootSession, taskId, agentId, l1InstanceId,
          `dev-${a.name}`, a.display_name || a.name, `root/dev-${a.name}`);
        l2ByAgent.set(agentId, id);
        return id;
      };
      const nodes = tx.prepare('SELECT * FROM graph_nodes WHERE graph_version_id=? ORDER BY created_at').all(version.id);
      const assign = new Map(tx.prepare('SELECT * FROM node_assignments WHERE graph_version_id=?').all(version.id).map(a => [a.node_key, a]));
      const ids = new Map();
      let normal = 0;
      for (const n of nodes) {
        const id = randomUUID(); ids.set(n.key, id);
        const display = n.node_role === 'start' ? 'S' : n.node_role === 'end' ? 'E' : String(++normal);
        const a = assign.get(n.key);
        let agentId = null;
        if (n.node_role === 'normal') {
          if (!a) throw new PilineError('graph/assignment', `Node ${n.key} has no assignment.`);
          agentId = a.assignee_kind === 'l1_owner' ? version.default_l1_agent_id : a.agent_id;
        }
        const instanceId = agentId ? l2Instance(agentId) : null;
        tx.prepare(`INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,assignee_agent_instance_id,prompt,layout_x,layout_y)
          VALUES (?,?,?,?,?,?,?, 'not_started', 0, ?,?,?,?,?)`).run(id, taskId, display, n.key, n.name, n.kind, n.node_role, agentId, instanceId, n.prompt, n.layout_x, n.layout_y);
      }
      for (const e of tx.prepare('SELECT * FROM graph_edges WHERE graph_version_id=?').all(version.id)) {
        tx.prepare(`INSERT INTO node_edges (id,task_id,from_node_id,to_node_id,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), taskId, ids.get(e.from_key), ids.get(e.to_key), e.kind, e.guard_json, e.max_iterations, e.label);
      }
      this.event(tx, { taskId, type: 'task.create', note: `从 ${g.name} 创建` });
      return this.state();
    });
  }

  startTask(p) {
    const db = this.db;
    const t = db.prepare('SELECT * FROM tasks WHERE id=?').get(p.taskId);
    if (!t) throw new PilineError('task/not-found', 'Task not found.', 404);
    return withImmediateTx(db, tx => {
      if (t.status === 'not_started') tx.prepare("UPDATE tasks SET status='running', updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
      const start = tx.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(t.id);
      if (start && start.status !== 'completed') tx.prepare("UPDATE nodes SET status='completed', is_ready=0, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(start.id);
      const target = start && tx.prepare("SELECT n.* FROM node_edges e JOIN nodes n ON n.id=e.to_node_id WHERE e.task_id=? AND e.from_node_id=? AND e.kind='flow' LIMIT 1").get(t.id, start.id);
      if (target) tx.prepare("UPDATE nodes SET is_ready=1 WHERE id=? AND status='not_started'").run(target.id);
      this.event(tx, { taskId: t.id, nodeId: target?.id, type: 'task.start', note: '开始推进' });
      return this.state();
    });
  }

  completeTask(p) {
    const db = this.db;
    const t = db.prepare('SELECT * FROM tasks WHERE id=?').get(p.taskId);
    const n = db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(p.nodeId, p.taskId);
    if (!t || !n) throw new PilineError('node/not-found', 'Task or node not found.', 404);
    return withImmediateTx(db, tx => {
      tx.prepare("UPDATE nodes SET status='completed', is_ready=0, blocked_reason=NULL, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
      this.event(tx, { taskId: t.id, nodeId: n.id, type: 'node.complete', from: n.status, to: 'completed' });
      const outs = tx.prepare("SELECT e.to_node_id toId, n.* FROM node_edges e JOIN nodes n ON n.id=e.to_node_id WHERE e.task_id=? AND e.from_node_id=? AND e.kind='flow'").all(t.id, n.id);
      for (const target of outs) {
        const incoming = tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(t.id, target.id);
        if (incoming.every(x => x.status === 'completed')) {
          if (target.node_role === 'end') {
            tx.prepare("UPDATE nodes SET status='completed', is_ready=0, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(target.id);
            tx.prepare("UPDATE tasks SET status='completed', outcome='success', completed_end_node_id=?, closed_at=CAST(strftime('%s','now') AS INTEGER)*1000, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(target.id, t.id);
            this.event(tx, { taskId: t.id, nodeId: target.id, type: 'task.complete', note: 'End 自动完成' });
          } else {
            tx.prepare("UPDATE nodes SET is_ready=1 WHERE id=? AND status='not_started'").run(target.id);
          }
        }
      }
      tx.prepare("UPDATE tasks SET updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
      return this.state();
    });
  }

  terminateTask(p) {
    const db = this.db;
    const t = db.prepare('SELECT * FROM tasks WHERE id=?').get(p.taskId);
    if (!t) throw new PilineError('task/not-found', 'Task not found.', 404);
    return withImmediateTx(db, tx => {
      tx.prepare("UPDATE tasks SET status='terminated', outcome='cancel', closed_at=CAST(strftime('%s','now') AS INTEGER)*1000, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(t.id);
      tx.prepare("UPDATE nodes SET status='not_started', is_ready=0, blocked_reason=NULL WHERE task_id=? AND status IN ('running','blocked')").run(t.id);
      this.event(tx, { taskId: t.id, type: 'task.terminate', note: '手动终止' });
      return this.state();
    });
  }

  reworkTask(p) {
    const db = this.db;
    const n = db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(p.nodeId, p.taskId);
    if (!n) throw new PilineError('node/not-found', 'Node not found.', 404);
    return withImmediateTx(db, tx => {
      tx.prepare("UPDATE nodes SET status='not_started', is_ready=0, blocked_reason=NULL, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(n.id);
      tx.prepare("UPDATE node_edges SET current_iterations=current_iterations+1 WHERE task_id=? AND to_node_id=? AND kind='rework'").run(p.taskId, n.id);
      this.event(tx, { taskId: p.taskId, nodeId: n.id, type: 'task.rework', note: '显式返工' });
      return this.state();
    });
  }

  setAvatar(p) {
    const db = this.db;
    const a = db.prepare('SELECT * FROM agents WHERE id=?').get(p.agentId);
    if (!a) throw new PilineError('agent/not-found', 'Agent not found.', 404);
    const seed = String(p.seed || '').trim();
    if (!seed) throw new PilineError('agent/seed', 'Seed is required.');
    db.prepare("UPDATE agents SET avatar_seed=?, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(seed, a.id);
    return this.state();
  }

  createGraph(p) {
    const name = String(p.name || '').trim();
    if (!name) throw new PilineError('graph/name', 'Workflow name is required.');
    const db = this.db;
    const key = `graph-${Date.now().toString(36)}`;
    return withImmediateTx(db, tx => {
      tx.prepare('INSERT INTO graphs (id,workspace_id,key,name,description) VALUES (?,?,?,?,?)').run(randomUUID(), this.workspaceId, key, name, p.description || '');
      const g = tx.prepare('SELECT id FROM graphs WHERE workspace_id=? AND key=?').get(this.workspaceId, key);
      const v = randomUUID();
      tx.prepare(`INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,?,?)`).run(v, g.id, 1, 'draft', 'auditor');
      tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y) VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), v, 'start', '开始', 'marker', 'start', 180, 0);
      tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y) VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), v, 'end', '完成', 'marker', 'end', 180, 180);
      return this.state();
    });
  }

  saveGraph(p) {
    const db = this.db;
    const v = db.prepare('SELECT * FROM graph_versions WHERE id=?').get(p.versionId);
    if (!v) throw new PilineError('version/not-found', 'Version not found.', 404);
    if (v.status !== 'draft') throw new PilineError('version/published', 'Published versions are immutable; create a new draft.');
    const nodes = Array.isArray(p.nodes) ? p.nodes : [];
    const edges = Array.isArray(p.edges) ? p.edges : [];
    if (nodes.filter(n => n.nodeRole === 'start').length !== 1 || nodes.filter(n => n.nodeRole === 'end').length !== 1) throw new PilineError('graph/endpoints', 'Exactly one Start and one End are required.');
    const keys = new Set();
    for (const n of nodes) {
      if (!n.key || keys.has(n.key)) throw new PilineError('graph/key', 'Node keys must be unique.');
      keys.add(n.key);
      if (n.nodeRole === 'normal' && !['agent', 'human'].includes(n.kind)) throw new PilineError('graph/kind', 'Normal nodes must be agent or human.');
    }
    for (const e of edges) {
      if (!keys.has(e.fromKey) || !keys.has(e.toKey) || e.fromKey === e.toKey) throw new PilineError('graph/edge', 'Edge endpoints must be distinct existing nodes.');
    }
    return withImmediateTx(db, tx => {
      tx.prepare('DELETE FROM graph_edges WHERE graph_version_id=?').run(v.id);
      tx.prepare('DELETE FROM node_assignments WHERE graph_version_id=?').run(v.id);
      tx.prepare('DELETE FROM graph_nodes WHERE graph_version_id=?').run(v.id);
      for (const n of nodes) {
        const role = n.nodeRole || 'normal';
        const kind = role === 'normal' ? n.kind : 'marker';
        tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(), v.id, n.key, n.name || n.key, kind, role, Number(n.x) || 0, Number(n.y) || 0, n.prompt || '', n.outcome || null, n.configJson || '{}');
        if (role === 'normal') {
          const assigneeKind = n.assigneeKind || (kind === 'human' ? 'human' : 'agent');
          const agentId = assigneeKind === 'l1_owner' ? null : (n.agentId || null);
          if (assigneeKind !== 'l1_owner' && !agentId) throw new PilineError('graph/assignment', `Node ${n.key} needs an agent.`);
          const agent = agentId ? tx.prepare('SELECT name FROM agents WHERE id=?').get(agentId) : null;
          tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
            VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), v.id, n.key, kind, assigneeKind, agentId, agent ? JSON.stringify({ name: agent.name }) : '{}');
        }
      }
      for (const e of edges) {
        tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), v.id, e.fromKey, e.toKey, e.kind || 'flow', e.guardJson || null, e.maxIterations || null, e.label || '');
      }
      if (p.name || p.description !== undefined) {
        tx.prepare("UPDATE graphs SET name=COALESCE(?,name), description=COALESCE(?,description), updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=?").run(p.name || null, p.description ?? null, v.graph_id);
      }
      return this.state();
    });
  }

  publishGraph(p) {
    const db = this.db;
    const v = db.prepare('SELECT * FROM graph_versions WHERE id=?').get(p.versionId);
    if (!v) throw new PilineError('version/not-found', 'Version not found.', 404);
    if (v.status === 'published') return this.state();
    return withImmediateTx(db, tx => {
      tx.prepare("UPDATE graph_versions SET status='published', published_at=CAST(strftime('%s','now') AS INTEGER)*1000, published_by='panel' WHERE id=?").run(v.id);
      return this.state();
    });
  }

  exportWorkflow(p) {
    const db = this.db;
    const g = db.prepare('SELECT * FROM graphs WHERE id=?').get(p.graphId);
    if (!g) throw new PilineError('graph/not-found', 'Workflow not found.', 404);
    const v = db.prepare("SELECT * FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(g.id)
      || db.prepare('SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1').get(g.id);
    if (!v) throw new PilineError('version/not-found', 'No workflow version.');
    const nodes = db.prepare('SELECT key,name,kind,node_role nodeRole,layout_x x,layout_y y,prompt,outcome,config_json configJson FROM graph_nodes WHERE graph_version_id=? ORDER BY created_at').all(v.id);
    const edges = db.prepare('SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM graph_edges WHERE graph_version_id=? ORDER BY created_at').all(v.id);
    const assignments = db.prepare(`SELECT a.node_key nodeKey,a.node_kind nodeKind,a.assignee_kind assigneeKind,a.agent_id agentId,ag.name agentName
      FROM node_assignments a LEFT JOIN agents ag ON ag.id=a.agent_id WHERE a.graph_version_id=?`).all(v.id);
    const names = new Set(assignments.map(a => a.agentName).filter(Boolean));
    names.add((db.prepare('SELECT name FROM agents WHERE id=?').get(v.default_l1_agent_id) || {}).name || 'auditor');
    const agents = [...names].map(name => db.prepare("SELECT * FROM agents WHERE name=? AND deleted_at IS NULL").get(name)).filter(Boolean).map(a => ({
      name: a.name, displayName: a.display_name, role: a.role, tier: a.tier, kind: a.kind, model: a.model,
      avatarColor: a.avatar_color, avatarSeed: a.avatar_seed, basePrompt: a.base_prompt,
      skills: db.prepare('SELECT skill_key skillKey, required FROM agent_skills WHERE agent_id=? ORDER BY skill_key').all(a.id),
    }));
    const defaultL1 = db.prepare('SELECT name FROM agents WHERE id=?').get(v.default_l1_agent_id)?.name || 'auditor';
    return {
      format: 'piline.workflow', formatVersion: 1, exportedAt: new Date().toISOString(),
      graph: { key: g.key, name: g.name, description: g.description },
      version: { number: v.version, defaultL1Agent: defaultL1 },
      defaultL1Agent: defaultL1, nodes, edges, assignments, agents,
    };
  }

  importWorkflow(p) {
    const db = this.db;
    const data = p?.workflow || p;
    if (!data || data.format !== 'piline.workflow' || data.formatVersion !== 1) throw new PilineError('import/format', 'Unsupported workflow file.');
    if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)) throw new PilineError('import/nodes', 'Workflow has no nodes/edges.');
    if (!data.nodes.some(n => n.nodeRole === 'start') || !data.nodes.some(n => n.nodeRole === 'end')) throw new PilineError('import/endpoints', 'Workflow needs exactly one Start and one End.');
    const existing = new Set(db.prepare('SELECT key FROM graphs WHERE workspace_id=?').all(this.workspaceId).map(x => x.key));
    let key = String(data.graph?.key || 'imported').replace(/[^A-Za-z0-9_-]/g, '-') || 'imported';
    if (existing.has(key)) {
      let i = 2;
      while (existing.has(`${key}-${i}`)) i++;
      key = `${key}-${i}`;
    }
    const agentByName = new Map(db.prepare('SELECT * FROM agents WHERE deleted_at IS NULL').all().map(a => [a.name, a]));
    const human = [...agentByName.values()].find(a => a.kind === 'human');
    const ensureAgent = (snap, fallbackKind) => {
      if (!snap) return null;
      if (snap.name && agentByName.has(snap.name)) return agentByName.get(snap.name);
      if (fallbackKind === 'human' && human) return human;
      const id = `import-${randomUUID()}`;
      const kind = snap.kind === 'human' ? 'human' : (fallbackKind === 'human' ? 'human' : 'agent');
      const tier = kind === 'human' ? 'human' : (snap.tier || 'L2');
      const name = snap.name || `agent-${id.slice(-6)}`;
      db.prepare(`INSERT INTO agents (id,workspace_id,kind,tier,name,display_name,role,avatar_color,avatar_seed,base_prompt,model)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(id, this.workspaceId, kind, tier, name, snap.displayName || name,
        snap.role || '', snap.avatarColor || '#64748b', snap.avatarSeed || name, snap.basePrompt || '', snap.model || '');
      const a = db.prepare('SELECT * FROM agents WHERE id=?').get(id);
      agentByName.set(name, a);
      return a;
    };
    const defaultAgent = ensureAgent(data.agents?.find(a => a.name === data.defaultL1Agent) || { name: data.defaultL1Agent }, 'agent')
      || [...agentByName.values()].find(a => a.kind === 'agent' && ['L1', 'both'].includes(a.tier));
    if (!defaultAgent) throw new PilineError('import/l1', 'No L1 agent for the imported workflow.');
    const graphId = randomUUID();
    const versionId = randomUUID();
    return withImmediateTx(db, tx => {
      tx.prepare('INSERT INTO graphs (id,workspace_id,key,name,description) VALUES (?,?,?,?,?)')
        .run(graphId, this.workspaceId, key, data.graph?.name || '导入的工作流', data.graph?.description || '');
      tx.prepare(`INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES (?,?,?,?,?)`)
        .run(versionId, graphId, 1, 'draft', defaultAgent.id);
      for (const n of data.nodes) {
        tx.prepare(`INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,outcome,config_json)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(), versionId, n.key, n.name || n.key, n.kind || (n.nodeRole === 'normal' ? 'agent' : 'marker'),
          n.nodeRole || 'normal', n.x || 0, n.y || 0, n.prompt || '', n.outcome || null, n.configJson || '{}');
      }
      for (const a of data.assignments || []) {
        const snap = data.agents?.find(x => x.name === a.agentName) || (a.agentName ? { name: a.agentName, kind: a.nodeKind } : null);
        const agent = a.assigneeKind === 'l1_owner' ? null : ensureAgent(snap, a.nodeKind);
        tx.prepare(`INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
          VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), versionId, a.nodeKey, a.nodeKind, a.assigneeKind, agent?.id || null,
          JSON.stringify(agent ? { name: agent.name, avatarSeed: agent.avatar_seed } : {}));
      }
      for (const e of data.edges) {
        tx.prepare(`INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind,guard_json,max_iterations,label)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), versionId, e.fromKey, e.toKey, e.kind || 'flow', e.guardJson || null, e.maxIterations || null, e.label || '');
      }
      return this.state();
    });
  }
}
