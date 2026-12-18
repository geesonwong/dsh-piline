import { TAB_KIND } from './autoOpen';
import { tr } from '../i18n';
import type { SetToast, UiRow } from '../lib/types';

const svc = (ctx: UiRow, name: string) => (ctx && typeof ctx.get === 'function' ? ctx.get(name) : null) || ctx?.[name] || null;
const dshFileUri = (absPath: string): string =>
  'dsh-resource://file/absolute/' + String(absPath || '').split('/').filter(Boolean).map(encodeURIComponent).join('/');

export const openWorkspaceResource = (ctx: UiRow, absPath: string): boolean => {
  try {
    const sidebar = svc(ctx, 'sidebarRight'); if (!absPath || typeof sidebar?.openResource !== 'function') return false;
    sidebar.openResource(dshFileUri(absPath)); return true;
  } catch { return false; }
};

export const openAgentSession = (ctx: UiRow, sessionId?: string | null): boolean => {
  try {
    const uiWs = svc(ctx, 'uiWorkspace'); if (!sessionId || typeof uiWs?.openSession !== 'function') return false;
    uiWs.openSession(sessionId);
    try {
      const sidebar = svc(ctx, 'sidebarRight'); if (typeof sidebar?.openTabIn === 'function') sidebar.openTabIn(sessionId, TAB_KIND);
    } catch { /* 侧栏切换失败不影响会话跳转 */ }
    return true;
  } catch { return false; }
};

/** 打开 Agent 会话并统一失败提示（任务列表负责人列 / 环节卡片共用）：
 *  无会话 id → 提示「无可用会话」（默认 tasks.ownerNoSession）；
 *  宿主桥缺失或 openAgentSession 返回 false → 提示打开失败（默认 tasks.file.openFailed，warn）；
 *  成功打开返回 true。文案可由调用方注入（NodeTrack 传 tasks.track.noSession）。 */
export function openAgentSessionWithToast(
  ctx: UiRow | null | undefined,
  sessionId?: string | null,
  setToast?: SetToast | null,
  messages: { noSession?: string; failed?: string } = {},
): boolean {
  const sid = typeof sessionId === 'string' ? sessionId.trim() : '';
  if (!sid) { setToast?.({ text: messages.noSession ?? tr('tasks.ownerNoSession') }); return false; }
  if (!ctx || !openAgentSession(ctx, sid)) { setToast?.({ text: messages.failed ?? tr('tasks.file.openFailed'), kind: 'warn' }); return false; }
  return true;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  const value = String(text ?? ''); if (!value) return false;
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(value); return true; } } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = value; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;opacity:0';
    document.body.appendChild(ta); ta.select(); const copied = document.execCommand('copy');
    document.body.removeChild(ta); return Boolean(copied);
  } catch { return false; }
}

/* ===== Composer & 任务启动（原 composer.tsx） ===== */
const FROZEN_PHASES = ['adjudicating', 'submitting', 'sending'];
type ComposerResult = { ok: true } | { ok: false; reason: 'no-session' | 'refused' };
const NO_SESSION: ComposerResult = { ok: false, reason: 'no-session' };
const REFUSED: ComposerResult = { ok: false, reason: 'refused' };
const ctxSvc = (ctx: UiRow, name: string) => { try { return ctx && typeof ctx.get === 'function' ? ctx.get(name) : null; } catch { return null; } };
const focus = (input: UiRow) => { try { input.focus(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };

function detectAppendOffset(snapshot: UiRow): number {
  const draft = String(snapshot?.draft || ''), occ: UiRow[] = Array.isArray(snapshot?.occurrences) ? snapshot.occurrences : [];
  const token = snapshot?.phase === 'claimed' && snapshot.claim && draft.indexOf(String(snapshot.claim.token)) === 0 ? String(snapshot.claim.token) : '';
  const fold = (text: string, list: UiRow[], offset: number) => {
    const target = Math.max(0, Math.min(offset, text.length)); let shrink = 0;
    for (const item of list) {
      if (target >= item.offset + item.length) { shrink += item.length - 1; continue; }
      if (target > item.offset) return item.offset - shrink + 1; break;
    }
    return target - shrink; };
  if (!token) return fold(draft, occ, draft.length); const rest = draft.slice(token.length);
  return 1 + fold(rest, occ.filter((i: UiRow) => i.offset >= token.length).map((i: UiRow) => ({ offset: i.offset - token.length, length: i.length })), rest.length);
}

function resolveComposer(ctx: UiRow, sessionId: UiRow): { actx: UiRow; input: UiRow; snapshot: UiRow } | null {
  if (!sessionId) return null;
  const sessions = ctxSvc(ctx, 'sessions') || ctx?.sessions || null, conversation = ctxSvc(ctx, 'conversation') || null;
  if (!sessions || !conversation || typeof sessions.scope !== 'function') return null;
  let actx: any = null, input: any = null, snapshot: any = null;
  try { actx = sessions.scope(sessionId); } catch { actx = null; }
  if (!actx) return null;
  try { input = conversation.input.for(actx); } catch { input = null; }
  if (!input?.state || typeof input.state.getSnapshot !== 'function') return null;
  try { snapshot = input.state.getSnapshot(); } catch { return null; }
  return { actx, input, snapshot };
}

export function appendToComposer(ctx: UiRow, sessionId: UiRow, text: string): ComposerResult {
  const resolved = resolveComposer(ctx, sessionId); if (!resolved) return NO_SESSION;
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
    input.setDraft(draft + appended); if (String(input.state.getSnapshot().draft || '') !== draft + appended) return REFUSED;
    focus(input); return { ok: true };
  } catch { return REFUSED; }
}

export function insertPathReference(ctx: UiRow, sessionId: UiRow, info: UiRow): ComposerResult {
  const resolved = resolveComposer(ctx, sessionId); if (!resolved) return NO_SESSION;
  const rel = String(info.rel || '');
  const ref = { source: 'piline', ref: String(info.abs || rel), label: String(info.label || rel.split('/').pop() || rel), appearance: info.kind === 'dir' ? 'folder' : 'file', clipboardText: rel };
  try { if (typeof resolved.input.addReferences === 'function' && resolved.input.addReferences([ref])) { focus(resolved.input); return { ok: true }; } } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  return appendToComposer(ctx, sessionId, rel);
}

export async function runTask(act: any, taskId: string, setToast: any = null, _ctx: any = null, _sessionId: any = null, _task: any = null) {
  /* 点「启动」即直达 Host：直接 task.run 建任务并派生 L1，不再把启动指令回填输入框。
     ctx/sessionId/task 仅为兼容既有调用签名保留；appendToComposer 仍供 insertPathReference 使用。 */
  const r = await act('task.run', { taskId }, null);
  if (!r.ok && /Unknown action/i.test(r.error || '')) return act('task.start', { taskId }, tr('toast.taskStartedFallback'));
  if (r.ok && setToast) setToast({ text: tr('toast.taskStarted') });
  return r;
}

export const runTaskFromPanel = runTask;
