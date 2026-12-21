/* 决策弹框「看什么再裁决」的纯逻辑（零依赖，不 import i18n / React / store）。
   原则：界面不认任何工作流自定义的 Task Note 键、不解析任何中文文案。
   - 重决策（人工环节）展示的结论 = 平台通用的节点交付证据（node.collab-wait / node.complete 的 evidence）→ 环节提示词；
   - Task Note 只按通用 key / value 列出，键名由数据给出，不贴业务标签；
   - 受阻卡的原因只取结构化的 escalate 通知（kind === 'escalate'），按 nodeId 关联。 */

export type Row = Record<string, any>;

/** 该环节最近一次交付时附带的证据（平台事件 payload.evidence），没有则空串。 */
export function deliveredEvidence(events: Row[] | undefined | null, nodeId: string | undefined | null): string {
  const hit = (Array.isArray(events) ? events : []).find((e) => e?.nodeId === nodeId && ['node.collab-wait', 'node.complete'].includes(e?.type) && String(e?.payload?.evidence || '').trim());
  return String(hit?.payload?.evidence || '').trim();
}

/** 人工环节裁决框展示的结论：交付证据 → 环节提示词 → 空（界面给明确提示）。 */
export function gateSummary(events: Row[] | undefined | null, nodeId: string | undefined | null, nodePrompt: unknown): string {
  return String(deliveredEvidence(events, nodeId) || nodePrompt || '').trim();
}

export const NOTE_VALUE_MAX = 160;
export const NOTE_ROWS_MAX = 8;

/** Task Note 的通用 key / value 行：按键名排序，值取首个非空行并截断；只做展示，不解释键名。 */
export function noteRows(note: unknown, max: number = NOTE_ROWS_MAX): Array<{ key: string; value: string }> {
  if (!note || typeof note !== 'object' || Array.isArray(note)) return [];
  return Object.entries(note as Row)
    .filter(([, v]) => typeof v === 'string' && v.trim())
    .sort(([a], [b]) => String(a).localeCompare(String(b)))
    .slice(0, max)
    .map(([key, value]) => {
      const firstLine = String(value).split('\n').map((s) => s.trim()).find(Boolean) || '';
      return { key: String(key), value: firstLine.length > NOTE_VALUE_MAX ? `${firstLine.slice(0, NOTE_VALUE_MAX)}…` : firstLine };
    });
}

export const ESCALATE_KIND = 'escalate';

/** 受阻环节的原因文案：只读结构化通知。
   ① 有且仅有一条「本环节」的 escalate 通知 → 用它（多条取最新一条，列表已按时间倒序）；
   ② 没有 → 仅当本任务恰好有 1 个受阻环节、且恰好有 1 条不带环节的 escalate 通知时，用那条兜底；
   ③ 其余返回空串，由界面用受阻码翻成一句人话。
   普通通知（kind = 'notify'）无论文案写什么都不得命中。 */
export function blockedNotice(notices: Row[] | undefined | null, nodeId: string, stuckCount: number): Row | null {
  const escalates = (Array.isArray(notices) ? notices : []).filter((x) => x?.kind === ESCALATE_KIND);
  const own = escalates.find((x) => x.nodeId === nodeId);
  if (own) return own;
  const nodeless = escalates.filter((x) => !x.nodeId);
  return stuckCount === 1 && nodeless.length === 1 ? nodeless[0] : null;
}

/** 受阻原因一行字：通知标题或正文原文（不裁剪、不解析）；没有结构化通知则空串。 */
export function blockedReason(notices: Row[] | undefined | null, nodeId: string, stuckCount: number): string {
  const n = blockedNotice(notices, nodeId, stuckCount);
  /* 优先 body（引擎写入的不带环节名的原因原文），旧数据没有 body 时用整句标题。 */
  return String(n?.body || n?.summary || n?.title || '').trim();
}

export type GateChoice = 'approve' | 'rework' | 'abort' | 'feedback';

/** 人工环节最终确认卡给哪些选择（纯判定，界面与单测共用）。
 *  人机协作节点（kind = 'collab'）：只有「完成本环节」(approve) 与「补充意见继续修改」(feedback)，不给打回、不给终止；
 *  人工节点（kind = 'human'）：终止恒有；打回仅在工作流画了可用返工边时出现；「通过」仅在有 flow 后继时出现
 *  （没有后续环节的人工节点——如只有返工出口的失败裁决——通过会走进死路，Host 同样拒绝）。 */
export function gateChoices(nodeKind: string | undefined | null, reworkTargetCount: number, flowSuccessorCount = 1): { collab: boolean; choices: GateChoice[] } {
  if (nodeKind === 'collab') return { collab: true, choices: ['approve', 'feedback'] };
  const choices: GateChoice[] = [];
  if (flowSuccessorCount > 0) choices.push('approve');
  if (reworkTargetCount > 0) choices.push('rework');
  choices.push('abort');
  return { collab: false, choices };
}

/** 打开卡片时的默认选项：通过 → 打回 → 终止 → 补充意见（只落在选择集里存在的项上）。 */
export function gateDefaultChoice(choices: GateChoice[]): GateChoice {
  return (['approve', 'rework', 'abort', 'feedback'] as GateChoice[]).find((c) => choices.includes(c)) || 'abort';
}

/** 提交前的本地校验：返回首个错误文案键，null 表示可以提交。
 *  directBranch：无 flow 后继的人工节点把每条 rework 边直接列成选项（如失败裁决三选一），
 *  选中的是分支本身，备注可选；不应再要求“打回意见”。 */
export function gateSubmitError(choice: GateChoice, choices: GateChoice[], comment: string, directBranch = false): string | null {
  if (!choices.includes(choice)) return 'dp.noTarget';
  if ((choice === 'feedback' || (choice === 'rework' && !directBranch)) && !comment.trim()) return choice === 'feedback' ? 'dp.feedbackNeed' : 'dp.commentNeed';
  return null;
}
