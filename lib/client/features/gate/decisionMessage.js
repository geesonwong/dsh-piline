const GATE_VERDICT_KEYS = { approve: "gate.approve", rework: "gate.rework", abort: "gate.abort" };
const BLOCKED_ACTION_KEYS = {
  resume: "dp.resolveResume",
  respawn: "dp.resolveRespawn",
  reassign: "dp.resolveReassign",
  skip: "dp.resolveSkip",
  terminate: "dp.resolveTerminate"
};
function decisionSuccessToast(message, t) {
  if (message.kind === "ask") return t("toast.askSubmitted", { label: message.label, receipt: message.receipt });
  if (message.kind === "ignored") return t("toast.askIgnored", { label: message.label, name: message.name });
  if (message.kind === "gate") {
    if (message.verdict === "feedback") return t("toast.collabFeedback");
    const key = GATE_VERDICT_KEYS[message.verdict];
    return t("toast.gateDecided", { verdict: message.label || (key ? t(key) : message.verdict) });
  }
  if (message.kind === "blocked") {
    const key = BLOCKED_ACTION_KEYS[message.action];
    return t("toast.blockResolved", { action: key ? t(key) : message.action });
  }
  return t("toast.askAnsweredElsewhere");
}
export {
  BLOCKED_ACTION_KEYS,
  GATE_VERDICT_KEYS,
  decisionSuccessToast
};
