import { randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { PilineError, assertCond, mustGet } from "../core/errors.js";
import { insertRow, table, withImmediateTx } from "../core/db.js";
import { sessionKeyOf } from "../repo/design-repo.js";
import { ensureWorkspaceDataDir } from "../core/paths.js";
import { enqueueDispatch, recordRevision } from "../repo/session-repo.js";
import { assertInsideTaskDir, normalizeTaskColumns, promptLayers, OUTPUT_LAYOUT_LINES, PROMPT_LAYER_AGENT_TITLE, PROMPT_LAYER_MISSION_TITLE, PROMPT_LAYER_NODE_TITLE, PROMPT_LAYER_PROJECT_TITLE, taskDirRoot, TASK_COLUMN_IDS, TASK_REQUIRED_COLUMNS, DEFAULT_TASK_COLUMNS, withSep } from "./task-layout.js";
import { isProviderModel, mergeSkills, nodeSkills, splitProviderModel } from "../../shared/wf-validate.js";
import { deriveNodeDisplayStatus, isTaskPaused } from "../../shared/status.js";
import { NOTE_KEY_MAX, noteKeyError } from "../../shared/note-key.js";
import { getTaskById, insertArtifact, loadScopedTaskState, padDisplayId, parseTaskNote, statusOf, artifactListRows, taskArtifactRows } from "../repo/execution-repo.js";
import { insertTaskEvent, insertTaskNotice, l1SessionOf, requestsOf, sessionIdOfInstance } from "../repo/collab-repo.js";
import { archiveTopLevelSession, canOpenTopLevelL1, cancelTopLevelSession, isTopLevelL1, openL1TopLevelSession } from "./l1-session.js";
import { assertWorkspaceGraphId, firstAvailableAgent, instanceHandleOf, instanceRoleToken, l1DisplayName, templateGuardError } from "./agent.js";
import { agentBasePrompt, fallbackReservedSkillNames, projectPromptOfDb, requireSkillCatalog } from "./skills-config.js";
import { assignmentSlugRows, closeAllTaskSessionsKeep, edgeIterationsOf, flowSourceStatuses, flowTargetsOf, incEdgeIteration, l1SessionIdJoined, l1SlugRowOf, maxRunIterationOf, nodesWithAssigneeName, reopenTaskSessions, reworkSumOf, sessionRowsOfTask } from "../repo/execution-repo.js";
const TASK_EDITABLE_FIELDS = /* @__PURE__ */ new Set(["title", "description", "priority", "cycle", "module"]);
function ensureTaskDirIgnored(ws) {
  ensureWorkspaceDataDir(ws);
  const root = taskDirRoot(ws), gi = join(resolve(ws), ".gitignore");
  mkdirSync(root, { recursive: true });
  if (!existsSync(join(root, ".gitignore"))) writeFileSync(join(root, ".gitignore"), "*\n!.gitignore\n");
  try {
    const raw = existsSync(gi) ? readFileSync(gi, "utf8") : "", lines = new Set((raw ? raw.split(/\r?\n/) : []).map((l) => l.trim()));
    const missing = [".piline/db/", ".piline/tasks/"].filter((e) => !lines.has(e) && !lines.has("/" + e));
    if (missing.length) appendFileSync(gi, `${raw && !raw.endsWith("\n") ? "\n" : ""}${missing.join("\n")}
`);
  } catch (e) {
    console.warn("[piline] task-engine best-effort step failed:", e?.message || e);
  }
  return root;
}
function ensureTaskDir(ws, task) {
  if (!task?.id) throw new Error("task.id is required");
  const root = ensureTaskDirIgnored(ws);
  let dir = task.temp_dir && String(task.temp_dir).trim();
  if (dir && !resolve(String(dir)).startsWith(withSep(root))) dir = null;
  if (!dir) {
    const bj = new Date(Date.now() + 288e5), p2 = (n) => String(n).padStart(2, "0");
    const seq = String(String(task.display_id || "").replace(/^T/i, "").replace(/\D/g, "") || "0").padStart(3, "0");
    dir = join(root, `${String(bj.getUTCFullYear()).slice(2)}${p2(bj.getUTCMonth() + 1)}${p2(bj.getUTCDate())}-T${seq}`);
  }
  mkdirSync(dir, { recursive: true });
  const marker = join(dir, ".piline-task.json");
  if (!existsSync(marker)) writeFileSync(marker, `${JSON.stringify({ taskId: task.id, displayId: task.display_id || "", title: task.title || "", graphVersion: task.graph_version_id || "", createdAt: Date.now() }, null, 2)}
`);
  return dir;
}
function normStr(v, max, name, trim = true, req = false) {
  const s = v == null ? "" : trim ? String(v).trim() : String(v);
  if (req && !s.trim()) throw new Error(`${name} is required`);
  if (s.length > max) throw new Error(`${name} must be at most ${max} characters`);
  return s;
}
function normalizePriority(v, { fallback = 2 } = {}) {
  if (v === void 0 || v === null || v === "") return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 4) throw new Error("priority must be an integer 0..4 (P0..P4)");
  return n;
}
const normalizeCycle = (v) => normStr(v, 200, "cycle");
const normalizeModule = (v) => normStr(v, 100, "module");
const normalizeDescription = (v, { required = false } = {}) => normStr(v, 8e3, "description", false, required);
const PATCH_NORM = {
  title: (v) => {
    const t = String(v || "").trim();
    if (!t) throw new Error("title cannot be empty");
    return t;
  },
  description: (v) => normalizeDescription(v),
  priority: (v) => normalizePriority(v),
  cycle: normalizeCycle,
  module: normalizeModule
};
function pickTaskPatch(patch = {}) {
  const unknown = Object.keys(patch).filter((k) => !TASK_EDITABLE_FIELDS.has(k));
  if (unknown.length) throw new Error(`fields not editable via task update: ${unknown.join(", ")}`);
  const out = {};
  for (const k of Object.keys(PATCH_NORM)) if (k in patch) out[k] = PATCH_NORM[k](patch[k]);
  return out;
}
const taskTempPrompt = (task, dir, role, agentName) => [
  `你是 PiLine Task ${task.display_id || task.id} 的 ${role}${agentName ? `（${agentName}）` : ""}。`,
  `本 Task 的共享临时目录：${dir}。`,
  "默认在此目录内协作：任务文件读写以本目录为主；若节点提示词或项目绑定明确要求使用其他目录（如项目仓库、构建目录），以该要求为准。",
  "Task 内容、状态、证据必须通过 piline_* Tools 更新，不要直接改数据库。",
  "人工 Node 只能由用户确认，Agent 不得代替。",
  '完成后必须调用 piline_node_complete 提报；不要只在聊天里说"完成了"。',
  ...OUTPUT_LAYOUT_LINES
].join("\n");
const taskMissionPrompt = (task, dir, role, agentName, extraLines = []) => [taskTempPrompt(task, dir, role, agentName), "", `Task 标题：${task.title}`, `Task 描述：${task.description || "（空）"}`, `优先级：P${task.priority}${task.cycle ? ` · Cycle：${task.cycle}` : ""}`, ...extraLines].join("\n");
const layeredPrompt = ({ projectPrompt = "", agentPrompt = "", task, dir, role, agentName, extraLines = [] }) => promptLayers({ projectPrompt, agentPrompt, mission: taskMissionPrompt(task, dir, role, agentName, extraLines) });
const l1ProtocolLines = () => [
  "",
  "工作协议：",
  "1. 先调用 piline_task_get 读取当前 Node；只对指派给你本人（l1_owner）的 Node 调用 piline_node_claim，指派给 L2 的由 L2 领取。",
  "1b. 开始节点（S）与结束节点（E）也归你：就绪后由你 claim → 按节点提示词与 Skills 完成 → piline_node_complete 附证据。S 未完成前业务节点不会就绪；E 未完成前任务不算完成。",
  "2. 你只做指派给 L1 自身 Agent 的节点（l1_owner）。指派给其他 Agent 的环节由引擎直接派生 L2 并派活，不经过你；不要自己派生 L2，也不要转交。",
  "3. human Node 不能代做：裁决由人在 PiLine 插件页完成，裁决卡展示的就是你交付时附带的 evidence，所以完成节点必调 piline_node_complete 并附 evidence（不要只写进 Task Note）；下一 Node 由引擎自动 dispatch，不要自己猜推进顺序。",
  "3b. 你是与用户主对话平级的独立会话：做完就停，不向主会话或任何上级转述、汇报。需要人介入的事项由 PiLine 待决策卡片展示给人；需要别的 Agent 知道的事用 piline_consult 直接发给对方。",
  "4. 节点运行可用 Skills ＝ Agent Skills ∪ 节点 Skills；派发 payload 的 `skills` 已经是并集。模型取自本任务会话实例化的模型（可从派工单 `payload.model`/`payload.modelProvider`/`payload.modelId` 或 `piline_task_get` 的 `sessions` 读取），为空表示沿用 DSH 默认。",
  "5. 完成节点后立即结束回合：不要再用 piline_task_get 巡检任务状态；指派给你本人的环节就绪时引擎会唤醒你。",
  "6. 别的环节已向人发出的提问（待决策页里的待答卡）不要重复发、不要改写后代问、不要催答——那是发问者与人的事；你本人要问的，先确认没有同一问题的待答卡再发。",
  "7. 收到 L2 的里程碑复核（piline_consult）须当轮处理：按提交号、case 读数与证据明确回复「通过，进入下一个里程碑」或「打回，在本里程碑内改 <具体点>」；不得搁置或只回「收到」，未回复前 L2 不会开工下一个里程碑。",
  "8. 可正常结束回合等引擎唤醒；可用 skill 工具加载 piline-l1 查看完整规程。"
];
const l2HandoffLines = (node) => [
  "",
  "工作协议：",
  node ? `你的 Node：${node.name}（${node.display_id || ""}）` : "你的 Node 由 piline_task_get 中标记 ready 的节点确定。",
  node?.prompt ? `Node 指令：${node.prompt}` : null,
  "先 piline_task_get 确认节点，piline_node_claim 后开工，完成后调 piline_node_complete（附 evidence）；阻塞用 piline_node_block。",
  "所有协作只在 Task 临时目录进行，产出用 piline_artifact_put 登记；可用 skill 工具加载 piline-node 查看完整规程。"
].filter(Boolean);
const getTaskNode = (db, taskId, nodeId, msg = "Node not found.") => mustGet(table(db, "nodes").findOne("id=? AND task_id=?", nodeId, taskId), "node/not-found", msg);
const closeRun = (tx, runId, status, result, now = Date.now()) => {
  if (runId) table(tx, "node_runs").patch(runId, { status, ended_at: now, result_json: JSON.stringify(result) });
};
const setNodeState = (tx, nodeId, status, isReady, blockedReason, now, dropLease = false) => {
  table(tx, "nodes").patch(nodeId, { status, is_ready: isReady, blocked_reason: blockedReason, updated_at: now });
  if (dropLease) table(tx, "node_leases").delWhere("node_id=?", nodeId);
};
function blockNodeForHuman(tx, taskId, node, why) {
  const now = Date.now(), run = table(tx, "node_runs").findOne("node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1", node.id);
  if (!run && node.status !== "running") return false;
  if (run) closeRun(tx, run.id, "failed", { verdict: "blocked", reason: String(why).slice(0, 1e3), by: "engine" }, now);
  setNodeState(tx, node.id, "blocked", 0, "external", now, true);
  recordRevision(tx, { taskId, nodeId: node.id, eventType: "node.block", from: "running", to: "blocked", note: String(why).slice(0, 300), actorKind: "engine" });
  escalateNotice(tx, taskId, node.id, `环节「${node.name}」受阻：${String(why).slice(0, 200)}`, String(why).trim().slice(0, 400));
  return true;
}
const edgeIterations = (tx, taskId, nodeId) => edgeIterationsOf(tx, taskId, nodeId);
function nodeReadyPayload(tx, _globalDb, task, target, rt, requires) {
  const rework = reworkInfoOf(tx, task.id, target), feedback = collabFeedbackInfoOf(tx, task.id, target);
  return { nodeName: target.name, nodeRole: target.node_role, prompt: target.prompt || "", requires, sessionKey: rt.sessionKey, skills: rt.skills, model: rt.model, modelProvider: rt.modelProvider, modelId: rt.modelId, nodeSkills: rt.nodeSkills, ...rework ? { rework } : {}, ...feedback ? { feedback } : {} };
}
const collabFeedbackInfoOf = (tx, taskId, node) => {
  const last = table(tx, "task_events").findOne("task_id=? AND node_id=? AND type='node.collab-feedback' ORDER BY created_at DESC LIMIT 1", taskId, node.id);
  if (!last) return null;
  try {
    const p = JSON.parse(last.payload_json || "{}");
    const text = String(p.feedback || "").trim();
    return text ? { feedback: text.slice(0, 1e3), feedbackAt: last.created_at } : null;
  } catch {
    return null;
  }
};
const reworkInfoOf = (tx, taskId, node) => {
  const last = table(tx, "task_events").findOne("task_id=? AND node_id=? AND type='task.rework' ORDER BY created_at DESC LIMIT 1", taskId, node.id);
  if (!last) return null;
  try {
    const p = JSON.parse(last.payload_json);
    return { reworkReason: String(p.reason || "").slice(0, 500), reworkIteration: Number(edgeIterations(tx, taskId, node.id)), reworkedAt: last.created_at };
  } catch {
    return null;
  }
};
const flowDepsAllDone = (tx, taskId, nodeId) => {
  const inc = flowSourceStatuses(tx, taskId, nodeId);
  return inc.length > 0 && inc.every((x) => x.status === "completed");
};
const dispatchToL1 = (tx, taskId, nodeId, type, payload, causeId, actorSession = null) => {
  const l1 = l1SessionOf(tx, taskId);
  if (l1) enqueueDispatch(tx, { taskId, nodeId, targetSessionId: l1, targetRole: "L1", type, causeId, payload, ...actorSession ? { actorSession } : {} });
};
const escalateNotice = (tx, taskId, nodeId, title, body = "") => insertTaskNotice(tx, { taskId, nodeId, actorSessionId: "engine", kind: "escalate", level: "warn", title, body });
const skillKeysOf = (db, tableName, id) => table(db, tableName).findAll("agent_id=? ORDER BY skill_key", id).map((r) => r.skill_key);
const dropReserved = (wanted) => {
  const r = new Set(fallbackReservedSkillNames());
  return [...wanted].filter((n) => !r.has(n));
};
const liveAgentId = (db, candidate) => table(db, "agents").findOne("id=? AND deleted_at IS NULL AND kind='agent'", candidate)?.id || null;
const requireOpenTaskNode = (db, actor, nodeId) => {
  const t = getTaskById(db, actor.taskId);
  assertCond(!["completed", "terminated"].includes(t.status), "task/closed", "Task is already closed.", 409);
  return { t, n: getTaskNode(db, actor.taskId, nodeId) };
};
function nodeDispatchCause(tx, taskId, nodeId) {
  return `iter:${maxRunIterationOf(tx, nodeId) + 1}.rw:${reworkSumOf(tx, taskId, nodeId)}`;
}
function awaitingExplicitReady(tx, taskId, n) {
  const last = table(tx, "task_events").findOne("task_id=? AND node_id=? AND type IN ('node.reject','task.rework') ORDER BY seq DESC LIMIT 1", taskId, n.id);
  if (last?.type !== "node.reject") return false;
  const usedOut = (nodeId) => table(tx, "node_edges").findAll("task_id=? AND from_node_id=? AND kind='rework' AND current_iterations>0", taskId, nodeId);
  const queue = usedOut(n.id).map((e) => String(e.to_node_id)), seen = /* @__PURE__ */ new Set();
  while (queue.length) {
    const id = queue.shift();
    if (seen.has(id)) continue;
    seen.add(id);
    const t = table(tx, "nodes").byId(id);
    if (!t || t.status !== "completed") return true;
    for (const e of usedOut(id)) queue.push(String(e.to_node_id));
  }
  return false;
}
function advanceReadyNodes(tx, task, now, opts = {}) {
  let changed = 0;
  const targets = [];
  for (const n of table(tx, "nodes").findAll("task_id=?", task.id)) {
    const normal = n.node_role === "normal" && n.status === "not_started" && !n.is_ready;
    const end = n.node_role === "end" && n.status !== "completed" && !n.is_ready;
    if (!normal && !end) {
      if (opts.collect && n.status === "not_started" && n.is_ready) targets.push(n);
      continue;
    }
    if (normal && awaitingExplicitReady(tx, task.id, n)) continue;
    if (!flowDepsAllDone(tx, task.id, n.id)) continue;
    if (n.kind === "human") table(tx, "nodes").patchWhere("id=? AND status='not_started'", { status: "blocked", is_ready: 0, blocked_reason: "human", updated_at: now }, n.id);
    else table(tx, "nodes").patch(n.id, { is_ready: 1, updated_at: now });
    if (end) insertTaskEvent(tx, { taskId: task.id, nodeId: n.id, subject: "task", type: "task.reconciled", actorKind: "engine", note: "重启恢复：End 置为就绪，等 L1 收口" });
    changed++;
    if (opts.collect) {
      const fresh = table(tx, "nodes").byId(n.id);
      if (fresh && (fresh.status === "not_started" && fresh.is_ready || fresh.kind === "human" && fresh.status === "blocked")) targets.push(fresh);
    }
  }
  return { changed, targets };
}
function reconcileTasks(db) {
  let changed = 0;
  const now = Date.now();
  withImmediateTx(db, (tx) => {
    for (const task of table(tx, "tasks").findAll("status IN ('running','not_started','paused')")) {
      if (isTaskPaused(task) || !["running", "not_started"].includes(task.status)) continue;
      changed += advanceReadyNodes(tx, task, now).changed;
    }
  });
  return changed;
}
function agentRuntimeRow(tx, globalDb, agentId) {
  const id = agentId ? String(agentId) : "";
  if (!id) return { id: null, name: null, skills: [] };
  if (id.startsWith("shared:agent:") && globalDb) {
    const gid = id.slice(13), row2 = table(globalDb, "global_agents").byId(gid);
    return { id, name: row2?.name || null, skills: row2 ? skillKeysOf(globalDb, "global_agent_skills", gid) : [] };
  }
  const row = table(tx, "agents").byId(id);
  let skills = row ? skillKeysOf(tx, "agent_skills", id) : [];
  if (id.startsWith("clone:agent:") && globalDb) {
    const gid = id.slice(12);
    if (!skills.length) skills = skillKeysOf(globalDb, "global_agent_skills", gid);
  }
  return { id: row?.id || id, name: row?.name || null, skills };
}
function sessionModelOf(tx, versionId, sessionKey) {
  if (!versionId || !sessionKey) return null;
  const row = table(tx, "graph_sessions").findOne("graph_version_id=? AND key=?", String(versionId), String(sessionKey));
  const m = String(row?.model || "").trim();
  return m || null;
}
function instanceModelOf(tx, instanceId, versionId, sessionKey) {
  if (instanceId) {
    const row = table(tx, "agent_sessions").byId(String(instanceId));
    if (row) {
      const m = String(row.model || "").trim();
      return m || null;
    }
  }
  return sessionModelOf(tx, versionId, sessionKey);
}
function effectiveNodeRuntime(tx, globalDb, taskId, nodeRow) {
  const task = table(tx, "tasks").byId(String(taskId)) || null, vid = task?.graph_version_id || null;
  const nodeKey = nodeRow?.template_node_key ?? nodeRow?.templateNodeKey ?? nodeRow?.key ?? null;
  const isMarker = ["start", "end"].includes(String(nodeRow?.node_role ?? nodeRow?.nodeRole ?? ""));
  const assignment = vid && nodeKey ? table(tx, "node_assignments").findOne("graph_version_id=? AND node_key=?", vid, nodeKey) || null : null;
  const graphNode = vid && nodeKey ? table(tx, "graph_nodes").findOne("graph_version_id=? AND key=?", vid, nodeKey) || null : null;
  const l1Owner = isMarker || assignment?.assignee_kind === "l1_owner";
  const agentId = l1Owner ? task?.l1_agent_id || null : assignment?.agent_id || nodeRow?.assignee_agent_id || nodeRow?.assigneeAgentId || null;
  const instIdRaw = nodeRow?.assignee_session_id ?? nodeRow?.assigneeSessionId ?? null;
  const instSessKey = instIdRaw ? table(tx, "agent_sessions").byId(instIdRaw)?.session_key || null : null;
  const sessionKey = l1Owner ? "l1" : assignment?.session_key || instSessKey || (assignment?.assignee_kind === "agent" && assignment?.agent_id === task?.l1_agent_id ? "l1" : null);
  const agent = agentRuntimeRow(tx, globalDb, agentId), nSkills = nodeSkills(graphNode || {});
  const isL1Node = l1Owner || sessionKey === "l1";
  const instanceId = isL1Node ? task?.l1_session_id || null : instIdRaw || (task && sessionKey ? table(tx, "agent_sessions").findOne("task_id=? AND session_key=?", task.id, sessionKey)?.id || null : null);
  const spec = splitProviderModel(instanceModelOf(tx, instanceId, vid, sessionKey));
  return { agentId: agent.id, agentName: agent.name, sessionKey, skills: mergeSkills(agent.skills, nSkills), model: spec ? `${spec.provider}/${spec.model}` : null, modelProvider: spec?.provider ?? null, modelId: spec?.model ?? null, nodeSkills: nSkills };
}
function dispatchForTargets(tx, globalDb, task, targets, { completedNode = null, evidence = "", startNodeId = null, skipRevision = false } = {}) {
  if (isTaskPaused(task)) return;
  for (const passed of targets) {
    const target = table(tx, "nodes").byId(passed.id) || passed;
    const isMarker = target.node_role === "start" || target.node_role === "end", isHuman = target.kind === "human" && target.status === "blocked";
    if (!(target.kind !== "human" && (target.is_ready === 1 || target.status === "running")) && !isHuman) continue;
    const causeId = nodeDispatchCause(tx, task.id, target.id), rt = effectiveNodeRuntime(tx, globalDb, task.id, target);
    const payload = nodeReadyPayload(tx, globalDb, task, target, rt, isHuman ? "human" : isMarker ? "L1" : "L2");
    if (!isHuman && !isMarker && target.kind !== "human" && !target.assignee_session_id) {
      setNodeState(tx, target.id, "blocked", 0, "external", Date.now());
      escalateNotice(tx, task.id, target.id, `环节「${target.name}」受阻：指派的 Agent 已被删除，请在工作流里重新指派后再推进。`, "指派的 Agent 已被删除，请在工作流里重新指派后再推进。");
      continue;
    }
    if (isHuman || isMarker || !target.assignee_session_id) {
      dispatchToL1(tx, task.id, target.id, target.node_role === "end" ? "task.nearing-end" : "node.ready", payload, causeId);
      continue;
    }
    const assigneeSess = sessionIdOfInstance(tx, target.assignee_session_id);
    if (assigneeSess) {
      enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: assigneeSess, targetRole: target.assignee_session_id === task.l1_session_id ? "L1" : "L2", type: "node.ready", payload: { ...payload, requires: "self" }, causeId });
    } else {
    }
  }
  if (!skipRevision) recordRevision(tx, completedNode ? { taskId: task.id, nodeId: completedNode.id, eventType: "node.complete", payload: { nodeId: completedNode.id, displayId: completedNode.display_id || "", name: completedNode.name, evidence: String(evidence || "").slice(0, 500) } } : { taskId: task.id, nodeId: startNodeId ?? null, eventType: "task.start", note: "开始推进", payload: {} });
}
function validateCreateTaskInput(wctx, p) {
  const graphId = p.graphId, title = String(p.title || "").trim();
  assertCond(graphId && title, "task/invalid", "Graph and title are required.");
  assertWorkspaceGraphId(graphId);
  if (!table(wctx.db, "graphs").exists("id=?", graphId) && wctx.globalDb && table(wctx.globalDb, "global_graphs").exists("id=? AND archived_at IS NULL", graphId)) templateGuardError("graph", graphId);
  const version = mustGet(table(wctx.db, "graph_versions").findOne("graph_id=? AND status='published' ORDER BY version DESC LIMIT 1", graphId) || null, "graph/unpublished", "Publish a workflow version before creating a task.", 400);
  const description = normalizeDescription(p.description);
  assertCond(description.trim(), "task/invalid", "description is required: 它会作为任务正文写进 L1/L2 派工 prompt。");
  let sessionModels = null;
  if (p.sessionModels !== void 0) {
    assertCond(p.sessionModels !== null && typeof p.sessionModels === "object" && !Array.isArray(p.sessionModels), "task/invalid-model", "sessionModels must be a plain object mapping sessionKey to provider/model.", 400);
    sessionModels = {};
    for (const [rawKey, rawVal] of Object.entries(p.sessionModels)) {
      const key = String(rawKey).trim();
      if (!key) continue;
      if (rawVal == null || String(rawVal).trim() === "") {
        sessionModels[key] = "";
      } else {
        const val = String(rawVal).trim();
        assertCond(isProviderModel(val), "task/invalid-model", `Session ${key} model "${val}" must be in provider/model format.`, 400);
        sessionModels[key] = val;
      }
    }
  }
  return { graph: table(wctx.db, "graphs").byId(graphId) || null, version, title, description, priority: normalizePriority(p.priority), cycle: normalizeCycle(p.cycle), module: normalizeModule(p.module), sessionModels };
}
function collectPendingSkills(db, globalDb, l1AgentId, add) {
  const wanted = new Set(agentRuntimeRow(db, globalDb, l1AgentId).skills);
  add(wanted);
  return dropReserved(wanted);
}
function pendingSkillsForVersion(db, globalDb, version) {
  const l1Id = liveAgentId(db, version.default_l1_agent_id) || table(db, "agents").findOne("deleted_at IS NULL AND kind='agent' AND id NOT LIKE 'clone:%' ORDER BY created_at, rowid")?.id || null;
  const assigns = new Map(table(db, "node_assignments").findAll("graph_version_id=?", version.id).map((a) => [a.node_key, a]));
  return collectPendingSkills(db, globalDb, l1Id, (wanted) => {
    for (const n of table(db, "graph_nodes").findAll("graph_version_id=? ORDER BY sort_order, id", version.id)) {
      if (n.kind === "human") continue;
      const a = assigns.get(n.key);
      for (const s of mergeSkills(agentRuntimeRow(db, globalDb, a?.assignee_kind === "l1_owner" ? l1Id : a?.agent_id || null).skills, nodeSkills(n))) wanted.add(s);
    }
  });
}
function pendingSkillsForTask(db, globalDb, taskId) {
  const task = table(db, "tasks").byId(String(taskId));
  if (!task) return [];
  return collectPendingSkills(db, globalDb, task.l1_agent_id, (wanted) => {
    for (const n of table(db, "nodes").findAll("task_id=?", task.id)) if (n.kind !== "human") for (const s of effectiveNodeRuntime(db, globalDb, task.id, n).skills) wanted.add(s);
  });
}
async function assertSkillsAvailable(hostCtx, cwd, pending) {
  if (!pending.length) return;
  const avail = await requireSkillCatalog(hostCtx, "任务不能启动", { cwd }), missing = pending.filter((n) => !avail.has(n));
  assertCond(!missing.length, "skills/missing", `任务不能启动：宿主 Skill 清单里找不到以下 Skill：${missing.join("、")}。请先补齐 Skill，或修正节点/Agent 的 Skill 配置。`);
}
const assertTaskSkillsAvailableDomain = (hostCtx, wctx, taskId) => assertSkillsAvailable(hostCtx, wctx.workspace.path, pendingSkillsForTask(wctx.db, wctx.globalDb, taskId));
function updateTaskFieldsDomain(wctx, actor, p) {
  const t = getTaskById(wctx.db, actor.taskId);
  if (p.baseRevision !== void 0 && Number(p.baseRevision) !== t.revision) throw new PilineError("task/conflict", `Revision conflict: task is at ${t.revision}, baseRevision was ${p.baseRevision}.`, 409);
  const { taskId: _tid, baseRevision: _br, ...rest } = p;
  applyTaskPatchDomain(wctx, t, pickTaskPatch(rest), actor.role);
}
function effectiveSessionsFor(tx, versionId) {
  const l1AgentId = table(tx, "graph_versions").byId(versionId)?.default_l1_agent_id || null;
  const rows = table(tx, "graph_sessions").findAll("graph_version_id=? ORDER BY created_at, key", versionId);
  if (rows.length) return rows.map((r) => ({ ...r, model: String(r.model || "").trim() }));
  const l1Slug = l1SlugRowOf(tx, l1AgentId);
  const out = [{ key: "l1", kind: "l1_owner", agent_id: null, name: l1Slug ? `L1 ${l1Slug}` : "L1", model: "" }];
  const seen = /* @__PURE__ */ new Set(), nameCount = /* @__PURE__ */ new Map();
  for (const a of assignmentSlugRows(tx, versionId)) {
    if (a.assignee_kind === "agent" && a.agent_id && a.agent_id !== l1AgentId) {
      const k = sessionKeyOf(a.agent_id);
      if (!seen.has(k)) {
        seen.add(k);
        const n = (nameCount.get(a.slug) || 0) + 1;
        nameCount.set(a.slug, n);
        out.push({ key: k, kind: "agent", agent_id: a.agent_id, name: `L2 ${a.slug}` + (n > 1 ? ` ${n}` : ""), model: "" });
      }
    } else if (a.assignee_kind === "human" && !out.some((x) => x.kind === "human")) out.push({ key: "human", kind: "human", agent_id: a.agent_id || null, name: "human", model: "" });
  }
  return out;
}
function createTaskRowDomain(wctx, p) {
  const { graph, version, title, description, priority, cycle, module, sessionModels } = validateCreateTaskInput(wctx, p), taskId = randomUUID();
  const created = withImmediateTx(wctx.db, (tx) => {
    const l1AgentId = liveAgentId(tx, version.default_l1_agent_id) || firstAvailableAgent(tx, "workspace");
    const seq = table(tx, "workspace_meta").byId(1)?.next_task_seq;
    table(tx, "workspace_meta").patch(1, { next_task_seq: Number(seq) + 1, updated_at: Date.now() });
    const displayId = `T${String(seq).padStart(3, "0")}`, l1Agent = table(tx, "agents").byId(l1AgentId);
    const addInst = (extra) => {
      const id = randomUUID();
      insertRow(tx, "agent_sessions", { id, workspace_id: wctx.workspaceId, task_id: taskId, session_key: null, role: "L2", parent_session_id: null, agent_id: null, session_id: null, status: "planned", last_active_at: null, model: "", display_name: "", runtime_name: "", seq: 0, is_task_owner: 0, spawned_at: Date.now(), closed_at: null, ...extra });
      return id;
    };
    insertRow(tx, "tasks", { id: taskId, workspace_id: wctx.workspaceId, display_id: displayId, root_session_id: "piline", graph_id: graph.id, graph_version_id: version.id, title, description, l1_agent_id: l1AgentId, priority, cycle, module });
    const sessRows = effectiveSessionsFor(tx, version.id), l1Sess = sessRows.find((s) => s.kind === "l1_owner" || s.key === "l1") || null;
    const pickModel = (sessionKey, defaultModel) => sessionModels && Object.prototype.hasOwnProperty.call(sessionModels, sessionKey) ? sessionModels[sessionKey] : String(defaultModel || "").trim();
    const l1Handle = instanceHandleOf(displayId, instanceRoleToken(l1Agent));
    const l1InstId = addInst({ agent_id: l1AgentId, role: "L1", is_task_owner: 1, seq: 0, runtime_name: l1Handle, display_name: l1DisplayName(displayId, title), session_key: "l1", model: pickModel("l1", l1Sess?.model || "") });
    table(tx, "tasks").patch(taskId, { l1_session_id: l1InstId });
    const instBySession = /* @__PURE__ */ new Map(), usedHandles = /* @__PURE__ */ new Set([l1Handle]);
    let l2Seq = 1;
    for (const s of sessRows) {
      if (s.kind === "l1_owner") {
        instBySession.set(s.key, l1InstId);
        continue;
      }
      const aid = s.agent_id;
      if (s.kind === "human" || !aid) {
        instBySession.set(s.key, null);
        continue;
      }
      const a = table(tx, "agents").byId(aid);
      if (a?.kind !== "agent" || a.deleted_at) {
        instBySession.set(s.key, null);
        continue;
      }
      const base = instanceHandleOf(displayId, instanceRoleToken(a));
      let handle = base;
      for (let i = 2; usedHandles.has(handle); i++) handle = `${base}_${i}`;
      usedHandles.add(handle);
      const id = addInst({ agent_id: aid, role: "L2", is_task_owner: 0, seq: l2Seq++, runtime_name: handle, display_name: a.display_name || a.name, session_key: s.key, model: pickModel(s.key, s.model || "") });
      instBySession.set(s.key, id);
    }
    const assign = new Map(table(tx, "node_assignments").findAll("graph_version_id=?", version.id).map((a) => [a.node_key, a])), ids = /* @__PURE__ */ new Map();
    let normal = 0;
    for (const n of table(tx, "graph_nodes").findAll("graph_version_id=? ORDER BY sort_order, id", version.id)) {
      const id = randomUUID(), a = assign.get(n.key);
      ids.set(n.key, id);
      assertCond(n.node_role !== "normal" || a, "graph/assignment", `Node ${n.key} has no assignment.`);
      const aid = n.node_role === "normal" ? a.assignee_kind === "l1_owner" ? l1AgentId : a.agent_id : null;
      const sk = n.node_role === "normal" ? a.session_key || null : null;
      const isL1AgentAssign = n.node_role === "normal" && a.assignee_kind === "agent" && a.agent_id === l1AgentId;
      const skEff = sk || (isL1AgentAssign ? "l1" : n.node_role === "normal" && a.assignee_kind === "agent" && a.agent_id ? sessionKeyOf(a.agent_id) : null);
      const inst = skEff ? instBySession.get(skEff) ?? null : n.node_role === "normal" && a.assignee_kind === "l1_owner" ? l1InstId : null;
      insertRow(tx, "nodes", {
        id,
        task_id: taskId,
        display_id: n.node_role === "start" ? "S" : n.node_role === "end" ? "E" : String(++normal),
        template_node_key: n.key,
        name: n.name,
        kind: n.kind,
        node_role: n.node_role,
        status: "not_started",
        is_ready: 0,
        assignee_agent_id: aid,
        assignee_session_id: inst,
        prompt: n.prompt,
        skills_json: n.skills_json || "[]",
        layout_x: n.layout_x,
        layout_y: n.layout_y
      });
    }
    for (const e of table(tx, "graph_edges").findAll("graph_version_id=?", version.id)) insertRow(tx, "node_edges", { id: randomUUID(), task_id: taskId, from_node_id: ids.get(e.from_key), to_node_id: ids.get(e.to_key), kind: e.kind, guard_json: e.guard_json, max_iterations: e.max_iterations, label: e.label });
    insertTaskEvent(tx, { taskId, type: "task.create", note: `从 ${graph.name} 创建` });
    return table(tx, "tasks").byId(taskId);
  });
  const dir = ensureTaskDir(wctx.workspace.path, created);
  table(wctx.db, "tasks").patch(taskId, { temp_dir: dir });
  return { ...created, temp_dir: dir };
}
const UPGRADE_FROZEN = /* @__PURE__ */ new Set(["running", "blocked", "completed"]);
function upgradeTaskDomain(wctx, p) {
  const t = getTaskById(wctx.db, String(p.taskId || ""));
  assertCond(t, "upgrade/task", "Task not found.", 404);
  assertCond(!["completed", "terminated"].includes(String(t.status)), "upgrade/closed", "任务已结束，不能再升级工作流。", 409);
  const target = String(p.versionId || "").trim();
  const latest = target ? table(wctx.db, "graph_versions").findOne("id=? AND graph_id=? AND status=?", target, t.graph_id, "published") : table(wctx.db, "graph_versions").findOne("graph_id=? AND status='published' ORDER BY version DESC LIMIT 1", t.graph_id);
  assertCond(latest, "upgrade/version", "这个工作流没有可用的已发布版本。", 409);
  assertCond(latest.id !== t.graph_version_id, "upgrade/uptodate", "任务已经在这个工作流版本上。", 409);
  const graph = table(wctx.db, "graphs").byId(t.graph_id), now = Date.now();
  const taskNodes = table(wctx.db, "nodes").findAll("task_id=?", t.id);
  const byKey = new Map(taskNodes.filter((n) => n.template_node_key).map((n) => [n.template_node_key, n]));
  const newNodes = table(wctx.db, "graph_nodes").findAll("graph_version_id=? ORDER BY sort_order, id", latest.id);
  const added = [], replaced = [], deleted = [], kept = [];
  for (const n of newNodes) {
    const cur = byKey.get(n.key);
    if (!cur) added.push(`${n.name}（${n.key}）`);
    else if (UPGRADE_FROZEN.has(String(cur.status))) kept.push(cur.name);
    else replaced.push(cur.name);
  }
  for (const n of taskNodes) if (n.node_role === "normal" && !newNodes.some((x) => x.key === n.template_node_key)) {
    if (UPGRADE_FROZEN.has(String(n.status))) kept.push(n.name);
    else deleted.push(n.name);
  }
  const summary = { taskId: t.id, fromVersionId: t.graph_version_id, toVersionId: latest.id, toVersion: latest.version, graphName: graph?.name || "", added, replaced, deleted, kept };
  if (!p.confirm) return { confirmationNeeded: true, ...summary, message: `将把任务升级到 ${graph?.name || "工作流"} v${latest.version}；请确认后带 confirm:true 重试。` };
  withImmediateTx(wctx.db, (tx) => {
    const instBySession = /* @__PURE__ */ new Map();
    for (const r of table(tx, "agent_sessions").findAll("task_id=? AND session_key IS NOT NULL", t.id)) if (!instBySession.has(r.session_key)) instBySession.set(r.session_key, r.id);
    const usedHandles = new Set(table(tx, "agent_sessions").findAll("task_id=?", t.id).map((r) => r.runtime_name).filter(Boolean));
    const l1InstId = t.l1_session_id || null;
    const instanceFor = (a, kind) => {
      if (kind === "human" || !a) return null;
      if (a.assignee_kind === "l1_owner") return l1InstId;
      const sk = a.session_key || (a.assignee_kind === "agent" && a.agent_id ? sessionKeyOf(a.agent_id) : null);
      if (!sk) return null;
      if (instBySession.has(sk)) return instBySession.get(sk);
      const ag = a.agent_id ? table(tx, "agents").byId(a.agent_id) : null;
      if (!ag || ag.kind !== "agent" || ag.deleted_at) {
        instBySession.set(sk, null);
        return null;
      }
      const base = instanceHandleOf(t.display_id, instanceRoleToken(ag));
      let handle = base;
      for (let i = 2; usedHandles.has(handle); i++) handle = `${base}_${i}`;
      usedHandles.add(handle);
      const id = randomUUID(), l2Seq = table(tx, "agent_sessions").count("task_id=? AND role='L2'", t.id) + 1;
      insertRow(tx, "agent_sessions", { id, workspace_id: wctx.workspaceId, task_id: t.id, session_key: sk, role: "L2", parent_session_id: l1InstId, agent_id: ag.id, session_id: null, status: "planned", last_active_at: null, model: String(a.model_json ?? "").replace(/^"|"$/g, ""), display_name: ag.display_name || ag.name, runtime_name: handle, seq: l2Seq, is_task_owner: 0, spawned_at: now, closed_at: null });
      instBySession.set(sk, id);
      return id;
    };
    const assign = new Map(table(tx, "node_assignments").findAll("graph_version_id=?", latest.id).map((a) => [a.node_key, a]));
    const ids = /* @__PURE__ */ new Map();
    let maxSeq = Math.max(0, ...taskNodes.filter((n) => n.node_role === "normal").map((n) => Number(n.display_id) || 0));
    for (const n of taskNodes) if (!UPGRADE_FROZEN.has(String(n.status)) && n.node_role === "normal" && !newNodes.some((x) => x.key === n.template_node_key)) table(tx, "nodes").delById(n.id);
    for (const n of newNodes) {
      const cur = byKey.get(n.key), a = n.node_role === "normal" ? assign.get(n.key) || null : null;
      if (!cur) {
        const id = randomUUID();
        ids.set(n.key, id);
        const aid2 = n.node_role === "normal" ? a?.assignee_kind === "l1_owner" ? t.l1_agent_id : a?.agent_id || null : null;
        insertRow(tx, "nodes", { id, task_id: t.id, display_id: n.node_role === "start" ? "S" : n.node_role === "end" ? "E" : String(++maxSeq), template_node_key: n.key, name: n.name, kind: n.kind, node_role: n.node_role, status: "not_started", is_ready: 0, assignee_agent_id: aid2, assignee_session_id: instanceFor(a, n.kind), prompt: n.prompt, skills_json: n.skills_json || "[]", layout_x: n.layout_x, layout_y: n.layout_y });
        continue;
      }
      ids.set(n.key, cur.id);
      if (UPGRADE_FROZEN.has(String(cur.status))) continue;
      const aid = n.node_role === "normal" ? a?.assignee_kind === "l1_owner" ? t.l1_agent_id : a?.agent_id || null : null;
      table(tx, "nodes").patch(cur.id, { name: n.name, kind: n.kind, prompt: n.prompt, skills_json: n.skills_json || "[]", layout_x: n.layout_x, layout_y: n.layout_y, assignee_agent_id: aid, assignee_session_id: instanceFor(a, n.kind), updated_at: now });
    }
    table(tx, "node_edges").delWhere("task_id=?", t.id);
    for (const e of table(tx, "graph_edges").findAll("graph_version_id=?", latest.id)) {
      const from = ids.get(e.from_key), to = ids.get(e.to_key);
      if (from && to) insertRow(tx, "node_edges", { id: randomUUID(), task_id: t.id, from_node_id: from, to_node_id: to, kind: e.kind, guard_json: e.guard_json, max_iterations: e.max_iterations, label: e.label });
    }
    for (const n of table(tx, "nodes").findAll("task_id=? AND status='not_started' AND is_ready=1", t.id)) if (!flowDepsAllDone(tx, t.id, n.id)) table(tx, "nodes").patch(n.id, { is_ready: 0, updated_at: now });
    table(tx, "tasks").patch(t.id, { graph_version_id: latest.id, updated_at: now });
    recordRevision(tx, { taskId: t.id, eventType: "task.upgrade", note: `任务升级到 ${graph?.name || "工作流"} v${latest.version}：新增 ${added.length}、替换 ${replaced.length}、删除 ${deleted.length}、保留 ${kept.length}`, payload: { ...summary }, actorKind: "human" });
  });
  reconcileTasks(wctx.db);
  return { ...summary, upgraded: true, state: loadScopedTaskState(wctx.db, t.id, (/* @__PURE__ */ new Date()).toISOString()) };
}
const isContinuableProvider = (p) => !!(p && (p.continuable === true || p.prepareContinuable));
const isContinuableSpawnProvider = (p) => isContinuableProvider(p) && p.inheritsParentContext !== true;
function resolveContinuableProvider(runtime) {
  const sub = runtime?.subagents;
  if (!sub) return null;
  const candidates = [...new Set([runtime.continuableProvider, "spawn", "local", "default", "anthropic"].filter(Boolean))];
  for (const pred of [isContinuableSpawnProvider, isContinuableProvider]) for (const name of candidates) {
    try {
      if (pred(sub.getProvider?.(name))) {
        runtime.continuableProvider = name;
        return name;
      }
    } catch {
    }
  }
  return null;
}
async function runTaskDomain(hostCtx, wctx, runtime, p = {}, callerAgent = null, signal = null) {
  let task;
  if (p.taskId) {
    task = getTaskById(wctx.db, p.taskId);
    await assertTaskSkillsAvailableDomain(hostCtx, wctx, task.id);
  } else {
    const v = validateCreateTaskInput(wctx, p);
    await assertSkillsAvailable(hostCtx, wctx.workspace.path, pendingSkillsForVersion(wctx.db, wctx.globalDb, v.version));
    task = createTaskRowDomain(wctx, p);
  }
  startTaskDomain(wctx, task.id);
  task = getTaskById(wctx.db, task.id);
  const result = { taskId: task.id, displayId: padDisplayId(task.display_id), tempDir: task.temp_dir, l1SessionId: null, provider: null, l1Pending: false };
  const pending = (reason) => ({ ...result, l1Pending: true, reason });
  if (!callerAgent) return pending("没有可用的 live 调用者，Task 已创建并启动，L1 待绑定");
  if (!canOpenTopLevelL1(runtime)) return pending("宿主未提供顶层会话接口（sessionController），L1 未启动");
  const l1Inst = task.l1_session_id ? table(wctx.db, "agent_sessions").byId(task.l1_session_id) : null;
  const l1Agent = table(wctx.db, "agents").byId(task.l1_agent_id), l1SessKey = l1Inst?.session_key || "l1";
  const rawL1 = l1Inst ? String(l1Inst.model || "").trim() : sessionModelOf(wctx.db, task.graph_version_id, l1SessKey) || "", l1Spec = splitProviderModel(rawL1);
  const promptText = layeredPrompt({ projectPrompt: projectPromptOfDb(wctx.db), agentPrompt: agentBasePrompt(l1Agent), task, dir: task.temp_dir, role: "L1", agentName: l1Agent?.display_name || l1Agent?.name || "L1", extraLines: l1ProtocolLines() });
  withImmediateTx(wctx.db, (tx) => recordRevision(tx, { taskId: task.id, eventType: "task.l1-start-prompt", payload: { prompt: promptText } }));
  let opened;
  try {
    opened = await openL1TopLevelSession(wctx, runtime, { title: `${padDisplayId(task.display_id)} ${task.title}`.trim(), prompt: promptText, model: l1Spec || null, signal: signal || runtime?.signal || AbortSignal.timeout(3e4) });
  } catch (e) {
    return pending(`L1 顶层会话启动失败：${String(e?.message || e).slice(0, 300)}`);
  }
  result.l1SessionId = opened.sessionId;
  result.provider = "session";
  result.l1Form = "session";
  result.modelApplied = opened.modelApplied;
  withImmediateTx(wctx.db, (tx) => {
    const now = Date.now();
    table(tx, "agent_sessions").patchWhere("id=? AND session_id IS NULL", { session_id: result.l1SessionId, status: "idle", last_active_at: now, closed_at: null }, task.l1_session_id);
    table(tx, "agent_sessions").patchWhere("task_id=? AND role='L2' AND parent_session_id IS NULL", { parent_session_id: result.l1SessionId }, task.id);
    dispatchForTargets(tx, wctx.globalDb, task, table(tx, "nodes").findAll("task_id=? AND is_ready=1 AND status='not_started'", task.id), { completedNode: null });
  });
  return result;
}
function startTaskDomain(wctx, taskId) {
  const t = getTaskById(wctx.db, taskId), now = Date.now();
  withImmediateTx(wctx.db, (tx) => {
    if (t.status === "not_started") table(tx, "tasks").patch(t.id, { status: "running", updated_at: now });
    const start = table(tx, "nodes").findOne("task_id=? AND node_role='start'", t.id) || null;
    if (start && start.status !== "completed") table(tx, "nodes").patchWhere("id=? AND status='not_started'", { is_ready: 1, updated_at: now }, start.id);
    dispatchForTargets(tx, wctx.globalDb, { ...t, status: "running" }, start ? [table(tx, "nodes").byId(start.id)] : [], { completedNode: null, startNodeId: start?.id });
  });
}
function completeTaskDomain(wctx, p, runtime = null) {
  const t = getTaskById(wctx.db, p.taskId), n = getTaskNode(wctx.db, p.taskId, p.nodeId, "Task or node not found."), now = Date.now();
  withImmediateTx(wctx.db, (tx) => {
    const paused = isTaskPaused(table(tx, "tasks").byId(t.id));
    setNodeState(tx, n.id, "completed", 0, null, now, true);
    recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.complete", from: n.status, to: "completed", payload: { nodeId: n.id, displayId: n.display_id || "", name: n.name, evidence: String(p.evidence || "").slice(0, 500) }, actorSession: p.actorSession ?? null, actorKind: p.actorKind ?? null });
    const advanced = [];
    if (!paused) for (const target of flowTargetsOf(tx, t.id, n.id)) {
      if (!flowDepsAllDone(tx, t.id, target.id)) continue;
      advanced.push(target);
      target.kind === "human" ? table(tx, "nodes").patchWhere("id=? AND status='not_started'", { status: "blocked", is_ready: 0, blocked_reason: "human", updated_at: now }, target.id) : table(tx, "nodes").patchWhere("id=? AND status='not_started'", { is_ready: 1, updated_at: now }, target.id);
    }
    const fresh = table(tx, "tasks").byId(t.id);
    if (n.node_role === "end") {
      table(tx, "tasks").patch(t.id, { status: "completed", outcome: n.outcome || "success", completed_end_node_id: n.id, closed_at: now, updated_at: now });
      table(tx, "agent_sessions").patchWhere("task_id=? AND status IN ('planned','running','idle')", { status: "closed", closed_at: now }, t.id);
      insertTaskEvent(tx, { taskId: t.id, nodeId: n.id, type: "task.complete", note: "收尾节点由任务负责人完成" });
    } else table(tx, "tasks").patch(t.id, { updated_at: now });
    if (!paused) dispatchForTargets(tx, wctx.globalDb, fresh, n.node_role === "end" ? [] : advanced, { completedNode: n, evidence: p.evidence || "", skipRevision: true });
  });
  if (n.node_role === "end" && runtime) {
    const l1 = l1SessionIdJoined(wctx.db, t.id);
    if (l1 && isTopLevelL1(wctx.db, l1)) void archiveTopLevelSession(runtime, String(l1)).catch(() => {
    });
  }
}
const runningRunOf = (tx, nodeId) => table(tx, "node_runs").findOne("node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1", nodeId)?.id ?? null;
const clearBlocked = (tx, n, now, close, nextStatus, nextReady) => {
  if (close) closeRun(tx, runningRunOf(tx, n.id), close.status, close.result, now);
  table(tx, "node_leases").delWhere("node_id=?", n.id);
  setNodeState(tx, n.id, nextStatus, nextReady, null, now);
};
function resolveBlockedDomain(wctx, runtime, p) {
  const action = String(p?.action || "").trim();
  assertCond(["resume", "respawn", "reassign", "skip", "terminate"].includes(action), "resolve/action", "未知的解除动作。", 400);
  const t = getTaskById(wctx.db, String(p.taskId)), now = Date.now();
  assertCond(t && !["completed", "terminated"].includes(t.status), "task/closed", "Task is already closed.", 409);
  const paused = isTaskPaused(t);
  if (action === "terminate") return terminateTaskDomain(wctx, runtime, { taskId: t.id, actorSession: p.actorSession || null, actorKind: "human", note: String(p.note || "从受阻卡终止") });
  const n = getTaskNode(wctx.db, t.id, String(p.nodeId), "Node not found.");
  assertCond(n.status === "blocked" && n.blocked_reason !== "human", "resolve/not-blocked", "这个环节不在受阻状态，无需解除。", 409);
  const note = String(p.note || "").trim().slice(0, 500);
  if (action === "skip") {
    withImmediateTx(wctx.db, (tx) => {
      clearBlocked(tx, n, now, { status: "completed", result: { verdict: "skipped", by: "human", reason: note || "人工跳过" } }, "completed", 0);
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.skip", from: "blocked", to: "completed", note: `人工跳过受阻环节「${n.name}」${note ? `：${note}` : ""}`, actorKind: "human" });
      insertArtifact(tx, { taskId: t.id, nodeId: n.id, kind: "decision", title: `跳过「${n.name}」`, body: `人工判定该环节可不做，流程继续。${note ? `说明：${note}` : ""}` });
    });
  } else if (action === "respawn") {
    assertCond(n.assignee_session_id && n.assignee_session_id !== t.l1_session_id, "resolve/not-l2", "这个环节没有独立的执行会话，无法派生新会话；请改用「已就绪，继续」。", 409);
    withImmediateTx(wctx.db, (tx) => {
      const previousSessionId = sessionIdOfInstance(tx, n.assignee_session_id);
      clearBlocked(tx, n, now, { status: "failed", result: { verdict: "respawned", by: "human" } }, "not_started", paused ? 0 : 1);
      table(tx, "agent_sessions").patch(n.assignee_session_id, { session_id: null, status: "planned", closed_at: null });
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.respawn", from: "blocked", to: "ready", note: `人工确认派生新会话接手「${n.name}」${note ? `：${note}` : ""}`, payload: { previousSessionId, deferred: paused }, actorKind: "human" });
    });
  } else if (action === "reassign") {
    const agentId = String(p.agentId || "").trim(), agent = agentId ? table(wctx.db, "agents").findOne("id=? AND deleted_at IS NULL", agentId) || null : null;
    assertCond(agent, "resolve/agent", "要指派的 Agent 不存在或已被删除。", 404);
    const ownerAgentId = n.assignee_session_id ? table(wctx.db, "agent_sessions").byId(n.assignee_session_id)?.agent_id ?? null : n.assignee_agent_id;
    assertCond(ownerAgentId !== agent.id, "resolve/same", "这个环节已经由该 Agent 负责，换一个，或选「已就绪继续」。", 409);
    const inst = table(wctx.db, "agent_sessions").findOne("task_id=? AND agent_id=? AND role='L2' ORDER BY spawned_at, seq LIMIT 1", t.id, agent.id) || table(wctx.db, "agent_sessions").findOne("task_id=? AND agent_id=? AND role='L2' LIMIT 1", t.id, agent.id) || null;
    assertCond(inst, "resolve/no-session", `「${agent.display_name || agent.name}」在这个任务里没有会话，无法直接改派。请改派给工作流里已有的 Agent，或在工作流里给它加一个会话。`, 409);
    withImmediateTx(wctx.db, (tx) => {
      table(tx, "nodes").patch(n.id, { assignee_agent_id: agent.id, assignee_session_id: inst.id, updated_at: now });
      clearBlocked(tx, n, now, { status: "failed", result: { verdict: "reassigned", by: "human" } }, "not_started", paused ? 0 : 1);
      const sess = inst.session_id && !["closed", "failed", "planned"].includes(String(inst.status)) ? inst.session_id : null;
      if (sess) {
        table(tx, "agent_sessions").patch(inst.id, { status: "idle", closed_at: null });
        if (!paused) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: sess, targetRole: "L2", type: "node.ready", causeId: nodeDispatchCause(tx, t.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, t, n, effectiveNodeRuntime(tx, wctx.globalDb, t.id, n), "self"), reassigned: true } });
      } else table(tx, "agent_sessions").patch(inst.id, { session_id: null, status: "planned", closed_at: null });
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.reassign", from: "blocked", to: "ready", note: `人工把「${n.name}」改派给 ${agent.display_name || agent.name}${note ? `：${note}` : ""}`, payload: { agentId: agent.id, instanceId: inst.id, deferred: paused }, actorKind: "human" });
    });
  } else {
    withImmediateTx(wctx.db, (tx) => {
      clearBlocked(tx, n, now, null, "not_started", paused ? 0 : 1);
      table(tx, "agent_sessions").patchWhere("id=? AND session_id IS NOT NULL", { status: "idle", closed_at: null }, n.assignee_session_id);
      const sess = sessionIdOfInstance(tx, n.assignee_session_id);
      if (sess && !paused) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: sess, targetRole: n.assignee_session_id === t.l1_session_id ? "L1" : "L2", type: "node.ready", causeId: nodeDispatchCause(tx, t.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, t, n, effectiveNodeRuntime(tx, wctx.globalDb, t.id, n), "self"), resumed: true } });
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.resolve", from: "blocked", to: "ready", note: `人工解除「${n.name}」的受阻，继续执行${note ? `：${note}` : ""}`, payload: { deferred: paused }, actorKind: "human" });
    });
  }
  reconcileTasks(wctx.db);
  return loadScopedTaskState(wctx.db, t.id, (/* @__PURE__ */ new Date()).toISOString());
}
function terminateTaskDomain(wctx, runtime, p) {
  const t = getTaskById(wctx.db, p.taskId), actorSession = p.actorSession || wctx.sessionId || null, actorKind = p.actorKind || null, now = Date.now();
  let sessionsToStop = [];
  withImmediateTx(wctx.db, (tx) => {
    table(tx, "tasks").patch(t.id, { status: "terminated", outcome: "cancel", status_reason: null, closed_at: now, updated_at: now });
    table(tx, "nodes").patchWhere("task_id=? AND status NOT IN ('completed')", { is_ready: 0 }, t.id);
    table(tx, "nodes").patchWhere("task_id=? AND status IN ('running','blocked')", { status: "not_started", blocked_reason: null }, t.id);
    table(tx, "node_leases").delWhere("node_id IN (SELECT id FROM nodes WHERE task_id=?)", t.id);
    const live = table(tx, "agent_sessions").findAll("task_id=? AND status IN ('running','idle') AND session_id IS NOT NULL", t.id);
    sessionsToStop = live.map((i) => String(i.session_id)).filter(Boolean);
    closeAllTaskSessionsKeep(tx, Date.now(), t.id);
    table(tx, "dispatches").patchWhere("task_id=? AND state='pending'", { state: "dead", last_error: "task terminated", updated_at: now }, t.id);
    recordRevision(tx, { taskId: t.id, eventType: "task.terminate", note: "手动终止", payload: {}, actorSession, actorKind });
    if (!["completed", "terminated"].includes(t.status)) for (const inst of live) enqueueDispatch(tx, { taskId: t.id, targetSessionId: inst.session_id, targetRole: inst.role === "L1" ? "L1" : "L2", type: "task.terminated", payload: { taskTitle: t.title, terminatedBy: actorKind === "human" ? "user" : actorKind || "engine" }, actorSession });
  });
  const interrupt = runtime?.subagents?.interrupt;
  for (const sid of sessionsToStop) {
    if (isTopLevelL1(wctx.db, sid)) void cancelTopLevelSession(runtime, sid).catch(() => {
    });
    else try {
      interrupt?.(sid, { kind: "user" });
    } catch {
    }
  }
}
function applyTaskPatchDomain(wctx, task, patch, by) {
  const keys = Object.keys(patch);
  assertCond(keys.length, "task/noop", "No editable fields supplied.");
  withImmediateTx(wctx.db, (tx) => {
    table(tx, "tasks").patch(task.id, { ...patch, updated_at: Date.now() });
    recordRevision(tx, { taskId: task.id, eventType: "task.update", note: `${by} 修改：${keys.join(", ")}`, payload: { by, fields: keys } });
  });
}
function transitionTask(wctx, taskId, from, errCode, errMsg, eventType, note, apply, after) {
  const t = getTaskById(wctx.db, taskId);
  assertCond(from.includes(t.status), errCode, errMsg, 409);
  withImmediateTx(wctx.db, (tx) => {
    const now = Date.now();
    if (apply(tx, t, now) === false) assertCond(false, errCode, errMsg, 409);
    recordRevision(tx, { taskId: t.id, eventType, note, payload: {} });
    after?.(tx, t, now);
  });
}
function archiveTaskDomain(wctx, taskId) {
  transitionTask(wctx, taskId, ["completed", "terminated"], "task/not-archivable", "只有已完成或已终止的任务可以归档。", "task.archive", "归档（软删，不物理删除）", (tx, t, now) => {
    table(tx, "tasks").patch(t.id, { archived_at: now, updated_at: now });
    table(tx, "dispatches").patchWhere("task_id=? AND state='pending'", { state: "dead", last_error: "task archived", updated_at: now }, t.id);
  });
}
function pauseTaskDomain(wctx, taskId) {
  transitionTask(wctx, taskId, ["running"], "task/not-running", "只有进行中的任务可以暂停。", "task.pause", "暂停", (tx, t, now) => table(tx, "tasks").patchWhere("id=? AND status='running'", { status: "paused", status_reason: null, updated_at: now }, t.id).changes === 1);
}
function catchUpAfterResume(tx, globalDb, task, now) {
  const { changed, targets } = advanceReadyNodes(tx, task, now, { collect: true });
  if (targets.length) dispatchForTargets(tx, globalDb, task, targets, { skipRevision: true });
  return changed;
}
function resumeTaskDomain(wctx, taskId) {
  transitionTask(wctx, taskId, ["paused"], "task/not-paused", "只有已暂停的任务可以恢复。", "task.resume", "恢复", (tx, t, now) => table(tx, "tasks").patchWhere("id=? AND status='paused'", { status: "running", status_reason: null, updated_at: now }, t.id).changes === 1, (tx, t, now) => catchUpAfterResume(tx, wctx.globalDb, table(tx, "tasks").byId(t.id), now));
}
function applyReworkDomain(wctx, { taskId, targetNodeId, fromNodeId = null, reason = "", by = "", actorSession = null, actorKind = null, failedRunId = null }) {
  const n = getTaskNode(wctx.db, taskId, targetNodeId, "Target node not found.");
  const edges = table(wctx.db, "node_edges");
  const edge = mustGet(fromNodeId ? edges.findOne("task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'", taskId, fromNodeId, n.id) : edges.findOne("task_id=? AND to_node_id=? AND kind='rework'", taskId, n.id), "rework/edge", "Node has no incoming rework edge.", 409);
  assertCond(edge.current_iterations < edge.max_iterations, "rework/limit", "Rework iteration limit reached.", 409);
  const now = Date.now();
  withImmediateTx(wctx.db, (tx) => {
    const paused = isTaskPaused(table(tx, "tasks").byId(taskId));
    if (failedRunId) {
      closeRun(tx, failedRunId, "failed", { verdict: "reject", reason: String(reason).slice(0, 2e3), by: String(by || "") }, now);
      const from = fromNodeId ? table(tx, "nodes").byId(fromNodeId) : null;
      if (from) {
        setNodeState(tx, from.id, "not_started", 0, null, now, true);
        recordRevision(tx, { taskId, nodeId: from.id, eventType: "node.reject", from: "running", to: "not_started", note: `执行者打回到 ${n.name}：${String(reason).slice(0, 200)}`, payload: { targetNodeId: n.id, reason: String(reason).slice(0, 300) }, actorSession, actorKind });
      }
    }
    if (failedRunId && n.kind === "human") setNodeState(tx, n.id, "blocked", 0, "human", now);
    else setNodeState(tx, n.id, "not_started", paused ? 0 : 1, null, now);
    table(tx, "tasks").patchWhere("id=? AND status='completed'", { status: "running", outcome: null, closed_at: null, updated_at: now }, taskId);
    reopenTaskSessions(tx, taskId);
    incEdgeIteration(tx, edge.id);
    recordRevision(tx, { taskId, nodeId: n.id, eventType: "task.rework", from: "completed", to: "ready", note: `返工到 ${n.name}${reason ? `：${String(reason).slice(0, 200)}` : ""}`, payload: { nodeId: n.id, name: n.name, reason: String(reason).slice(0, 300) }, actorSession, actorKind });
    const causeId = nodeDispatchCause(tx, taskId, n.id), sess = sessionIdOfInstance(tx, n.assignee_session_id);
    if (sess && !paused && n.kind !== "human") enqueueDispatch(tx, { taskId, nodeId: n.id, targetSessionId: sess, targetRole: n.assignee_session_id === (table(tx, "tasks").byId(taskId)?.l1_session_id ?? null) ? "L1" : "L2", type: "node.ready", causeId, payload: { nodeName: n.name, requires: "self", rework: reworkInfoOf(tx, taskId, n) || true } });
  });
  reconcileTasks(wctx.db);
}
function applyHumanGateDomain(wctx, runtime, p) {
  const verdict = String(p.verdict || "").trim(), actorSession = p.sessionId || p.actorSession || wctx.sessionId || null;
  assertCond(["approve", "rework", "abort", "feedback"].includes(verdict), "gate/verdict", "verdict must be approve | rework | abort | feedback.");
  const node = getTaskNode(wctx.db, p.taskId, p.nodeId);
  assertCond(
    node.kind === "collab" ? verdict === "approve" || verdict === "feedback" : verdict !== "feedback",
    "gate/verdict",
    node.kind === "collab" ? "人机节点的最终确认只有 approve（完成本环节）或 feedback（补充意见继续修改）。" : "feedback 只适用于人机协作（collab）节点；人工节点请用 approve / rework / abort。"
  );
  if (verdict === "feedback") return applyCollabFeedbackDomain(wctx, { taskId: p.taskId, nodeId: p.nodeId, feedback: p.feedback ?? p.note, actorSession, actorKind: "human" });
  if (verdict === "approve") {
    const hasFlow = node.kind !== "human" || table(wctx.db, "node_edges").exists("task_id=? AND from_node_id=? AND kind='flow'", p.taskId, p.nodeId);
    assertCond(hasFlow, "gate/no-flow", "这个人工环节没有后续环节，不能「通过」；请选择打回到某个环节，或终止任务。", 409);
    return completeTaskDomain(wctx, { taskId: p.taskId, nodeId: p.nodeId, evidence: p.note || "human gate approved", actorSession, actorKind: "human" });
  }
  if (verdict === "abort") return terminateTaskDomain(wctx, runtime, { taskId: p.taskId, actorSession, actorKind: "human" });
  const n = getTaskNode(wctx.db, p.taskId, p.nodeId);
  assertCond(n.status === "blocked" && n.blocked_reason === "human", "gate/not-waiting", "该环节不在等待人工裁决，不能再打回。", 409);
  const outgoing = table(wctx.db, "node_edges").findAll("task_id=? AND from_node_id=? AND kind='rework' ORDER BY id", p.taskId, n.id);
  let targetNodeId = null;
  if (outgoing.length) {
    const wanted = p.targetNodeId ? String(p.targetNodeId) : null;
    assertCond(!wanted || outgoing.some((r) => r.to_node_id === wanted), "gate/rework-target", "指定的打回目标不是本节点的返工边终点。");
    targetNodeId = wanted || outgoing[0].to_node_id;
  } else targetNodeId = table(wctx.db, "node_edges").findAll("task_id=? AND to_node_id=? AND kind='flow'", p.taskId, n.id).find((r) => table(wctx.db, "node_edges").exists("task_id=? AND to_node_id=? AND kind='rework'", p.taskId, r.from_node_id))?.from_node_id || null;
  assertCond(targetNodeId, "gate/rework", "工作流没有指向上游节点的 rework 边，无法打回；请改用通过或终止。", 409);
  applyReworkDomain(wctx, { taskId: p.taskId, targetNodeId, fromNodeId: n.id, reason: String(p.note || p.reason || "人工打回").slice(0, 500), by: actorSession || "human", actorSession, actorKind: "human" });
  if (n.kind === "human" && !table(wctx.db, "node_edges").exists("task_id=? AND from_node_id=? AND kind='flow'", p.taskId, n.id)) {
    const target = getTaskNode(wctx.db, p.taskId, String(targetNodeId)), now = Date.now();
    withImmediateTx(wctx.db, (tx) => {
      setNodeState(tx, n.id, "completed", 0, null, now, true);
      recordRevision(tx, { taskId: p.taskId, nodeId: n.id, eventType: "node.complete", from: "blocked", to: "completed", note: `已选择打回到 ${target.name}`, payload: { nodeId: n.id, displayId: n.display_id || "", name: n.name, evidence: String(p.note || p.reason || "").slice(0, 500) }, actorSession, actorKind: "human" });
    });
    reconcileTasks(wctx.db);
  }
}
function applyCollabFeedbackDomain(wctx, { taskId, nodeId, feedback, actorSession = null, actorKind = "human" }) {
  const t = getTaskById(wctx.db, taskId), n = getTaskNode(wctx.db, taskId, nodeId);
  assertCond(n.kind === "collab", "gate/not-collab", "补充意见只适用于人机协作（collab）节点。", 409);
  assertCond(n.status === "blocked" && n.blocked_reason === "human", "gate/collab-not-waiting", "该环节不在等待人工确认，不能提交补充意见。", 409);
  const text = String(feedback ?? "").trim().slice(0, 2e3);
  assertCond(text, "gate/feedback-required", "请填写要补充给 Agent 的意见。");
  const now = Date.now();
  withImmediateTx(wctx.db, (tx) => {
    const task = table(tx, "tasks").byId(taskId), paused = isTaskPaused(task);
    setNodeState(tx, n.id, "not_started", paused ? 0 : 1, null, now, true);
    recordRevision(tx, { taskId, nodeId: n.id, eventType: "node.collab-feedback", from: "blocked", to: "ready", note: `人给了补充意见，请在本环节继续修改后再交付：${text.slice(0, 200)}`, payload: { nodeId: n.id, displayId: n.display_id, feedback: text.slice(0, 1e3) }, actorSession, actorKind });
    if (!paused) dispatchForTargets(tx, wctx.globalDb, table(tx, "tasks").byId(taskId), [table(tx, "nodes").byId(n.id)], { skipRevision: true });
  });
  reconcileTasks(wctx.db);
}
function claimNodeDomain(wctx, actor, p) {
  assertCond(actor.agentId, "actor/no-agent", "本会话绑定没有 Agent 身份，不能领取节点；请由 L1 通过 piline_agent_bind 绑定 Agent（传 agentId 或 nodeId 自动推导）后再领取。", 403);
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId);
  assertCond(!isTaskPaused(t), "task/paused", "任务已暂停，恢复后再领取。", 409);
  assertCond(n.node_role === "normal" || actor.role === "L1", "node/not-claimable", "开始/结束节点只能由任务负责人（L1）领取。", 409);
  if (actor.role === "L1" && n.assignee_agent_id && n.template_node_key) assertCond(!((table(wctx.db, "node_assignments").findOne("graph_version_id=? AND node_key=?", t.graph_version_id, n.template_node_key)?.assignee_kind ?? null) === "agent" && n.assignee_agent_id !== t.l1_agent_id), "node/for-l2", "[node/for-l2] 该 Node 指派给了具体 Agent（L2）；请派生 L2 并由其领取（piline_agent_bind 后由 L2 调用 piline_node_claim）。", 409);
  assertCond(n.kind !== "human", "node/human-gate", "Human nodes are confirmed by the user, not claimed by agents.", 403);
  assertCond(n.status !== "completed", "node/done", "Node is already completed.", 409);
  assertCond(n.is_ready || n.status === "running", "node/not-ready", "Node is not ready (dependencies pending).", 409);
  assertCond(!(actor.role === "L2" && actor.nodeId && actor.nodeId !== n.id), "actor/node", "L2 can only claim its bound node.", 403);
  const dir = t.temp_dir || ensureTaskDir(wctx.workspace.path, t), now = Date.now(), leaseMs = Number(p.leaseMs) > 0 ? Number(p.leaseMs) : 18e5;
  withImmediateTx(wctx.db, (tx) => {
    const lease = table(tx, "node_leases").findOne("node_id=?", n.id) || null;
    assertCond(!(lease && lease.session_id !== actor.sessionId && lease.expires_at > now), "node/lease-held", `Node is leased by another session until ${lease ? new Date(lease.expires_at).toISOString() : ""}.`, 409);
    if (lease) table(tx, "node_leases").delById(lease.id);
    insertRow(tx, "node_leases", { id: randomUUID(), task_id: t.id, node_id: n.id, session_id: actor.sessionId, acquired_at: now, expires_at: now + leaseMs });
    table(tx, "nodes").patch(n.id, { status: "running", is_ready: 0, updated_at: now });
    if (actor.agentInstanceId) table(tx, "agent_sessions").patch(actor.agentInstanceId, { status: "running", last_active_at: now });
    const lastRun = table(tx, "node_runs").findOne("node_id=? ORDER BY iteration DESC LIMIT 1", n.id) || null, iteration = (lastRun?.iteration || 0) + 1;
    if (lastRun?.status === "running") table(tx, "node_runs").patch(lastRun.id, { status: "aborted", ended_at: now });
    const rt = effectiveNodeRuntime(tx, wctx.globalDb, t.id, n), claimAgent = actor.agentId ? table(tx, "agents").byId(actor.agentId) : null;
    insertRow(tx, "node_runs", {
      id: randomUUID(),
      node_id: n.id,
      session_id: actor.agentInstanceId || null,
      iteration,
      status: "running",
      started_at: now,
      skills_snapshot: JSON.stringify(rt.skills),
      prompt_snapshot: layeredPrompt({ projectPrompt: projectPromptOfDb(tx), agentPrompt: agentBasePrompt(claimAgent), task: t, dir, role: actor.role, agentName: rt.agentName || "Agent", extraLines: l2HandoffLines(n) })
    });
    recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.claim", to: "running", note: `${actor.role} 领取租约（第 ${iteration} 次尝试）`, payload: { nodeId: n.id, displayId: n.display_id, by: actor.role, iteration }, actorSession: actor.sessionId, actorKind: "agent" });
  });
  const node = table(wctx.db, "nodes").byId(n.id);
  return { node: { ...node, statusLabel: statusOf(node.status), displayStatus: deriveNodeDisplayStatus(node, t) }, lease: { expiresAt: now + leaseMs }, by: actor.role };
}
function completeNodeDomain(wctx, actor, p, runtime = null) {
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId), evidence = String(p.evidence || "").trim(), verdict = String(p.verdict || "pass").trim() || "pass";
  assertCond(n.status !== "completed", "node/done", "Node is already completed.", 409);
  assertCond(n.kind !== "human", "node/human-gate", "人工 Node 只能由用户通过 UI 确认；Agent 调用一律拒绝。", 403);
  assertCond(evidence, "node/evidence", "evidence is required to complete a node.");
  const lease = table(wctx.db, "node_leases").findOne("node_id=?", n.id) || null;
  assertCond(lease && lease.session_id === actor.sessionId && lease.expires_at > Date.now(), "node/lease", "Claim the node first (piline_node_claim); the lease must be held by the caller.", 409);
  assertCond(["pass", "reject"].includes(verdict), "node/verdict", "verdict must be pass | reject.");
  const run = table(wctx.db, "node_runs").findOne("node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1", n.id) || null;
  const by = String(actor.agentInstanceId || actor.sessionId || ""), now = Date.now(), withState = (extra) => ({ ...extra, state: loadScopedTaskState(wctx.db, t.id, (/* @__PURE__ */ new Date()).toISOString()) });
  if (verdict === "reject") {
    const reason = String(p.reason || "").trim(), targetKey = String(p.targetNodeKey || "").trim();
    assertCond(reason, "node/reject-reason", "reject requires a reason.");
    assertCond(targetKey, "node/reject-target", "reject requires targetNodeKey.");
    const target = mustGet(table(wctx.db, "nodes").findOne("task_id=? AND template_node_key=?", actor.taskId, targetKey), "node/not-found", `Target node ${targetKey} not found in this task.`);
    const edge = table(wctx.db, "node_edges").findOne("task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'", actor.taskId, n.id, target.id);
    if (edge && edge.current_iterations + 1 > edge.max_iterations) {
      withImmediateTx(wctx.db, (tx) => {
        closeRun(tx, run?.id, "failed", { verdict: "reject", reason: reason.slice(0, 2e3), by }, now);
        setNodeState(tx, n.id, "blocked", 0, "failed", now);
        recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.reject", from: n.status, to: "blocked", note: `打回超限（${edge.max_iterations} 次）：环节受阻`, payload: { displayId: n.display_id, reason: reason.slice(0, 300), limit: edge.max_iterations, limitExceeded: true }, actorSession: actor.sessionId, actorKind: "agent" });
        escalateNotice(tx, t.id, n.id, `打回超限（${edge.max_iterations} 次）：${n.name} 已阻塞，拒绝原因：${reason.slice(0, 200)}`, `打回超限（${edge.max_iterations} 次），拒绝原因：${reason.slice(0, 400)}`);
      });
      return withState({ rejected: true, blocked: true, reason });
    }
    applyReworkDomain(wctx, { taskId: actor.taskId, targetNodeId: target.id, fromNodeId: n.id, reason, by, actorSession: actor.sessionId, actorKind: "agent", failedRunId: run?.id || null });
    return withState({ rejected: true, targetNodeId: target.id, reason });
  }
  if (n.kind === "collab") {
    withImmediateTx(wctx.db, (tx) => {
      closeRun(tx, run?.id, "completed", { verdict: "pass", evidence: evidence.slice(0, 2e3), pendingHuman: true, by }, now);
      setNodeState(tx, n.id, "blocked", 0, "human", now, true);
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.collab-wait", from: n.status, to: "blocked", note: "人机节点交付，等人工确认", payload: { nodeId: n.id, displayId: n.display_id, evidence: evidence.slice(0, 300) }, actorSession: actor.sessionId, actorKind: "agent" });
      escalateNotice(tx, t.id, n.id, `人机节点「${n.name}」已交付，等你确认：请在 PiLine 插件页的「待决策」卡片里裁决`);
    });
    return withState({ pendingHuman: true, nodeId: n.id, evidenceBytes: evidence.length });
  }
  closeRun(wctx.db, run?.id, "completed", { verdict: "pass", evidence: evidence.slice(0, 2e3), by }, now);
  completeTaskDomain(wctx, { taskId: actor.taskId, nodeId: n.id, evidence, actorSession: actor.sessionId, actorKind: "agent" }, runtime);
  return withState({ done: true, nodeId: n.id, evidenceBytes: evidence.length });
}
function blockNodeDomain(wctx, actor, p) {
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId), reason = String(p.reason || "").trim();
  assertCond(["external", "failed"].includes(reason), "node/block-reason", "reason must be external | failed; human gates belong to the user.");
  assertCond(n.kind !== "human", "node/human-gate", "Human gates cannot be blocked by agents.", 403);
  const waiting = requestsOf(wctx.db, "ask").count("task_id=? AND node_id=? AND status IN ('pending','expired')", t.id, n.id);
  assertCond(!waiting, "node/block-while-asking", "该环节有未回答的提问，请等待回答；提问不是受阻，不要调用 piline_node_block 把等待回答标成受阻。", 409);
  const note = String(p.note || "").trim();
  assertCond(note, "node/block-note", "受阻必须用 note 写清楚：缺什么、卡在哪、需要人做什么，否则人无法处理这张卡。");
  const onlyWaiting = /(等|等待|盼|待).{0,12}(回答|答复|回复|裁决|拍板|决策|回话)|(等|等待).{0,6}(Geeson|用户|人类|人来|老板).{0,8}(决定|选择|确认|答复)|提问.{0,6}(未答|还没|没有回)/.test(note);
  assertCond(!onlyWaiting, "node/block-is-waiting", "这是在等人回答或裁决，不是受阻：请改用 piline_ask_user 发起提问并结束回合等待回答，不要调用 piline_node_block。");
  withImmediateTx(wctx.db, (tx) => {
    setNodeState(tx, n.id, "blocked", 0, reason, Date.now(), true);
    recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.block", from: n.status, to: "blocked", note: reason, payload: { nodeId: n.id, displayId: n.display_id, reason, note: note.slice(0, 300) }, actorSession: actor.sessionId, actorKind: "agent" });
    escalateNotice(tx, t.id, n.id, `环节「${n.name}」受阻（${reason}）：${note.slice(0, 160)}`, note.slice(0, 400));
  });
  return loadScopedTaskState(wctx.db, t.id, (/* @__PURE__ */ new Date()).toISOString());
}
function getTaskForAgentDomain(wctx, actor, p = {}) {
  const t = getTaskById(wctx.db, actor.taskId), nodeId = p?.nodeId ? String(p.nodeId).trim() : "";
  const nodes = nodesWithAssigneeName(wctx.db, t.id, nodeId);
  const sessRows = sessionRowsOfTask(wctx.db, t.graph_version_id, t.id);
  const sessions = sessRows.map((r) => {
    const spec = splitProviderModel(r.model);
    return { sessionKey: r.sessionKey ?? null, sessionName: r.sessionName ?? null, kind: r.kind, agentId: r.agentId, agentName: r.agentName ?? null, runtimeName: r.runtimeName, model: spec ? `${spec.provider}/${spec.model}` : null, modelProvider: spec?.provider ?? null, modelId: spec?.model ?? null };
  });
  return {
    task: { id: t.id, displayId: t.display_id, title: t.title, description: t.description, priority: t.priority, cycle: t.cycle, module: t.module, status: t.status, statusReason: t.status_reason, revision: t.revision, tempDir: t.temp_dir },
    sessions,
    nodes: nodes.map((n) => {
      const rt = effectiveNodeRuntime(wctx.db, wctx.globalDb, t.id, n);
      return { id: n.id, displayId: n.display_id, name: n.name, kind: n.kind, status: n.status, displayStatus: deriveNodeDisplayStatus(n, t), isReady: !!n.is_ready, blockedReason: n.blocked_reason, assigneeName: n.assigneeName, sessionKey: rt.sessionKey ?? null, model: rt.model ?? null, modelProvider: rt.modelProvider ?? null, modelId: rt.modelId ?? null };
    }),
    artifacts: taskArtifactRows(wctx.db, t.id),
    boundRole: actor.role,
    sessionId: actor.sessionId
  };
}
const taskNoteGetDomain = (wctx, p = {}) => {
  const row = mustGet(table(wctx.db, "tasks").byId(String(p.taskId || "").trim()) || null, "task.note/not-found", "任务不存在。");
  return { taskId: row.id, note: parseTaskNote(row.note) };
};
function taskNoteSetDomain(wctx, p = {}) {
  const taskId = String(p.taskId || "").trim(), patch = p.patch;
  assertCond(patch && typeof patch === "object" && !Array.isArray(patch), "task.note/invalid", "patch 必须是单层对象（key → 字符串或 null）。");
  const entries = Object.entries(patch);
  assertCond(entries.length <= 200, "task.note/invalid", `一次最多写入 200 个键（收到 ${entries.length}）。`);
  for (const [k, v] of entries) {
    const keyError = noteKeyError(k);
    assertCond(!keyError, "task.note/invalid", `笔记键「${k}」不合法：长度须为 1–${NOTE_KEY_MAX} 个字符，且不含控制字符或空白（${keyError}）。`);
    assertCond(v === null || typeof v === "string", "task.note/invalid", `笔记键「${k}」的值必须是字符串或 null（删除）。`);
    assertCond(typeof v !== "string" || Buffer.byteLength(v, "utf8") <= 4096, "task.note/invalid", `笔记键「${k}」的值超过 4KB 上限（${typeof v === "string" ? Buffer.byteLength(v, "utf8") : 0} 字节）。`);
  }
  const next = { ...parseTaskNote(mustGet(table(wctx.db, "tasks").byId(String(taskId).trim()) || null, "task.note/not-found", "任务不存在。").note) };
  for (const [k, v] of entries) {
    if (v === null) delete next[k];
    else next[k] = v;
  }
  const total = Buffer.byteLength(JSON.stringify(next), "utf8");
  assertCond(total <= 32768, "task.note/too-large", `任务笔记总量超过 32KB 上限（${total} 字节），请精简或改用文件。`);
  assertCond(Object.keys(next).length <= 200, "task.note/too-many", "任务笔记最多 200 个键。");
  withImmediateTx(wctx.db, (tx) => table(tx, "tasks").patch(taskId, { note: JSON.stringify(next), updated_at: Date.now() }));
  return { taskId, note: next };
}
function agentNoteDomain(wctx, actor, args = {}) {
  const action = String(args.action || "get");
  if (action === "get") return taskNoteGetDomain(wctx, { taskId: actor.taskId });
  if (action === "set") {
    const patch = args.patch && typeof args.patch === "object" && !Array.isArray(args.patch) ? args.patch : {};
    assertCond(Object.keys(patch).length > 0, "note/patch", "patch 不能为空：请给出 {key: value} 或 {key: null}（删键）。");
    return taskNoteSetDomain(wctx, { taskId: actor.taskId, patch });
  }
  if (action === "delete") {
    const keys = Array.isArray(args.keys) ? args.keys.map(String) : [];
    assertCond(keys.length > 0, "note/keys", "delete 需要 keys 数组。");
    const patch = {};
    for (const k of keys) patch[k] = null;
    return taskNoteSetDomain(wctx, { taskId: actor.taskId, patch });
  }
  throw new PilineError("note/action", `action 只支持 get / set / delete（收到 ${action}）。`, 400);
}
function putArtifactDomain(wctx, actor, p) {
  const t = getTaskById(wctx.db, actor.taskId), value = String(p.value ?? "");
  assertCond(value, "artifact/value", "value is required.");
  return { id: insertArtifact(wctx.db, { taskId: t.id, nodeId: p.nodeId || null, kind: p.kind || "evidence", title: p.title || "", value, agentInstanceId: actor.agentInstanceId || null }), taskId: t.id };
}
const listArtifactsDomain = (wctx, actor, p = {}) => artifactListRows(wctx.db, actor.taskId, Math.min(Number(p.limit) > 0 ? Number(p.limit) : 50, 200));
function taskDirForDomain(wctx, actor) {
  const t = getTaskById(wctx.db, actor.taskId);
  let dir = t.temp_dir, created = false;
  if (!dir) {
    dir = ensureTaskDir(wctx.workspace.path, t);
    table(wctx.db, "tasks").patch(t.id, { temp_dir: dir });
    created = true;
  }
  return { taskId: t.id, dir, prompt: taskTempPrompt(t, dir, actor.role, ""), created };
}
export {
  DEFAULT_TASK_COLUMNS,
  PROMPT_LAYER_AGENT_TITLE,
  PROMPT_LAYER_MISSION_TITLE,
  PROMPT_LAYER_NODE_TITLE,
  PROMPT_LAYER_PROJECT_TITLE,
  TASK_COLUMN_IDS,
  TASK_REQUIRED_COLUMNS,
  agentNoteDomain,
  applyCollabFeedbackDomain,
  applyHumanGateDomain,
  applyReworkDomain,
  applyTaskPatchDomain,
  archiveTaskDomain,
  assertInsideTaskDir,
  assertTaskSkillsAvailableDomain,
  blockNodeDomain,
  blockNodeForHuman,
  claimNodeDomain,
  completeNodeDomain,
  completeTaskDomain,
  createTaskRowDomain,
  effectiveNodeRuntime,
  ensureTaskDir,
  getTaskForAgentDomain,
  isContinuableProvider,
  isContinuableSpawnProvider,
  l1ProtocolLines,
  l2HandoffLines,
  layeredPrompt,
  listArtifactsDomain,
  nodeDispatchCause,
  nodeReadyPayload,
  normalizeTaskColumns,
  padDisplayId,
  pauseTaskDomain,
  pendingSkillsForTask,
  pickTaskPatch,
  promptLayers,
  putArtifactDomain,
  reconcileTasks,
  resolveBlockedDomain,
  resolveContinuableProvider,
  resumeTaskDomain,
  runTaskDomain,
  startTaskDomain,
  taskDirForDomain,
  taskDirRoot,
  taskMissionPrompt,
  taskNoteGetDomain,
  taskNoteSetDomain,
  terminateTaskDomain,
  updateTaskFieldsDomain,
  upgradeTaskDomain
};
