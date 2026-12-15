import React, { useState, useEffect } from 'react';
import I18N_DICT from '../../../docs/i18n-dictionary-v1.json';
import { PL_LANG_KEY, PL_LANGS, loadLang, saveLang } from '../store/prefs';
import { LangIcon } from '../components/icon-base';

export { I18N_DICT, PL_LANG_KEY, PL_LANGS };
type Dict = { zh: Record<string, string>; en: Record<string, string> };
const DICT = I18N_DICT as unknown as Dict;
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
export const EVENT_LABEL: Record<string, string> = {
  'node.complete': 'gate.approve', 'node.rework': 'gate.reworked', 'task.rework': 'gate.reworked', 'task.terminate': 'gate.abort', 'task.terminated': 'gate.abort',
};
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
const warn = (what: string, detail: string) => {
  if (!WARN_ENABLED || warned.has(what + ':' + detail)) return;
  warned.add(what + ':' + detail);
  try { console.warn('[piline:i18n] ' + what, detail); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
};

const langStore = { lang: loadLang(), listeners: new Set<() => void>() };

export function tr(keyOrZh: any, vars?: Record<string, any>): string {
  const src = typeof keyOrZh === 'string' ? keyOrZh : String(keyOrZh ?? '');
  const key = Object.prototype.hasOwnProperty.call(DICT.zh, src) ? src : ZH_TO_KEY[src];
  let tpl: string;
  if (key) tpl = (langStore.lang === 'en' ? DICT.en : DICT.zh)[key] || DICT.zh[key] || key;
  else { warn('missing key', src); tpl = src; }
  if (!vars) return tpl;
  return String(tpl).replace(/\{([a-zA-Z]+)\}/g, (m, name: string) => {
    if (Object.prototype.hasOwnProperty.call(vars, name)) return String(vars[name]);
    warn('missing placeholder', name + ' @ ' + (key || src));
    return m;
  });
}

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

export const eventCodeLabel = (code: any): { known: boolean; label: string } => {
  const key = EVENT_LABEL_KEYS[String(code || '')];
  return key ? { known: true, label: tr(key) } : { known: false, label: String(code || '') };
};

export function formatLocaleDateTime(ms: any): string {
  if (ms == null || ms === '') return '';
  const d = ms instanceof Date ? ms : new Date(ms);
  if (isNaN(d.getTime())) return '';
  try { return d.toLocaleString(langStore.lang === 'en' ? 'en-US' : 'zh-CN'); } catch { return d.toLocaleString(); }
}

export const langAttr = (): string => (langStore.lang === 'en' ? 'en' : 'zh-CN');
export function setLang(next: string): string {
  const v = PL_LANGS.includes(next) ? next : 'zh';
  if (v !== langStore.lang) { langStore.lang = v; saveLang(v); }
  try { for (const el of Array.from(document.querySelectorAll('.pl-root, .pl-overlay-host'))) el.setAttribute('lang', langAttr()); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  for (const fn of Array.from(langStore.listeners)) { try { fn(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }
  return v;
}
export function useLang(): string {
  const [, force] = useState(0);
  useEffect(() => { const fn = () => force((x: number) => x + 1); langStore.listeners.add(fn); return () => { langStore.listeners.delete(fn); }; }, []);
  return langStore.lang;
}

const h = React.createElement;
export function LangButton(): React.ReactElement {
  const lang = useLang();
  const seg = (part: string, on: boolean) => h('span', { className: 'seg ' + part + (on ? ' on' : ''), 'aria-hidden': true }, part === 'zh' ? (LANG_BUTTON_PARTS[0] || '') : (LANG_BUTTON_PARTS[1] || ''));
  return h('button', { type: 'button', className: 'pl-lang-btn', 'data-lang': lang, title: tr('lang.switchAria'), 'aria-label': tr('lang.switchAria'), onClick: () => setLang(langStore.lang === 'zh' ? 'en' : 'zh') },
    h(LangIcon), seg('zh', lang === 'zh'), h('span', { className: 'sep', 'aria-hidden': true }, '/'), seg('en', lang === 'en'));
}
