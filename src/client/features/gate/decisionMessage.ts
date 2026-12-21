/* v0.5 里程碑 5：决策弹框成功提示的纯逻辑（零依赖，不 import i18n / React / store）。
   弹框成功后立即关闭，消息由面板底部提示条承担；测试可用假翻译器直接验证键与变量。 */

export type DecisionTextFn = (key: string, vars?: Record<string, string | number>) => string;

export type DecisionSuccess =
  | { kind: 'ask'; label: string; receipt: string }
  | { kind: 'ignored'; label: string; name: string }
  | { kind: 'gate'; verdict: string; label?: string }
  | { kind: 'blocked'; action: string }
  | { kind: 'answeredElsewhere' };

/** 人工裁决结论 → 现有选项文案键（与弹框内单选项同一套措辞）。 */
export const GATE_VERDICT_KEYS: Record<string, string> = { approve: 'gate.approve', rework: 'gate.rework', abort: 'gate.abort' };
/** 受阻处理动作 → 现有选项文案键（与弹框内单选项同一套措辞）。 */
export const BLOCKED_ACTION_KEYS: Record<string, string> = {
  resume: 'dp.resolveResume', respawn: 'dp.resolveRespawn', reassign: 'dp.resolveReassign', skip: 'dp.resolveSkip', terminate: 'dp.resolveTerminate',
};

/** 按弹框类型、结论、动作、提问组编号与回执拼出成功提示条文案。 */
export function decisionSuccessToast(message: DecisionSuccess, t: DecisionTextFn): string {
  if (message.kind === 'ask') return t('toast.askSubmitted', { label: message.label, receipt: message.receipt });
  if (message.kind === 'ignored') return t('toast.askIgnored', { label: message.label, name: message.name });
  if (message.kind === 'gate') {
    if (message.verdict === 'feedback') return t('toast.collabFeedback');
    const key = GATE_VERDICT_KEYS[message.verdict];
    return t('toast.gateDecided', { verdict: message.label || (key ? t(key) : message.verdict) });
  }
  if (message.kind === 'blocked') {
    const key = BLOCKED_ACTION_KEYS[message.action];
    return t('toast.blockResolved', { action: key ? t(key) : message.action });
  }
  return t('toast.askAnsweredElsewhere');
}
