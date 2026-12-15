import React from 'react';
import { friendlyTime, absoluteTime } from '../../shared/time-format';
import { pluralText } from '../../shared/ui-format';
import { tr } from '../i18n';
import { Avatar } from '../components/Avatar';
import { StatusIcon } from '../components/Icons';
import { LEGACY_STATUS_LABEL, TASK_STATUS_LABEL, NODE_STATUS_LABEL, TASK_OUTCOME_LABEL, PAUSE_PHASE_LABEL, taskStatusOf, statusTone } from '../../shared/status';

const h = React.createElement;
/** LEGACY：Host 视图里旧 UI 状态名（todo/running/blocked/done/terminated/paused）的标签，只作显示兜底；判断状态一律用枚举值。 */
export const STATUS_LABEL: Record<string, string> = LEGACY_STATUS_LABEL;

/** 状态词：枚举值（任务 / 环节）优先，旧 UI 名走 LEGACY 兜底；三张表共用同一字典。 */
export const statusText = (s: any): string => {
  const k = s && ((TASK_STATUS_LABEL as Record<string, string>)[s] || (NODE_STATUS_LABEL as Record<string, string>)[s] || STATUS_LABEL[s]);
  return k ? tr(k) : (s || '');
};
export const taskStatusText = (s: any): string => (s && (TASK_STATUS_LABEL as Record<string, string>)[s]) ? tr((TASK_STATUS_LABEL as Record<string, string>)[s]) : tr('ws.taskDirsStatusUnknown');
/** v0.4.0 M1：环节显示状态（displayStatus 回退旧 status）+ 按词表取标签。 */
export const nodeDisplayStatus = (n: any): string => (n && (n.displayStatus || n.status)) || '';
export const nodeStatusText = (s: any): string => { const k = s && ((NODE_STATUS_LABEL as Record<string, string>)[s] || STATUS_LABEL[s]); return k ? tr(k) : (s || ''); };
/** v0.4.0 M2：状态旁的附加文字——暂停阶段（D10 收尾中）或已完成时的 outcome（成功/取消/中止）。 */
export const taskStatusExtra = (t: any): string => {
  if (!t) return '';
  if (t.status === 'paused' && t.pausePhase === 'draining') return tr(PAUSE_PHASE_LABEL.draining);
  if (taskStatusOf(t) === 'completed' && t.outcome) { const k = TASK_OUTCOME_LABEL[String(t.outcome)]; return k ? tr(k) : ''; }
  return '';
};

export const statusBadge = (s: any) => h('span', { className: 'pl-sbadge ' + statusTone(s) }, statusText(s));
export const statusCell = (s: any) => h('span', { className: 'pl-pstatus ' + (s || '') }, h(StatusIcon, { status: s, size: 16 }), statusText(s));

const PRIORITY_LABEL = ['pri.p0', 'pri.p1', 'pri.p2', 'pri.p3', 'pri.p4'];
const isPriority = (p: any) => p === 0 || p === 1 || p === 2 || p === 3 || p === 4;
export const priorityLabel = (p: any): string => isPriority(p) ? tr(PRIORITY_LABEL[p]) : '';
export const priorityBadge = (p: any): string | null => isPriority(p) ? `P${p}` : null;

const toMs = (v: any): number => (typeof v === 'number' ? v : v instanceof Date ? v.getTime() : v ? Date.parse(v) : NaN);
const TIME_KEYS: Record<string, string> = { just_now: 'time.just_now', minutes: 'time.minutes_ago', hours: 'time.hours_ago', yesterday: 'time.yesterday_at', days: 'time.days_ago', absolute: 'time.absolute' };
const PLURAL_KEYS: Record<string, [string, string]> = { minutes: ['time.minutes_ago_one', 'time.minutes_ago'], hours: ['time.hours_ago_one', 'time.hours_ago'], days: ['time.days_ago_one', 'time.days_ago'] };
const friendlyLabel = (f: any): string => PLURAL_KEYS[f.kind]
  ? pluralText(f.amount, tr(PLURAL_KEYS[f.kind][0]), tr(PLURAL_KEYS[f.kind][1]))
  : f.kind === 'yesterday' ? tr(TIME_KEYS.yesterday, { clock: f.clock }) : tr(TIME_KEYS[f.kind] || TIME_KEYS.absolute, { t: f.absolute });

