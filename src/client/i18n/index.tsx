import React, { useState, useEffect } from 'react';
import I18N_DICT from '../../../docs/i18n-dictionary-v1.json';
import { PL_LANG_KEY, PL_LANGS, loadLang, saveLang } from '../store/prefs';
import { LangIcon } from '../components/Icons';

export { I18N_DICT, PL_LANG_KEY, PL_LANGS };
export const HUMAN_ROLE_ZH = '真人';

type Dict = { zh: Record<string, string>; en: Record<string, string> };
const DICT = I18N_DICT as unknown as Dict;
/* 中文源串 → key：只为「同一中文、同一英文」的键建反查。 */
const ZH_TO_KEY: Record<string, string> = {};
for (const [k, v] of Object.entries(DICT.zh)) if (!ZH_TO_KEY[v]) ZH_TO_KEY[v] = k;

export const LANG_BUTTON_PARTS = String(DICT.zh['lang.button'] || '').split(' / ');
const EVENT_LABEL_KEYS: Record<string, string> = {
  'node.ready': 'events.nodeReady', 'node.complete': 'events.nodeComplete', 'node.block': 'events.nodeBlock', 'node.blocked': 'events.nodeBlocked',
  'node.claim': 'events.nodeClaim', 'node.progress': 'events.nodeProgress', 'node.reject': 'events.nodeReject', 'node.rework': 'events.nodeRework',
  'task.create': 'events.taskCreate', 'task.start': 'events.taskStart', 'task.complete': 'events.taskComplete', 'task.terminate': 'events.taskTerminate',
  'task.terminated': 'events.taskTerminated', 'task.update': 'events.taskUpdate', 'task.pause': 'events.taskPause', 'task.resume': 'events.taskResume',
  'task.resumed': 'events.taskResumed', 'task.rework': 'events.taskRework', 'task.archive': 'events.taskArchive',
};
/** 决策记录里的事件 → 闸门动作文案。 */
export const EVENT_LABEL: Record<string, string> = {
  'node.complete': 'gate.approve', 'node.rework': 'gate.reworked', 'task.rework': 'gate.reworked', 'task.terminate': 'gate.abort', 'task.terminated': 'gate.abort',
};
/** Host 错误码 → 字典键（spec §3.3）；未命中保留 Host 原文。 */
const ERROR_CODE_KEY: Record<string, string> = {
  'graph/name': 'validation.requiredField', 'agent/name': 'validation.requiredField',
  'graph/not-found': 'error.notFound', 'version/not-found': 'error.notFound', 'task/not-found': 'error.notFound',
  'node/not-found': 'error.notFound', 'agent/not-found': 'error.notFound',
  'version/published': 'error.versionPublished', 'graph/unpublished': 'error.notPublished',
  'graph/edge': 'error.graphInvalid', 'import/edge': 'error.graphInvalid', 'import/endpoints': 'error.graphInvalid',
  'import/key': 'error.graphInvalid', 'import/nodes': 'error.graphInvalid', 'import/format': 'error.graphInvalid',
  'graph/assignment': 'error.assignment', 'actor/role': 'error.assignment',
  'task/closed': 'error.stateConflict', 'plugin/closed': 'error.stateConflict', 'node/done': 'error.stateConflict', 'node/human-gate': 'error.stateConflict',
  'task/invalid': 'error.actionUnsupported', 'action/missing': 'error.actionUnsupported', 'action/unknown': 'error.actionUnsupported',
  'workspace/session': 'error.session', 'bind/unknown-child': 'error.session',
};
const PROC = (globalThis as any).process;
const WARN_ENABLED = !PROC?.env || PROC.env.NODE_ENV !== 'production';
const warned = new Set<string>();
function warn(what: string, detail: string) {
  if (!WARN_ENABLED || warned.has(what + ':' + detail)) return;
  warned.add(what + ':' + detail);
  try { console.warn('[piline:i18n] ' + what, detail); } catch {}
}

export const langStore = { lang: loadLang(), listeners: new Set<() => void>() };

