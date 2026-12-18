import React from 'react';
import { friendlyTime, absoluteTime, pluralText } from './text-utils';
import { tr } from '../i18n';
import { sessionKeyOf } from '../../shared/contracts';
import { Avatar } from '../components/Avatar';
import { StatusIcon } from '../components/Icons';
import { LEGACY_STATUS_LABEL, TASK_STATUS_LABEL, NODE_STATUS_LABEL, TASK_OUTCOME_LABEL, PAUSE_PHASE_LABEL, taskStatusOf, statusTone } from '../../shared/status';
import type { UiTask, UiRow } from './types';
import { MACARON_COLORS as TF_MACARON, avatarBg as tfAvatarBg, macaronFor as tfMacaronFor, randomSeed as tfRandomSeed, taskNormalNodes as tfTaskNormalNodes, taskSegments as tfTaskSegments, priorityColorKey } from './task-logic';

const h = React.createElement;
/** LEGACY：Host 视图里旧 UI 状态名（todo/running/blocked/done/terminated/paused）的标签，只作显示兜底；判断状态一律用枚举值。 */
export const STATUS_LABEL: Record<string, string> = LEGACY_STATUS_LABEL;

/** 状态词：枚举值（任务 / 环节）优先，旧 UI 名走 LEGACY 兜底；三张表共用同一字典。 */
export const statusText = (s: string | null | undefined): string => {
  const k = s && ((TASK_STATUS_LABEL as Record<string, string>)[s] || (NODE_STATUS_LABEL as Record<string, string>)[s] || STATUS_LABEL[s]);
  return k ? tr(k) : (s || '');
};

export const taskStatusText = (s: string | null | undefined): string => (s && (TASK_STATUS_LABEL as Record<string, string>)[s]) ? tr((TASK_STATUS_LABEL as Record<string, string>)[s]) : tr('ws.taskDirsStatusUnknown');
/** v0.4.0 M1：环节显示状态（displayStatus 回退旧 status）+ 按词表取标签。 */
export const nodeDisplayStatus = (n: { displayStatus?: string; status?: string } | null | undefined): string => (n && (n.displayStatus || n.status)) || '';

export const nodeStatusText = (s: string | null | undefined): string => { const k = s && ((NODE_STATUS_LABEL as Record<string, string>)[s] || STATUS_LABEL[s]); return k ? tr(k) : (s || ''); };
/** v0.4.0 M2：状态旁的附加文字——暂停阶段（D10 收尾中）或已完成时的 outcome（成功/取消/中止）。 */
export const taskStatusExtra = (t: UiRow | null | undefined): string => {
  if (!t) return '';
  if (t.status === 'paused' && t.pausePhase === 'draining') return tr(PAUSE_PHASE_LABEL.draining);
  if (taskStatusOf(t) === 'completed' && t.outcome) { const k = TASK_OUTCOME_LABEL[String(t.outcome)]; return k ? tr(k) : ''; }
  return '';
};

export const statusBadge = (s: string | null | undefined) => h('span', { className: 'pl-sbadge ' + statusTone(s) }, statusText(s));

export const statusCell = (s: string | null | undefined) => h('span', { className: 'pl-pstatus ' + (s || '') }, h(StatusIcon, { status: s, size: 16 }), statusText(s));

const PRIORITY_LABEL = ['pri.p0', 'pri.p1', 'pri.p2', 'pri.p3', 'pri.p4'];
const isPriority = (p: number | string | null | undefined) => p === 0 || p === 1 || p === 2 || p === 3 || p === 4;

export const priorityLabel = (p: number | string | null | undefined): string => isPriority(p) ? tr(PRIORITY_LABEL[Number(p)]) : '';

export const priorityBadge = (p: number | string | null | undefined): string | null => isPriority(p) ? `P${p}` : null;

