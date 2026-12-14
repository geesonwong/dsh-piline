import { randomBytes, randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { PilineError, assertCond, mustGet } from "../core/errors.js";
import { insertRow, withImmediateTx } from "../core/db.js";
import { sessionKeyOf } from "../repo/design-repo.js";
import { ensureWorkspaceDataDir } from "../core/paths.js";
import { enqueueDispatch, recordRevision } from "../dispatch.js";
import { DEFAULT_TASK_COLUMNS as SHARED_DEF_COLS, TASK_COLUMN_IDS as SHARED_COL_IDS, TASK_REQUIRED_COLUMNS as SHARED_REQ_COLS } from "../../shared/contracts.js";
import { isProviderModel, mergeSkills, nodeSkills, splitProviderModel } from "../../shared/wf-validate.js";
import { deriveNodeDisplayStatus, isTaskPaused } from "../../shared/status.js";
import { getTaskById, insertArtifact, loadScopedTaskState, padDisplayId, parseTaskNote, statusOf } from "../repo/task-repo.js";
import { insertTaskEvent, insertTaskNotice, l1SessionOf, sessionIdOfInstance, upsertSessionBinding } from "../repo/collab-repo.js";
import { archiveTopLevelSession, canOpenTopLevelL1, cancelTopLevelSession, isTopLevelL1, openL1TopLevelSession } from "./l1-session.js";
import { assertWorkspaceGraphId, firstAvailableAgent, instanceHandleOf, instanceRoleToken, l1DisplayName, templateGuardError } from "./agent.js";
import { agentBasePrompt, fallbackReservedSkillNames, projectPromptOfDb, requireSkillCatalog } from "./skills-config.js";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const PRIORITIES = { 0: "P0", 1: "P1", 2: "P2", 3: "P3", 4: "P4" };
const TASK_COLUMN_IDS = [...SHARED_COL_IDS], TASK_REQUIRED_COLUMNS = [...SHARED_REQ_COLS], DEFAULT_TASK_COLUMNS = [...SHARED_DEF_COLS];
const TASK_EDITABLE_FIELDS = /* @__PURE__ */ new Set(["title", "description", "priority", "cycle", "module"]);
const PROMPT_LAYER_PROJECT_TITLE = "## 项目提示词", PROMPT_LAYER_AGENT_TITLE = "## Agent 提示词";
const PROMPT_LAYER_MISSION_TITLE = "## 任务说明与环节协议", PROMPT_LAYER_NODE_TITLE = "## 环节提示词";
const withSep = (p) => p.endsWith(sep) ? p : p + sep;
const randomTaskToken = (len = 8) => Array.from(randomBytes(len), (b) => ALPHABET[b % ALPHABET.length]).join("");
function taskDirRoot(ws) {
  if (typeof ws !== "string" || !ws.trim()) throw new Error("workspaceRoot is required");
  return join(resolve(ws), ".piline", "tasks");
}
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
  } catch {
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
function assertInsideTaskDir(taskDir, candidate) {
  const base = resolve(String(taskDir)), target = resolve(base, String(candidate || ""));
  if (target !== base && !target.startsWith(withSep(base))) throw new Error("path escapes the task temp dir");
  return target;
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
function normalizeTaskColumns(value) {
  if (!Array.isArray(value)) throw new Error("task columns must be an array of column ids");
  const out = [], seen = /* @__PURE__ */ new Set();
  for (const raw of value) {
    const id = String(raw ?? "").trim();
    if (!id) throw new Error("task columns contains an empty column id");
    if (!TASK_COLUMN_IDS.includes(id)) throw new Error(`unknown task column: ${id}`);
    if (seen.has(id)) throw new Error(`duplicate task column: ${id}`);
    seen.add(id);
    out.push(id);
  }
  const missing = TASK_REQUIRED_COLUMNS.filter((id) => !seen.has(id));
  if (missing.length) throw new Error(`required task columns cannot be removed: ${missing.join(", ")}`);
  return out;
}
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
  "只在此目录协作：所有文件读写都必须在该目录内完成，不要写 Task 目录之外的任何位置。",
  "Task 内容、状态、证据必须通过 piline_* Tools 更新，不要直接改数据库。",
  "人工 Node 只能由用户确认，Agent 不得代替。",
  '完成后必须调用 piline_node_complete 提报；不要只在聊天里说"完成了"。'
].join("\n");
const taskMissionPrompt = (task, dir, role, agentName, extraLines = []) => [taskTempPrompt(task, dir, role, agentName), "", `Task 标题：${task.title}`, `Task 描述：${task.description || "（空）"}`, `优先级：P${task.priority}${task.cycle ? ` · Cycle：${task.cycle}` : ""}`, ...extraLines].join("\n");
const promptLayers = ({ projectPrompt = "", agentPrompt = "", mission = "", missionTitle = PROMPT_LAYER_MISSION_TITLE }) => [String(projectPrompt ?? "").trim() && `${PROMPT_LAYER_PROJECT_TITLE}
${projectPrompt}`, String(agentPrompt ?? "").trim() && `${PROMPT_LAYER_AGENT_TITLE}
${agentPrompt}`, String(mission ?? "").trim() && `${missionTitle}
${mission}`].filter(Boolean).join("\n\n");
const layeredPrompt = ({ projectPrompt = "", agentPrompt = "", task, dir, role, agentName, extraLines = [] }) => promptLayers({ projectPrompt, agentPrompt, mission: taskMissionPrompt(task, dir, role, agentName, extraLines) });
const l1ProtocolLines = () => [
  "",
  "工作协议：",
  "1. 先调用 piline_task_get 读取当前 Node；只对指派给你本人（l1_owner）的 Node 调用 piline_node_claim，指派给 L2 的由 L2 领取。",
  "1b. 开始节点（S）与结束节点（E）也归你：就绪后由你 claim → 按节点提示词与 Skills 完成 → piline_node_complete 附证据。S 未完成前业务节点不会就绪；E 未完成前任务不算完成。",
  "2. 你只做指派给 L1 自身 Agent 的节点（l1_owner）。指派给其他 Agent 的环节由引擎直接派生 L2 并派活，不经过你；不要自己派生 L2，也不要转交。",
  "3. human Node 不能代做：验收结论写进 note，裁决卡由 PiLine 自动给出；完成节点必调 piline_node_complete 并附 evidence；下一 Node 由引擎自动 dispatch，不要自己猜推进顺序。",
  "3b. 你是与用户主对话平级的独立会话：做完就停，不向主会话或任何上级转述、汇报。需要人介入的事项由 PiLine 待决策卡片展示给人；需要别的 Agent 知道的事用 piline_consult 直接发给对方。",
  "4. 节点运行可用 Skills ＝ Agent Skills ∪ 节点 Skills；派发 payload 的 `skills` 已经是并集。模型取自本任务会话实例化的模型（可从派工单 `payload.model`/`payload.modelProvider`/`payload.modelId` 或 `piline_task_get` 的 `sessions` 读取），为空表示沿用 DSH 默认。",
  "5. 可正常结束回合等引擎唤醒；可用 skill 工具加载 piline-l1 查看完整规程。"
];
const l2HandoffLines = (node) => [
  "",
  "工作协议：",
  node ? `你的 Node：${node.name}（${node.display_id || ""}）` : "你的 Node 由 piline_task_get 中标记 ready 的节点确定。",
  node?.prompt ? `Node 指令：${node.prompt}` : null,
  "先 piline_task_get 确认节点，piline_node_claim 后开工，完成后调 piline_node_complete（附 evidence）；阻塞用 piline_node_block。",
  "所有协作只在 Task 临时目录进行，产出用 piline_artifact_put 登记；可用 skill 工具加载 piline-node 查看完整规程。"
].filter(Boolean);
const getTaskNode = (db, taskId, nodeId, msg = "Node not found.") => mustGet(db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(nodeId, taskId), "node/not-found", msg);
const closeRun = (tx, runId, status, result, now = Date.now()) => {
  if (runId) tx.prepare("UPDATE node_runs SET status=?, ended_at=?, result_json=? WHERE id=?").run(status, now, JSON.stringify(result), runId);
};
const setNodeState = (tx, nodeId, status, isReady, blockedReason, now, dropLease = false) => {
  tx.prepare("UPDATE nodes SET status=?, is_ready=?, blocked_reason=?, updated_at=? WHERE id=?").run(status, isReady, blockedReason, now, nodeId);
  if (dropLease) tx.prepare("DELETE FROM node_leases WHERE node_id=?").run(nodeId);
};
function blockNodeForHuman(tx, taskId, node, why) {
  const now = Date.now();
  const run = tx.prepare("SELECT id FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(node.id);
  if (!run && node.status !== "running") return false;
  if (run) closeRun(tx, run.id, "failed", { verdict: "blocked", reason: String(why).slice(0, 1e3), by: "engine" }, now);
  setNodeState(tx, node.id, "blocked", 0, "external", now, true);
  recordRevision(tx, { taskId, nodeId: node.id, eventType: "node.block", from: "running", to: "blocked", note: String(why).slice(0, 300), actorKind: "engine" });
  escalateNotice(tx, taskId, node.id, `环节「${node.name}」受阻：${String(why).slice(0, 200)}`);
  return true;
}
const edgeIterations = (tx, taskId, nodeId) => tx.prepare("SELECT max(current_iterations) m FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.m ?? 0;
function nodeReadyPayload(tx, globalDb, task, target, rt, requires) {
  const rework = reworkInfoOf(tx, task.id, target);
  return { nodeName: target.name, nodeRole: target.node_role, prompt: target.prompt || "", requires, sessionKey: rt.sessionKey, skills: rt.skills, model: rt.model, modelProvider: rt.modelProvider, modelId: rt.modelId, nodeSkills: rt.nodeSkills, ...rework ? { rework } : {} };
}
const reworkInfoOf = (tx, taskId, node) => {
  const last = tx.prepare("SELECT payload_json, created_at FROM task_events WHERE task_id=? AND node_id=? AND type='task.rework' ORDER BY created_at DESC LIMIT 1").get(taskId, node.id);
  if (!last) return null;
  try {
    const p = JSON.parse(last.payload_json);
    return { reworkReason: String(p.reason || "").slice(0, 500), reworkIteration: Number(edgeIterations(tx, taskId, node.id)), reworkedAt: last.created_at };
  } catch {
    return null;
  }
};
const flowDepsAllDone = (tx, taskId, nodeId) => {
  const inc = tx.prepare("SELECT s.status FROM node_edges e JOIN nodes s ON s.id=e.from_node_id WHERE e.task_id=? AND e.to_node_id=? AND e.kind='flow'").all(taskId, nodeId);
  return inc.length > 0 && inc.every((x) => x.status === "completed");
};
const dispatchToL1 = (tx, taskId, nodeId, type, payload, causeId, actorSession = null) => {
  const l1 = l1SessionOf(tx, taskId);
  if (l1) enqueueDispatch(tx, { taskId, nodeId, targetSessionId: l1, targetRole: "L1", type, causeId, payload, ...actorSession ? { actorSession } : {} });
};
const escalateNotice = (tx, taskId, nodeId, title) => insertTaskNotice(tx, { taskId, nodeId, actorSessionId: "engine", kind: "escalate", level: "warn", title });
const skillKeysOf = (db, table, id) => db.prepare(`SELECT skill_key FROM ${table} WHERE agent_id=? ORDER BY skill_key`).all(id).map((r) => r.skill_key);
const dropReserved = (wanted) => {
  const r = new Set(fallbackReservedSkillNames());
  return [...wanted].filter((n) => !r.has(n));
};
const liveAgentId = (db, candidate) => db.prepare("SELECT id FROM agents WHERE id=? AND deleted_at IS NULL AND kind='agent'").get(candidate)?.id || null;
const requireOpenTaskNode = (db, actor, nodeId) => {
  const t = getTaskById(db, actor.taskId);
  assertCond(!["completed", "terminated"].includes(t.status), "task/closed", "Task is already closed.", 409);
  return { t, n: getTaskNode(db, actor.taskId, nodeId) };
};
function nodeDispatchCause(tx, taskId, nodeId) {
  const maxIter = Number(tx.prepare("SELECT COALESCE(MAX(iteration), 0) n FROM node_runs WHERE node_id=?").get(nodeId)?.n || 0);
  const reworks = Number(tx.prepare("SELECT COALESCE(SUM(current_iterations), 0) n FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, nodeId)?.n || 0);
  return `iter:${maxIter + 1}.rw:${reworks}`;
}
function reconcileTasks(db) {
  let changed = 0;
  const now = Date.now();
  withImmediateTx(db, (tx) => {
    for (const task of tx.prepare("SELECT id,status FROM tasks WHERE status IN ('running','not_started','paused')").all()) {
      if (isTaskPaused(task)) continue;
      if (!["running", "not_started"].includes(task.status)) continue;
      for (const n of tx.prepare("SELECT * FROM nodes WHERE task_id=?").all(task.id)) {
        const checkNormal = n.node_role === "normal" && n.status === "not_started" && !n.is_ready, checkEnd = n.node_role === "end" && n.status !== "completed" && !n.is_ready;
        if (!checkNormal && !checkEnd || !flowDepsAllDone(tx, task.id, n.id)) continue;
        if (checkNormal && n.kind === "human") setNodeState(tx, n.id, "blocked", 0, "human", now);
        else tx.prepare("UPDATE nodes SET is_ready=1, updated_at=? WHERE id=?").run(now, n.id);
        if (checkEnd) insertTaskEvent(tx, { taskId: task.id, nodeId: n.id, subject: "task", type: "task.reconciled", actorKind: "engine", note: "重启恢复：End 置为就绪，等 L1 收口" });
        changed++;
      }
    }
  });
  return changed;
}
function agentRuntimeRow(tx, globalDb, agentId) {
  const id = agentId ? String(agentId) : "";
  if (!id) return { id: null, name: null, skills: [] };
  if (id.startsWith("shared:agent:") && globalDb) {
    const gid = id.slice(13), row2 = globalDb.prepare("SELECT id,name FROM global_agents WHERE id=?").get(gid);
    return { id, name: row2?.name || null, skills: row2 ? skillKeysOf(globalDb, "global_agent_skills", gid) : [] };
  }
  const row = tx.prepare("SELECT id,name FROM agents WHERE id=?").get(id);
  let skills = row ? skillKeysOf(tx, "agent_skills", id) : [];
  if (id.startsWith("clone:agent:") && globalDb) {
    const gid = id.slice(12);
    if (!skills.length) skills = skillKeysOf(globalDb, "global_agent_skills", gid);
  }
  return { id: row?.id || id, name: row?.name || null, skills };
}
function sessionModelOf(tx, versionId, sessionKey) {
  if (!versionId || !sessionKey) return null;
  const row = tx.prepare("SELECT model FROM graph_sessions WHERE graph_version_id=? AND key=?").get(String(versionId), String(sessionKey));
  const m = String(row?.model || "").trim();
  return m || null;
}
function instanceModelOf(tx, instanceId, versionId, sessionKey) {
  if (instanceId) {
    const row = tx.prepare("SELECT model FROM agent_instances WHERE id=?").get(String(instanceId));
    if (row) {
      const m = String(row.model || "").trim();
      return m || null;
    }
  }
  return sessionModelOf(tx, versionId, sessionKey);
}
function effectiveNodeRuntime(tx, globalDb, taskId, nodeRow) {
  const task = tx.prepare("SELECT * FROM tasks WHERE id=?").get(String(taskId)) || null, vid = task?.graph_version_id || null;
  const nodeKey = nodeRow?.template_node_key ?? nodeRow?.templateNodeKey ?? nodeRow?.key ?? null;
  const isMarker = nodeRow?.node_role === "start" || nodeRow?.node_role === "end" || nodeRow?.nodeRole === "start" || nodeRow?.nodeRole === "end";
  const assignment = vid && nodeKey ? tx.prepare("SELECT * FROM node_assignments WHERE graph_version_id=? AND node_key=?").get(vid, nodeKey) : null;
  const graphNode = vid && nodeKey ? tx.prepare("SELECT * FROM graph_nodes WHERE graph_version_id=? AND key=?").get(vid, nodeKey) : null;
  const agentId = isMarker || assignment?.assignee_kind === "l1_owner" ? task?.l1_agent_id || null : assignment?.agent_id || nodeRow?.assignee_agent_id || nodeRow?.assigneeAgentId || null;
  const instIdRaw = nodeRow?.assignee_agent_instance_id ?? nodeRow?.assigneeAgentInstanceId ?? null;
  const instSessKey = instIdRaw ? tx.prepare("SELECT session_key FROM agent_instances WHERE id=?").get(instIdRaw)?.session_key || null : null;
  const sessionKey = isMarker || assignment?.assignee_kind === "l1_owner" ? "l1" : assignment?.session_key || instSessKey || (assignment?.assignee_kind === "agent" && assignment?.agent_id === task?.l1_agent_id ? "l1" : null);
  const agent = agentRuntimeRow(tx, globalDb, agentId), nSkills = nodeSkills(graphNode || {});
  const isL1Node = isMarker || assignment?.assignee_kind === "l1_owner" || sessionKey === "l1";
  const instanceId = isL1Node ? task?.l1_agent_instance_id || null : instIdRaw || (task && sessionKey ? tx.prepare("SELECT id FROM agent_instances WHERE task_id=? AND session_key=?").get(task.id, sessionKey)?.id || null : null);
  const rawModel = instanceModelOf(tx, instanceId, vid, sessionKey);
  const spec = splitProviderModel(rawModel);
  const model = spec ? `${spec.provider}/${spec.model}` : null;
  return {
    agentId: agent.id,
    agentName: agent.name,
    sessionKey,
    skills: mergeSkills(agent.skills, nSkills),
    model,
    modelProvider: spec?.provider ?? null,
    modelId: spec?.model ?? null,
    nodeSkills: nSkills
  };
}
function dispatchForTargets(tx, globalDb, task, targets, { completedNode = null, evidence = "", startNodeId = null, skipRevision = false } = {}) {
  if (isTaskPaused(task)) return;
  const l1Session = l1SessionOf(tx, task.id);
  for (const passed of targets) {
    const target = tx.prepare("SELECT * FROM nodes WHERE id=?").get(passed.id) || passed;
    const isMarker = target.node_role === "start" || target.node_role === "end", isHuman = target.kind === "human" && target.status === "blocked";
    if (!(target.kind !== "human" && (target.is_ready === 1 || target.status === "running")) && !isHuman) continue;
    const causeId = nodeDispatchCause(tx, task.id, target.id), rt = effectiveNodeRuntime(tx, globalDb, task.id, target);
    const payload = nodeReadyPayload(tx, globalDb, task, target, rt, isHuman ? "human" : isMarker ? "L1" : "L2");
    if (!isHuman && !isMarker && target.kind !== "human" && !target.assignee_agent_instance_id) {
      setNodeState(tx, target.id, "blocked", 0, "external", Date.now());
      escalateNotice(tx, task.id, target.id, `环节「${target.name}」受阻：指派的 Agent 已被删除，请在工作流里重新指派后再推进。`);
      continue;
    }
    if (isHuman || isMarker || !target.assignee_agent_instance_id) {
      dispatchToL1(tx, task.id, target.id, target.node_role === "end" ? "task.nearing-end" : "node.ready", payload, causeId);
      continue;
    }
    const assigneeSess = sessionIdOfInstance(tx, target.assignee_agent_instance_id);
    if (assigneeSess) {
      enqueueDispatch(tx, { taskId: task.id, nodeId: target.id, targetSessionId: assigneeSess, targetRole: target.assignee_agent_instance_id === task.l1_agent_instance_id ? "L1" : "L2", type: "node.ready", payload: { ...payload, requires: "self" }, causeId });
    } else {
    }
  }
  if (!skipRevision) recordRevision(tx, completedNode ? { taskId: task.id, nodeId: completedNode.id, eventType: "node.complete", payload: { nodeId: completedNode.id, displayId: completedNode.display_id || "", name: completedNode.name, evidence: String(evidence || "").slice(0, 500) } } : { taskId: task.id, nodeId: startNodeId ?? null, eventType: "task.start", note: "开始推进", payload: {} });
}
function validateCreateTaskInput(wctx, p) {
  const graphId = p.graphId, title = String(p.title || "").trim();
  assertCond(graphId && title, "task/invalid", "Graph and title are required.");
  assertWorkspaceGraphId(graphId);
  if (!wctx.db.prepare("SELECT 1 FROM graphs WHERE id=?").get(graphId) && wctx.globalDb?.prepare("SELECT 1 FROM global_graphs WHERE id=? AND archived_at IS NULL").get(graphId)) templateGuardError("graph", graphId);
  const version = mustGet(wctx.db.prepare("SELECT * FROM graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(graphId), "graph/unpublished", "Publish a workflow version before creating a task.", 400);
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
  return { graph: wctx.db.prepare("SELECT * FROM graphs WHERE id=?").get(graphId), version, title, description, priority: normalizePriority(p.priority), cycle: normalizeCycle(p.cycle), module: normalizeModule(p.module), sessionModels };
}
function pendingSkillsForVersion(db, globalDb, version) {
  const l1Id = liveAgentId(db, version.default_l1_agent_id) || db.prepare("SELECT id FROM agents WHERE deleted_at IS NULL AND kind='agent' AND id NOT LIKE 'clone:%' ORDER BY created_at, rowid").get()?.id || null;
  const wanted = new Set(l1Id ? agentRuntimeRow(db, globalDb, l1Id).skills : []);
  const assigns = new Map(db.prepare("SELECT * FROM node_assignments WHERE graph_version_id=?").all(version.id).map((a) => [a.node_key, a]));
  for (const n of db.prepare("SELECT * FROM graph_nodes WHERE graph_version_id=?").all(version.id)) {
    if (n.kind === "human") continue;
    const a = assigns.get(n.key);
    for (const s of mergeSkills(agentRuntimeRow(db, globalDb, a?.assignee_kind === "l1_owner" ? l1Id : a?.agent_id || null).skills, nodeSkills(n))) wanted.add(s);
  }
  return dropReserved(wanted);
}
function pendingSkillsForTask(db, globalDb, taskId) {
  const task = db.prepare("SELECT * FROM tasks WHERE id=?").get(String(taskId));
  if (!task) return [];
  const wanted = new Set(agentRuntimeRow(db, globalDb, task.l1_agent_id).skills);
  for (const n of db.prepare("SELECT * FROM nodes WHERE task_id=?").all(task.id)) if (n.kind !== "human") for (const s of effectiveNodeRuntime(db, globalDb, task.id, n).skills) wanted.add(s);
  return dropReserved(wanted);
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
  const l1AgentId = tx.prepare("SELECT default_l1_agent_id l FROM graph_versions WHERE id=?").get(versionId)?.l || null;
  const rows = tx.prepare("SELECT * FROM graph_sessions WHERE graph_version_id=? ORDER BY created_at, key").all(versionId);
  if (rows.length) return rows.map((r) => ({ ...r, model: String(r.model || "").trim() }));
  const l1Slug = tx.prepare(`SELECT CASE WHEN a.name GLOB 'shared_*'
      THEN COALESCE((SELECT p.name FROM agents p WHERE p.display_name = a.display_name AND p.name NOT GLOB 'shared_*' AND p.deleted_at IS NULL ORDER BY p.created_at, p.rowid LIMIT 1), a.name)
      ELSE a.name END n FROM agents a WHERE a.id=?`).get(l1AgentId)?.n || null;
  const out = [{ key: "l1", kind: "l1_owner", agent_id: null, name: l1Slug ? `L1 ${l1Slug}` : "L1", model: "" }];
  const seen = /* @__PURE__ */ new Set(), nameCount = /* @__PURE__ */ new Map();
  for (const a of tx.prepare(`SELECT na.*, CASE WHEN ag.name GLOB 'shared_*'
      THEN COALESCE((SELECT p.name FROM agents p WHERE p.display_name = ag.display_name AND p.name NOT GLOB 'shared_*' AND p.deleted_at IS NULL ORDER BY p.created_at, p.rowid LIMIT 1), ag.name)
      ELSE ag.name END slug
    FROM node_assignments na LEFT JOIN agents ag ON ag.id=na.agent_id WHERE na.graph_version_id=? ORDER BY na.created_at, na.node_key`).all(versionId)) {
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
    const seq = tx.prepare("SELECT next_task_seq FROM workspace_meta WHERE id=1").get().next_task_seq;
    tx.prepare("UPDATE workspace_meta SET next_task_seq=?, updated_at=? WHERE id=1").run(seq + 1, Date.now());
    const displayId = `T${String(seq).padStart(3, "0")}`, rootSession = `piline:${taskId}`, l1Agent = tx.prepare("SELECT * FROM agents WHERE id=?").get(l1AgentId);
    const addInst = (extra) => {
      const id = randomUUID();
      insertRow(tx, "agent_instances", { id, workspace_id: wctx.workspaceId, root_session_id: rootSession, task_id: taskId, status: "active", ...extra });
      return id;
    };
    insertRow(tx, "tasks", { id: taskId, workspace_id: wctx.workspaceId, display_id: displayId, root_session_id: "piline", graph_id: graph.id, graph_version_id: version.id, title, description, l1_agent_id: l1AgentId, priority, cycle, module });
    const sessRows = effectiveSessionsFor(tx, version.id);
    const l1Sess = sessRows.find((s) => s.kind === "l1_owner" || s.key === "l1") || null;
    const pickModel = (sessionKey, defaultModel) => sessionModels && Object.prototype.hasOwnProperty.call(sessionModels, sessionKey) ? sessionModels[sessionKey] : String(defaultModel || "").trim();
    const l1Handle = instanceHandleOf(displayId, instanceRoleToken(l1Agent));
    const l1InstId = addInst({ agent_id: l1AgentId, kind: "L1", is_task_owner: 1, depth: 1, seq: 0, runtime_name: l1Handle, display_name: l1DisplayName(displayId, title), path: "root", session_key: "l1", model: pickModel("l1", l1Sess?.model || "") });
    tx.prepare("UPDATE tasks SET l1_agent_instance_id=? WHERE id=?").run(l1InstId, taskId);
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
      const a = tx.prepare("SELECT * FROM agents WHERE id=?").get(aid);
      if (a?.kind !== "agent" || a.deleted_at) {
        instBySession.set(s.key, null);
        continue;
      }
      const base = instanceHandleOf(displayId, instanceRoleToken(a));
      let handle = base;
      for (let i = 2; usedHandles.has(handle); i++) handle = `${base}_${i}`;
      usedHandles.add(handle);
      const id = addInst({ agent_id: aid, parent_agent_instance_id: l1InstId, kind: "L2", is_task_owner: 0, depth: 2, seq: l2Seq++, runtime_name: handle, display_name: a.display_name || a.name, path: `root/${handle}`, session_key: s.key, model: pickModel(s.key, s.model || "") });
      instBySession.set(s.key, id);
    }
    const assign = new Map(tx.prepare("SELECT * FROM node_assignments WHERE graph_version_id=?").all(version.id).map((a) => [a.node_key, a])), ids = /* @__PURE__ */ new Map();
    let normal = 0;
    for (const n of tx.prepare("SELECT * FROM graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(version.id)) {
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
        assignee_agent_instance_id: inst,
        prompt: n.prompt,
        skills_json: n.skills_json || "[]",
        layout_x: n.layout_x,
        layout_y: n.layout_y
      });
    }
    for (const e of tx.prepare("SELECT * FROM graph_edges WHERE graph_version_id=?").all(version.id)) insertRow(tx, "node_edges", { id: randomUUID(), task_id: taskId, from_node_id: ids.get(e.from_key), to_node_id: ids.get(e.to_key), kind: e.kind, guard_json: e.guard_json, max_iterations: e.max_iterations, label: e.label });
    insertTaskEvent(tx, { taskId, type: "task.create", note: `从 ${graph.name} 创建` });
    return tx.prepare("SELECT * FROM tasks WHERE id=?").get(taskId);
  });
  const dir = ensureTaskDir(wctx.workspace.path, created);
  wctx.db.prepare("UPDATE tasks SET temp_dir=? WHERE id=?").run(dir, taskId);
  return { ...created, temp_dir: dir };
}
const isContinuableProvider = (p) => !!(p && (p.continuable === true || p.prepareContinuable));
const isContinuableSpawnProvider = (p) => isContinuableProvider(p) && p.inheritsParentContext !== true;
function resolveContinuableProvider(runtime) {
  const sub = runtime?.subagents;
  if (!sub) return null;
  const candidates = [...new Set([runtime.continuableProvider, "spawn", "local", "default", "anthropic"].filter(Boolean))];
  for (const name of candidates) {
    try {
      if (isContinuableSpawnProvider(sub.getProvider?.(name))) {
        runtime.continuableProvider = name;
        return name;
      }
    } catch {
    }
  }
  for (const name of candidates) {
    try {
      if (isContinuableProvider(sub.getProvider?.(name))) {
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
  const l0Sid = callerAgent?.id || wctx.sessionId || null;
  if (l0Sid) withImmediateTx(wctx.db, (tx) => upsertSessionBinding(tx, wctx.workspaceId, { taskId: task.id, role: "L0", sessionId: l0Sid }));
  startTaskDomain(wctx, task.id);
  task = getTaskById(wctx.db, task.id);
  const result = { taskId: task.id, displayId: padDisplayId(task.display_id), tempDir: task.temp_dir, l1SessionId: null, provider: null, l1Pending: false };
  const pending = (reason) => ({ ...result, l1Pending: true, reason });
  if (!callerAgent) return pending("没有可用的 live 调用者，Task 已创建并启动，L1 待绑定");
  if (!canOpenTopLevelL1(runtime)) return pending("宿主未提供顶层会话接口（sessionController），L1 未启动");
  const l1Inst = task.l1_agent_instance_id ? wctx.db.prepare("SELECT * FROM agent_instances WHERE id=?").get(task.l1_agent_instance_id) : null;
  const l1Agent = wctx.db.prepare("SELECT * FROM agents WHERE id=?").get(task.l1_agent_id);
  const l1SessKey = l1Inst?.session_key || "l1";
  const rawL1 = l1Inst ? String(l1Inst.model || "").trim() : sessionModelOf(wctx.db, task.graph_version_id, l1SessKey) || "";
  const l1Spec = splitProviderModel(rawL1);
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
    upsertSessionBinding(tx, wctx.workspaceId, { taskId: task.id, role: "L1", sessionId: result.l1SessionId, parentSessionId: null, agentId: task.l1_agent_id, agentInstanceId: task.l1_agent_instance_id });
    tx.prepare("UPDATE agent_instances SET session_id=?, status='active' WHERE id=? AND session_id IS NULL").run(result.l1SessionId, task.l1_agent_instance_id);
    dispatchForTargets(tx, wctx.globalDb, task, tx.prepare("SELECT * FROM nodes WHERE task_id=? AND is_ready=1 AND status='not_started'").all(task.id), { completedNode: null });
  });
  return result;
}
function startTaskDomain(wctx, taskId) {
  const t = getTaskById(wctx.db, taskId), now = Date.now();
  withImmediateTx(wctx.db, (tx) => {
    if (t.status === "not_started") tx.prepare("UPDATE tasks SET status='running', updated_at=? WHERE id=?").run(now, t.id);
    const start = tx.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(t.id);
    if (start && start.status !== "completed") tx.prepare("UPDATE nodes SET is_ready=1, updated_at=? WHERE id=? AND status='not_started'").run(now, start.id);
    dispatchForTargets(tx, wctx.globalDb, { ...t, status: "running" }, start ? [tx.prepare("SELECT * FROM nodes WHERE id=?").get(start.id)] : [], { completedNode: null, startNodeId: start?.id });
  });
}
function completeTaskDomain(wctx, p, runtime = null) {
  const t = getTaskById(wctx.db, p.taskId), n = getTaskNode(wctx.db, p.taskId, p.nodeId, "Task or node not found."), now = Date.now();
  withImmediateTx(wctx.db, (tx) => {
    const paused = isTaskPaused(tx.prepare("SELECT status,status_reason FROM tasks WHERE id=?").get(t.id));
    setNodeState(tx, n.id, "completed", 0, null, now, true);
    recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.complete", from: n.status, to: "completed", payload: { nodeId: n.id, displayId: n.display_id || "", name: n.name, evidence: String(p.evidence || "").slice(0, 500) }, actorSession: p.actorSession ?? null, actorKind: p.actorKind ?? null });
    const advanced = [];
    if (!paused) for (const target of tx.prepare("SELECT n.* FROM node_edges e JOIN nodes n ON n.id=e.to_node_id WHERE e.task_id=? AND e.from_node_id=? AND e.kind='flow'").all(t.id, n.id)) {
      if (!flowDepsAllDone(tx, t.id, target.id)) continue;
      advanced.push(target);
      tx.prepare(target.kind === "human" ? "UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=? WHERE id=? AND status='not_started'" : "UPDATE nodes SET is_ready=1, updated_at=? WHERE id=? AND status='not_started'").run(now, target.id);
    }
    const fresh = tx.prepare("SELECT * FROM tasks WHERE id=?").get(t.id);
    if (n.node_role === "end") {
      tx.prepare("UPDATE tasks SET status='completed', outcome=?, completed_end_node_id=?, closed_at=?, updated_at=? WHERE id=?").run(n.outcome || "success", n.id, now, now, t.id);
      tx.prepare("UPDATE agent_instances SET status='closed', closed_at=? WHERE task_id=? AND status='active'").run(now, t.id);
      insertTaskEvent(tx, { taskId: t.id, nodeId: n.id, type: "task.complete", note: "收尾节点由任务负责人完成" });
    } else tx.prepare("UPDATE tasks SET updated_at=? WHERE id=?").run(now, t.id);
    if (!paused) dispatchForTargets(tx, wctx.globalDb, fresh, n.node_role === "end" ? [] : advanced, { completedNode: n, evidence: p.evidence || "", skipRevision: true });
  });
  if (n.node_role === "end" && runtime) {
    const l1 = wctx.db.prepare("SELECT ai.session_id FROM agent_instances ai JOIN tasks t ON t.l1_agent_instance_id=ai.id WHERE t.id=?").get(t.id)?.session_id;
    if (l1 && isTopLevelL1(wctx.db, l1)) void archiveTopLevelSession(runtime, String(l1)).catch(() => {
    });
  }
}
function resolveBlockedDomain(wctx, runtime, p) {
  const action = String(p?.action || "").trim();
  assertCond(["resume", "reassign", "skip", "terminate"].includes(action), "resolve/action", "未知的解除动作。", 400);
  const t = getTaskById(wctx.db, String(p.taskId)), now = Date.now();
  assertCond(t && !["completed", "terminated"].includes(t.status), "task/closed", "Task is already closed.", 409);
  const paused = isTaskPaused(t);
  if (action === "terminate") return terminateTaskDomain(wctx, runtime, { taskId: t.id, actorSession: p.actorSession || null, actorKind: "human", note: String(p.note || "从受阻卡终止") });
  const n = getTaskNode(wctx.db, t.id, String(p.nodeId), "Node not found.");
  assertCond(n.status === "blocked" && n.blocked_reason !== "human", "resolve/not-blocked", "这个环节不在受阻状态，无需解除。", 409);
  const note = String(p.note || "").trim().slice(0, 500);
  if (action === "skip") {
    withImmediateTx(wctx.db, (tx) => {
      closeRun(tx, tx.prepare("SELECT id FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(n.id)?.id, "completed", { verdict: "skipped", by: "human", reason: note || "人工跳过" }, now);
      tx.prepare("DELETE FROM node_leases WHERE node_id=?").run(n.id);
      setNodeState(tx, n.id, "completed", 0, null, now);
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.skip", from: "blocked", to: "completed", note: `人工跳过受阻环节「${n.name}」${note ? `：${note}` : ""}`, actorKind: "human" });
      insertArtifact(tx, { taskId: t.id, nodeId: n.id, kind: "decision", title: `跳过「${n.name}」`, body: `人工判定该环节可不做，流程继续。${note ? `说明：${note}` : ""}` });
    });
  } else if (action === "reassign") {
    const agentId = String(p.agentId || "").trim();
    const agent = agentId ? wctx.db.prepare("SELECT * FROM agents WHERE id=? AND deleted_at IS NULL").get(agentId) : null;
    assertCond(agent, "resolve/agent", "要指派的 Agent 不存在或已被删除。", 404);
    const ownerAgentId = n.assignee_agent_instance_id ? wctx.db.prepare("SELECT agent_id FROM agent_instances WHERE id=?").get(n.assignee_agent_instance_id)?.agent_id : n.assignee_agent_id;
    assertCond(ownerAgentId !== agent.id, "resolve/same", "这个环节已经由该 Agent 负责，换一个，或选「已就绪继续」。", 409);
    const inst = wctx.db.prepare("SELECT * FROM agent_instances WHERE task_id=? AND agent_id=? AND kind='L2' ORDER BY spawned_at, seq LIMIT 1").get(t.id, agent.id) || wctx.db.prepare("SELECT * FROM agent_instances WHERE task_id=? AND agent_id=? AND kind='L2' LIMIT 1").get(t.id, agent.id);
    assertCond(inst, "resolve/no-session", `「${agent.display_name || agent.name}」在这个任务里没有会话，无法直接改派。请改派给工作流里已有的 Agent，或在工作流里给它加一个会话。`, 409);
    withImmediateTx(wctx.db, (tx) => {
      closeRun(tx, tx.prepare("SELECT id FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(n.id)?.id, "failed", { verdict: "reassigned", by: "human" }, now);
      tx.prepare("DELETE FROM node_leases WHERE node_id=?").run(n.id);
      tx.prepare("UPDATE nodes SET assignee_agent_id=?, assignee_agent_instance_id=?, updated_at=? WHERE id=?").run(agent.id, inst.id, now, n.id);
      setNodeState(tx, n.id, "not_started", paused ? 0 : 1, null, now);
      const sess = inst.session_id && tx.prepare("SELECT 1 FROM agent_sessions WHERE session_id=? AND status NOT IN ('closed','failed')").get(inst.session_id) ? inst.session_id : null;
      if (sess) {
        tx.prepare("UPDATE agent_instances SET status='active', closed_at=NULL WHERE id=?").run(inst.id);
        if (!paused) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: sess, targetRole: "L2", type: "node.ready", causeId: nodeDispatchCause(tx, t.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, t, n, effectiveNodeRuntime(tx, wctx.globalDb, t.id, n), "self"), reassigned: true } });
      } else tx.prepare("UPDATE agent_instances SET session_id=NULL, status='active', closed_at=NULL WHERE id=?").run(inst.id);
      recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.reassign", from: "blocked", to: "ready", note: `人工把「${n.name}」改派给 ${agent.display_name || agent.name}${note ? `：${note}` : ""}`, payload: { agentId: agent.id, instanceId: inst.id, deferred: paused }, actorKind: "human" });
    });
  } else {
    withImmediateTx(wctx.db, (tx) => {
      tx.prepare("DELETE FROM node_leases WHERE node_id=?").run(n.id);
      setNodeState(tx, n.id, "not_started", paused ? 0 : 1, null, now);
      tx.prepare("UPDATE agent_instances SET status='active', closed_at=NULL WHERE id=? AND session_id IS NOT NULL").run(n.assignee_agent_instance_id);
      const sess = sessionIdOfInstance(tx, n.assignee_agent_instance_id);
      if (sess && !paused) enqueueDispatch(tx, { taskId: t.id, nodeId: n.id, targetSessionId: sess, targetRole: n.assignee_agent_instance_id === t.l1_agent_instance_id ? "L1" : "L2", type: "node.ready", causeId: nodeDispatchCause(tx, t.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, t, n, effectiveNodeRuntime(tx, wctx.globalDb, t.id, n), "self"), resumed: true } });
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
    tx.prepare("UPDATE tasks SET status='terminated', outcome='cancel', status_reason=NULL, closed_at=?, updated_at=? WHERE id=?").run(now, now, t.id);
    tx.prepare("UPDATE nodes SET is_ready=0 WHERE task_id=? AND status NOT IN ('completed')").run(t.id);
    tx.prepare("UPDATE nodes SET status='not_started', blocked_reason=NULL WHERE task_id=? AND status IN ('running','blocked')").run(t.id);
    tx.prepare("DELETE FROM node_leases WHERE node_id IN (SELECT id FROM nodes WHERE task_id=?)").run(t.id);
    const live = tx.prepare("SELECT id,kind,session_id FROM agent_instances WHERE task_id=? AND status='active' AND session_id IS NOT NULL").all(t.id);
    sessionsToStop = live.map((i) => String(i.session_id)).filter(Boolean);
    tx.prepare("UPDATE agent_instances SET status='closed' WHERE task_id=? AND status='active'").run(t.id);
    tx.prepare("UPDATE dispatches SET state='dead', last_error='task terminated', updated_at=? WHERE task_id=? AND state='pending'").run(now, t.id);
    recordRevision(tx, { taskId: t.id, eventType: "task.terminate", note: "手动终止", payload: {}, actorSession, actorKind });
    if (!["completed", "terminated"].includes(t.status)) for (const inst of live) enqueueDispatch(tx, { taskId: t.id, targetSessionId: inst.session_id, targetRole: inst.kind === "L1" ? "L1" : "L2", type: "task.terminated", payload: { taskTitle: t.title, terminatedBy: actorKind === "human" ? "user" : actorKind || "engine" }, actorSession });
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
    tx.prepare(`UPDATE tasks SET ${keys.map((k) => `${k}=?`).join(", ")}, updated_at=? WHERE id=?`).run(...keys.map((k) => patch[k]), Date.now(), task.id);
    recordRevision(tx, { taskId: task.id, eventType: "task.update", note: `${by} 修改：${keys.join(", ")}`, payload: { by, fields: keys } });
  });
}
function archiveTaskDomain(wctx, taskId) {
  const t = getTaskById(wctx.db, taskId);
  assertCond(["completed", "terminated"].includes(t.status), "task/not-archivable", "只有已完成或已终止的任务可以归档。", 409);
  withImmediateTx(wctx.db, (tx) => {
    const now = Date.now();
    tx.prepare("UPDATE tasks SET archived_at=?, updated_at=? WHERE id=?").run(now, now, t.id);
    tx.prepare("UPDATE dispatches SET state='dead', last_error='task archived', updated_at=? WHERE task_id=? AND state='pending'").run(now, t.id);
    recordRevision(tx, { taskId: t.id, eventType: "task.archive", note: "归档（软删，不物理删除）", payload: {} });
  });
}
function pauseTaskDomain(wctx, taskId) {
  const t = getTaskById(wctx.db, taskId);
  assertCond(t.status === "running", "task/not-running", "只有进行中的任务可以暂停。", 409);
  withImmediateTx(wctx.db, (tx) => {
    const done = tx.prepare("UPDATE tasks SET status='paused', status_reason=NULL, updated_at=? WHERE id=? AND status='running'").run(Date.now(), t.id);
    assertCond(done.changes === 1, "task/not-running", "只有进行中的任务可以暂停。", 409);
    recordRevision(tx, { taskId: t.id, eventType: "task.pause", note: "暂停", payload: {} });
  });
}
function catchUpAfterResume(tx, globalDb, task, now) {
  let changed = 0;
  const targets = [];
  for (const row of tx.prepare("SELECT * FROM nodes WHERE task_id=?").all(task.id)) {
    if (row.status !== "not_started") continue;
    if (!row.is_ready) {
      if (!flowDepsAllDone(tx, task.id, row.id)) continue;
      if (row.kind === "human") {
        const done2 = tx.prepare("UPDATE nodes SET status='blocked', is_ready=0, blocked_reason='human', updated_at=? WHERE id=? AND status='not_started'").run(now, row.id);
        if (done2.changes) {
          changed++;
          targets.push(tx.prepare("SELECT * FROM nodes WHERE id=?").get(row.id));
        }
        continue;
      }
      const done = tx.prepare("UPDATE nodes SET is_ready=1, updated_at=? WHERE id=? AND status='not_started'").run(now, row.id);
      if (done.changes) changed++;
    }
    const fresh = tx.prepare("SELECT * FROM nodes WHERE id=?").get(row.id);
    if (fresh?.status === "not_started" && fresh.is_ready) targets.push(fresh);
  }
  if (targets.length) dispatchForTargets(tx, globalDb, task, targets, { skipRevision: true });
  return changed;
}
function resumeTaskDomain(wctx, taskId) {
  const t = getTaskById(wctx.db, taskId);
  assertCond(t.status === "paused", "task/not-paused", "只有已暂停的任务可以恢复。", 409);
  withImmediateTx(wctx.db, (tx) => {
    const now = Date.now();
    const done = tx.prepare("UPDATE tasks SET status='running', status_reason=NULL, updated_at=? WHERE id=? AND status='paused'").run(now, t.id);
    assertCond(done.changes === 1, "task/not-paused", "只有已暂停的任务可以恢复。", 409);
    recordRevision(tx, { taskId: t.id, eventType: "task.resume", note: "恢复", payload: {} });
    catchUpAfterResume(tx, wctx.globalDb, tx.prepare("SELECT * FROM tasks WHERE id=?").get(t.id), now);
  });
}
function applyReworkDomain(wctx, { taskId, targetNodeId, fromNodeId = null, reason = "", by = "", actorSession = null, actorKind = null, failedRunId = null }) {
  const n = getTaskNode(wctx.db, taskId, targetNodeId, "Target node not found.");
  const edge = mustGet(fromNodeId ? wctx.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'").get(taskId, fromNodeId, n.id) : wctx.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(taskId, n.id), "rework/edge", "Node has no incoming rework edge.", 409);
  assertCond(edge.current_iterations < edge.max_iterations, "rework/limit", "Rework iteration limit reached.", 409);
  const now = Date.now();
  withImmediateTx(wctx.db, (tx) => {
    const paused = isTaskPaused(tx.prepare("SELECT status,status_reason FROM tasks WHERE id=?").get(taskId));
    if (failedRunId) {
      closeRun(tx, failedRunId, "failed", { verdict: "reject", reason: String(reason).slice(0, 2e3), by: String(by || "") }, now);
      if (fromNodeId) setNodeState(tx, fromNodeId, "not_started", 0, null, now, true);
    }
    setNodeState(tx, n.id, "not_started", paused ? 0 : 1, null, now);
    tx.prepare("UPDATE tasks SET status='running', outcome=NULL, closed_at=NULL, updated_at=? WHERE id=? AND status='completed'").run(now, taskId);
    tx.prepare("UPDATE agent_instances SET status='active', closed_at=NULL WHERE task_id=? AND status='closed'").run(taskId);
    tx.prepare("UPDATE node_edges SET current_iterations=current_iterations+1 WHERE id=?").run(edge.id);
    recordRevision(tx, { taskId, nodeId: n.id, eventType: "task.rework", from: "completed", to: "ready", note: `返工到 ${n.name}${reason ? `：${String(reason).slice(0, 200)}` : ""}`, payload: { nodeId: n.id, name: n.name, reason: String(reason).slice(0, 300) }, actorSession, actorKind });
    const causeId = nodeDispatchCause(tx, taskId, n.id), sess = sessionIdOfInstance(tx, n.assignee_agent_instance_id);
    if (sess && !paused) enqueueDispatch(tx, { taskId, nodeId: n.id, targetSessionId: sess, targetRole: n.assignee_agent_instance_id === tx.prepare("SELECT l1_agent_instance_id FROM tasks WHERE id=?").get(taskId)?.l1_agent_instance_id ? "L1" : "L2", type: "node.ready", causeId, payload: { nodeName: n.name, requires: "self", rework: reworkInfoOf(tx, taskId, n) || true } });
  });
  reconcileTasks(wctx.db);
}
function applyHumanGateDomain(wctx, runtime, p) {
  const verdict = String(p.verdict || "").trim(), actorSession = p.sessionId || p.actorSession || wctx.sessionId || null;
  assertCond(["approve", "rework", "abort"].includes(verdict), "gate/verdict", "verdict must be approve | rework | abort.");
  getTaskById(wctx.db, p.taskId);
  if (verdict === "approve") return completeTaskDomain(wctx, { taskId: p.taskId, nodeId: p.nodeId, evidence: p.note || "human gate approved", actorSession, actorKind: "human" });
  if (verdict === "abort") return terminateTaskDomain(wctx, runtime, { taskId: p.taskId, actorSession, actorKind: "human" });
  const n = getTaskNode(wctx.db, p.taskId, p.nodeId), outgoing = wctx.db.prepare("SELECT to_node_id FROM node_edges WHERE task_id=? AND from_node_id=? AND kind='rework' ORDER BY id").all(p.taskId, n.id);
  let targetNodeId = null;
  if (outgoing.length) {
    const wanted = p.targetNodeId ? String(p.targetNodeId) : null;
    assertCond(!wanted || outgoing.some((r) => r.to_node_id === wanted), "gate/rework-target", "指定的打回目标不是本节点的返工边终点。");
    targetNodeId = wanted || outgoing[0].to_node_id;
  } else targetNodeId = wctx.db.prepare("SELECT from_node_id FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='flow'").all(p.taskId, n.id).find((r) => wctx.db.prepare("SELECT 1 FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='rework'").get(p.taskId, r.from_node_id))?.from_node_id || null;
  assertCond(targetNodeId, "gate/rework", "工作流没有指向上游节点的 rework 边，无法打回；请改用通过或终止。", 409);
  applyReworkDomain(wctx, { taskId: p.taskId, targetNodeId, fromNodeId: n.id, reason: String(p.note || p.reason || "人工打回").slice(0, 500), by: actorSession || "human", actorSession, actorKind: "human" });
}
function claimNodeDomain(wctx, actor, p) {
  assertCond(actor.agentId, "actor/no-agent", "本会话绑定没有 Agent 身份，不能领取节点；请由 L1 通过 piline_agent_bind 绑定 Agent（传 agentId 或 nodeId 自动推导）后再领取。", 403);
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId);
  assertCond(!isTaskPaused(t), "task/paused", "任务已暂停，恢复后再领取。", 409);
  assertCond(n.node_role === "normal" || actor.role === "L1", "node/not-claimable", "开始/结束节点只能由任务负责人（L1）领取。", 409);
  if (actor.role === "L1" && n.assignee_agent_id && n.template_node_key) assertCond(!(wctx.db.prepare("SELECT assignee_kind FROM node_assignments WHERE graph_version_id=? AND node_key=?").get(t.graph_version_id, n.template_node_key)?.assignee_kind === "agent" && n.assignee_agent_id !== t.l1_agent_id), "node/for-l2", "[node/for-l2] 该 Node 指派给了具体 Agent（L2）；请派生 L2 并由其领取（piline_agent_bind 后由 L2 调用 piline_node_claim）。", 409);
  assertCond(n.kind !== "human", "node/human-gate", "Human nodes are confirmed by the user, not claimed by agents.", 403);
  assertCond(n.status !== "completed", "node/done", "Node is already completed.", 409);
  assertCond(n.is_ready || n.status === "running", "node/not-ready", "Node is not ready (dependencies pending).", 409);
  assertCond(!(actor.role === "L2" && actor.nodeId && actor.nodeId !== n.id), "actor/node", "L2 can only claim its bound node.", 403);
  const dir = t.temp_dir || ensureTaskDir(wctx.workspace.path, t), now = Date.now(), leaseMs = Number(p.leaseMs) > 0 ? Number(p.leaseMs) : 18e5;
  withImmediateTx(wctx.db, (tx) => {
    const lease = tx.prepare("SELECT * FROM node_leases WHERE node_id=?").get(n.id);
    assertCond(!(lease && lease.session_id !== actor.sessionId && lease.expires_at > now), "node/lease-held", `Node is leased by another session until ${lease ? new Date(lease.expires_at).toISOString() : ""}.`, 409);
    if (lease) tx.prepare("DELETE FROM node_leases WHERE id=?").run(lease.id);
    insertRow(tx, "node_leases", { id: randomUUID(), task_id: t.id, node_id: n.id, session_id: actor.sessionId, acquired_at: now, expires_at: now + leaseMs });
    tx.prepare("UPDATE nodes SET status='running', is_ready=0, updated_at=? WHERE id=?").run(now, n.id);
    tx.prepare("UPDATE agent_sessions SET node_id=?, status='active', updated_at=? WHERE session_id=?").run(n.id, now, actor.sessionId);
    const lastRun = tx.prepare("SELECT * FROM node_runs WHERE node_id=? ORDER BY iteration DESC LIMIT 1").get(n.id), iteration = (lastRun?.iteration || 0) + 1;
    if (lastRun?.status === "running") tx.prepare("UPDATE node_runs SET status='aborted', ended_at=? WHERE id=?").run(now, lastRun.id);
    const rt = effectiveNodeRuntime(tx, wctx.globalDb, t.id, n), claimAgent = actor.agentId ? tx.prepare("SELECT * FROM agents WHERE id=?").get(actor.agentId) : null;
    insertRow(tx, "node_runs", {
      id: randomUUID(),
      node_id: n.id,
      agent_instance_id: actor.agentInstanceId || null,
      iteration,
      status: "running",
      started_at: now,
      skills_snapshot: JSON.stringify(rt.skills),
      prompt_snapshot: layeredPrompt({ projectPrompt: projectPromptOfDb(tx), agentPrompt: agentBasePrompt(claimAgent), task: t, dir, role: actor.role, agentName: rt.agentName || "Agent", extraLines: l2HandoffLines(n) })
    });
    recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.claim", to: "running", note: `${actor.role} 领取租约（第 ${iteration} 次尝试）`, payload: { nodeId: n.id, displayId: n.display_id, by: actor.role, iteration }, actorSession: actor.sessionId, actorKind: "agent" });
  });
  const node = wctx.db.prepare("SELECT * FROM nodes WHERE id=?").get(n.id);
  return { node: { ...node, statusLabel: statusOf(node.status), displayStatus: deriveNodeDisplayStatus(node, t) }, lease: { expiresAt: now + leaseMs }, by: actor.role };
}
function completeNodeDomain(wctx, actor, p, runtime = null) {
  const { t, n } = requireOpenTaskNode(wctx.db, actor, p.nodeId), evidence = String(p.evidence || "").trim(), verdict = String(p.verdict || "pass").trim() || "pass";
  assertCond(n.status !== "completed", "node/done", "Node is already completed.", 409);
  assertCond(n.kind !== "human", "node/human-gate", "人工 Node 只能由用户通过 UI 确认；Agent 调用一律拒绝。", 403);
  assertCond(evidence, "node/evidence", "evidence is required to complete a node.");
  const lease = wctx.db.prepare("SELECT * FROM node_leases WHERE node_id=?").get(n.id);
  assertCond(lease && lease.session_id === actor.sessionId && lease.expires_at > Date.now(), "node/lease", "Claim the node first (piline_node_claim); the lease must be held by the caller.", 409);
  assertCond(["pass", "reject"].includes(verdict), "node/verdict", "verdict must be pass | reject.");
  const run = wctx.db.prepare("SELECT * FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(n.id);
  const by = String(actor.agentInstanceId || actor.sessionId || ""), now = Date.now(), withState = (extra) => ({ ...extra, state: loadScopedTaskState(wctx.db, t.id, (/* @__PURE__ */ new Date()).toISOString()) });
  if (verdict === "reject") {
    const reason = String(p.reason || "").trim(), targetKey = String(p.targetNodeKey || "").trim();
    assertCond(reason, "node/reject-reason", "reject requires a reason.");
    assertCond(targetKey, "node/reject-target", "reject requires targetNodeKey.");
    const target = mustGet(wctx.db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key=?").get(actor.taskId, targetKey), "node/not-found", `Target node ${targetKey} not found in this task.`);
    const edge = wctx.db.prepare("SELECT * FROM node_edges WHERE task_id=? AND from_node_id=? AND to_node_id=? AND kind='rework'").get(actor.taskId, n.id, target.id);
    if (edge && edge.current_iterations + 1 > edge.max_iterations) {
      withImmediateTx(wctx.db, (tx) => {
        closeRun(tx, run?.id, "failed", { verdict: "reject", reason: reason.slice(0, 2e3), by }, now);
        setNodeState(tx, n.id, "blocked", 0, "failed", now);
        recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.reject", from: n.status, to: "blocked", note: `打回超限（${edge.max_iterations} 次）：环节受阻`, payload: { displayId: n.display_id, reason: reason.slice(0, 300), limit: edge.max_iterations, limitExceeded: true }, actorSession: actor.sessionId, actorKind: "agent" });
        escalateNotice(tx, t.id, n.id, `打回超限（${edge.max_iterations} 次）：${n.name} 已阻塞，拒绝原因：${reason.slice(0, 200)}`);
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
      const rev = recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.collab-wait", from: n.status, to: "blocked", note: "人机节点交付，等人工确认", payload: { nodeId: n.id, displayId: n.display_id, evidence: evidence.slice(0, 300) }, actorSession: actor.sessionId, actorKind: "agent" });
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
  withImmediateTx(wctx.db, (tx) => {
    setNodeState(tx, n.id, "blocked", 0, reason, Date.now(), true);
    const rev = recordRevision(tx, { taskId: t.id, nodeId: n.id, eventType: "node.block", from: n.status, to: "blocked", note: reason, payload: { nodeId: n.id, displayId: n.display_id, reason, note: String(p.note || "").slice(0, 300) }, actorSession: actor.sessionId, actorKind: "agent" });
    escalateNotice(tx, t.id, n.id, `环节「${n.name}」受阻（${reason}）：${String(p.note || "").slice(0, 160) || "执行者报告无法继续"}`);
  });
  return loadScopedTaskState(wctx.db, t.id, (/* @__PURE__ */ new Date()).toISOString());
}
function getTaskForAgentDomain(wctx, actor, p = {}) {
  const t = getTaskById(wctx.db, actor.taskId), nodeId = p?.nodeId ? String(p.nodeId).trim() : "";
  const nodes = wctx.db.prepare(`SELECT n.*, ag.name assigneeName FROM nodes n LEFT JOIN agents ag ON ag.id=n.assignee_agent_id WHERE n.task_id=? ${nodeId ? "AND n.id=?" : ""} ORDER BY n.display_id`).all(...nodeId ? [t.id, nodeId] : [t.id]);
  const sessRows = wctx.db.prepare(
    `SELECT ai.session_key sessionKey, gs.name sessionName, ai.kind, ai.agent_id agentId, COALESCE(NULLIF(a.display_name,''), a.name) agentName, ai.runtime_name runtimeName, ai.model
     FROM agent_instances ai
     LEFT JOIN graph_sessions gs ON ai.session_key IS NOT NULL AND gs.graph_version_id=? AND gs.key=ai.session_key
     LEFT JOIN agents a ON a.id=ai.agent_id
     WHERE ai.task_id=?
     ORDER BY (ai.kind='L1') DESC, ai.seq, ai.spawned_at`
  ).all(t.graph_version_id, t.id);
  const sessions = sessRows.map((r) => {
    const spec = splitProviderModel(r.model);
    return {
      sessionKey: r.sessionKey ?? null,
      sessionName: r.sessionName ?? null,
      kind: r.kind,
      agentId: r.agentId,
      agentName: r.agentName ?? null,
      runtimeName: r.runtimeName,
      model: spec ? `${spec.provider}/${spec.model}` : null,
      modelProvider: spec?.provider ?? null,
      modelId: spec?.model ?? null
    };
  });
  return {
    task: { id: t.id, displayId: t.display_id, title: t.title, description: t.description, priority: t.priority, cycle: t.cycle, module: t.module, status: t.status, statusReason: t.status_reason, revision: t.revision, tempDir: t.temp_dir },
    sessions,
    nodes: nodes.map((n) => {
      const rt = effectiveNodeRuntime(wctx.db, wctx.globalDb, t.id, n);
      return {
        id: n.id,
        displayId: n.display_id,
        name: n.name,
        kind: n.kind,
        status: n.status,
        displayStatus: deriveNodeDisplayStatus(n, t),
        isReady: !!n.is_ready,
        blockedReason: n.blocked_reason,
        assigneeName: n.assigneeName,
        sessionKey: rt.sessionKey ?? null,
        model: rt.model ?? null,
        modelProvider: rt.modelProvider ?? null,
        modelId: rt.modelId ?? null
      };
    }),
    artifacts: wctx.db.prepare("SELECT id,kind,title,created_at FROM task_artifacts WHERE task_id=? ORDER BY created_at DESC LIMIT 10").all(t.id),
    boundRole: actor.role,
    sessionId: actor.sessionId
  };
}
function taskNoteGetDomain(wctx, p = {}) {
  const row = mustGet(wctx.db.prepare("SELECT id,note FROM tasks WHERE id=?").get(String(p.taskId || "").trim()), "task.note/not-found", "任务不存在。");
  return { taskId: row.id, note: parseTaskNote(row.note) };
}
function taskNoteSetDomain(wctx, p = {}) {
  const taskId = String(p.taskId || "").trim(), patch = p.patch;
  assertCond(patch && typeof patch === "object" && !Array.isArray(patch), "task.note/invalid", "patch 必须是单层对象（key → 字符串或 null）。");
  const entries = Object.entries(patch);
  assertCond(entries.length <= 200, "task.note/invalid", `一次最多写入 200 个键（收到 ${entries.length}）。`);
  for (const [k, v] of entries) {
    assertCond(/^[A-Za-z0-9_.-]{1,64}$/.test(k), "task.note/invalid", `笔记键「${k}」不合法：长度 1–64 且只允许字母、数字、点、下划线、连字符。`);
    assertCond(v === null || typeof v === "string", "task.note/invalid", `笔记键「${k}」的值必须是字符串或 null（删除）。`);
    assertCond(typeof v !== "string" || Buffer.byteLength(v, "utf8") <= 4096, "task.note/invalid", `笔记键「${k}」的值超过 4KB 上限（${typeof v === "string" ? Buffer.byteLength(v, "utf8") : 0} 字节）。`);
  }
  const next = { ...parseTaskNote(mustGet(wctx.db.prepare("SELECT id,note FROM tasks WHERE id=?").get(taskId), "task.note/not-found", "任务不存在。").note) };
  for (const [k, v] of entries) {
    if (v === null) delete next[k];
    else next[k] = v;
  }
  const total = Buffer.byteLength(JSON.stringify(next), "utf8");
  assertCond(total <= 32768, "task.note/too-large", `任务笔记总量超过 32KB 上限（${total} 字节），请精简或改用文件。`);
  assertCond(Object.keys(next).length <= 200, "task.note/too-many", "任务笔记最多 200 个键。");
  withImmediateTx(wctx.db, (tx) => tx.prepare("UPDATE tasks SET note=?, updated_at=? WHERE id=?").run(JSON.stringify(next), Date.now(), taskId));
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
const listArtifactsDomain = (wctx, actor, p = {}) => wctx.db.prepare("SELECT id,node_id nodeId,kind,title,value,created_at createdAt FROM task_artifacts WHERE task_id=? ORDER BY created_at DESC LIMIT ?").all(actor.taskId, Math.min(Number(p.limit) > 0 ? Number(p.limit) : 50, 200));
function taskDirForDomain(wctx, actor) {
  const t = getTaskById(wctx.db, actor.taskId);
  let dir = t.temp_dir, created = false;
  if (!dir) {
    dir = ensureTaskDir(wctx.workspace.path, t);
    wctx.db.prepare("UPDATE tasks SET temp_dir=? WHERE id=?").run(dir, t.id);
    created = true;
  }
  return { taskId: t.id, dir, prompt: taskTempPrompt(t, dir, actor.role, ""), created };
}
export {
  DEFAULT_TASK_COLUMNS,
  PRIORITIES,
  PROMPT_LAYER_AGENT_TITLE,
  PROMPT_LAYER_MISSION_TITLE,
  PROMPT_LAYER_NODE_TITLE,
  PROMPT_LAYER_PROJECT_TITLE,
  TASK_COLUMN_IDS,
  TASK_EDITABLE_FIELDS,
  TASK_REQUIRED_COLUMNS,
  agentNoteDomain,
  agentRuntimeRow,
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
  dispatchForTargets,
  effectiveNodeRuntime,
  ensureTaskDir,
  ensureTaskDirIgnored,
  getTaskForAgentDomain,
  instanceModelOf,
  isContinuableProvider,
  isContinuableSpawnProvider,
  l1ProtocolLines,
  l2HandoffLines,
  layeredPrompt,
  listArtifactsDomain,
  nodeDispatchCause,
  nodeReadyPayload,
  normalizeCycle,
  normalizeDescription,
  normalizeModule,
  normalizePriority,
  normalizeTaskColumns,
  padDisplayId,
  pauseTaskDomain,
  pendingSkillsForTask,
  pendingSkillsForVersion,
  pickTaskPatch,
  promptLayers,
  putArtifactDomain,
  randomTaskToken,
  reconcileTasks,
  resolveBlockedDomain,
  resolveContinuableProvider,
  resumeTaskDomain,
  runTaskDomain,
  sessionModelOf,
  startTaskDomain,
  taskDirForDomain,
  taskDirRoot,
  taskMissionPrompt,
  taskNoteGetDomain,
  taskNoteSetDomain,
  taskTempPrompt,
  terminateTaskDomain,
  updateTaskFieldsDomain
};