export const timeLabel = (iso: any): string => { if (!iso) return ''; const ms = toMs(iso); return Number.isFinite(ms) ? friendlyLabel(friendlyTime(ms)) : ''; };
export const relativeTime = (iso: any) => timeLabel(iso);
export const timeTitle = (value: any) => { const ms = value ? new Date(value).getTime() : NaN; return Number.isFinite(ms) ? absoluteTime(ms) : ''; };
export const friendlyTimeText = (value: any): string => { const f = friendlyTime(toMs(value)); return tr(TIME_KEYS[f.kind], { n: f.amount ?? '', clock: f.clock || '', absolute: f.absolute }); };
export const friendlyTimeCell = (value: any) => h('span', { className: 'pl-time', title: friendlyTime(toMs(value)).absolute }, friendlyTimeText(value));
export const clockOf = (ms: any): string => { const d = new Date(Number(ms)); return isNaN(d.getTime()) ? '' : d.toTimeString().slice(0, 5); };
export const ageText = (updatedAt: any, now = Date.now()): string => { if (!updatedAt) return ''; const ts = toMs(updatedAt); return Number.isFinite(ts) ? friendlyLabel(friendlyTime(ts, now)) : ''; };

export const MACARON_COLORS = ['#FCA5A5', '#FDBA74', '#FDE68A', '#BEF264', '#86EFAC', '#5EEAD4', '#7DD3FC', '#93C5FD', '#A5B4FC', '#C4B5FD', '#F0ABFC', '#F9A8D4'];
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export function macaronFor(seed: any): string { let x = 0; for (const ch of String(seed || '?')) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return MACARON_COLORS[x % MACARON_COLORS.length]; }
export const avatarBg = (agent: any): string => { const c = String(agent?.avatarColor || '').toUpperCase(); return MACARON_COLORS.includes(c) ? c : macaronFor(agent?.avatarSeed || agent?.name || '?'); };
export const randomSeed = (): string => Array.from({ length: 8 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');

export function owner(agent: any, tier: any = null, avatarSize = 18) {
  return h('span', { className: 'pl-flex', style: { display: 'inline-flex', alignItems: 'center', gap: 5, maxWidth: '100%', overflow: 'hidden' } },
    h('span', { className: 'pl-owner-avatar' }, h(Avatar, { agent, size: avatarSize })),
    h('span', { className: 'pl-owner-name', style: { overflow: 'hidden', textOverflow: 'ellipsis', flex: '0 1 auto' } }, agent?.displayName || agent?.name || '—'),
    tier ? h('span', { className: 'pl-badge ' + String(tier).toLowerCase(), style: { flex: 'none' } }, tier) : null);
}

export function agentById(agents: any) {
  const m = new Map((Array.isArray(agents) ? agents : []).map(a => [a.id, a]));
  for (const a of m.values()) if (String(a.id).startsWith('shared:agent:') && a.sourceId) m.set(`clone:agent:${a.sourceId}`, a);
  return m;
}

export const isShared = (id: any): boolean => String(id || '').startsWith('shared:');
export const instantiateSummary = (result: any, trFn: (k: string, v?: any) => string = tr): string =>
  trFn('toast.instantiateDone', { agents: (result?.agents || []).length, skills: (result?.skills || []).length, skipped: (result?.skipped || []).length });
export const pressable = (onClick: any, extra: Record<string, any> = {}) => ({
  role: 'button', tabIndex: 0, onClick, onKeyDown: (e: any) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(e); } }, ...extra,
});
export const formatBytes = (size: any): string => {
  const n = Number(size) || 0;
  return n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
};

export const taskNormalNodes = (t: any) => (t?.nodes || []).filter((n: any) => n.nodeRole === 'normal');
export const taskHumanBlocked = (t: any) => (t?.nodes || []).filter((n: any) => n.status === 'blocked' && n.blockedReason === 'human');
export const taskAnyBlocked = (t: any) => (t?.nodes || []).some((n: any) => n.status === 'blocked');
export const taskCurrentNode = (t: any) => {
  const ns = taskNormalNodes(t);
  return ns.find((n: any) => n.status === 'running') || ns.find((n: any) => n.status === 'blocked') || ns.find((n: any) => n.status !== 'done' && n.status !== 'terminated' && n.isReady) || null;
};
export function taskSegments(t: any) {
  const ns = taskNormalNodes(t), count = (st: string) => ns.filter((n: any) => n.status === st).length;
  const done = count('done'), running = count('running'), blocked = count('blocked');
  return { total: ns.length, done, running, blocked, todo: Math.max(0, ns.length - done - running - blocked) };
}
export const taskRank = (t: any): number => { const st = taskStatusOf(t); return taskHumanBlocked(t).length ? 0 : taskAnyBlocked(t) ? 1 : st === 'running' ? 2 : st === 'not_started' ? 3 : 4; };
export const taskCountText = (n: number): string => pluralText(n, tr('tasks.groupCountOne'), tr('tasks.groupCount'));
export function groupAggregate(groupTasks: any[]): string {
  const count = (pred: (t: any) => boolean, key: string) => { const n = groupTasks.filter(pred).length; return n ? tr(key, { n }) : ''; };
  return [
    count(t => taskHumanBlocked(t).length > 0, 'tasks.aggPending'), count(t => !taskHumanBlocked(t).length && taskAnyBlocked(t), 'tasks.aggBlocked'),
    count(t => !taskAnyBlocked(t) && taskStatusOf(t) === 'running', 'tasks.aggRunning'), count(t => !taskAnyBlocked(t) && taskStatusOf(t) === 'not_started', 'tasks.aggTodo'),
  ].filter(Boolean).slice(0, 2).join(' · ');
}
export const taskMatches = (t: any, q: string): boolean => !q || [t.title, t.displayId, t.graphName].some(v => String(v || '').toLowerCase().includes(q));