const toMs = (v: string | number | Date | null | undefined): number => (typeof v === 'number' ? v : v instanceof Date ? v.getTime() : v ? Date.parse(v) : NaN);
const TIME_KEYS: Record<string, string> = { just_now: 'time.just_now', minutes: 'time.minutes_ago', hours: 'time.hours_ago', yesterday: 'time.yesterday_at', days: 'time.days_ago', absolute: 'time.absolute' };
const PLURAL_KEYS: Record<string, [string, string]> = { minutes: ['time.minutes_ago_one', 'time.minutes_ago'], hours: ['time.hours_ago_one', 'time.hours_ago'], days: ['time.days_ago_one', 'time.days_ago'] };
const friendlyLabel = (f: ReturnType<typeof friendlyTime>): string => PLURAL_KEYS[f.kind]
  ? pluralText(f.amount ?? 0, tr(PLURAL_KEYS[f.kind][0]), tr(PLURAL_KEYS[f.kind][1]))
  : f.kind === 'yesterday' ? tr(TIME_KEYS.yesterday, { clock: f.clock }) : tr(TIME_KEYS[f.kind] || TIME_KEYS.absolute, { t: f.date }); /* 调整 20：正文只显示日期，带时分的 f.absolute 留给悬浮提示 */

export const timeLabel = (iso: string | number | Date | null | undefined): string => { if (!iso) return ''; const ms = toMs(iso); return Number.isFinite(ms) ? friendlyLabel(friendlyTime(ms)) : ''; };

export const relativeTime = (iso: string | number | Date | null | undefined) => timeLabel(iso);

export const timeTitle = (value: string | number | Date | null | undefined) => { const ms = value ? new Date(value).getTime() : NaN; return Number.isFinite(ms) ? absoluteTime(ms) : ''; };

export const friendlyTimeText = (value: string | number | Date | null | undefined): string => { const f = friendlyTime(toMs(value)); return tr(TIME_KEYS[f.kind], { n: f.amount ?? '', clock: f.clock || '', absolute: f.absolute, t: f.date }); };

export const friendlyTimeCell = (value: string | number | Date | null | undefined) => h('span', { className: 'pl-time', title: friendlyTime(toMs(value)).absolute }, friendlyTimeText(value));

export const clockOf = (ms: string | number | null | undefined): string => { const d = new Date(Number(ms)); return isNaN(d.getTime()) ? '' : d.toTimeString().slice(0, 5); };

export const ageText = (updatedAt: string | number | Date | null | undefined, now = Date.now()): string => { if (!updatedAt) return ''; const ts = toMs(updatedAt); return Number.isFinite(ts) ? friendlyLabel(friendlyTime(ts, now)) : ''; };

export const MACARON_COLORS = TF_MACARON;

export const macaronFor = tfMacaronFor;

export const avatarBg = tfAvatarBg;

export const randomSeed = tfRandomSeed;

export function owner(agent: UiRow | null | undefined, tier: string | null = null, avatarSize = 18) {
  return h('span', { className: 'pl-flex', style: { display: 'inline-flex', alignItems: 'center', gap: 5, maxWidth: '100%', overflow: 'hidden' } },
    h('span', { className: 'pl-owner-avatar' }, h(Avatar, { agent, size: avatarSize })),
    h('span', { className: 'pl-owner-name', style: { overflow: 'hidden', textOverflow: 'ellipsis', flex: '0 1 auto' } }, agent?.displayName || agent?.name || '—'),
    tier ? h('span', { className: 'pl-badge ' + String(tier).toLowerCase(), style: { flex: 'none' } }, tier) : null);
}

export function agentById(agents: UiRow[] | UiRow | null | undefined) {
  const m = new Map((Array.isArray(agents) ? agents : []).map(a => [a.id, a]));
  for (const a of m.values()) if (String(a.id).startsWith('shared:agent:') && a.sourceId) m.set(`clone:agent:${a.sourceId}`, a);
  return m;
}

