import { TAB_KIND } from './autoOpen';
import { tr } from '../i18n';
import { queryAction } from '../store/api';
import { linkKindOf, mapLocalUrl } from '../lib/text-utils';
import { loadLocalMapping } from '../store/prefs';
export { mapLocalUrl };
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

/* ===== Markdown 链接统一点击处理（T020）：所有 Markdown 区域里的 <a data-testid="pl-md-link"> 都走这里。
   网址 → 宿主用系统浏览器打开（打开前按「本机地址映射」换主机）；文件 → 工作区内走宿主编辑器，否则系统默认程序；打不开给提示；危险协议拦截。
   面板壳把自己的 ctx / 工作区路径 / setToast 登记到所在的 .pl-root（浮层里的卡片不在 .pl-root 内，退回最近一次登记）。 ===== */
export type LinkOpenDeps = { ctx?: UiRow | null; workspacePath?: string | null; setToast?: SetToast | null };
const linkHosts = new WeakMap<Element, LinkOpenDeps>();
let lastLinkDeps: LinkOpenDeps = {};
export const registerLinkHost = (root: Element | null, deps: LinkOpenDeps): void => { if (root) linkHosts.set(root, deps); lastLinkDeps = deps; };
const linkDepsFor = (el: Element): LinkOpenDeps => { const root = el.closest('.pl-root'); return (root && linkHosts.get(root)) || lastLinkDeps || {}; };

export async function openMarkdownLink(href: string, deps: LinkOpenDeps = {}): Promise<'opened' | 'blocked' | 'failed'> {
  const kind = linkKindOf(href), toast = (text: string, level: 'error' | 'warn' = 'error') => deps.setToast?.({ text, kind: level });
  if (!kind) { toast(tr('toast.linkBlocked'), 'warn'); return 'blocked'; }
  if (kind === 'url') {
    if (!/^https?:\/\//i.test(href)) { toast(tr('toast.linkBlocked'), 'warn'); return 'blocked'; }
    const r = await queryAction('global', 'link.open', { kind: 'url', url: mapLocalUrl(href, loadLocalMapping()) });
    if (!r.ok) { toast(tr('toast.linkOpenFailed', { target: href })); return 'failed'; }
    return 'opened';
  }
  let path = href; try { path = decodeURIComponent(href); } catch { /* 保留原样 */ }
  const r = await queryAction('global', 'link.open', { kind: 'file', path, workspacePath: deps.workspacePath || '' });
  if (!r.ok) { toast(r.code === 'link.open/blocked-type' ? tr('toast.linkTypeBlocked') : tr('toast.linkOpenFailed', { target: path })); return 'failed'; }
  if (r.data?.channel === 'dsh' && typeof r.data?.path === 'string') {
    if (openWorkspaceResource(deps.ctx || {}, r.data.path)) return 'opened';
    const fallback = await queryAction('global', 'link.open', { kind: 'file', path: r.data.path, forceSystem: true });
    if (!fallback.ok) { toast(fallback.code === 'link.open/blocked-type' ? tr('toast.linkTypeBlocked') : tr('toast.linkOpenFailed', { target: r.data.path })); return 'failed'; }
  }
  return 'opened';
}

/** 文档级捕获阶段的统一委托：装一次，返回卸载函数。 */
export function installMarkdownLinkHandler(): () => void {
  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.('a[data-testid="pl-md-link"]') as HTMLAnchorElement | null;
    if (!a) return;
    e.preventDefault(); e.stopPropagation();
    void openMarkdownLink(a.getAttribute('href') || '', linkDepsFor(a));
  };
  document.addEventListener('click', onClick, true);
  return () => document.removeEventListener('click', onClick, true);
}
