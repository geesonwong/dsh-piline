import { withImmediateTx } from "../core/db.js";
import { enqueueDispatch, recordRevision } from "../repo/dispatch-repo.js";
import { agentBasePrompt, projectPromptOfDb } from "./skills-config.js";
import { dshSpawnNameOf } from "./agent.js";
import { blockNodeForHuman, effectiveNodeRuntime, l2HandoffLines, layeredPrompt, nodeDispatchCause, nodeReadyPayload, resolveContinuableProvider } from "./task-engine.js";
import { agentRowById, bindChildSession, clearNodeLease, failRunningNodeRun, l1SessionIdBySessionId, l2SpawnCandidateRows, nodeRowOf, ownerUnavailableForNodeExists, readyNodesOfInstance, respawnAfterPauseExists, respawnTryCount, resetNodeToReady, sessionModelOf, spawnFailedBefore, stuckL2Rows, taskRowOf, unbindDeadSession } from "../repo/l2-spawn-repo.js";
import { absorbDiscoveryRow, closeAndArchiveSession, idleDiscoveryRows, keyedInstanceCarriesSession, sessionKnownToTask } from "../repo/session-repo.js";
import { liveAgentOfSession } from "./l1-session.js";
import { isTaskPaused } from "../../shared/status.js";
const SPAWN_BUDGET_PER_SWEEP = 3;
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
      const tries = respawnTryCount(db, c.task_id, c.node_id);
      if (tries >= 2) {
        withImmediateTx(db, (tx) => blockNodeForHuman(tx, c.task_id, nodeRowOf(db, c.node_id), `执行者异常退出，已重新派生 ${tries} 次仍未完成，需要人介入`));
        continue;
      }
      withImmediateTx(db, (tx) => {
        failRunningNodeRun(tx, c.node_id, Date.now(), JSON.stringify({ verdict: "crashed", reason: "L2 会话异常退出，由引擎重新派生" }));
        clearNodeLease(tx, c.node_id);
        resetNodeToReady(tx, c.node_id);
        unbindDeadSession(tx, c.instance_id, c.dead_session);
        recordRevision(tx, { taskId: c.task_id, nodeId: c.node_id, eventType: "node.respawn", note: `L2 异常退出，用同一个 Agent 重新派生（第 ${tries + 1} 次）`, actorKind: "engine" });
      });
      recovered += 1;
    }
  }
  return recovered;
}
function sweepSupersededDiscoverySessions(service) {
  let closed = 0;
  for (const store of service.stores.values()) {
    const orphans = idleDiscoveryRows(store.db, Date.now() - 6e4).filter((r) => sessionKnownToTask(store.db, r.task_id, r.session_id) && !keyedInstanceCarriesSession(store.db, r.session_id));
    if (!orphans.length) continue;
    withImmediateTx(store.db, (tx) => {
      for (const r of orphans) closeAndArchiveSession(tx, r.id, Date.now());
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
      const task = taskRowOf(db, c.task_id);
      const pausedTask = isTaskPaused(task);
      const l1Session = l1SessionIdBySessionId(db, task.l1_session_id);
      const parent = await liveAgentOfSession(runtime, l1Session);
      if (!parent) {
        try {
          withImmediateTx(db, (tx) => {
            if (ownerUnavailableForNodeExists(tx, task.id, c.node_id)) return;
            recordRevision(tx, { taskId: task.id, nodeId: c.node_id, eventType: "owner.unavailable", note: "派活时发现负责人（L1）会话不可用，无法派生 L2", payload: { reason: "l1-session-unavailable", nodeId: c.node_id }, actorKind: "engine" });
          });
        } catch (e) {
          console.warn("[piline] l2-spawn best-effort step failed:", e?.message || e);
        }
        continue;
      }
      const agent = agentRowById(db, c.agent_id);
      const node = nodeRowOf(db, c.node_id);
      inFlight.add(c.node_id);
      try {
        const spec = splitModel(db, c);
        const promptText = layeredPrompt({ projectPrompt: projectPromptOfDb(db), agentPrompt: agentBasePrompt(agent), task, dir: task.temp_dir, role: "L2", agentName: agent?.display_name || agent?.name || "L2", extraLines: l2HandoffLines(node) });
        const retriedBefore = Boolean(spawnFailures.get(c.node_id)) || spawnFailedBefore(db, c.task_id, c.node_id) || respawnTryCount(db, c.task_id, c.node_id) > 0;
        const baseName = dshSpawnNameOf(c.runtime_name || `${c.session_key}-l2`) || `piline-${String(c.node_id).replace(/[^a-z0-9]/g, "").slice(0, 8)}`;
        const spawnName = retriedBefore ? `${baseName.slice(0, 22)}-${Date.now().toString(36).slice(-6)}` : baseName;
        const activation = await sub.startActivation({
          provider,
          label: c.display_name || node.name,
          name: spawnName,
          prompt: [{ type: "text", text: promptText }],
          parent,
          signal: AbortSignal.timeout(3e4),
          delivery: "parent",
          cwd: wctx.workspace?.path,
          ...spec && sub.getProvider?.(provider)?.capabilities?.agentOptions === true ? { agentOptions: spec } : {}
        });
        const childId = String(activation.childId);
        withImmediateTx(db, (tx) => {
          absorbDiscoveryRow(tx, childId, c.instance_id, task.id, Date.now());
          bindChildSession(tx, childId, l1Session, agent.id, c.instance_id);
          const readyAll = readyNodesOfInstance(tx, task.id, c.instance_id);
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
  const raw = String(sessionModelOf(db, c.instance_id) || "").trim();
  const i = raw.indexOf("/");
  return i > 0 ? { provider: raw.slice(0, i), model: raw.slice(i + 1) } : null;
};
export {
  l2SpawnCandidates,
  recoverCrashedL2,
  sweepSpawnL2,
  sweepSupersededDiscoverySessions
};
