import { tr } from '../i18n';

const FROZEN_PHASES = ['adjudicating', 'submitting', 'sending'];
export type ComposerResult = { ok: true } | { ok: false; reason: 'no-session' | 'refused' };
const NO_SESSION: ComposerResult = { ok: false, reason: 'no-session' };
const REFUSED: ComposerResult = { ok: false, reason: 'refused' };
const svc = (ctx: any, name: string) => { try { return ctx && typeof ctx.get === 'function' ? ctx.get(name) : null; } catch { return null; } };
const focus = (input: any) => { try { input.focus(); } catch {} };

/**
 * 追加位置换算回 detect 坐标：clipboard 投影把每个引用 chip 展成全文、detect 投影折叠成 1 个占位符。
 * claimed 相位时草稿以 claim.token 开头，先剥掉 token 再对剩余部分求偏移，最后 +1 还原。
 */
export function detectAppendOffset(snapshot: any): number {
  const draft = String(snapshot?.draft || '');
  const occurrences: any[] = Array.isArray(snapshot?.occurrences) ? snapshot.occurrences : [];
  const token = snapshot?.phase === 'claimed' && snapshot.claim && draft.indexOf(String(snapshot.claim.token)) === 0 ? String(snapshot.claim.token) : '';
  const fold = (text: string, occ: any[], offset: number) => {
    const target = Math.max(0, Math.min(offset, text.length));
    let shrink = 0;
    for (const item of occ) {
      if (target >= item.offset + item.length) { shrink += item.length - 1; continue; }
      if (target > item.offset) return item.offset - shrink + 1;
      break;
    }
    return target - shrink;
  };
  if (!token) return fold(draft, occurrences, draft.length);
  const rest = draft.slice(token.length);
  return 1 + fold(rest, occurrences.filter((i: any) => i.offset >= token.length).map((i: any) => ({ offset: i.offset - token.length, length: i.length })), rest.length);
}

/** ctx.get('sessions') → scope(sessionId) → conversation.input.for(actx)；非 retained 会话会 throw，一律捕获。 */
function resolveComposer(ctx: any, sessionId: any): { actx: any; input: any; snapshot: any } | null {
  if (!sessionId) return null;
  const sessions = svc(ctx, 'sessions') || ctx?.sessions || null;
  const conversation = svc(ctx, 'conversation') || null;
  if (!sessions || !conversation || typeof sessions.scope !== 'function') return null;
  let actx: any = null, input: any = null, snapshot: any = null;
  try { actx = sessions.scope(sessionId); } catch { actx = null; }
  if (!actx) return null;
  try { input = conversation.input.for(actx); } catch { input = null; }
  if (!input?.state || typeof input.state.getSnapshot !== 'function') return null;
  try { snapshot = input.state.getSnapshot(); } catch { return null; }
  return { actx, input, snapshot };
}

/** 把文本追加进当前会话输入框（官方 API，禁止 DOM 注入）：带 chip 时走 slash/input-insert-text，否则 setDraft。 */
export function appendToComposer(ctx: any, sessionId: any, text: string): ComposerResult {
  const resolved = resolveComposer(ctx, sessionId);
  if (!resolved) return NO_SESSION;
  const { actx, input, snapshot } = resolved;
  const draft = String(snapshot.draft || '');
  const appended = (draft.trim() === '' || /\s$/.test(draft) ? '' : ' ') + text;
  const hasChips = (Array.isArray(snapshot.occurrences) && snapshot.occurrences.length > 0) || snapshot.phase === 'claimed';
  if (!FROZEN_PHASES.includes(snapshot.phase) && hasChips) {
    try {
      const at = detectAppendOffset(snapshot);
      if (snapshot.draftRev !== undefined) {
        actx.emit('slash/input-insert-text', { text: appended, span: { draftRev: snapshot.draftRev, start: at, end: at } });
        if (input.state.getSnapshot().draftRev !== snapshot.draftRev) { focus(input); return { ok: true }; }
      }
    } catch { /* 落到 setDraft 降级 */ }
  }
  /* 冻结相位或 chip 通道被拒：整段替换降级；仍被拒则如实返回原因。 */
  try {
    input.setDraft(draft + appended);
    if (String(input.state.getSnapshot().draft || '') !== draft + appended) return REFUSED;
    focus(input);
    return { ok: true };
  } catch { return REFUSED; }
}

/** 把工作空间路径作为「引用 chip」写进草稿（像其它插件那样带样式）；失败退回纯文本追加。 */
export function insertPathReference(ctx: any, sessionId: any, info: any): ComposerResult {
  const resolved = resolveComposer(ctx, sessionId);
  if (!resolved) return NO_SESSION;
  const rel = String(info.rel || '');
  const ref = {
    source: 'piline', ref: String(info.abs || rel), label: String(info.label || rel.split('/').pop() || rel),
    appearance: info.kind === 'dir' ? 'folder' : 'file', clipboardText: rel,
  };
  try { if (typeof resolved.input.addReferences === 'function' && resolved.input.addReferences([ref])) { focus(resolved.input); return { ok: true }; } } catch { /* 落到文本追加 */ }
  return appendToComposer(ctx, sessionId, rel);
}

/**
 * 「开始」任务：先把启动指令预填进当前会话输入框（L1 必须在运行中的会话下派生，用户回车即开跑）；
 * 输入框通道不可用时退回 HTTP task.run，旧 Host 再退 task.start。
 */
export async function runTask(act: any, taskId: string, setToast: any = null, ctx: any = null, sessionId: any = null, task: any = null) {
  const label = task ? `${task.displayId || ''} ${task.title || ''}`.trim() : '';
  const instruction = tr('tasks.startInstruction', { id: taskId, label: label || taskId });
  if (ctx && sessionId) {
    const put = appendToComposer(ctx, sessionId, instruction);
    if (put.ok) { if (setToast) setToast({ text: tr('toast.taskStartFilled') }); return { ok: true, filled: true }; }
  }
  let r = await act('task.run', { taskId }, null);
  if (!r.ok && /Unknown action/i.test(r.error || '')) return act('task.start', { taskId }, tr('toast.taskStartedFallback'));
  if (r.ok && setToast) setToast({ text: tr('toast.taskStarted') });
  return r;
}
export const runTaskFromPanel = runTask;