/** 翻译：接受 key 或中文源串；{name} 占位按 vars 替换，缺失只在非生产环境告警一次。 */
export function tr(keyOrZh: any, vars?: Record<string, any>): string {
  const src = typeof keyOrZh === 'string' ? keyOrZh : String(keyOrZh ?? '');
  const key = Object.prototype.hasOwnProperty.call(DICT.zh, src) ? src : ZH_TO_KEY[src];
  let template: string;
  if (key) template = (langStore.lang === 'en' ? DICT.en : DICT.zh)[key] || DICT.zh[key] || key;
  else { warn('missing key', src); template = src; }
  if (!vars) return template;
  return String(template).replace(/\{([a-zA-Z]+)\}/g, (m, name: string) => {
    if (Object.prototype.hasOwnProperty.call(vars, name)) return String(vars[name]);
    warn('missing placeholder', name + ' @ ' + (key || src));
    return m;
  });
}

/** Host 错误 → 本地化文案；兼容 (msg, code) 两参与 (errorObj) 单参两种调用形态。 */
export function errText(error: any, code?: any): string {
  const isObj = error !== null && typeof error === 'object';
  const msg = isObj ? (error.message ?? error.error ?? '') : error;
  const resolvedCode = code ?? (isObj ? error.code : undefined);
  const key = resolvedCode ? ERROR_CODE_KEY[String(resolvedCode)] : '';
  const text = msg == null ? '' : String(msg);
  if (!key) return text;
  if (key === 'validation.requiredField') return tr(key, { field: String(resolvedCode) === 'graph/name' ? tr('workflows.nameField') : tr('agents.nameField') });
  if (key === 'error.graphInvalid' || key === 'error.assignment') return tr(key, { message: text });
  return tr(key);
}

/** 事件码 → 文案；未知码保留原文并标记 known=false（调用方降级为等宽小字）。 */
export const eventCodeLabel = (code: any): { known: boolean; label: string } => {
  const key = EVENT_LABEL_KEYS[String(code || '')];
  return key ? { known: true, label: tr(key) } : { known: false, label: String(code || '') };
};

export function formatLocaleDateTime(ms: any): string {
  if (ms == null || ms === '') return '';
  const d = ms instanceof Date ? ms : new Date(ms);
  if (isNaN(d.getTime())) return '';
  const locale = langStore.lang === 'en' ? 'en-US' : 'zh-CN';
  try { return d.toLocaleString(locale); } catch { return d.toLocaleString(); }
}

export const langAttr = (): string => (langStore.lang === 'en' ? 'en' : 'zh-CN');
function paintPluginLangRoots() {
  try { for (const el of Array.from(document.querySelectorAll('.pl-root, .pl-overlay-host'))) el.setAttribute('lang', langAttr()); } catch {}
}
export function setLang(next: string): string {
  const v = PL_LANGS.includes(next) ? next : 'zh';
  if (v !== langStore.lang) { langStore.lang = v; saveLang(v); }
  paintPluginLangRoots();
  for (const fn of Array.from(langStore.listeners)) { try { fn(); } catch {} }
  return v;
}
export const toggleLang = (): string => setLang(langStore.lang === 'zh' ? 'en' : 'zh');
/** 订阅语言 store：切换后所有已挂载面板/浮层立即重渲染。 */
export function useLang(): string {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((x: number) => x + 1);
    langStore.listeners.add(fn);
    return () => { langStore.listeners.delete(fn); };
  }, []);
  return langStore.lang;
}

const h = React.createElement;
export function LangButton(): React.ReactElement {
  const lang = useLang();
  const seg = (part: string, on: boolean) => h('span', { className: 'seg ' + part + (on ? ' on' : ''), 'aria-hidden': true }, part === 'zh' ? (LANG_BUTTON_PARTS[0] || '') : (LANG_BUTTON_PARTS[1] || ''));
  return h('button', { type: 'button', className: 'pl-lang-btn', 'data-lang': lang, title: tr('lang.switchAria'), 'aria-label': tr('lang.switchAria'), onClick: () => toggleLang() },
    h(LangIcon), seg('zh', lang === 'zh'), h('span', { className: 'sep', 'aria-hidden': true }, '/'), seg('en', lang === 'en'));
}
