import { table, withImmediateTx } from "../core/db.js";
import { enqueueDispatch, recordRevision } from "../repo/session-repo.js";
import { agentBasePrompt, projectPromptOfDb } from "./skills-config.js";
import { dshSpawnNameOf } from "./agent.js";
import { blockNodeForHuman, effectiveNodeRuntime, l2HandoffLines, layeredPrompt, nodeDispatchCause, nodeReadyPayload, resolveContinuableProvider } from "./task-engine.js";
import { resolveAgentPreset } from "./agent-preset.js";
import { absorbDiscoveryRow, idleDiscoveryRows, l2SpawnCandidateRows, reactivateStats, respawnAfterPauseExists, respawnTryCount, sessionKnownToTask, stuckL2Rows } from "../repo/session-repo.js";
import { liveAgentOfSession } from "./l1-session.js";
import { isTaskPaused } from "../../shared/status.js";
const SPAWN_BUDGET_PER_SWEEP = 3;
const envMs = (k, def) => Number(process.env[k]) >= 0 ? Number(process.env[k]) : def;
const REACTIVATE_GRACE_MS = () => envMs("PILINE_L2_REACTIVATE_GRACE_MS", 2e4);
const REACTIVATE_MAX = () => process.env.PILINE_L2_REACTIVATE_MAX !== void 0 && Number(process.env.PILINE_L2_REACTIVATE_MAX) >= 0 ? Number(process.env.PILINE_L2_REACTIVATE_MAX) : 5;
const REACTIVATE_SETTLE_MS = 15e3;
const inFlight = /* @__PURE__ */ new Set();
const SPAWN_FAIL_BACKOFF_BASE_MS = 3e3;
const SPAWN_FAIL_BACKOFF_MAX_MS = 6e4;
const spawnFailures = /* @__PURE__ */ new Map();
function l2SpawnCandidates(db) {
  const rows = l2SpawnCandidateRows(db);
  return rows.filter((c) => {
    if (c.task_status === "running") return true;
    if (c.task_status !== "paused") return false;
    return respawnAfterPauseExists(db, c.task_id, c.node_id);
  });
}
function recoverCrashedL2(service) {
  let recovered = 0;
  for (const store of service.stores.values()) {
    const db = store.db;
    const stuck = stuckL2Rows(db).filter((c) => c.task_status === "running" || c.task_status === "paused");
    for (const c of stuck) {
      const node = table(db, "nodes").byId(c.node_id), now = Date.now(), grace = REACTIVATE_GRACE_MS(), max = REACTIVATE_MAX();
      const crashedAt = Number(c.dead_closed_at || c.dead_active_at || 0), stats = reactivateStats(db, c.task_id, c.node_id, c.dead_session);
      if (stats.count >= max) {
        withImmediateTx(db, (tx) => blockNodeForHuman(tx, c.task_id, node, `执行会话累计崩溃 ${stats.count + 1} 次（已自动重新激活 ${stats.count} 次仍失败），需要你确认是否派生新会话接手`));
        recovered += 1;
        continue;
      }
      if (now - crashedAt < grace) continue;
      if (crashedAt > 0 && stats.lastAt >= crashedAt) {
        if (table(db, "dispatches").exists("task_id=? AND node_id=? AND state='pending' AND json_extract(payload_json,'$.reactivate')=1", c.task_id, c.node_id) || now - stats.lastAt < REACTIVATE_SETTLE_MS) continue;
        withImmediateTx(db, (tx) => blockNodeForHuman(tx, c.task_id, node, `已发出重新激活消息，但执行会话没有恢复（宿主无法续接该会话），需要你确认是否派生新会话接手`));
        recovered += 1;
        continue;
      }
      withImmediateTx(db, (tx) => {
        recordRevision(tx, { taskId: c.task_id, nodeId: c.node_id, eventType: "node.reactivate", note: `L2 异常退出，${Math.round(grace / 1e3)} 秒内未自行恢复，重新激活同一会话（第 ${stats.count + 1} 次，上限 ${max} 次）`, payload: { sessionId: c.dead_session, attempt: stats.count + 1, max, graceMs: grace, crashedAt }, actorKind: "engine" });
        enqueueDispatch(tx, { taskId: c.task_id, nodeId: c.node_id, targetSessionId: c.dead_session, targetRole: "L2", type: "node.ready", causeId: `reactivate:${c.dead_session}:${stats.count + 1}`, payload: { nodeName: node.name, requires: "self", resume: true, reactivate: true, attempt: stats.count + 1, note: "你上一轮异常中断，这个环节还没有用 piline_node_complete 交付。引擎已恢复本会话，请从中断处接着完成并交付；如确有做不下去的原因，用 piline_node_block 说明。" } });
      });
      recovered += 1;
    }
  }
  return recovered;
}
function blockReactivationFailure(db, taskId, nodeId, message) {
  const node = table(db, "nodes").byId(nodeId);
  if (!node || node.status !== "running") return false;
  let blocked = false;
  withImmediateTx(db, (tx) => {
    blocked = blockNodeForHuman(tx, taskId, node, `无法重新激活执行会话：${String(message || "").slice(0, 160)}。需要你确认是否派生新会话接手`);
  });
  return blocked;
}
function sweepSupersededDiscoverySessions(service) {
  let closed = 0;
  for (const store of service.stores.values()) {
    const orphans = idleDiscoveryRows(store.db, Date.now() - 6e4).filter((r) => sessionKnownToTask(store.db, r.task_id, r.session_id) && !table(store.db, "agent_sessions").exists("session_key IS NOT NULL AND session_id=?", r.session_id));
    if (!orphans.length) continue;
    withImmediateTx(store.db, (tx) => {
      for (const r of orphans) {
        const t = Date.now();
        table(tx, "agent_sessions").patch(r.id, { status: "closed", closed_at: t, archived_at: t });
      }
    });
    closed += orphans.length;
  }
  return closed;
}
async function sweepSpawnL2(service) {
  const runtime = service.runtime, sub = runtime?.subagents;
  const provider = sub?.startActivation ? resolveContinuableProvider(runtime) : null;
  if (!provider) return 0;
  let spawned = 0;
  for (const store of service.stores.values()) {
    const db = store.db, wctx = store;
    for (const c of l2SpawnCandidates(db)) {
      if (spawned >= SPAWN_BUDGET_PER_SWEEP) return spawned;
      if (inFlight.has(c.node_id)) continue;
      const failed = spawnFailures.get(c.node_id);
      if (failed && Date.now() < failed.nextAt) continue;
      const task = table(db, "tasks").byId(c.task_id);
      const pausedTask = isTaskPaused(task);
      const l1Session = table(db, "agent_sessions").byId(task.l1_session_id)?.session_id || null;
      const parent = await liveAgentOfSession(runtime, l1Session);
      if (!parent) {
        try {
          withImmediateTx(db, (tx) => {
            if (table(tx, "task_events").exists("task_id=? AND node_id=? AND type='owner.unavailable'", task.id, c.node_id)) return;
            recordRevision(tx, { taskId: task.id, nodeId: c.node_id, eventType: "owner.unavailable", note: "派活时发现负责人（L1）会话不可用，无法派生 L2", payload: { reason: "l1-session-unavailable", nodeId: c.node_id }, actorKind: "engine" });
          });
        } catch (e) {
          console.warn("[piline] l2-spawn best-effort step failed:", e?.message || e);
        }
        continue;
      }
      const agent = table(db, "agents").byId(c.agent_id);
      const node = table(db, "nodes").byId(c.node_id);
      inFlight.add(c.node_id);
      try {
        const spec = splitModel(db, c);
        const promptText = layeredPrompt({ projectPrompt: projectPromptOfDb(db), agentPrompt: agentBasePrompt(agent), task, dir: task.temp_dir, role: "L2", agentName: agent?.display_name || agent?.name || "L2", extraLines: l2HandoffLines(node) });
        const retriedBefore = Boolean(spawnFailures.get(c.node_id)) || table(db, "task_events").exists("task_id=? AND node_id=? AND type='node.spawn-failed'", c.task_id, c.node_id) || respawnTryCount(db, c.task_id, c.node_id) > 0;
        const baseName = dshSpawnNameOf(c.runtime_name || `${c.session_key}-l2`) || `piline-${String(c.node_id).replace(/[^a-z0-9]/g, "").slice(0, 8)}`;
        const spawnName = retriedBefore ? `${baseName.slice(0, 22)}-${Date.now().toString(36).slice(-6)}` : baseName;
        const agentPreset = resolveAgentPreset(wctx);
        const supportsPreset = sub.getProvider?.(provider)?.capabilities?.agentPreset !== false;
        const activation = await sub.startActivation({
          provider,
          label: c.display_name || node.name,
          name: spawnName,
          prompt: [{ type: "text", text: promptText }],
          parent,
          signal: AbortSignal.timeout(3e4),
          delivery: "parent",
          cwd: wctx.workspace?.path,
          ...supportsPreset && agentPreset ? { agentPreset } : {},
          ...spec && sub.getProvider?.(provider)?.capabilities?.agentOptions === true ? { agentOptions: spec } : {}
        });
        const childId = String(activation.childId);
        withImmediateTx(db, (tx) => {
          absorbDiscoveryRow(tx, childId, c.instance_id, task.id, Date.now());
          const inst = table(tx, "agent_sessions").byId(c.instance_id);
          table(tx, "agent_sessions").patch(c.instance_id, { session_id: childId, status: "running", parent_session_id: inst?.parent_session_id ?? l1Session, agent_id: inst?.agent_id ?? agent.id, last_active_at: Date.now(), closed_at: null });
          const readyAll = table(tx, "nodes").findAll("task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND node_role='normal' AND status='not_started' AND is_ready=1", task.id, c.instance_id);
          const ready = pausedTask ? readyAll.filter((n) => n.id === node.id) : readyAll;
          for (const n of ready) enqueueDispatch(tx, { taskId: task.id, nodeId: n.id, targetSessionId: childId, targetRole: "L2", type: "node.ready", causeId: nodeDispatchCause(tx, task.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, task, n, effectiveNodeRuntime(tx, wctx.globalDb, task.id, n), "self"), ...n.id === node.id ? { spawnedBy: "engine" } : {} } });
        });
        spawnFailures.delete(c.node_id);
        spawned += 1;
      } catch (e) {
        const message = String(e?.message || e).slice(0, 200), prev = spawnFailures.get(c.node_id), count = (prev?.count || 0) + 1;
        spawnFailures.set(c.node_id, { count, nextAt: Date.now() + Math.min(SPAWN_FAIL_BACKOFF_MAX_MS, SPAWN_FAIL_BACKOFF_BASE_MS * 2 ** (count - 1)), message });
        if (!prev || prev.message !== message) try {
          withImmediateTx(db, (tx) => recordRevision(tx, { taskId: task.id, nodeId: c.node_id, eventType: "node.spawn-failed", note: `引擎派生 L2 失败：${message}`, actorKind: "engine" }));
        } catch {
        }
      } finally {
        inFlight.delete(c.node_id);
      }
    }
  }
  return spawned;
}
const splitModel = (db, c) => {
  const raw = String(table(db, "agent_sessions").byId(c.instance_id)?.model || "").trim();
  const i = raw.indexOf("/");
  return i > 0 ? { provider: raw.slice(0, i), model: raw.slice(i + 1) } : null;
};
export {
  REACTIVATE_GRACE_MS,
  REACTIVATE_MAX,
  blockReactivationFailure,
  l2SpawnCandidates,
  recoverCrashedL2,
  sweepSpawnL2,
  sweepSupersededDiscoverySessions
};
