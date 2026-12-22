import { randomUUID } from "node:crypto";
import { assertCond, mustGet } from "../core/errors.js";
import { table, withImmediateTx } from "../core/db.js";
import { enqueueDispatch } from "../repo/session-repo.js";
import { getTaskById } from "../repo/execution-repo.js";
import { askAnswerText, formatAskList, formatAskReceipt, normalizeAskQuestions, parseOptionTokens, parseStoredOptions } from "../../shared/ask-batch.js";
import { activeNodeOfInstance } from "../repo/session-repo.js";
import { agentIdOfInstance, askBatchLabels, askTaskBatchIds, insertConsult, insertHumanAsk, insertTaskNotice, listConsultsForActor, requestsOf } from "../repo/collab-repo.js";
const answerAskRow = (tx, answer, now, answeredBy, id) => requestsOf(tx, "ask").patch(id, { status: "answered", reply_text: answer, replied_at: now, answered_by_session: answeredBy });
const askBatchRows = (db, batchId) => requestsOf(db, "ask").findAll("batch_id=? ORDER BY seq, created_at", String(batchId || ""));
const sessionRefOf = (tx, id) => table(tx, "agent_sessions").byId(id || "");
const nodeNameOf = (tx, nodeId) => table(tx, "nodes").byId(nodeId || "")?.name || "";
const ASK_TIMEOUT_MS = () => Number(process.env.PILINE_ASK_TIMEOUT_MS) > 0 ? Number(process.env.PILINE_ASK_TIMEOUT_MS) : 864e5;
const ASK_END_INSTRUCTION = "把 listText 原样作为本轮回复正文输出，然后立即结束回合。不要等待答案，不要把这条提问转述给 L1、L0 或其他 Agent；用户会在本对话直接回复，届时用 piline_ask_answer 一次入账整组答案，把 receipt 原样输出后继续工作。";
const ASK_ANSWER_INSTRUCTION = "把 receipt 原样作为回复正文输出，然后依据答案继续工作；不要向上级或其他 Agent 转述。";
const getActorNode = (db, actor, nodeId) => mustGet(table(db, "nodes").findOne("id=? AND task_id=?", String(nodeId), actor.taskId), "node/not-found", "Node not found.");
const requireActorInstance = (actor, tool) => assertCond(actor.agentId, "actor/no-instance", `${tool}: 本会话未绑定 Agent 实例；请先由 L1 调用 piline_agent_bind 绑定后再使用。`, 409);
function batchLabelOf(db, taskId, batchId) {
  const rows = askBatchLabels(db, taskId);
  const idx = rows.findIndex((r) => r.batch_id === batchId);
  return `${getTaskById(db, taskId).display_id || "T"}-${idx >= 0 ? idx + 1 : rows.length + 1}`;
}
const openBatchOf = (tx, actor) => requestsOf(tx, "ask").findOne("task_id=? AND node_id IS ? AND actor_session_id=? AND status IN ('pending','expired') AND batch_id<>'' ORDER BY created_at DESC LIMIT 1", actor.taskId, actor.nodeId ?? null, actor.agentInstanceId || null);
function askUserDomain(wctx, actor, p) {
  requireActorInstance(actor, "ask_user");
  const qs = normalizeAskQuestions(p);
  assertCond(qs.length && !qs.some((q) => !q.title), "ask/question", "every question needs a title (question 字段)。");
  const timeoutMs = ASK_TIMEOUT_MS();
  const res = withImmediateTx(wctx.db, (tx) => {
    const open = openBatchOf(tx, actor), batchId = open?.batch_id || randomUUID();
    const seqStart = (requestsOf(tx, "ask").findOne("batch_id=? ORDER BY seq DESC LIMIT 1", batchId)?.seq || 0) + 1;
    const ids = qs.map((q, i) => insertHumanAsk(tx, {
      taskId: actor.taskId,
      nodeId: actor.nodeId,
      actorAgentId: actor.agentId || null,
      actorInstanceId: actor.agentInstanceId || null,
      actorSessionId: actor.sessionId,
      question: q.title,
      detail: q.detail,
      options: q.options,
      multi: q.multi,
      batchId,
      seq: seqStart + i,
      timeoutAt: Date.now() + timeoutMs,
      status: "pending"
    }));
    const total = requestsOf(tx, "ask").count("batch_id=? AND status IN ('pending','expired')", batchId);
    const stored = qs.map((q, i) => ({ ...q, seq: seqStart + i }));
    return { ids, batchId, total, batchLabel: batchLabelOf(tx, actor.taskId, batchId), stored };
  });
  return {
    pending: true,
    batchId: res.batchId,
    batchLabel: res.batchLabel,
    messageIds: res.ids,
    messageId: res.ids[0],
    count: qs.length,
    totalInBatch: res.total,
    questions: res.stored.map((q) => ({ seq: q.seq, title: q.title })),
    listText: formatAskList(res.batchLabel, res.stored),
    replyTool: "piline_ask_answer",
    instruction: ASK_END_INSTRUCTION
  };
}
function notifyAsker(tx, row, causeId, payload, actorSession = null, skipSessionId = null) {
  const target = sessionRefOf(tx, row.actor_session_id);
  if (!target?.session_id) return;
  if (skipSessionId && String(target.session_id) === String(skipSessionId)) return;
  enqueueDispatch(tx, { taskId: row.task_id, nodeId: row.node_id, targetSessionId: target.session_id, targetRole: target.role === "L1" ? "L1" : "L2", type: "ask.answered", causeId, payload, ...actorSession ? { actorSession } : {} });
}
function answerBatchDomain(db, batchId, input = [], opts, onChange) {
  const bid = String(batchId || "").trim();
  const rows = mustGet(bid ? askBatchRows(db, bid) : [], "ask/not-found", "Ask batch not found.");
  const byId = /* @__PURE__ */ new Map(), bySeq = /* @__PURE__ */ new Map();
  for (const a of input) {
    if (a?.messageId) byId.set(String(a.messageId), a);
    if (a?.seq) bySeq.set(Number(a.seq), a);
  }
  const plan = rows.filter((r) => r.status !== "answered").map((r) => {
    const a = byId.get(r.id) || bySeq.get(r.seq) || {}, options = parseStoredOptions(r.options_json);
    let selected = (Array.isArray(a.selected) ? a.selected : []).flatMap((s) => parseOptionTokens({ title: "", detail: "", multi: false, options }, s));
    selected = [...new Set(selected)];
    if (!r.multi) selected = selected.slice(0, 1);
    const text = String(a.text ?? "").trim().slice(0, 2e3);
    return { row: r, answer: askAnswerText(selected, text), selected, text };
  });
  assertCond(plan.length, "ask/answered", "This question batch has already been answered.", 409);
  const label = batchLabelOf(db, rows[0].task_id, bid);
  const missing = plan.filter((p) => !p.answer);
  assertCond(
    !missing.length,
    "ask/answer",
    `这组提问（${label}）还没有答完，暂时不能入账。还差 ${missing.length} 道：` + missing.map((p) => `第 ${p.row.seq} 题「${String(p.row.title || "").slice(0, 40)}」`).join("；") + `。请把这一组每一道题都答上（选项或文字均可）再提交，格式如 ${label}：1-A、2-BC、3 你的说明。`
  );
  const first = rows[0], batchLabel = batchLabelOf(db, first.task_id, bid), now = Date.now();
  const qs = rows.map((r) => ({ title: r.title, detail: r.body || "", multi: !!r.multi, options: parseStoredOptions(r.options_json) }));
  const receipt = formatAskReceipt(batchLabel, plan.map(({ row, selected, text }) => ({ seq: row.seq, selected, text })), qs);
  withImmediateTx(db, (tx) => {
    for (const { row, answer } of plan) answerAskRow(tx, answer, now, opts.session ? String(opts.session) : null, row.id);
    if (opts.via !== "actor") notifyAsker(tx, first, `ask:${bid}`, { messageId: bid, batchLabel, receipt, via: "panel", instruction: "用户已在 PiLine 插件页回答，请据此继续工作，不要转述。", answers: plan.map(({ row, answer }) => ({ seq: row.seq, title: row.title, answer })) }, opts.session || null);
  });
  onChange();
  return { ok: true, batchId: bid, batchLabel, answered: plan.length, receipt };
}
function ignoreAskBatchDomain(db, batchId, note, session, onChange) {
  const rows = mustGet(askBatchRows(db, batchId), "ask/not-found", "Ask batch not found.");
  const open = rows.filter((r) => r.status !== "answered");
  assertCond(open.length, "ask/answered", "This question batch has already been answered.", 409);
  const first = rows[0], now = Date.now(), answer = `（人工忽略${note ? `：${String(note).slice(0, 200)}` : "，未作答"}）`;
  withImmediateTx(db, (tx) => {
    for (const r of open) answerAskRow(tx, answer, now, session ? String(session) : null, r.id);
    notifyAsker(tx, first, `ignore:${String(batchId)}:${now}`, { messageId: first.id, ignored: true, batchId, answer, note: String(note || "").slice(0, 300), count: open.length, instruction: "用户在插件页忽略了这组提问（没有作答）。不要再追问这组问题；按你的最佳判断继续，做不下去就停下并说明。" });
  });
  onChange();
  return { batchId, ignored: open.length, answer };
}
function answerBatchFromChatDomain(db, actor, p, onChange) {
  requireActorInstance(actor, "ask_answer");
  const key = String(p?.batchId || p?.batchLabel || "").trim();
  assertCond(key, "ask/batch", "batchId 或 batchLabel 必填（例如 T004-1）。");
  const ids = askTaskBatchIds(db, actor.taskId);
  const batchId = ids.find((id) => id === key) || ids.find((id) => batchLabelOf(db, actor.taskId, id) === key);
  const rows = mustGet(batchId && requestsOf(db, "ask").findAll("batch_id=?", batchId), "ask/not-found", `没有找到这组提问：${key}`);
  assertCond(rows.some((r) => r.actor_session_id && r.actor_session_id === actor.agentInstanceId || r.actor_runtime_session_id && r.actor_runtime_session_id === actor.sessionId), "ask/not-asker", "只有发出这组提问的 Agent 可以入账。", 403);
  const stored = askBatchRows(db, batchId);
  const input = (Array.isArray(p?.answers) ? p.answers : []).map((a) => {
    const row = stored.find((r) => r.seq === Number(a?.n || a?.seq)), options = parseStoredOptions(row?.options_json || "[]");
    const q = { title: "", detail: "", multi: false, options };
    let selected = (Array.isArray(a?.options) ? a.options : [a?.options]).flatMap((t) => parseOptionTokens(q, t));
    if (!row?.multi) selected = selected.slice(0, 1);
    return { seq: row?.seq, selected, text: String(a?.text ?? a?.value ?? "").trim() };
  });
  const res = answerBatchDomain(db, batchId, input, { via: "actor" }, onChange);
  return { ...res, instruction: ASK_ANSWER_INSTRUCTION };
}
function answerAskDomain(db, messageId, answer, session, onChange) {
  const row = mustGet(requestsOf(db, "ask").byId(String(messageId)), "ask/not-found", "Ask message not found.");
  assertCond(row.status !== "answered", "ask/answered", "This question has already been answered.", 409);
  const text = String(answer ?? "").trim(), wasExpired = row.status === "expired";
  assertCond(text, "ask/answer", "answer is required.");
  withImmediateTx(db, (tx) => {
    answerAskRow(tx, text.slice(0, 2e3), Date.now(), session ? String(session) : null, row.id);
    notifyAsker(tx, row, `ask:${row.id}`, { messageId: row.id, question: String(row.title || "").slice(0, 300), answer: text.slice(0, 500), instruction: "用户已在 PiLine 插件页回答，请据此继续工作，不要转述。" }, session || null, session);
  });
  onChange();
  return { ok: true, messageId: row.id, answer: text.slice(0, 2e3), late: wasExpired };
}
function expireAskDomain(db, messageId, onChange) {
  const row = mustGet(requestsOf(db, "ask").byId(String(messageId)), "ask/not-found", "Ask message not found.");
  if (row.status !== "pending") return { expired: row.status === "expired" };
  withImmediateTx(db, (tx) => {
    requestsOf(tx, "ask").patch(row.id, { status: "expired" });
    insertTaskNotice(tx, { taskId: row.task_id, nodeId: row.node_id, actorSessionId: "engine", kind: "escalate", level: "warn", title: `提问已超时未答：${String(row.title || "").slice(0, 150)}（收件箱仍可补答）` });
  });
  onChange();
  return { expired: true };
}
function notifyUserDomain(wctx, actor, p, onChange) {
  requireActorInstance(actor, "notify_user");
  const title = String(p.title || "").trim(), level = String(p.level || "info").trim() || "info";
  assertCond(title, "notify/title", "title is required.");
  assertCond(["info", "warn"].includes(level), "notify/level", "level must be info | warn.");
  const id = withImmediateTx(wctx.db, (tx) => insertTaskNotice(tx, { taskId: actor.taskId, nodeId: actor.nodeId, actorAgentId: actor.agentId || null, actorInstanceId: actor.agentInstanceId || null, actorSessionId: actor.sessionId, kind: "notify", level, title: `[${level}] ${title}`, body: String(p.body || "").trim().slice(0, 4e3) }));
  onChange();
  return { ok: true, messageId: id };
}
function consultDomain(wctx, actor, p, onChange) {
  requireActorInstance(actor, "consult");
  const title = String(p.title || "").trim();
  const targetKey = String(p.targetNodeKey || "").trim(), targetAgent = String(p.targetAgent || "").trim(), question = String(p.question || "").trim(), note = String(p.note || "").trim().slice(0, 1e3);
  assertCond(targetKey || targetAgent, "consult/target", "targetNodeKey or targetAgent is required.");
  assertCond(question, "consult/question", "question is required.");
  assertCond(title, "consult/title", "title is required（标题：一行说清问什么）。");
  const t = getTaskById(wctx.db, actor.taskId);
  const live = (inst) => Boolean(inst?.session_id && !["closed", "failed", "planned"].includes(String(inst.status)));
  let target = null, byAgentInst = null, byAgentName = "";
  if (targetAgent) {
    const agent = table(wctx.db, "agents").findOne("deleted_at IS NULL AND (id=? OR name=? OR display_name=?)", targetAgent, targetAgent, targetAgent);
    assertCond(agent, "consult/agent", `Target agent ${targetAgent} not found in this workspace.`);
    byAgentName = String(agent.display_name || agent.name);
    const rows = table(wctx.db, "agent_sessions").findAll("task_id=? AND agent_id=? AND session_id IS NOT NULL", t.id, agent.id);
    byAgentInst = rows.filter(live).sort((x, y) => Number(y.last_active_at || y.spawned_at || 0) - Number(x.last_active_at || x.spawned_at || 0))[0] || null;
    assertCond(byAgentInst, "consult/agent-unavailable", `${byAgentName} 在本任务里还没有可投递的会话。`, 409);
    const picked = byAgentInst;
    target = activeNodeOfInstance(wctx.db, t.id, picked.id) || null;
  } else {
    target = mustGet(table(wctx.db, "nodes").findOne("task_id=? AND template_node_key=?", t.id, targetKey), "consult/target", `Target node ${targetKey} not found in this task.`);
    assertCond(!requestsOf(wctx.db, "consult").exists("task_id=? AND actor_session_id=? AND target_node_id=? AND status='pending'", t.id, actor.agentInstanceId || "", target.id), "consult/open", "You already have an unanswered consult to this node.", 409);
    const latestRun = mustGet(table(wctx.db, "node_runs").findOne("node_id=? AND status='completed' ORDER BY iteration DESC LIMIT 1", target.id) ?? null, "consult/no-output", `Target node ${targetKey} has no completed attempt to consult.`, 409);
    byAgentInst = latestRun?.session_id ? table(wctx.db, "agent_sessions").byId(latestRun.session_id) : null;
  }
  const res = withImmediateTx(wctx.db, (tx) => {
    const inst = byAgentInst, routable = live(inst);
    const id = insertConsult(tx, {
      rootSessionId: t.root_session_id,
      taskId: t.id,
      fromNodeId: actor.nodeId || null,
      fromAgentId: actor.agentId || agentIdOfInstance(tx, actor.agentInstanceId),
      fromInstanceId: actor.agentInstanceId || null,
      fromSessionId: actor.sessionId || null,
      targetNodeId: target?.id ?? null,
      ...routable && inst ? { targetAgentId: inst.agent_id || null, targetInstanceId: inst.id, targetSessionId: inst.session_id } : {},
      title,
      question: (note ? `${question}（${note}）` : question).slice(0, 2e3),
      status: routable ? "pending" : "unroutable"
    });
    if (routable && inst) enqueueDispatch(tx, {
      taskId: t.id,
      nodeId: target?.id ?? null,
      targetSessionId: inst.session_id,
      targetRole: inst.id === t.l1_session_id ? "L1" : "L2",
      type: "consult.incoming",
      causeId: `consult:${id}`,
      payload: { messageId: id, question: question.slice(0, 500), fromNodeName: nodeNameOf(tx, actor.nodeId), targetNodeName: target?.name ?? byAgentName }
    });
    return { messageId: id, status: routable ? "pending" : "unroutable", targetAgent: byAgentName || null, targetNodeName: target?.name ?? null };
  });
  onChange();
  return res;
}
function consultReplyDomain(wctx, actor, p, onChange) {
  const row = mustGet(requestsOf(wctx.db, "consult").byId(String(p.messageId || "")), "consult/not-found", "Consult message not found.");
  assertCond(row.status !== "replied", "consult/replied", "This consult has already been replied to.", 409);
  assertCond(actor.sessionId === row.target_runtime_session_id || actor.nodeId && actor.nodeId === row.target_node_id, "consult/not-routed", "Only the routed session may reply to this consult.", 403);
  const reply = String(p.reply || "").trim();
  assertCond(reply, "consult/reply", "reply is required.");
  const asker = row.actor_session_id ? table(wctx.db, "agent_sessions").byId(row.actor_session_id) : null;
  withImmediateTx(wctx.db, (tx) => {
    requestsOf(tx, "consult").patch(row.id, { status: "replied", reply_text: reply.slice(0, 4e3), replied_at: Date.now() });
    if (asker?.session_id) {
      const target = row.target_node_id ? nodeNameOf(tx, row.target_node_id) : null;
      const isL1 = asker.id === (table(tx, "tasks").byId(row.task_id)?.l1_session_id ?? null);
      enqueueDispatch(tx, {
        taskId: row.task_id,
        nodeId: row.target_node_id,
        targetSessionId: asker.session_id,
        targetRole: isL1 ? "L1" : "L2",
        type: "consult.answered",
        causeId: `consult:${row.id}`,
        payload: { messageId: row.id, question: String(row.body || "").slice(0, 300), reply: reply.slice(0, 500), targetNodeName: target?.name || "" },
        actorSession: actor.sessionId
      });
    }
  });
  onChange();
  return { ok: true, messageId: row.id, status: "replied" };
}
const consultGetDomain = (wctx, actor, p = {}) => ({ consults: listConsultsForActor(wctx.db, actor.agentInstanceId || "", actor.sessionId, p.messageId) });
function runHumanGateDomain(wctx, actor, args, applyGate) {
  const n = getActorNode(wctx.db, actor, args.nodeId), spoken = String(args.verdict || "").trim();
  assertCond(n.kind === "human" || n.kind === "collab", "gate/not-human", "人工闸门只适用于 human 或 collab Node。");
  if (!spoken) return { pending: true, taskId: actor.taskId, nodeId: n.id, instruction: "人工裁决在 PiLine 插件页的「待决策」卡片里完成。结束回合即可，不要等待，也不要转述。" };
  assertCond(["approve", "rework", "abort", "feedback"].includes(spoken), "gate/verdict", "verdict must be approve | rework | abort | feedback.");
  if (spoken === "feedback") assertCond(String(args.feedback || "").trim(), "gate/feedback-required", "feedback requires the feedback text.");
  return { verdict: spoken, source: "spoken", applied: applyGate({ taskId: actor.taskId, nodeId: n.id, verdict: spoken, sessionId: actor.sessionId, ...spoken === "feedback" ? { feedback: String(args.feedback).slice(0, 2e3) } : {} }) };
}
export {
  ASK_ANSWER_INSTRUCTION,
  ASK_END_INSTRUCTION,
  answerAskDomain,
  answerBatchDomain,
  answerBatchFromChatDomain,
  askUserDomain,
  batchLabelOf,
  consultDomain,
  consultGetDomain,
  consultReplyDomain,
  expireAskDomain,
  ignoreAskBatchDomain,
  notifyUserDomain,
  requireActorInstance,
  runHumanGateDomain
};
