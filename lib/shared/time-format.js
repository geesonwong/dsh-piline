const MINUTE = 60 * 1e3;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
function pad(n) {
  return n < 10 ? `0${n}` : String(n);
}
function parts(ms) {
  const date = new Date(ms);
  return {
    y: date.getFullYear(),
    mo: date.getMonth() + 1,
    d: date.getDate(),
    h: date.getHours(),
    mi: date.getMinutes()
  };
}
function absoluteTime(ms, now = Date.now()) {
  if (!Number.isFinite(ms)) return "\u2014";
  const then = parts(ms);
  const today = parts(now);
  const clock = `${pad(then.h)}:${pad(then.mi)}`;
  return then.y === today.y ? `${pad(then.mo)}-${pad(then.d)} ${clock}` : `${then.y}-${pad(then.mo)}-${pad(then.d)} ${clock}`;
}
function absoluteTimeSeconds(ms, now = Date.now()) {
  if (!Number.isFinite(ms)) return "\u2014";
  const then = parts(ms);
  const today = parts(now);
  const sec = new Date(ms).getSeconds();
  const clock = `${pad(then.h)}:${pad(then.mi)}:${pad(sec)}`;
  return then.y === today.y ? `${pad(then.mo)}-${pad(then.d)} ${clock}` : `${then.y}-${pad(then.mo)}-${pad(then.d)} ${clock}`;
}
function friendlyTime(ms, now = Date.now()) {
  if (!Number.isFinite(ms)) return { kind: "absolute", absolute: "\u2014" };
  const absolute = absoluteTime(ms, now);
  const diff = now - ms;
  if (diff < 0) return { kind: "absolute", absolute };
  if (diff < MINUTE) return { kind: "just_now", absolute };
  if (diff < HOUR) return { kind: "minutes", amount: Math.floor(diff / MINUTE), absolute };
  if (diff < DAY) return { kind: "hours", amount: Math.floor(diff / HOUR), absolute };
  const then = parts(ms);
  const today = parts(now);
  const startOfToday = new Date(today.y, today.mo - 1, today.d).getTime();
  const startOfThen = new Date(then.y, then.mo - 1, then.d).getTime();
  const dayGap = Math.round((startOfToday - startOfThen) / DAY);
  if (dayGap === 1) {
    return { kind: "yesterday", clock: `${pad(then.h)}:${pad(then.mi)}`, absolute };
  }
  if (dayGap < 7) return { kind: "days", amount: dayGap, absolute };
  return { kind: "absolute", absolute };
}
function shortDate(ms, now = Date.now()) {
  if (!Number.isFinite(ms)) return "\u2014";
  const then = parts(ms);
  const today = parts(now);
  return then.y === today.y ? `${pad(then.mo)}-${pad(then.d)}` : `${then.y}-${pad(then.mo)}-${pad(then.d)}`;
}
export {
  absoluteTime,
  absoluteTimeSeconds,
  friendlyTime,
  shortDate
};