export function wfGuardText(raw: any): string {
  if (!raw) return '';
  try { const v = JSON.parse(raw); if (v && typeof v === 'object') return String(v.condition || v.reason || v.when || v.text || ''); } catch {}
  return String(raw);
}
export const wfGuardJson = (text: any): string => String(text || '').trim() ? JSON.stringify({ condition: String(text).trim() }) : '';
export function wfMetaLine(graph: any, scope: string) {
  const n = scope === 'global' || graph.taskCount == null ? NaN : Number(graph.taskCount);
  return [Number.isFinite(n) ? pluralText(n, tr('plural.taskOne'), tr('plural.task')) : null, tr('common.updatedAge', { age: relativeTime(graph.updatedAt) || '—' })].filter(Boolean).join(' · ');
}
export const usageOf = (agentId: string, graphs: any[]) => (graphs || []).flatMap((g: any) => (g.nodes || []).filter((n: any) => n.agentId === agentId).map((n: any) => ({ graph: g.name, node: n.name })));
export const agentKeyOf = (name: any): string => String(name || '').trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || `agent-${Date.now().toString(36)}`;
/* v0.3.0 M2：Slug ID 前端派生——小写、非 [a-z0-9] 转 _、压缩连续 _、去首尾 _、截断 48。 */
export const slugifyName = (v: any): string => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48);
export const AGENT_SLUG_RE = /^[a-z0-9_]{1,48}$/;
/* v0.4 M3：会话稳定 key 的客户端派生（与 host design-repo.ts sessionKeyOf 同规则，改动必须两边同步）：
   剥 clone:agent: 前缀 → 小写去非 [a-z0-9] → 取前 8 位（空则 x）→ 's_' 前缀。 */
export const graphSessionKeyOf = (agentId: any): string => 's_' + (String(agentId || '').replace(/^clone:agent:/i, '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'x');
export const modelsOf = (a: any): string[] => [...new Set([...(Array.isArray(a?.models) ? a.models : []), ...(a?.model ? [a.model] : [])].map((x: any) => String(x ?? '').trim()).filter(Boolean))];
export const strListOf = (v: any): string[] => Array.isArray(v) ? [...new Set(v.map((x: any) => String(x ?? '').trim()).filter(Boolean))] : [];
export const srcTagOf = (a: any, scope: string): string => (scope === 'global' || isShared(a && a.id)) ? tr('workflows.srcGlobal') : tr('workflows.srcOwn');

export const normalizeModelName = (raw: any): string => { const s = String(raw || ''), i = s.lastIndexOf('|'); return (i >= 0 ? s.slice(i + 1).trim() : s.trim()) || String(raw || ''); };
export const catalogModelOptions = (catalog: any) => (catalog?.providers || []).flatMap((p: any) => (p.models || []).map((m: any) => ({
  value: `${p.id}/${m.id}`, label: normalizeModelName(m.name || m.id), sub: `${p.id}/${m.id}`, group: p.name || p.id, keywords: `${p.id} ${p.name || ''} ${m.id} ${m.name || ''}`,
})));
export const formatModelOption = (v: any): string => String(v || '').replace(':', '/');
export function modelDisplayLabel(v: any, catalogOrOptions?: any): string {
  const s = String(v || '');
  if (Array.isArray(catalogOrOptions)) { const o = catalogOrOptions.find((x: any) => x.value === s); if (o) return o.label; }
  const slash = s.indexOf('/'), colon = s.indexOf(':'), i = slash > 0 ? slash : colon;
  const provider = i > 0 ? s.slice(0, i) : '', id = i > 0 ? s.slice(i + 1) : s;
  for (const p of (catalogOrOptions?.providers || [])) {
    if (provider && p.id !== provider) continue;
    const m = (p.models || []).find((x: any) => x.id === id);
    if (m) { const label = normalizeModelName(m.name || m.id); return label.replace(/^[^\p{L}\p{N}]+/u, '') || label; }
  }
  return id;
}
