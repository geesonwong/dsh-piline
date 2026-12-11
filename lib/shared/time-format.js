const MINUTE = 6e4;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const pad = (n) => n < 10 ? `0${n}` : String(n);
function parts(ms) {
  const d = new Date(ms);
  return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds() };
}
function formatDate(ms, now, mode) {
  if (!Number.isFinite(ms)) return "—";
  const t = parts(ms);
  const dateStr = t.y === parts(now).y ? `${pad(t.mo)}-${pad(t.d)}` : `${t.y}-${pad(t.mo)}-${pad(t.d)}`;
  if (mode === "date") return dateStr;
  const clock = mode === "hms" ? `${pad(t.h)}:${pad(t.mi)}:${pad(t.s)}` : `${pad(t.h)}:${pad(t.mi)}`;
  return `${dateStr} ${clock}`;
}
function absoluteTime(ms, now = Date.now()) {
  return formatDate(ms, now, "hm");
}
function absoluteTimeSeconds(ms, now = Date.now()) {
  return formatDate(ms, now, "hms");
}
function shortDate(ms, now = Date.now()) {
  return formatDate(ms, now, "date");
}
function friendlyTime(ms, now = Date.now()) {
  if (!Number.isFinite(ms)) return { kind: "absolute", absolute: "—" };
  const absolute = absoluteTime(ms, now);
  const diff = now - ms;
  if (diff < 0) return { kind: "absolute", absolute };
  if (diff < MINUTE) return { kind: "just_now", absolute };
  if (diff < HOUR) return { kind: "minutes", amount: Math.floor(diff / MINUTE), absolute };
  if (diff < DAY) return { kind: "hours", amount: Math.floor(diff / HOUR), absolute };
  const then = parts(ms), today = parts(now);
  const dayGap = Math.round((new Date(today.y, today.mo - 1, today.d).getTime() - new Date(then.y, then.mo - 1, then.d).getTime()) / DAY);
  if (dayGap === 1) return { kind: "yesterday", clock: `${pad(then.h)}:${pad(then.mi)}`, absolute };
  if (dayGap < 7) return { kind: "days", amount: dayGap, absolute };
  return { kind: "absolute", absolute };
}
export {
  absoluteTime,
  absoluteTimeSeconds,
  friendlyTime,
  shortDate
};
