import { createUserMessage } from "@deepseek-ai/dsh-llm";
const PILINE_DISPATCH_KIND = "piline-dispatch";
function createDispatchMessage(text) {
  return createUserMessage({ content: [{ type: "text", text }], source: { kind: PILINE_DISPATCH_KIND } });
}
const MACHINE_BLOCK_MARK = "--- 以下为机器字段，供工具调用使用，勿改 ---";
const asText = (v) => {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  if (typeof v === "boolean") return String(v);
  return "";
};
const listText = (v) => Array.isArray(v) ? v.map(asText).filter(Boolean).join("、") : asText(v);
const anyText = (v) => {
  if (Array.isArray(v)) return v.map(anyText).filter(Boolean).join("、");
  if (v && typeof v === "object") {
    try {
      return JSON.stringify(v);
    } catch {
      return "";
    }
  }
  return asText(v);
};
const field = (key, v) => {
  const t = asText(v);
  return t ? `${key}=${t}` : null;
};
const block = (key, v) => {
  const t = asText(v);
  if (!t) return null;
  return t.includes("\n") ? `${key}:
${t}` : `${key}=${t}`;
};
const plainLineOf = (type, p) => {
  switch (type) {
    case "node.ready":
      return p.reactivate ? "你的会话此前异常中断，引擎已恢复本会话：请从中断处接着完成本环节并交付。" : "环节就绪，请领取并完成。";
    case "task.nearing-end":
      return "任务即将收口：收尾环节已就绪，请完成并收口。";
    case "ask.answered":
      return p.ignored ? "用户忽略了这组提问，不要再追问。" : "用户已回答你的提问。";
    case "consult.incoming":
      return "另一个 Agent 向你询问。";
    case "consult.answered":
      return "你的询问已得到回复。";
    case "task.terminated":
      return "任务已终止，本会话不再推进任何环节。";
    case "task.create":
      return "任务已创建。";
    case "task.complete":
      return "任务已完成。";
    case "task.reconciled":
      return "重启恢复：引擎已重新对账，就绪环节请按派工单继续推进。";
    default:
      return `PiLine 派工单（${type}），请按任务与环节继续推进。`;
  }
};
const reworkLines = (rework) => {
  if (!rework || typeof rework !== "object" || Array.isArray(rework)) return [];
  const r = rework, n = Number(r.reworkIteration), reason = asText(r.reworkReason);
  if (Number.isFinite(n) && n > 0) return [`被打回，第 ${n} 次${reason ? `，原因：${reason}` : "。"}`];
  return reason ? [`被打回，原因：${reason}`] : [];
};
const fieldLinesOf = (type, p) => {
  switch (type) {
    case "node.ready":
    case "task.nearing-end":
      return [field("requires", p.requires), block("prompt", p.prompt), field("skills", listText(p.skills)), field("model", p.model), field("note", p.note)];
    case "ask.answered":
      return [
        field("batchLabel", p.batchLabel),
        block("receipt", p.receipt),
        field("count", p.count),
        /* 逐题答案也要放在人读得懂的区域：这是 Agent 最需要据此行动的消息，不能只藏在机器块里。 */
        ...answerLines(p.answers)
      ];
    case "consult.incoming":
      return [block("question", p.question), field("fromNodeName", p.fromNodeName), field("targetNodeName", p.targetNodeName), field("messageId", p.messageId)];
    case "consult.answered":
      return [block("question", p.question), block("reply", p.reply), field("messageId", p.messageId)];
    case "task.terminated":
      return [field("terminatedBy", p.terminatedBy)];
    case "task.create":
    case "task.complete":
      return [];
    default:
      return Object.entries(p).filter(([k]) => !["nodeName", "taskTitle", "rework"].includes(k)).flatMap(([k, v]) => [block(k, anyText(v))]);
  }
};
function formatDispatchText(env, task) {
  const raw = env?.payload && typeof env.payload === "object" && !Array.isArray(env.payload) ? env.payload : {};
  const type = asText(env?.type) || "unknown", nodeName = asText(raw.nodeName);
  const lines = [`[PiLine ${type}]${nodeName ? `（${nodeName}）` : ""}`, plainLineOf(type, raw)];
  for (const l of reworkLines(raw.rework)) lines.push(l);
  const displayId = asText(task?.display_id ?? task?.displayId);
  const title = asText(task?.title) || asText(raw.taskTitle);
  const taskBits = [displayId, title].filter(Boolean);
  if (taskBits.length) lines.push(`任务 ${taskBits.join(" ")}`);
  const nodeRef = nodeName || asText(env?.nodeId);
  if (nodeRef) lines.push(`环节 ${nodeRef}`);
  for (const l of fieldLinesOf(type, raw)) if (l) lines.push(l);
  lines.push(MACHINE_BLOCK_MARK);
  lines.push(JSON.stringify(env ?? {}, null, 2));
  return lines.join("\n");
}
const answerLines = (answers) => {
  if (!Array.isArray(answers)) return [];
  const out = [];
  for (const a of answers) {
    if (!a || typeof a !== "object") continue;
    const r = a, seq = Number(r.seq), title = asText(r.title), sel = listText(r.selected), txt = asText(r.text);
    if (!seq && !title && !sel && !txt) continue;
    const head = Number.isFinite(seq) && seq > 0 ? `第 ${seq} 题` : "答";
    const choice = [sel, txt].filter(Boolean).join("；");
    out.push([head + (title ? `「${title}」` : ""), choice || "（未作答）"].filter(Boolean).join("："));
  }
  return out;
};
export {
  MACHINE_BLOCK_MARK,
  PILINE_DISPATCH_KIND,
  createDispatchMessage,
  formatDispatchText
};
