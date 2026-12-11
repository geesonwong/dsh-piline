// Friendly (relative) and absolute timestamp formatting shared by Host & Client.

export type FriendlyKind = 'just_now' | 'minutes' | 'hours' | 'yesterday' | 'days' | 'absolute';

export interface FriendlyTime {
  kind: FriendlyKind;
  amount?: number;
  absolute: string;
  clock?: string;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const pad = (n: number) => (n < 10 ? `0${n}` : String(n));

function parts(ms: number) {
  const d = new Date(ms);
  return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds() };
}

function formatDate(ms: number, now: number, mode: 'date' | 'hm' | 'hms'): string {
  if (!Number.isFinite(ms)) return '—';
  const t = parts(ms);
  const dateStr = t.y === parts(now).y ? `${pad(t.mo)}-${pad(t.d)}` : `${t.y}-${pad(t.mo)}-${pad(t.d)}`;
  if (mode === 'date') return dateStr;
  const clock = mode === 'hms' ? `${pad(t.h)}:${pad(t.mi)}:${pad(t.s)}` : `${pad(t.h)}:${pad(t.mi)}`;
  return `${dateStr} ${clock}`;
}

export function absoluteTime(ms: number, now = Date.now()): string { return formatDate(ms, now, 'hm'); }
export function absoluteTimeSeconds(ms: number, now = Date.now()): string { return formatDate(ms, now, 'hms'); }
export function shortDate(ms: number, now = Date.now()): string { return formatDate(ms, now, 'date'); }

export function friendlyTime(ms: number, now = Date.now()): FriendlyTime {
  if (!Number.isFinite(ms)) return { kind: 'absolute', absolute: '—' };
  const absolute = absoluteTime(ms, now);
  const diff = now - ms;
  if (diff < 0) return { kind: 'absolute', absolute };
  if (diff < MINUTE) return { kind: 'just_now', absolute };
  if (diff < HOUR) return { kind: 'minutes', amount: Math.floor(diff / MINUTE), absolute };
  if (diff < DAY) return { kind: 'hours', amount: Math.floor(diff / HOUR), absolute };
  const then = parts(ms), today = parts(now);
  const dayGap = Math.round((new Date(today.y, today.mo - 1, today.d).getTime() - new Date(then.y, then.mo - 1, then.d).getTime()) / DAY);
  if (dayGap === 1) return { kind: 'yesterday', clock: `${pad(then.h)}:${pad(then.mi)}`, absolute };
  if (dayGap < 7) return { kind: 'days', amount: dayGap, absolute };
  return { kind: 'absolute', absolute };
}
