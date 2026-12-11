// localStorage 偏好：统一的安全读写 + 各域的命名键与取值归一。读失败一律回默认值，写失败静默。
export const PL_LANG_KEY = 'piline.lang';
export const PL_LANGS = ['zh', 'en'];
export const PL_THEME_KEY = 'piline.theme';
export const PL_THEME_MODES = ['auto', 'light', 'dark'];
const PL_TREE_UI_KEY = 'piline.agentTree.ui.v1';
const PL_WT_PREFS_PREFIX = 'piline.wt.';
const PL_DRAWER_W_KEY = 'piline.drawerWidth';
const PL_DRAWER_TAB_KEY = 'piline.drawerTab';
const PL_WS_SORT_KEY = 'piline.wsSort';
export const PL_DRAWER_W = { min: 560, max: 960, def: 720 };

const readRaw = (key: string): string => { try { return String(localStorage.getItem(key) || ''); } catch { return ''; } };
const writeRaw = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch {} };
/** 从允许集合里取值，非法/缺失回 fallback。 */
const pick = <T extends string>(raw: string, allowed: readonly T[], fallback: T): T => (allowed.includes(raw as T) ? (raw as T) : fallback);

export function loadPrefs<T = any>(key: string, fallback: T = {} as T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const val = JSON.parse(raw);
    return val && typeof val === 'object' ? val : fallback;
  } catch { return fallback; }
}
export const savePrefs = (key: string, value: any): void => writeRaw(key, JSON.stringify(value));

export function loadLang(): string {
  try { const v = readRaw(PL_LANG_KEY); return PL_LANGS.includes(v) ? v : 'zh'; } catch { return 'zh'; }
}
export const saveLang = (lang: string): void => writeRaw(PL_LANG_KEY, pick(lang, PL_LANGS, 'zh'));
export const loadThemeMode = (): string => pick(readRaw(PL_THEME_KEY), PL_THEME_MODES, 'auto');
export const saveThemeMode = (mode: string): void => writeRaw(PL_THEME_KEY, pick(mode, PL_THEME_MODES, 'auto'));

export function loadTreeUi(): Record<string, any> {
  const v = loadPrefs<any>(PL_TREE_UI_KEY, null);
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}
export const saveTreeUi = (patch: Record<string, any>): void => savePrefs(PL_TREE_UI_KEY, { ...loadTreeUi(), ...patch });

const DRAWER_TABS = ['b', 'c', 'd'] as const;
export const loadDrawerWidth = (): number => {
  const v = Number(readRaw(PL_DRAWER_W_KEY));
  return Number.isFinite(v) && v > 0 ? Math.min(PL_DRAWER_W.max, Math.max(PL_DRAWER_W.min, v)) : PL_DRAWER_W.def;
};
export const loadDrawerTab = (): string => pick(readRaw(PL_DRAWER_TAB_KEY), DRAWER_TABS, 'b');
export const saveDrawerWidth = (width: number): void => writeRaw(PL_DRAWER_W_KEY, String(Math.min(PL_DRAWER_W.max, Math.max(PL_DRAWER_W.min, Math.round(Number(width) || PL_DRAWER_W.def)))));
export const saveDrawerTab = (tab: string): void => { if ((DRAWER_TABS as readonly string[]).includes(tab)) writeRaw(PL_DRAWER_TAB_KEY, tab); };

const WS_SORTS = ['name', 'size', 'time'] as const;
export const loadWsSort = (): 'name' | 'size' | 'time' => pick(readRaw(PL_WS_SORT_KEY), WS_SORTS, 'name');
export const saveWsSort = (v: string): void => writeRaw(PL_WS_SORT_KEY, pick(v, WS_SORTS, 'name'));

const wtKey = (keyOrWsId: string) => { const k = String(keyOrWsId || 'default'); return k.startsWith(PL_WT_PREFS_PREFIX) ? k : PL_WT_PREFS_PREFIX + k; };
export const loadWtPrefs = (keyOrWsId: string): Record<string, any> => loadPrefs<Record<string, any>>(wtKey(keyOrWsId), {});
export const saveWtPrefs = (keyOrWsId: string, value: Record<string, any>): void => savePrefs(wtKey(keyOrWsId), value);
