import React from 'react';
import { useState, useEffect, useRef } from 'react';
import { PL_THEME_MODES, loadThemeMode, saveThemeMode } from './prefs';
import { tr, useLang, langAttr } from '../i18n';

export { PL_THEME_MODES };
const h = React.createElement;

const systemPrefersDark = () => { try { return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches; } catch { return false; } };
const resolveThemeMode = (mode: string): 'light' | 'dark' => (mode === 'light' || mode === 'dark') ? mode : (systemPrefersDark() ? 'dark' : 'light');
const paintPluginRoots = () => { try { for (const el of Array.from(document.querySelectorAll('[data-pl-theme]'))) el.setAttribute('data-pl-theme', themeStore.resolved); } catch {} };
const notifyTheme = () => { for (const fn of Array.from(themeStore.listeners)) { try { fn(); } catch {} } };

/* 插件局部主题：只管插件自己，从不调用宿主主题写入接口。auto 由 JS 解析后落 light|dark，
   模块级 store 让首帧就带上已持久化的解析值，避免刷新时闪一下默认色。 */
export const themeStore: { mode: string; resolved: 'light' | 'dark'; listeners: Set<() => void> } = { mode: loadThemeMode(), resolved: 'light', listeners: new Set() };
themeStore.resolved = resolveThemeMode(themeStore.mode);

export const themeLabel = (mode: string): string => tr('theme.' + (PL_THEME_MODES.includes(mode) ? mode : 'auto'));

export function setPluginTheme(mode: string): string {
  themeStore.mode = PL_THEME_MODES.includes(mode) ? mode : 'auto';
  themeStore.resolved = resolveThemeMode(themeStore.mode);
  saveThemeMode(themeStore.mode);
  paintPluginRoots();
  notifyTheme();
  return themeStore.mode;
}
/** 单按钮三态循环：自动 → 亮色 → 暗色 → 自动。 */
export const cyclePluginTheme = (): string => setPluginTheme(PL_THEME_MODES[(PL_THEME_MODES.indexOf(themeStore.mode) + 1) % PL_THEME_MODES.length]);

export function usePluginTheme() {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((x: number) => x + 1);
    themeStore.listeners.add(fn);
    return () => { themeStore.listeners.delete(fn); };
  }, []);
  return themeStore;
}

/** 启动时对齐已存模式并跟随系统主题（仅 auto 时）；返回停止函数。 */
export function syncHostTheme(): () => void {
  themeStore.mode = loadThemeMode();
  themeStore.resolved = resolveThemeMode(themeStore.mode);
  paintPluginRoots();
  notifyTheme();
  const onSystemTheme = () => {
    if (themeStore.mode !== 'auto') return;
    const next = resolveThemeMode('auto');
    if (next === themeStore.resolved) return;
    themeStore.resolved = next;
    paintPluginRoots();
    notifyTheme();
  };
  let mql: MediaQueryList | null = null;
  try {
    if (typeof matchMedia === 'function') {
      mql = matchMedia('(prefers-color-scheme: dark)');
      mql?.addEventListener?.('change', onSystemTheme);
    }
  } catch { mql = null; }
  try { (window as any).__pilineTheme = themeStore; } catch {}
  return () => { try { mql?.removeEventListener?.('change', onSystemTheme); } catch {} };
}

/** 插件自有根：带主题与语言属性；窄宽只看容器实测宽度（<620 记 narrow），与是否在侧栏无关。 */
export function PlRoot({ className, domRef, children }: { className?: string; domRef?: any; children?: any }) {
  const theme = usePluginTheme();
  useLang();
  const localRef = useRef<HTMLDivElement | null>(null);
  const hostRef = domRef || localRef;
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el: any = hostRef.current;
    if (!el) return;
    const apply = () => setNarrow(el.clientWidth < 620);
    apply();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', apply);
      return () => window.removeEventListener('resize', apply);
    }
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return h('div', { ref: hostRef, className: (className || 'pl-root') + (narrow ? ' narrow' : ''), 'data-pl-theme': theme.resolved, lang: langAttr() }, children);
}
