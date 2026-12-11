import React from 'react';
import { usePluginTheme } from '../store/theme';
import { useLang, langAttr } from '../i18n';

const h = React.createElement;
type Rect = { left: number; top: number; width: number; height: number };

/* 宿主 shell.overlay 发布订阅：面板与浮层宿主不共享 props，靠这个模块级 store 传递浮层内容。 */
let overlayLive = false, overlayKeySeq = 0;
export const overlayStore = { items: new Map<string, any>(), listeners: new Set<() => void>() };
export const setOverlayLive = (live: boolean): void => { overlayLive = Boolean(live); };
export const isOverlayLive = (): boolean => overlayLive;
export const nextOverlayKey = (): string => 'pl-overlay-' + (++overlayKeySeq);
export function setOverlay(key: string, node: any): void {
  if (node) overlayStore.items.set(key, node); else overlayStore.items.delete(key);
  for (const fn of Array.from(overlayStore.listeners)) { try { fn(); } catch {} }
}
export function useOverlay(): any[] {
  const [, force] = React.useState(0);
  React.useEffect(() => {
    const fn = () => force((x: number) => x + 1);
    overlayStore.listeners.add(fn);
    return () => { overlayStore.listeners.delete(fn); };
  }, []);
  return Array.from(overlayStore.items.values());
}

/** 浮层宿主（第二个自有根）：抽屉/模态/全屏编辑器都挂在这里，主题与语言属性由这一层继承。 */
export function OverlayMount() {
  const items = useOverlay();
  const theme = usePluginTheme();
  useLang();
  if (!items.length) return null;
  return h('div', { className: 'pl-overlay-host', 'data-pl-theme': theme.resolved, lang: langAttr() }, items);
}

const viewport = (): Rect => ({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight });
const rectOf = (el: any, selector: string): Rect | null => {
  const host = el && el.closest ? el.closest(selector) : null;
  const r = host ? host.getBoundingClientRect() : null;
  return r && r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
};
/** 全屏工作流编辑器取视口，否则取最近面板矩形，兜底整个视口。 */
const scopeRect = (el: any, selector: string): Rect => (el?.closest?.('.pl-wf-editor.fs') ? viewport() : rectOf(el, selector) ?? viewport());
export const scopeRectOf = (el: any): Rect => scopeRect(el, '.pl-root');
export const promptScopeRect = (el: any): Rect => scopeRect(el, '.pl-root, .pl-ov-scope, .pl-modal-scope');
/** 把所属 .pl-root 的矩形写进 --pl-ov-l/t/w/h，让遮罩与浮层被圈在面板内（对话区不受影响）。 */
export const overlayScopeVars = (anchorRef: any): Record<string, string> => {
  const r = rectOf(anchorRef?.current, '.pl-root');
  return r ? { '--pl-ov-l': r.left + 'px', '--pl-ov-t': r.top + 'px', '--pl-ov-w': r.width + 'px', '--pl-ov-h': r.height + 'px' } : {};
};

/** 面板侧出口：overlayLive 时发布到 shell.overlay（面板内只留隐藏哨兵定位）；否则回落原位渲染。 */
export function OverlaySlot({ id, children }: { id: string; children?: any }) {
  const anchorRef = React.useRef<HTMLSpanElement | null>(null);
  const [scope, bump] = React.useState(0);
  React.useEffect(() => {
    const onResize = () => bump((x: number) => x + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const sentinel = h('span', { ref: anchorRef, 'aria-hidden': true, style: { display: 'none' } });
  // scope 是 resize 计数器：进依赖数组，窗口尺寸变化后才会用新面板矩形重发浮层。
  React.useEffect(() => {
    if (!overlayLive) return;
    const scoped = children ? h('div', { className: 'pl-ov-scope', style: overlayScopeVars(anchorRef) as any }, children) : null;
    setOverlay(id, scoped);
  }, [id, children, scope]);
  React.useEffect(() => () => { if (overlayLive) setOverlay(id, null); }, [id]);
  if (overlayLive) return sentinel;
  return children ? h('div', { className: 'pl-ov-scope', style: overlayScopeVars(anchorRef) as any }, sentinel, children) : null;
}
