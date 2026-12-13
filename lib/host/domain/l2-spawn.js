import { withImmediateTx } from "../core/db.js";
import { enqueueDispatch, recordRevision } from "../dispatch.js";
import { upsertSessionBinding } from "../repo/collab-repo.js";
import { agentBasePrompt, projectPromptOfDb } from "./skills-config.js";
import { dshSpawnNameOf } from "./agent.js";
import { effectiveNodeRuntime, l2HandoffLines, layeredPrompt, nodeDispatchCause, nodeReadyPayload, resolveContinuableProvider } from "./task-engine.js";
import { liveAgentOfSession } from "./l1-session.js";
const SPAWN_BUDGET_PER_SWEEP = 3;
const inFlight = /* @__PURE__ */ new Set();
function l2SpawnCandidates(db) {
  return db.prepare(`
    SELECT n.id node_id, n.task_id, n.name node_name, n.assignee_agent_instance_id instance_id, ai.agent_id, ai.session_key, ai.runtime_name, ai.display_name
    FROM nodes n JOIN agent_instances ai ON ai.id = n.assignee_agent_instance_id
    JOIN tasks t ON t.id = n.task_id
    WHERE n.is_ready = 1 AND n.status = 'not_started' AND n.kind IN ('agent','collab') AND n.node_role = 'normal'
      AND t.status = 'running'
      AND ai.session_id IS NULL
      AND ai.id IS NOT t.l1_agent_instance_id
    ORDER BY n.updated_at ASC`).all();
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
      const task = db.prepare("SELECT * FROM tasks WHERE id=?").get(c.task_id);
      const l1Session = db.prepare("SELECT session_id FROM agent_instances WHERE id=?").get(task.l1_agent_instance_id)?.session_id || null;
      const parent = await liveAgentOfSession(runtime, l1Session);
      if (!parent) continue;
      const agent = db.prepare("SELECT * FROM agents WHERE id=?").get(c.agent_id);
      const node = db.prepare("SELECT * FROM nodes WHERE id=?").get(c.node_id);
      inFlight.add(c.node_id);
      try {
        const spec = splitModel(db, c);
        const promptText = layeredPrompt({ projectPrompt: projectPromptOfDb(db), agentPrompt: agentBasePrompt(agent), task, dir: task.temp_dir, role: "L2", agentName: agent?.display_name || agent?.name || "L2", extraLines: l2HandoffLines(node) });
        const activation = await sub.startActivation({
          provider,
          label: c.display_name || node.name,
          name: dshSpawnNameOf(c.runtime_name || `${c.session_key}-l2`),
          prompt: [{ type: "text", text: promptText }],
          parent,
          signal: AbortSignal.timeout(3e4),
          delivery: "parent",
          cwd: wctx.workspace?.path,
          ...spec && sub.getProvider?.(provider)?.capabilities?.agentOptions === true ? { agentOptions: spec } : {}
        });
        const childId = String(activation.childId);
        withImmediateTx(db, (tx) => {
          upsertSessionBinding(tx, wctx.workspaceId, { taskId: task.id, role: "L2", sessionId: childId, parentSessionId: l1Session, agentId: agent.id, agentInstanceId: c.instance_id, nodeId: node.id });
          tx.prepare("UPDATE agent_instances SET session_id=?, status='active' WHERE id=?").run(childId, c.instance_id);
          const ready = tx.prepare("SELECT * FROM nodes WHERE task_id=? AND assignee_agent_instance_id=? AND kind IN ('agent','collab') AND node_role='normal' AND status='not_started' AND is_ready=1").all(task.id, c.instance_id);
          for (const n of ready) enqueueDispatch(tx, { taskId: task.id, nodeId: n.id, targetSessionId: childId, targetRole: "L2", type: "node.ready", causeId: nodeDispatchCause(tx, task.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, task, n, effectiveNodeRuntime(tx, wctx.globalDb, task.id, n), "self"), ...n.id === node.id ? { spawnedBy: "engine" } : {} } });
        });
        spawned += 1;
      } catch (e) {
        try {
          withImmediateTx(db, (tx) => recordRevision(tx, { taskId: task.id, nodeId: c.node_id, eventType: "node.spawn-failed", note: `引擎派生 L2 失败：${String(e?.message || e).slice(0, 200)}`, actorKind: "engine" }));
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
  const raw = String(db.prepare("SELECT model FROM agent_instances WHERE id=?").get(c.instance_id)?.model || "").trim();
  const i = raw.indexOf("/");
  return i > 0 ? { provider: raw.slice(0, i), model: raw.slice(i + 1) } : null;
};
export {
  l2SpawnCandidates,
  sweepSpawnL2
};
