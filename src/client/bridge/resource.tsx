import { TAB_KIND } from './autoOpen';

const svc = (ctx: any, name: string) => (ctx && typeof ctx.get === 'function' ? ctx.get(name) : null) || ctx?.[name] || null;
const dshFileUri = (absPath: string): string =>
  'dsh-resource://file/absolute/' + String(absPath || '').split('/').filter(Boolean).map(encodeURIComponent).join('/');

export const openWorkspaceResource = (ctx: any, absPath: string): boolean => {
  try {
    const sidebar = svc(ctx, 'sidebarRight');
    if (!absPath || typeof sidebar?.openResource !== 'function') return false;
    sidebar.openResource(dshFileUri(absPath));
    return true;
  } catch { return false; }
};

export const openAgentSession = (ctx: any, sessionId?: string | null): boolean => {
  try {
    const uiWs = svc(ctx, 'uiWorkspace');
    if (!sessionId || typeof uiWs?.openSession !== 'function') return false;
    uiWs.openSession(sessionId);
    try {
      const sidebar = svc(ctx, 'sidebarRight');
      if (typeof sidebar?.openTabIn === 'function') sidebar.openTabIn(sessionId, TAB_KIND);
    } catch { /* 侧栏切换失败不影响会话跳转 */ }
    return true;
  } catch { return false; }
};

export async function copyToClipboard(text: string): Promise<boolean> {
  const value = String(text ?? '');
  if (!value) return false;
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(value); return true; } } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = value; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;opacity:0';
    document.body.appendChild(ta); ta.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(ta);
    return Boolean(copied);
  } catch { return false; }
}
