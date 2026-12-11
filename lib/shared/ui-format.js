const pad2 = (n) => String(n).padStart(2, "0");
const taskBreakpoint = (w) => {
  const x = Number(w) || 0;
  return x < 520 ? "narrow" : x <= 760 ? "medium" : "wide";
};
const metaJoin = (parts) => (parts || []).filter((p) => typeof p === "string" && p.length > 0).join(" · ");
const pluralText = (n, one, other) => String(Number(n) === 1 ? one : other).replace(/\{n\}/g, String(n));
export {
  metaJoin,
  pad2,
  pluralText,
  taskBreakpoint
};
