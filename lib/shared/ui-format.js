const pad2 = (n) => String(n).padStart(2, "0");
function taskBreakpoint(w) {
  const x = Number(w) || 0;
  if (x < 520) return "narrow";
  if (x <= 760) return "medium";
  return "wide";
}
function metaJoin(parts) {
  return (parts || []).filter((p) => typeof p === "string" && p.length > 0).join(" \xB7 ");
}
function pluralText(n, one, other) {
  const tpl = Number(n) === 1 ? one : other;
  return String(tpl).replace(/\{n\}/g, String(n));
}
export {
  metaJoin,
  pad2,
  pluralText,
  taskBreakpoint
};