/** 环节负责人：优先按 assigneeAgentId 查 Agent 表，否则退回环节上记录的 assigneeName（人工环节常用）。 */
export const nodeOwnerOf = <T,>(agents: Map<string, T>, n: { assigneeAgentId?: unknown; assigneeName?: unknown }): T | { name: string; displayName: string } | null =>
  (n.assigneeAgentId ? agents.get(String(n.assigneeAgentId)) : null) || (n.assigneeName ? { name: String(n.assigneeName), displayName: String(n.assigneeName) } : null);

export const isShared = (id: unknown): boolean => String(id || '').startsWith('shared:');

export const instantiateSummary = (result: UiRow | null | undefined, trFn: (k: string, v?: Record<string, string>) => string = tr): string =>
  trFn('toast.instantiateDone', { agents: (result?.agents || []).length, skills: (result?.skills || []).length, skipped: (result?.skipped || []).length });

export const pressable = (onClick: (e?: React.MouseEvent) => void, extra: Record<string, unknown> = {}) => ({
  role: 'button', tabIndex: 0, onClick, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(e); } }, ...extra,
});

export const formatBytes = (size: number | string | null | undefined): string => {
  const n = Number(size) || 0;
  return n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
};

export const taskNormalNodes = tfTaskNormalNodes;

export const taskHumanBlocked = (t: UiRow | null | undefined) => (t?.nodes || []).filter((n: UiRow) => n.status === 'blocked' && n.blockedReason === 'human');

export const taskAnyBlocked = (t: UiRow | null | undefined) => (t?.nodes || []).some((n: UiRow) => n.status === 'blocked');

export const taskCurrentNode = (t: UiRow | null | undefined) => {
  const ns = taskNormalNodes(t);
  return ns.find((n: UiRow) => n.status === 'running') || ns.find((n: UiRow) => n.status === 'blocked') || ns.find((n: UiRow) => n.status !== 'done' && n.status !== 'terminated' && n.isReady) || null;
};

export const taskSegments = tfTaskSegments;

export const taskRank = (t: UiRow): number => { const st = taskStatusOf(t); return taskHumanBlocked(t).length ? 0 : taskAnyBlocked(t) ? 1 : st === 'running' ? 2 : st === 'not_started' ? 3 : 4; };

export const taskCountText = (n: number): string => pluralText(n, tr('tasks.groupCountOne'), tr('tasks.groupCount'));

export function groupAggregate(groupTasks: UiRow[]): string {
  const count = (pred: (t: UiRow) => boolean, key: string) => { const n = groupTasks.filter(pred).length; return n ? tr(key, { n }) : ''; };
  return [
    count(t => taskHumanBlocked(t).length > 0, 'tasks.aggPending'), count(t => !taskHumanBlocked(t).length && taskAnyBlocked(t), 'tasks.aggBlocked'),
    count(t => !taskAnyBlocked(t) && taskStatusOf(t) === 'running', 'tasks.aggRunning'), count(t => !taskAnyBlocked(t) && taskStatusOf(t) === 'not_started', 'tasks.aggTodo'),
  ].filter(Boolean).slice(0, 2).join(' · ');
}

export const taskMatches = (t: UiRow, q: string): boolean => !q || [t.title, t.displayId, t.graphName].some(v => String(v || '').toLowerCase().includes(q));

export function wfGuardText(raw: unknown): string {
  if (!raw) return '';
  try { const v = JSON.parse(String(raw)); if (v && typeof v === 'object') return String(v.condition || v.reason || v.when || v.text || ''); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  return String(raw);
}

export const wfGuardJson = (text: unknown): string => String(text || '').trim() ? JSON.stringify({ condition: String(text).trim() }) : '';

export function wfMetaLine(graph: UiRow, scope: string) {
  const n = scope === 'global' || graph.taskCount == null ? NaN : Number(graph.taskCount);
  return [Number.isFinite(n) ? pluralText(n, tr('plural.taskOne'), tr('plural.task')) : null, tr('common.updatedAge', { age: relativeTime(graph.updatedAt) || '—' })].filter(Boolean).join(' · ');
}

export const usageOf = (agentId: string, graphs: UiRow[] | null | undefined) => (graphs || []).flatMap((g: UiRow) => (g.nodes || []).filter((n: UiRow) => n.agentId === agentId).map((n: UiRow) => ({ graph: g.name, node: n.name })));

export const agentKeyOf = (name: unknown): string => String(name || '').trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || `agent-${Date.now().toString(36)}`;
/* v0.3.0 M2：Slug ID 前端派生——小写、非 [a-z0-9] 转 _、压缩连续 _、去首尾 _、截断 48。 */
export const slugifyName = (v: unknown): string => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48);

