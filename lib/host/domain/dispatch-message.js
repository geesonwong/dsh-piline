import { createUserMessage } from "@deepseek-ai/dsh-llm";
const PILINE_DISPATCH_KIND = "piline-dispatch";
const createDispatchMessage = (text) => createUserMessage({
  content: [{
    type: "text",
    text
  }],
  source: { kind: PILINE_DISPATCH_KIND }
});
const MACHINE_BLOCK_MARK = "--- 以下为机器字段，供工具调用使用，勿改 ---";
const asText = (v) => typeof v === "string" ? v.trim() : typeof v === "number" ? Number.isFinite(v) ? String(v) : "" : typeof v === "boolean" ? String(v) : "";
const listText = (v) => Array.isArray(v) ? v.map(asText).filter(Boolean).join("、") : asText(v);
const anyText = (v) => Array.isArray(v) ? v.map(anyText).filter(Boolean).join("、") : v && typeof v === "object" ? (() => {
  try {
    return JSON.stringify(v);
  } catch {
    return "";
  }
})() : asText(v);
const field = (key, v) => {
  const t = asText(v);
  return t ? `${key}=${t}` : null;
};
const block = (key, v) => {
  const t = asText(v);
  return !t ? null : t.includes("\n") ? `${key}:
${t}` : `${key}=${t}`;
};
const feedbackLines = (feedback) => {
  if (!feedback || typeof feedback !== "object" || Array.isArray(feedback)) return [];
  const text = asText(feedback.feedback);
  return text ? [`人给了补充意见，请在本环节继续修改后再交付：${text}`] : [];
};
const PLAIN = {
  "node.ready": (p) => feedbackLines(p.feedback).length ? "环节回到你手里继续修改：请按下面的补充意见在本环节改完再交付。" : p.reactivate ? "你的会话此前异常中断，引擎已恢复本会话：请从中断处接着完成本环节并交付。" : "环节就绪，请领取并完成。",
  "task.nearing-end": "任务即将收口：收尾环节已就绪，请完成并收口。",
  "ask.answered": (p) => p.ignored ? "用户忽略了这组提问，不要再追问。" : "用户已回答你的提问。",
  "consult.incoming": "另一个 Agent 向你询问。",
  "consult.answered": "你的询问已得到回复。",
  "task.terminated": "任务已终止，本会话不再推进任何环节。",
  "task.create": "任务已创建。",
  "task.complete": "任务已完成。",
  "task.reconciled": "重启恢复：引擎已重新对账，就绪环节请按派工单继续推进。"
};
const plainLineOf = (type, p) => {
  const v = PLAIN[type];
  return typeof v === "function" ? v(p) : v ?? `PiLine 派工单（${type}），请按任务与环节继续推进。`;
};
const reworkLines = (rework) => {
  if (!rework || typeof rework !== "object" || Array.isArray(rework)) return [];
  const r = rework, n = Number(r.reworkIteration), reason = asText(r.reworkReason);
  if (Number.isFinite(n) && n > 0) return [`被打回，第 ${n} 次${reason ? `，原因：${reason}` : "。"}`];
  return reason ? [`被打回，原因：${reason}`] : [];
};
const answerLines = (answers) => Array.isArray(answers) ? answers.flatMap((a) => {
  if (!a || typeof a !== "object") return [];
  const r = a, seq = Number(r.seq), title = asText(r.title), sel = listText(r.selected), txt = asText(r.text);
  if (!seq && !title && !sel && !txt) return [];
  const head = Number.isFinite(seq) && seq > 0 ? `第 ${seq} 题` : "答", choice = [
    sel,
    txt
  ].filter(Boolean).join("；");
  return [[head + (title ? `「${title}」` : ""), choice || "（未作答）"].filter(Boolean).join("：")];
}) : [];
const READY_FIELDS = [["requires", "field"], ["prompt", "block"], [
  "skills",
  "list"
], ["model", "field"], [
  "note",
  "field"
]];
const FIELD_RULES = {
  "node.ready": READY_FIELDS,
  "task.nearing-end": READY_FIELDS,
  /* batchLabel 只在正常作答路径存在；逐题答案也要放在人读得懂的区域，不能只藏在机器块里。 */
  "ask.answered": [["batchLabel", "field"], ["receipt", "block"], ["count", "field"], [
    "answers",
    "answer"
  ]],
  "consult.incoming": [
    ["question", "block"],
    ["fromNodeName", "field"],
    ["targetNodeName", "field"],
    [
      "messageId",
      "field"
    ]
  ],
  "consult.answered": [["question", "block"], ["reply", "block"], ["messageId", "field"]],
  "task.terminated": [["terminatedBy", "field"]],
  "task.create": [],
  "task.complete": []
};
const RULE_FN = {
  field,
  block,
  list: (k, v) => field(k, listText(v)),
  any: (k, v) => block(k, anyText(v)),
  answer: (_k, v) => answerLines(v)
};
const fieldLinesOf = (type, p) => {
  const rules = FIELD_RULES[type];
  if (!rules) return Object.entries(p).filter(([k]) => ![
    "nodeName",
    "taskTitle",
    "rework",
    "feedback"
  ].includes(k)).flatMap(([k, v]) => [block(
    k,
    anyText(v)
  )]);
  return rules.flatMap(([key, kind]) => RULE_FN[kind](key, p[key]));
};
function formatDispatchText(env, task) {
  const raw = env?.payload && typeof env.payload === "object" && !Array.isArray(env.payload) ? env.payload : {};
  const type = asText(env?.type) || "unknown", nodeName = asText(raw.nodeName);
  const displayId = asText(task?.display_id ?? task?.displayId), title = asText(task?.title) || asText(raw.taskTitle);
  const taskBits = [displayId, title].filter(Boolean), nodeRef = nodeName || asText(env?.nodeId);
  const lines = [
    `[PiLine ${type}]${nodeName ? `（${nodeName}）` : ""}`,
    plainLineOf(type, raw),
    ...raw.feedback ? [] : reworkLines(raw.rework),
    ...feedbackLines(raw.feedback)
  ];
  if (taskBits.length) lines.push(`任务 ${taskBits.join(" ")}`);
  if (nodeRef) lines.push(`环节 ${nodeRef}`);
  for (const l of fieldLinesOf(type, raw)) if (l) lines.push(l);
  lines.push(MACHINE_BLOCK_MARK, JSON.stringify(env ?? {}, null, 2));
  return lines.join("\n");
}
export {
  MACHINE_BLOCK_MARK,
  PILINE_DISPATCH_KIND,
  createDispatchMessage,
  formatDispatchText
};
