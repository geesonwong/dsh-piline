function deliveredEvidence(events, nodeId) {
  const hit = (Array.isArray(events) ? events : []).find((e) => e?.nodeId === nodeId && ["node.collab-wait", "node.complete"].includes(e?.type) && String(e?.payload?.evidence || "").trim());
  return String(hit?.payload?.evidence || "").trim();
}
function gateSummary(events, nodeId, nodePrompt) {
  return String(deliveredEvidence(events, nodeId) || nodePrompt || "").trim();
}
const NOTE_VALUE_MAX = 160;
const NOTE_ROWS_MAX = 8;
function noteRows(note, max = NOTE_ROWS_MAX) {
  if (!note || typeof note !== "object" || Array.isArray(note)) return [];
  return Object.entries(note).filter(([, v]) => typeof v === "string" && v.trim()).sort(([a], [b]) => String(a).localeCompare(String(b))).slice(0, max).map(([key, value]) => {
    const firstLine = String(value).split("\n").map((s) => s.trim()).find(Boolean) || "";
    return { key: String(key), value: firstLine.length > NOTE_VALUE_MAX ? `${firstLine.slice(0, NOTE_VALUE_MAX)}…` : firstLine };
  });
}
const ESCALATE_KIND = "escalate";
function blockedNotice(notices, nodeId, stuckCount) {
  const escalates = (Array.isArray(notices) ? notices : []).filter((x) => x?.kind === ESCALATE_KIND);
  const own = escalates.find((x) => x.nodeId === nodeId);
  if (own) return own;
  const nodeless = escalates.filter((x) => !x.nodeId);
  return stuckCount === 1 && nodeless.length === 1 ? nodeless[0] : null;
}
function blockedReason(notices, nodeId, stuckCount) {
  const n = blockedNotice(notices, nodeId, stuckCount);
  return String(n?.body || n?.summary || n?.title || "").trim();
}
function gateChoices(nodeKind, reworkTargetCount, flowSuccessorCount = 1) {
  if (nodeKind === "collab") return { collab: true, choices: ["approve", "feedback"] };
  const choices = [];
  if (flowSuccessorCount > 0) choices.push("approve");
  if (reworkTargetCount > 0) choices.push("rework");
  choices.push("abort");
  return { collab: false, choices };
}
function gateDefaultChoice(choices) {
  return ["approve", "rework", "abort", "feedback"].find((c) => choices.includes(c)) || "abort";
}
function gateSubmitError(choice, choices, comment, directBranch = false) {
  if (!choices.includes(choice)) return "dp.noTarget";
  if ((choice === "feedback" || choice === "rework" && !directBranch) && !comment.trim()) return choice === "feedback" ? "dp.feedbackNeed" : "dp.commentNeed";
  return null;
}
export {
  ESCALATE_KIND,
  NOTE_ROWS_MAX,
  NOTE_VALUE_MAX,
  blockedNotice,
  blockedReason,
  deliveredEvidence,
  gateChoices,
  gateDefaultChoice,
  gateSubmitError,
  gateSummary,
  noteRows
};