export const AGENT_SLUG_RE = /^[a-z0-9_]{1,48}$/;
/* v0.4 M3：会话稳定 key 规则已下沉 shared/contracts.ts，这里只保留客户端旧名转调。 */
export const graphSessionKeyOf = sessionKeyOf;

export const strListOf = (v: unknown): string[] => Array.isArray(v) ? [...new Set(v.map((x: unknown) => String(x ?? '').trim()).filter(Boolean))] : [];

export const srcTagOf = (a: UiRow | null | undefined, scope: string): string => (scope === 'global' || isShared(a && a.id)) ? tr('workflows.srcGlobal') : tr('workflows.srcOwn');

const normalizeModelName = (raw: unknown): string => { const s = String(raw || ''), i = s.lastIndexOf('|'); return (i >= 0 ? s.slice(i + 1).trim() : s.trim()) || String(raw || ''); };

export const catalogModelOptions = (catalog: UiRow | null | undefined) => (catalog?.providers || []).flatMap((p: UiRow) => (p.models || []).map((m: UiRow) => ({
  value: `${p.id}/${m.id}`, label: normalizeModelName(m.name || m.id), sub: `${p.id}/${m.id}`, group: p.name || p.id, keywords: `${p.id} ${p.name || ''} ${m.id} ${m.name || ''}`,
})));

export const formatModelOption = (v: unknown): string => String(v || '').replace(':', '/');

export function modelDisplayLabel(v: unknown, catalogOrOptions?: UiRow[] | UiRow | null): string {
  const s = String(v || '');
  if (Array.isArray(catalogOrOptions)) { const o = catalogOrOptions.find((x: UiRow) => x.value === s); if (o) return o.label; }
  const slash = s.indexOf('/'), colon = s.indexOf(':'), i = slash > 0 ? slash : colon;
  const provider = i > 0 ? s.slice(0, i) : '', id = i > 0 ? s.slice(i + 1) : s;
  for (const p of ((Array.isArray(catalogOrOptions) ? undefined : catalogOrOptions?.providers) || [])) {
    if (provider && p.id !== provider) continue;
    const m = (p.models || []).find((x: UiRow) => x.id === id);
    if (m) { const label = normalizeModelName(m.name || m.id); return label.replace(/^[^\p{L}\p{N}]+/u, '') || label; }
  }
  return id;
}

/* 任务字段最小展示单元：列表行与看板卡片共用。 */
export const TimeCell = ({ at }: { at?: string | number | Date | null }) => <span className="pl-time" title={timeTitle(at)}>{relativeTime(at) || '—'}</span>;

export const StatusCell = ({ row, size }: { row: UiRow; size?: number }) => {
  const st = row.displayStatus || row.status, extra = row.displayStatus ? '' : taskStatusExtra(row);
  return <span className={'pl-tt-status ' + statusTone(st)}><StatusIcon status={st} size={size} /><span className="txt">{row.displayStatus ? nodeStatusText(st) : statusText(st)}{extra ? <span className="pl-status-extra">{' · ' + extra}</span> : null}</span></span>;
};

export const PriorityCell = ({ priority }: { priority?: number | string | null }) => {
  const k = priorityColorKey(priority), pri = priorityBadge(priority);
  return k && pri ? <span className={'pl-pri ' + k}>{pri}</span> : null;
};
