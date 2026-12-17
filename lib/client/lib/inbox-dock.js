const INBOX_CATEGORIES = ["blocked", "heavy", "light"];
const INBOX_DOCK = { barHeight: 28, minHeight: 284, defaultHeight: 360, maxHeightRatio: 0.6, keyStep: 16, narrowBelow: 520 };
const INBOX_DOCK_STORAGE_KEY = "piline.inboxDock.ui.v1";
function inboxCategoryOf(kind) {
  const k = String(kind ?? "");
  return INBOX_CATEGORIES.includes(k) ? k : null;
}
function inboxCounts(cards) {
  const out = { blocked: 0, heavy: 0, light: 0 };
  for (const c of cards) {
    const cat = inboxCategoryOf(c?.kind);
    if (cat) out[cat] += 1;
  }
  return out;
}
function inboxBarParts(counts, label) {
  return INBOX_CATEGORIES.filter((c) => counts[c] > 0).map((c) => `${label(c)} ${counts[c]}`);
}
const displayIdOf = (card) => String(card?.taskLabel ?? "").split(" ")[0] || "";
function inboxCompareTasks(a, b) {
  const la = displayIdOf({ taskLabel: a.label }), lb = displayIdOf({ taskLabel: b.label });
  const byId = la.localeCompare(lb, "en", { numeric: true, sensitivity: "base" });
  return byId || a.id.localeCompare(b.id);
}
function inboxTasks(cards) {
  const seen = /* @__PURE__ */ new Map();
  for (const c of cards) {
    const id = String(c?.taskId ?? "");
    if (!id) continue;
    const label = String(c?.taskLabel ?? "");
    if (!seen.has(id) || displayIdOf({ taskLabel: label }) && !displayIdOf({ taskLabel: seen.get(id) || "" })) seen.set(id, label);
  }
  return [...seen.entries()].map(([id, label]) => ({ id, label })).sort(inboxCompareTasks);
}
function inboxFilterCards(cards, kind, taskId) {
  const byKind = kind === "all" ? cards : cards.filter((c) => inboxCategoryOf(c?.kind) === kind);
  if (!taskId) return byKind;
  const out = byKind.filter((c) => String(c?.taskId ?? "") === taskId);
  return out.length ? out : byKind;
}
function inboxMaxHeight(panelHeight) {
  return Math.max(INBOX_DOCK.minHeight, Math.round(panelHeight * INBOX_DOCK.maxHeightRatio));
}
function clampInboxDockHeight(height, panelHeight) {
  const h = Math.round(Number(height));
  const want = Number.isFinite(h) && h > 0 ? h : INBOX_DOCK.defaultHeight;
  const lo = INBOX_DOCK.minHeight;
  if (panelHeight == null || !(Number(panelHeight) > 0)) return Math.max(lo, want);
  const hi = Math.min(inboxMaxHeight(panelHeight), Math.round(panelHeight));
  return Math.max(Math.min(lo, hi), Math.min(hi, want));
}
const isKindFilter = (v) => v === "all" || inboxCategoryOf(v) != null;
function normalizeInboxDockPrefs(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const h = Number(r.height);
  const taskId = typeof r.taskId === "string" && r.taskId ? r.taskId : null;
  return { open: r.open === true, height: Number.isFinite(h) && h > 0 ? Math.round(h) : INBOX_DOCK.defaultHeight, kind: isKindFilter(r.kind) ? r.kind : "all", taskId };
}
function storageOf(storage) {
  if (storage) return storage;
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
function readInboxDockPrefs(storage) {
  try {
    const raw = storageOf(storage)?.getItem(INBOX_DOCK_STORAGE_KEY);
    return normalizeInboxDockPrefs(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeInboxDockPrefs(null);
  }
}
function writeInboxDockPrefs(prefs, storage) {
  try {
    storageOf(storage)?.setItem(INBOX_DOCK_STORAGE_KEY, JSON.stringify(normalizeInboxDockPrefs(prefs)));
  } catch {
  }
}
const inboxDockStore = {
  prefs: readInboxDockPrefs(),
  listeners: /* @__PURE__ */ new Set(),
  set(patch, storage) {
    this.prefs = normalizeInboxDockPrefs({ ...this.prefs, ...patch });
    writeInboxDockPrefs(this.prefs, storage);
    for (const l of this.listeners) l();
  }
};
export {
  INBOX_CATEGORIES,
  INBOX_DOCK,
  INBOX_DOCK_STORAGE_KEY,
  clampInboxDockHeight,
  inboxBarParts,
  inboxCategoryOf,
  inboxCompareTasks,
  inboxCounts,
  inboxDockStore,
  inboxFilterCards,
  inboxMaxHeight,
  inboxTasks,
  normalizeInboxDockPrefs,
  readInboxDockPrefs,
  writeInboxDockPrefs
};
