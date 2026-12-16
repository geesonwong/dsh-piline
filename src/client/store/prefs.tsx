// localStorage 偏好：安全读写 + 各域键名与取值归一。
import type { UiRow } from '../lib/types';
export const PL_LANG_KEY = 'piline.lang';

export const PL_LANGS = ['zh', 'en'];
const PL_THEME_KEY = 'piline.theme';

export const PL_THEME_MODES = ['auto', 'light', 'dark'];
const PL_TREE_UI_KEY = 'piline.agentTree.ui.v1';
const PL_WT_PREFS_PREFIX = 'piline.wt.';
const PL_DRAWER_W_KEY = 'piline.drawerWidth';
const PL_DRAWER_TAB_KEY = 'piline.drawerTab';
const PL_WS_SORT_KEY = 'piline.wsSort';

export const PL_DRAWER_W = { min: 560, max: 960, def: 720 };

const readRaw = (key: string): string => { try { return String(localStorage.getItem(key) || ''); } catch { return ''; } };
const writeRaw = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch (e: unknown) { console.warn('[piline] prefs best-effort step failed:', (e as UiRow)?.message || e); } };
const pick = <T extends string>(raw: string, allowed: readonly T[], fallback: T): T => (allowed.includes(raw as T) ? (raw as T) : fallback);
const loadJson = <T = any>(key: string, fallback: T = {} as T): T => {
  try { const raw = readRaw(key); if (!raw) return fallback; const v = JSON.parse(raw); return v && typeof v === 'object' ? v : fallback; } catch { return fallback; }
};
const saveJson = (key: string, value: any): void => writeRaw(key, JSON.stringify(value));

export function loadLang(): string { try { const v = readRaw(PL_LANG_KEY); return PL_LANGS.includes(v) ? v : 'zh'; } catch { return 'zh'; } }

export const saveLang = (lang: string): void => writeRaw(PL_LANG_KEY, pick(lang, PL_LANGS, 'zh'));

export const loadThemeMode = (): string => pick(readRaw(PL_THEME_KEY), PL_THEME_MODES, 'auto');

export const saveThemeMode = (mode: string): void => writeRaw(PL_THEME_KEY, pick(mode, PL_THEME_MODES, 'auto'));

export const loadTreeUi = (): Record<string, any> => { const v = loadJson<any>(PL_TREE_UI_KEY, null); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };

export const saveTreeUi = (patch: Record<string, any>): void => saveJson(PL_TREE_UI_KEY, { ...loadTreeUi(), ...patch });

const DRAWER_TABS = ['b', 'c', 'd'] as const;

export const loadDrawerWidth = (): number => { const v = Number(readRaw(PL_DRAWER_W_KEY)); return Number.isFinite(v) && v > 0 ? Math.min(PL_DRAWER_W.max, Math.max(PL_DRAWER_W.min, v)) : PL_DRAWER_W.def; };

export const loadDrawerTab = (): string => pick(readRaw(PL_DRAWER_TAB_KEY), DRAWER_TABS, 'b');

export const saveDrawerWidth = (width: number): void => writeRaw(PL_DRAWER_W_KEY, String(Math.min(PL_DRAWER_W.max, Math.max(PL_DRAWER_W.min, Math.round(Number(width) || PL_DRAWER_W.def)))));

export const saveDrawerTab = (tab: string): void => { if ((DRAWER_TABS as readonly string[]).includes(tab)) writeRaw(PL_DRAWER_TAB_KEY, tab); };

const WS_SORTS = ['name', 'size', 'time'] as const;

export const loadWsSort = (): 'name' | 'size' | 'time' => pick(readRaw(PL_WS_SORT_KEY), WS_SORTS, 'name');

export const saveWsSort = (v: string): void => writeRaw(PL_WS_SORT_KEY, pick(v, WS_SORTS, 'name'));
const wtKey = (k: string) => { const s = String(k || 'default'); return s.startsWith(PL_WT_PREFS_PREFIX) ? s : PL_WT_PREFS_PREFIX + s; };

export const loadWtPrefs = (k: string): Record<string, any> => loadJson<Record<string, any>>(wtKey(k), {});

export const saveWtPrefs = (k: string, value: Record<string, any>): void => saveJson(wtKey(k), value);
