import { tr } from '../i18n';

const FROZEN_PHASES = ['adjudicating', 'submitting', 'sending'];
type ComposerResult = { ok: true } | { ok: false; reason: 'no-session' | 'refused' };
const NO_SESSION: ComposerResult = { ok: false, reason: 'no-session' };
const REFUSED: ComposerResult = { ok: false, reason: 'refused' };
const svc = (ctx: any, name: string) => { try { return ctx && typeof ctx.get === 'function' ? ctx.get(name) : null; } catch { return null; } };
const focus = (input: any) => { try { input.focus(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };

function detectAppendOffset(snapshot: any): number {
  const draft = String(snapshot?.draft || ''), occ: any[] = Array.isArray(snapshot?.occurrences) ? snapshot.occurrences : [];
  const token = snapshot?.phase === 'claimed' && snapshot.claim && draft.indexOf(String(snapshot.claim.token)) === 0 ? String(snapshot.claim.token) : '';
  const fold = (text: string, list: any[], offset: number) => {
    const target = Math.max(0, Math.min(offset, text.length));
    let shrink = 0;
    for (const item of list) {
      if (target >= item.offset + item.length) { shrink += item.length - 1; continue; }
      if (target > item.offset) return item.offset - shrink + 1;
      break;
    }
    return target - shrink;
  };
  if (!token) return fold(draft, occ, draft.length);
  const rest = draft.slice(token.length);
  return 1 + fold(rest, occ.filter((i: any) => i.offset >= token.length).map((i: any) => ({ offset: i.offset - token.length, length: i.length })), rest.length);
}

function resolveComposer(ctx: any, sessionId: any): { actx: any; input: any; snapshot: any } | null {
  if (!sessionId) return null;
  const sessions = svc(ctx, 'sessions') || ctx?.sessions || null, conversation = svc(ctx, 'conversation') || null;
  if (!sessions || !conversation || typeof sessions.scope !== 'function') return null;
  let actx: any = null, input: any = null, snapshot: any = null;
  try { actx = sessions.scope(sessionId); } catch { actx = null; }
  if (!actx) return null;
  try { input = conversation.input.for(actx); } catch { input = null; }
  if (!input?.state || typeof input.state.getSnapshot !== 'function') return null;
  try { snapshot = input.state.getSnapshot(); } catch { return null; }
  return { actx, input, snapshot };
}

export function appendToComposer(ctx: any, sessionId: any, text: string): ComposerResult {
  const resolved = resolveComposer(ctx, sessionId);
  if (!resolved) return NO_SESSION;
  const { actx, input, snapshot } = resolved, draft = String(snapshot.draft || '');
  const appended = (draft.trim() === '' || /\s$/.test(draft) ? '' : ' ') + text;
  const hasChips = (Array.isArray(snapshot.occurrences) && snapshot.occurrences.length > 0) || snapshot.phase === 'claimed';
  if (!FROZEN_PHASES.includes(snapshot.phase) && hasChips) {
    try {
      const at = detectAppendOffset(snapshot);
      if (snapshot.draftRev !== undefined) {
        actx.emit('slash/input-insert-text', { text: appended, span: { draftRev: snapshot.draftRev, start: at, end: at } });
        if (input.state.getSnapshot().draftRev !== snapshot.draftRev) { focus(input); return { ok: true }; }
      }
    } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  }
  try {
    input.setDraft(draft + appended);
    if (String(input.state.getSnapshot().draft || '') !== draft + appended) return REFUSED;
    focus(input);
    return { ok: true };
  } catch { return REFUSED; }
}

export function insertPathReference(ctx: any, sessionId: any, info: any): ComposerResult {
  const resolved = resolveComposer(ctx, sessionId);
  if (!resolved) return NO_SESSION;
  const rel = String(info.rel || '');
  const ref = { source: 'piline', ref: String(info.abs || rel), label: String(info.label || rel.split('/').pop() || rel), appearance: info.kind === 'dir' ? 'folder' : 'file', clipboardText: rel };
  try { if (typeof resolved.input.addReferences === 'function' && resolved.input.addReferences([ref])) { focus(resolved.input); return { ok: true }; } } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  return appendToComposer(ctx, sessionId, rel);
}

export async function runTask(act: any, taskId: string, setToast: any = null, ctx: any = null, sessionId: any = null, task: any = null) {
  const label = task ? `${task.displayId || ''} ${task.title || ''}`.trim() : '';
  const instruction = tr('tasks.startInstruction', { id: taskId, label: label || taskId });
  if (ctx && sessionId) {
    const put = appendToComposer(ctx, sessionId, instruction);
    if (put.ok) { if (setToast) setToast({ text: tr('toast.taskStartFilled') }); return { ok: true, filled: true }; }
  }
  const r = await act('task.run', { taskId }, null);
  if (!r.ok && /Unknown action/i.test(r.error || '')) return act('task.start', { taskId }, tr('toast.taskStartedFallback'));
  if (r.ok && setToast) setToast({ text: tr('toast.taskStarted') });
  return r;
}
export const runTaskFromPanel = runTask;
