import React from 'react';
import { usePluginTheme } from '../store/theme';
import { useLang, langAttr } from '../i18n';
import { useStoreSync, useResize } from '../store/piline-store';

const h = React.createElement; type Rect = { left: number; top: number; width: number; height: number };

let overlayLive = false, overlayKeySeq = 0; const overlayStore = { items: new Map<string, any>(), listeners: new Set<() => void>() };

export const setOverlayLive = (live: boolean): void => { overlayLive = Boolean(live); };

export const nextOverlayKey = (): string => 'pl-overlay-' + (++overlayKeySeq);
function setOverlay(key: string, node: any): void {
  if (node) overlayStore.items.set(key, node); else overlayStore.items.delete(key);
  for (const fn of Array.from(overlayStore.listeners)) { try { fn(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }
}
function useOverlay(): any[] {
  useStoreSync(overlayStore); return Array.from(overlayStore.items.values());
}

export function OverlayMount() {
  const items = useOverlay(), theme = usePluginTheme(); useLang();
  return items.length ? h('div', { className: 'pl-overlay-host', 'data-pl-theme': theme.resolved, lang: langAttr() }, items) : null;
}

export const viewportRectOf = (): Rect => ({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight });
const viewport = viewportRectOf;
const rectOf = (el: any, selector: string): Rect | null => {
  const r = el?.closest?.(selector)?.getBoundingClientRect();
  return r && r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null; };
const scopeRect = (el: any, selector: string): Rect | null => (el?.closest?.('.pl-wf-editor.fs') ? viewport() : rectOf(el, selector));

/* OverlaySlot 渲染的 .pl-ov-scope 已不在 .pl-root 的 DOM 子树里；量作用域时必须认它。
   Modal 自身带 .pl-modal-scope 不列进来（closest 会命中自己，量到的 0×0 又回退 viewport）。 */
export const scopeRectOf = (el: any): Rect | null => scopeRect(el, '.pl-root, .pl-ov-scope');

export const promptScopeRect = (el: any): Rect | null => scopeRect(el, '.pl-root, .pl-ov-scope, .pl-modal-scope');
const overlayScopeVars = (anchorRef: any): Record<string, string> | null => {
  const r = rectOf(anchorRef?.current, '.pl-root');
  return r ? { '--pl-ov-l': r.left + 'px', '--pl-ov-t': r.top + 'px', '--pl-ov-w': r.width + 'px', '--pl-ov-h': r.height + 'px' } : null;
};

function hasVisibleChild(node: any): boolean {
  if (node == null || typeof node === 'boolean') return false; if (Array.isArray(node)) return node.some(hasVisibleChild);
  if (typeof node === 'object' && node.type === React.Fragment) return hasVisibleChild(node.props?.children); return true;
}

export function OverlaySlot({ id, children }: { id: string; children?: any }) {
  const anchorRef = React.useRef<HTMLSpanElement | null>(null), [scope, bump] = React.useState(0);
  const active = hasVisibleChild(children);
  useResize(anchorRef, () => bump((x: number) => x + 1), [], el => [el, el.closest?.('.pl-root')]);
  const sentinel = h('span', { ref: anchorRef, 'aria-hidden': true, style: { display: 'none' } });
  React.useEffect(() => {
    if (!overlayLive) return;
    /* 隐藏会话的旧面板仍挂载但为 0×0：此时不能退回 100vw×100vh 的全局层；
       用 display:none 保留子组件状态，等面板重新可见时再由 useResize 恢复。 */
    const vars = overlayScopeVars(anchorRef);
    const scoped = active ? h('div', { className: 'pl-ov-scope', style: (vars ?? { display: 'none' }) as any }, children) : null;
    setOverlay(id, scoped); }, [id, children, scope]);
  React.useEffect(() => () => { if (overlayLive) setOverlay(id, null); }, [id]); if (overlayLive) return sentinel;
  const vars = overlayScopeVars(anchorRef);
  return active ? h('div', { className: 'pl-ov-scope', style: (vars ?? { display: 'none' }) as any }, sentinel, children) : null;
}
