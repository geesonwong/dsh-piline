// Friendly (relative) and absolute time formatting shared by the host and the
// client. Geeson's standing rule (2026-12-08): every visible timestamp goes
// through the friendly formatter — "刚刚 / N 分钟前 / N 小时前 / 昨天 / N 天前" —
// and only the hover title shows the absolute clock time. Absolute strings never
// carry the year for same-year instants.

export type FriendlyKind = 'just_now' | 'minutes' | 'hours' | 'yesterday' | 'days' | 'absolute';

export interface FriendlyTime {
  kind: FriendlyKind;
  /** Numeric amount for `minutes` / `hours` / `days`; absent otherwise. */
  amount?: number;
  /** Absolute clock string, always supplied so callers can use it as a title. */
  absolute: string;
  /** Optional clock part for `yesterday` (e.g. `11:17`). */
  clock?: string;
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function parts(ms: number): { y: number; mo: number; d: number; h: number; mi: number } {
  const date = new Date(ms);
  return {
    y: date.getFullYear(),
    mo: date.getMonth() + 1,
    d: date.getDate(),
    h: date.getHours(),
    mi: date.getMinutes(),
  };
}

/**
 * Absolute clock time. Same year as `now` → `12-08 11:17`; another year →
 * `2025-12-08 11:17`. The year is never printed for same-year instants.
 */
export function absoluteTime(ms: number, now: number = Date.now()): string {
  if (!Number.isFinite(ms)) return '—';
  const then = parts(ms);
  const today = parts(now);
  const clock = `${pad(then.h)}:${pad(then.mi)}`;
  return then.y === today.y
    ? `${pad(then.mo)}-${pad(then.d)} ${clock}`
    : `${then.y}-${pad(then.mo)}-${pad(then.d)} ${clock}`;
}

/** Absolute clock time with seconds, for tooltips that must be unambiguous. */
export function absoluteTimeSeconds(ms: number, now: number = Date.now()): string {
  if (!Number.isFinite(ms)) return '—';
  const then = parts(ms);
  const today = parts(now);
  const sec = new Date(ms).getSeconds();
  const clock = `${pad(then.h)}:${pad(then.mi)}:${pad(sec)}`;
  return then.y === today.y
    ? `${pad(then.mo)}-${pad(then.d)} ${clock}`
    : `${then.y}-${pad(then.mo)}-${pad(then.d)} ${clock}`;
}

/**
 * Friendly time descriptor. Callers localize `kind` + `amount` themselves
 * (`minutes`/`hours`/`days` carry an amount so plural rules stay in i18n).
 */
export function friendlyTime(ms: number, now: number = Date.now()): FriendlyTime {
  if (!Number.isFinite(ms)) return { kind: 'absolute', absolute: '—' };
  const absolute = absoluteTime(ms, now);
  const diff = now - ms;
  if (diff < 0) return { kind: 'absolute', absolute };
  if (diff < MINUTE) return { kind: 'just_now', absolute };
  if (diff < HOUR) return { kind: 'minutes', amount: Math.floor(diff / MINUTE), absolute };
  if (diff < DAY) return { kind: 'hours', amount: Math.floor(diff / HOUR), absolute };

  const then = parts(ms);
  const today = parts(now);
  const startOfToday = new Date(today.y, today.mo - 1, today.d).getTime();
  const startOfThen = new Date(then.y, then.mo - 1, then.d).getTime();
  const dayGap = Math.round((startOfToday - startOfThen) / DAY);

  if (dayGap === 1) {
    return { kind: 'yesterday', clock: `${pad(then.h)}:${pad(then.mi)}`, absolute };
  }
  if (dayGap < 7) return { kind: 'days', amount: dayGap, absolute };
  return { kind: 'absolute', absolute };
}

/** Same-year short date without clock (`12-08`), used by dense list columns. */
export function shortDate(ms: number, now: number = Date.now()): string {
  if (!Number.isFinite(ms)) return '—';
  const then = parts(ms);
  const today = parts(now);
  return then.y === today.y ? `${pad(then.mo)}-${pad(then.d)}` : `${then.y}-${pad(then.mo)}-${pad(then.d)}`;
}
