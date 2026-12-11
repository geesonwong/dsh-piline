/* 宿主资源桥：经 ctx.get 取宿主服务（Proxy 可能抛错，一律 try），失败返回 false 让调用方降级。 */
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
    return true;
  } catch { return false; }
};

/** 剪贴板：优先异步 Clipboard API，不可用或被拒时退回 execCommand 兜底。 */
export async function copyToClipboard(text: string): Promise<boolean> {
  const value = String(text ?? '');
  if (!value) return false;
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(value); return true; } } catch { /* 走兜底 */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = value;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(ta);
    return Boolean(copied);
  } catch { return false; }
}
