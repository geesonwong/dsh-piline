import React, { useState, useEffect, useRef } from 'react';
import { PL_THEME_MODES, loadThemeMode, saveThemeMode } from './prefs';
import { useLang, langAttr } from '../i18n';

export { PL_THEME_MODES };
const h = React.createElement;
const systemPrefersDark = () => { try { return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches; } catch { return false; } };
const resolveThemeMode = (mode: string): 'light' | 'dark' => (mode === 'light' || mode === 'dark') ? mode : (systemPrefersDark() ? 'dark' : 'light');
const paintAndNotify = () => {
  try { for (const el of Array.from(document.querySelectorAll('[data-pl-theme]'))) el.setAttribute('data-pl-theme', themeStore.resolved); } catch (e: any) { console.warn('[piline] theme best-effort step failed:', e?.message || e); }
  for (const fn of Array.from(themeStore.listeners)) { try { fn(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }
};

const themeStore: { mode: string; resolved: 'light' | 'dark'; listeners: Set<() => void> } = { mode: loadThemeMode(), resolved: 'light', listeners: new Set() };
themeStore.resolved = resolveThemeMode(themeStore.mode);

export function setPluginTheme(mode: string): string {
  themeStore.mode = PL_THEME_MODES.includes(mode) ? mode : 'auto';
  themeStore.resolved = resolveThemeMode(themeStore.mode);
  saveThemeMode(themeStore.mode);
  paintAndNotify();
  return themeStore.mode;
}
export const cyclePluginTheme = (): string => setPluginTheme(PL_THEME_MODES[(PL_THEME_MODES.indexOf(themeStore.mode) + 1) % PL_THEME_MODES.length]);

export function usePluginTheme() {
  const [, force] = useState(0);
  useEffect(() => { const fn = () => force((x: number) => x + 1); themeStore.listeners.add(fn); return () => { themeStore.listeners.delete(fn); }; }, []);
  return themeStore;
}

export function syncHostTheme(): () => void {
  themeStore.mode = loadThemeMode(); themeStore.resolved = resolveThemeMode(themeStore.mode); paintAndNotify();
  const onSystemTheme = () => {
    if (themeStore.mode !== 'auto') return;
    const next = resolveThemeMode('auto');
    if (next !== themeStore.resolved) { themeStore.resolved = next; paintAndNotify(); }
  };
  let mql: MediaQueryList | null = null;
  try { if (typeof matchMedia === 'function') { mql = matchMedia('(prefers-color-scheme: dark)'); mql?.addEventListener?.('change', onSystemTheme); } } catch { mql = null; }
  try { (window as any).__pilineTheme = themeStore; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  return () => { try { mql?.removeEventListener?.('change', onSystemTheme); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };
}

export function PlRoot({ className, domRef, children }: { className?: string; domRef?: any; children?: any }) {
  const theme = usePluginTheme(); useLang();
  const localRef = useRef<HTMLDivElement | null>(null), hostRef = domRef || localRef;
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el: any = hostRef.current; if (!el) return;
    const apply = () => setNarrow(el.clientWidth < 620); apply();
    if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', apply); return () => window.removeEventListener('resize', apply); }
    const ro = new ResizeObserver(apply); ro.observe(el); return () => ro.disconnect();
  }, []);
  return h('div', { ref: hostRef, className: (className || 'pl-root') + (narrow ? ' narrow' : ''), 'data-pl-theme': theme.resolved, lang: langAttr() }, children);
}
