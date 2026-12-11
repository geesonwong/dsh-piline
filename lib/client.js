window.__ModuleLoader__.load({
  id: 'dsh-piline',
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// .build-client/client/index.ts
var index_exports = {};
__export(index_exports, {
  pilineClientFactory: () => pilineClientFactory
});
module.exports = __toCommonJS(index_exports);

// .build-client/shared/wf-coords.ts
var wfSizeOf = (role) => role === "start" || role === "end" ? { w: 46, h: 46 } : { w: 240, h: 108 };
var wfHasPos = (n) => Number.isFinite(Number(n.x)) && Number.isFinite(Number(n.y)) && !(Number(n.x) === 0 && Number(n.y) === 0);
function wfLevels(nodes, edges) {
  const flow = (edges || []).filter((e) => (e.kind || "flow") === "flow");
  const keys = new Set(nodes.map((n) => n.key));
  const level = new Map(nodes.map((n) => [n.key, null]));
  const start = nodes.find((n) => n.nodeRole === "start");
  if (start) level.set(start.key, 0);
  for (let pass = 0; pass <= nodes.length; pass++) {
    let changed = false;
    for (const e of flow) {
      if (!keys.has(e.fromKey) || !keys.has(e.toKey)) continue;
      const a = level.get(e.fromKey);
      if (a == null) continue;
      if (a >= nodes.length) continue;
      const b = level.get(e.toKey);
      if (b == null || b < a + 1) {
        level.set(e.toKey, a + 1);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const reworkIn = (edges || []).filter((e) => (e.kind || "flow") === "rework");
  const placed = new Set([...level].filter(([, v]) => v != null).map(([k]) => k));
  for (let pass = 0; pass <= nodes.length; pass++) {
    let changed = false;
    for (const e of reworkIn) {
      if (placed.has(e.toKey)) continue;
      const a = level.get(e.fromKey);
      if (a == null) continue;
      level.set(e.toKey, a + 1);
      placed.add(e.toKey);
      changed = true;
    }
    if (!changed) break;
  }
  nodes.forEach((n, i) => {
    const lv = level.get(n.key);
    if (lv == null || lv > nodes.length) level.set(n.key, Math.min(nodes.length, i + 1));
  });
  return level;
}
function wfRows(nodes, edges) {
  const level = wfLevels(nodes, edges);
  const order = nodes.map((n, i) => ({ n, i, l: Number(level.get(n.key)) || 0 })).sort((a, b) => a.l - b.l || a.i - b.i);
  const rows = /* @__PURE__ */ new Map();
  order.forEach(({ n }, row) => rows.set(n.key, row));
  return rows;
}
function wfReworkBulge(rows, edges, fromKey, toKey) {
  const all = (edges || []).filter((e) => (e.kind || "flow") === "rework");
  const span = Math.abs((rows.get(fromKey) ?? 0) - (rows.get(toKey) ?? 0));
  const tier = Math.min(4, Math.max(1, span));
  const sameSpan = all.filter((e) => Math.abs((rows.get(e.fromKey) ?? 0) - (rows.get(e.toKey) ?? 0)) === span);
  const idx = Math.max(0, sameSpan.findIndex((e) => e.fromKey === fromKey && e.toKey === toKey));
  return 40 + tier * 22 + idx * 12;
}
function wfLayout(nodes, edges) {
  const level = wfLevels(nodes, edges);
  const order = nodes.map((n, i) => ({ n, i, l: Number(level.get(n.key)) || 0 })).sort((a, b) => a.l - b.l || a.i - b.i);
  const width = Math.max(360, ...nodes.map((n) => wfSizeOf(n.nodeRole).w + 56));
  const pos = /* @__PURE__ */ new Map();
  let bottom = 0;
  order.forEach(({ n }, row) => {
    const s = wfSizeOf(n.nodeRole);
    const y2 = 24 + row * 148;
    pos.set(n.key, { x: Math.round((width - s.w) / 2), y: y2 });
    bottom = Math.max(bottom, y2 + s.h);
  });
  return { pos, width, height: bottom + 34 };
}
var wfClash = (a, b) => {
  const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole);
  const margin = 10;
  return a.x < b.x + sb.w + margin && b.x < a.x + sa.w + margin && a.y < b.y + sb.h + margin && b.y < a.y + sa.h + margin;
};
function wfNormalizeCoords(nodes, edges) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  const placed = list.map((n) => {
    if (wfHasPos(n)) return { ...n, x: Number(n.x), y: Number(n.y) };
    const p = pos.get(n.key) || { x: 40, y: 40 };
    return { ...n, x: p.x, y: p.y };
  });
  let overlap = false;
  for (let i = 0; i < placed.length && !overlap; i++) {
    for (let j2 = i + 1; j2 < placed.length; j2++) {
      if (wfHasPos(list[i]) && wfHasPos(list[j2]) && wfClash(placed[i], placed[j2])) {
        overlap = true;
        break;
      }
    }
  }
  if (!overlap) return { nodes: placed, changed: false };
  return {
    nodes: list.map((n) => wfHasPos(n) ? { ...n, ...pos.get(n.key) || { x: 40, y: 40 } } : n),
    changed: true
  };
}
function wfRelayoutAll(nodes, edges) {
  const list = Array.isArray(nodes) ? nodes : [];
  const { pos } = wfLayout(list, edges);
  return list.map((n) => ({ ...n, ...pos.get(n.key) || { x: 40, y: 40 } }));
}

// .build-client/shared/canvas-fit.ts
var FIT_MIN_SCALE = 0.35;
function fitCenter(containerW, containerH, contentW, contentH, minScale = FIT_MIN_SCALE) {
  const cw = Math.max(1, Number(contentW) || 1);
  const ch = Math.max(1, Number(contentH) || 1);
  const aw = Math.max(0, Number(containerW) || 0);
  const ah = Math.max(0, Number(containerH) || 0);
  const raw = Math.min(aw / cw, ah / ch, 1);
  const scale = Math.max(minScale, Number.isFinite(raw) && raw > 0 ? raw : minScale);
  const dx = Math.round((aw - cw * scale) / 2);
  const dy = Math.round((ah - ch * scale) / 2);
  return { scale, dx, dy };
}
function taskFlowLayout(nodes, edges, opts = {}) {
  const list = (nodes || []).map((n, i) => ({ n, i }));
  const flow = (edges || []).filter((e) => (e.kind || "flow") === "flow");
  const keys = new Set(list.map(({ n }) => n.key));
  const level = new Map(list.map(({ n }) => [n.key, null]));
  const start = list.find(({ n }) => n.nodeRole === "start");
  if (start) level.set(start.n.key, 0);
  for (let pass = 0; pass <= list.length; pass++) {
    let changed = false;
    for (const e of flow) {
      if (!keys.has(e.fromKey) || !keys.has(e.toKey)) continue;
      const a = level.get(e.fromKey);
      if (a == null || a >= list.length) continue;
      const b = level.get(e.toKey);
      if (b == null || b < a + 1) {
        level.set(e.toKey, a + 1);
        changed = true;
      }
    }
    if (!changed) break;
  }
  let maxLv = 0;
  for (const v of level.values()) if (v != null && v > maxLv) maxLv = v;
  const tail = list.filter(({ n }) => level.get(n.key) == null).map(({ n }) => n);
  for (const n of tail) level.set(n.key, tail.length ? maxLv + 1 : 0);
  const columns = [];
  for (const { n } of list) {
    const lv = Number(level.get(n.key)) || 0;
    (columns[lv] = columns[lv] || []).push(n);
  }
  for (let i = 0; i < columns.length; i++) if (!columns[i]) columns[i] = [];
  const COL_GAP = 56, ROW_GAP = 44, PAD = 24;
  const colW = Math.max(...list.map(({ n }) => wfSizeOf(n.nodeRole).w), 46);
  const pos = /* @__PURE__ */ new Map();
  let width = 0;
  let height = 0;
  if (opts && opts.vertical === true) {
    const V_GAP = 40;
    let y2 = PAD;
    columns.forEach((col) => {
      const levelH = Math.max(...col.map((n) => wfSizeOf(n.nodeRole).h), 24);
      let x2 = PAD;
      for (const n of col) {
        const s = wfSizeOf(n.nodeRole);
        pos.set(n.key, { x: Math.round(x2), y: Math.round(y2 + (levelH - s.h) / 2) });
        x2 += s.w + ROW_GAP;
      }
      width = Math.max(width, x2 - ROW_GAP + PAD);
      y2 += levelH + V_GAP;
    });
    height = Math.max(height, y2 - V_GAP + PAD);
  } else {
    columns.forEach((col, lv) => {
      const x2 = PAD + lv * (colW + COL_GAP);
      let y2 = PAD;
      for (const n of col) {
        const s = wfSizeOf(n.nodeRole);
        pos.set(n.key, { x: Math.round(x2 + (colW - s.w) / 2), y: y2 });
        y2 += s.h + ROW_GAP;
      }
      height = Math.max(height, y2 - ROW_GAP + PAD);
    });
    width = PAD * 2 + Math.max(1, columns.length) * colW + Math.max(0, columns.length - 1) * COL_GAP;
  }
  return { pos, width, height, columns: columns.map((c) => c.length) };
}

// .build-client/shared/time-format.ts
var MINUTE = 60 * 1e3;
var HOUR = 60 * MINUTE;
var DAY = 24 * HOUR;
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
  if (!Number.isFinite(ms)) return "—";
  const then = parts(ms);
  const today = parts(now);
  const clock = `${pad(then.h)}:${pad(then.mi)}`;
  return then.y === today.y ? `${pad(then.mo)}-${pad(then.d)} ${clock}` : `${then.y}-${pad(then.mo)}-${pad(then.d)} ${clock}`;
}
function friendlyTime(ms, now = Date.now()) {
  if (!Number.isFinite(ms)) return { kind: "absolute", absolute: "—" };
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

// .build-client/shared/task-view.ts
function priorityColorKey(value) {
  if (value === null || value === void 0 || value === "" || value === " ") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 4 ? `p${n}` : null;
}
function bulkExpandState(tasks, groupIds) {
  const ids = Array.isArray(tasks) ? tasks.filter((t) => (t && t.nodes || []).length).map((t) => t.id) : [];
  return { openNodes: ids, openedGroups: (groupIds || []).slice(), closedGroups: [] };
}
function collapseToTasksState(groupIds) {
  return { openNodes: [], openedGroups: (groupIds || []).slice(), closedGroups: [] };
}

// .build-client/shared/ui-format.ts
var pad2 = (n) => String(n).padStart(2, "0");
function taskBreakpoint(w) {
  const x2 = Number(w) || 0;
  if (x2 < 520) return "narrow";
  if (x2 <= 760) return "medium";
  return "wide";
}
function metaJoin(parts2) {
  return (parts2 || []).filter((p) => typeof p === "string" && p.length > 0).join(" · ");
}
function pluralText(n, one, other) {
  const tpl = Number(n) === 1 ? one : other;
  return String(tpl).replace(/\{n\}/g, String(n));
}

// .build-client/shared/l1-owner.ts
function stripSharedId(id) {
  return String(id || "").replace(/^shared:(agent|graph|version):/, "");
}
function agentList(agents) {
  if (agents instanceof Map) return [...agents.values()];
  return Array.isArray(agents) ? agents : [];
}
function l1OwnerOf(graph, agents) {
  const rawId = stripSharedId(graph && graph.defaultL1AgentId);
  const list = agentList(agents).filter((a) => a && a.id);
  const agent = rawId ? list.find((a) => a.id === rawId) || list.find((a) => stripSharedId(a.id) === rawId) || null : null;
  const name = agent ? agent.displayName || agent.name || "" : String(graph && graph.defaultL1Name || "");
  return { agent, name };
}

// .build-client/client/file-icons.ts
var FILE_ICON_SVG = {
  "css": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#7e57c2" d="M20 18h-2v-2h-2v2c0 .193 0 .703 1.254 1.033A3.345 3.345 0 0 1 20 22h2v2h2v-2c0-.388-.562-.851-1.254-1.034C20.356 20.34 20 18.84 20 18m-3.254 2.966C14.356 20.34 14 18.84 14 18h-2v-2h-2v8h2v-2h4v2h2v-2c0-.388-.562-.851-1.254-1.034"/><path fill="#7e57c2" d="M24 4H4v20a4 4 0 0 0 4 4h16.16A3.84 3.84 0 0 0 28 24.16V8a4 4 0 0 0-4-4m2 14h-2v-2h-2v2c0 .193 0 .703 1.254 1.033A3.345 3.345 0 0 1 26 22v2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2 2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2 2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2 2 2 0 0 1 2-2h2a2 2 0 0 1 2 2 2 2 0 0 1 2-2h2a2 2 0 0 1 2 2Z"/></svg>',
  "database": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#ffca28" d="M16 24c-5.525 0-10-.9-10-2v4c0 1.1 4.475 2 10 2s10-.9 10-2v-4c0 1.1-4.475 2-10 2m0-8c-5.525 0-10-.9-10-2v4c0 1.1 4.475 2 10 2s10-.9 10-2v-4c0 1.1-4.475 2-10 2m0-12C10.477 4 6 4.895 6 6v4c0 1.1 4.475 2 10 2s10-.9 10-2V6c0-1.105-4.477-2-10-2"/></svg>',
  "document": '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/><path fill="#42a5f5" d="M8 16h8v2H8zm0-4h8v2H8zm6-10H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8zm4 18H6V4h7v5h5z"/></svg>',
  "file": '<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><path d="m8.668 6h3.6641l-3.6641-3.668v3.668m-4.668-4.668h5.332l4 4v8c0 0.73828-0.59375 1.3359-1.332 1.3359h-8c-0.73828 0-1.332-0.59766-1.332-1.3359v-10.664c0-0.74219 0.59375-1.3359 1.332-1.3359m3.332 1.3359h-3.332v10.664h8v-6h-4.668z" fill="#90a4ae" /></svg>',
  "git": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#e64a19" d="M13.172 2.828 11.78 4.22l1.91 1.91 2 2A2.986 2.986 0 0 1 20 10.81a3.25 3.25 0 0 1-.31 1.31l2.06 2a2.68 2.68 0 0 1 3.37.57 2.86 2.86 0 0 1 .88 2.117 3.02 3.02 0 0 1-.856 2.109A2.9 2.9 0 0 1 23 19.81a2.93 2.93 0 0 1-2.13-.87 2.694 2.694 0 0 1-.56-3.38l-2-2.06a3 3 0 0 1-.31.12V20a3 3 0 0 1 1.44 1.09 2.92 2.92 0 0 1 .56 1.72 2.88 2.88 0 0 1-.878 2.128 2.98 2.98 0 0 1-2.048.871 2.981 2.981 0 0 1-2.514-4.719A3 3 0 0 1 16 20v-6.38a2.96 2.96 0 0 1-1.44-1.09 2.9 2.9 0 0 1-.56-1.72 2.9 2.9 0 0 1 .31-1.31l-3.9-3.9-7.579 7.572a4 4 0 0 0-.001 5.658l10.342 10.342a4 4 0 0 0 5.656 0l10.344-10.344a4 4 0 0 0 0-5.656L18.828 2.828a4 4 0 0 0-5.656 0"/></svg>',
  "html": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#e65100" d="m4 4 2 22 10 2 10-2 2-22Zm19.72 7H11.28l.29 3h11.86l-.802 9.335L15.99 25l-6.635-1.646L8.93 19h3.02l.19 2 3.86.77 3.84-.77.29-4H8.84L8 8h16Z"/></svg>',
  "image": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#26a69a" d="M8.5 6h4l-4-4zM3.875 1H9.5l4 4v8.6c0 .773-.616 1.4-1.375 1.4h-8.25c-.76 0-1.375-.627-1.375-1.4V2.4c0-.777.612-1.4 1.375-1.4M4 13.6h8V8l-2.625 2.8L8 9.4zm1.25-7.7c-.76 0-1.375.627-1.375 1.4s.616 1.4 1.375 1.4c.76 0 1.375-.627 1.375-1.4S6.009 5.9 5.25 5.9"/></svg>',
  "javascript": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#ffca28" d="M2 2v12h12V2zm6 6h1v4a1.003 1.003 0 0 1-1 1H7a1.003 1.003 0 0 1-1-1v-1h1v1h1zm3 0h2v1h-2v1h1a1.003 1.003 0 0 1 1 1v1a1.003 1.003 0 0 1-1 1h-2v-1h2v-1h-1a1.003 1.003 0 0 1-1-1V9a1.003 1.003 0 0 1 1-1"/></svg>',
  "json": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path fill="#f9a825" d="M560-160v-80h120q17 0 28.5-11.5T720-280v-80q0-38 22-69t58-44v-14q-36-13-58-44t-22-69v-80q0-17-11.5-28.5T680-720H560v-80h120q50 0 85 35t35 85v80q0 17 11.5 28.5T840-560h40v160h-40q-17 0-28.5 11.5T800-360v80q0 50-35 85t-85 35zm-280 0q-50 0-85-35t-35-85v-80q0-17-11.5-28.5T120-400H80v-160h40q17 0 28.5-11.5T160-600v-80q0-50 35-85t85-35h120v80H280q-17 0-28.5 11.5T240-680v80q0 38-22 69t-58 44v14q36 13 58 44t22 69v80q0 17 11.5 28.5T280-240h120v80z"/></svg>',
  "lock": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#ffd54f" d="M25 12h-3V8a6 6 0 0 0-12 0v4H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1V13a1 1 0 0 0-1-1M14 8a2 2 0 0 1 4 0v4h-4Zm2 17a4 4 0 1 1 4-4 4 4 0 0 1-4 4"/></svg>',
  "log": '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/><path fill="#afb42b" d="M19 5v9h-5v5H5V5zm0-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h10l6-6V5c0-1.1-.9-2-2-2m-7 11H7v-2h5zm5-4H7V8h10z"/></svg>',
  "markdown": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#42a5f5" d="m14 10-4 3.5L6 10H4v12h4v-6l2 2 2-2v6h4V10zm12 6v-6h-4v6h-4l6 8 6-8z"/></svg>',
  "pdf": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#ef5350" d="M13 9h5.5L13 3.5zM6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2m4.93 10.44c.41.9.93 1.64 1.53 2.15l.41.32c-.87.16-2.07.44-3.34.93l-.11.04.5-1.04c.45-.87.78-1.66 1.01-2.4m6.48 3.81c.18-.18.27-.41.28-.66.03-.2-.02-.39-.12-.55-.29-.47-1.04-.69-2.28-.69l-1.29.07-.87-.58c-.63-.52-1.2-1.43-1.6-2.56l.04-.14c.33-1.33.64-2.94-.02-3.6a.85.85 0 0 0-.61-.24h-.24c-.37 0-.7.39-.79.77-.37 1.33-.15 2.06.22 3.27v.01c-.25.88-.57 1.9-1.08 2.93l-.96 1.8-.89.49c-1.2.75-1.77 1.59-1.88 2.12-.04.19-.02.36.05.54l.03.05.48.31.44.11c.81 0 1.73-.95 2.97-3.07l.18-.07c1.03-.33 2.31-.56 4.03-.75 1.03.51 2.24.74 3 .74.44 0 .74-.11.91-.3m-.41-.71.09.11c-.01.1-.04.11-.09.13h-.04l-.19.02c-.46 0-1.17-.19-1.9-.51.09-.1.13-.1.23-.1 1.4 0 1.8.25 1.9.35M7.83 17c-.65 1.19-1.24 1.85-1.69 2 .05-.38.5-1.04 1.21-1.69zm3.02-6.91c-.23-.9-.24-1.63-.07-2.05l.07-.12.15.05c.17.24.19.56.09 1.1l-.03.16-.16.82z"/></svg>',
  "python": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#0288d1" d="M9.86 2A2.86 2.86 0 0 0 7 4.86v1.68h4.29c.39 0 .71.57.71.96H4.86A2.86 2.86 0 0 0 2 10.36v3.781a2.86 2.86 0 0 0 2.86 2.86h1.18v-2.68a2.85 2.85 0 0 1 2.85-2.86h5.25c1.58 0 2.86-1.271 2.86-2.851V4.86A2.86 2.86 0 0 0 14.14 2zm-.72 1.61c.4 0 .72.12.72.71s-.32.891-.72.891c-.39 0-.71-.3-.71-.89s.32-.711.71-.711"/><path fill="#fdd835" d="M17.959 7v2.68a2.85 2.85 0 0 1-2.85 2.859H9.86A2.85 2.85 0 0 0 7 15.389v3.75a2.86 2.86 0 0 0 2.86 2.86h4.28A2.86 2.86 0 0 0 17 19.14v-1.68h-4.291c-.39 0-.709-.57-.709-.96h7.14A2.86 2.86 0 0 0 22 13.64V9.86A2.86 2.86 0 0 0 19.14 7zM8.32 11.513l-.004.004.038-.004zm6.54 7.276c.39 0 .71.3.71.89a.71.71 0 0 1-.71.71c-.4 0-.72-.12-.72-.71s.32-.89.72-.89"/></svg>',
  "svg": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#ffb300" d="M29.168 14.03a2.7 2.7 0 0 0-1.968-.83 2.51 2.51 0 0 0-1.929.8h-4.443l3.078-3.078a2.835 2.835 0 0 0 2.857-2.842 2.6 2.6 0 0 0-.831-1.969 2.82 2.82 0 0 0-2.014-.788 2.67 2.67 0 0 0-1.968.788 2.36 2.36 0 0 0-.812 1.922L18 11.17V6.726a2.51 2.51 0 0 0 .8-1.929 2.7 2.7 0 0 0-.832-1.968 2.745 2.745 0 0 0-3.936 0 2.7 2.7 0 0 0-.832 1.968 2.51 2.51 0 0 0 .8 1.93v4.443l-3.138-3.138a2.36 2.36 0 0 0-.812-1.922 2.66 2.66 0 0 0-1.968-.788 2.83 2.83 0 0 0-2.014.788 2.6 2.6 0 0 0-.831 1.969 2.74 2.74 0 0 0 .831 2.013 2.8 2.8 0 0 0 2.026.829l3.078 3.078H6.729a2.51 2.51 0 0 0-1.929-.8 2.7 2.7 0 0 0-1.968.831 2.745 2.745 0 0 0 0 3.937 2.7 2.7 0 0 0 1.968.832 2.51 2.51 0 0 0 1.929-.8h4.443l-3.078 3.077a2.835 2.835 0 0 0-2.857 2.842 2.6 2.6 0 0 0 .831 1.969 2.82 2.82 0 0 0 2.014.788 2.67 2.67 0 0 0 1.968-.788 2.36 2.36 0 0 0 .812-1.922L14 20.827v4.444a2.51 2.51 0 0 0-.8 1.929 2.784 2.784 0 0 0 4.768 1.968A2.7 2.7 0 0 0 18.8 27.2a2.51 2.51 0 0 0-.8-1.929v-4.444l3.138 3.138a2.36 2.36 0 0 0 .812 1.922 2.66 2.66 0 0 0 1.968.788 2.83 2.83 0 0 0 2.014-.788 2.6 2.6 0 0 0 .831-1.969 2.74 2.74 0 0 0-.831-2.013 2.8 2.8 0 0 0-2.026-.829L20.828 18h4.443a2.51 2.51 0 0 0 1.93.8 2.784 2.784 0 0 0 1.967-4.769Z"/></svg>',
  "table": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#8bc34a" d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2m7 1.5V9h5.5zm4 7.5h-4v2h1l-2 1.67L10 13h1v-2H7v2h1l3 2.5L8 18H7v2h4v-2h-1l2-1.67L14 18h-1v2h4v-2h-1l-3-2.5 3-2.5h1z"/></svg>',
  "toml": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#cfd8dc" d="M4 6V4h8v2H9v7H7V6z"/><path fill="#ef5350" d="M4 1v1H2v12h2v1H1V1zm8 0v1h2v12h-2v1h3V1z"/></svg>',
  "typescript": '<svg xmlns="http://www.w3.org/2000/svg" xml:space="preserve" viewBox="0 0 16 16"><path fill="#0288d1" d="M2 2v12h12V2zm4 6h3v1H8v4H7V9H6zm5 0h2v1h-2v1h1a1.003 1.003 0 0 1 1 1v1a1.003 1.003 0 0 1-1 1h-2v-1h2v-1h-1a1.003 1.003 0 0 1-1-1V9a1.003 1.003 0 0 1 1-1"/></svg>',
  "xml": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#8bc34a" d="M13 9h5.5L13 3.5zM6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4c0-1.11.89-2 2-2m.12 13.5 3.74 3.74 1.42-1.41-2.33-2.33 2.33-2.33-1.42-1.41zm11.16 0-3.74-3.74-1.42 1.41 2.33 2.33-2.33 2.33 1.42 1.41z"/></svg>',
  "yaml": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#ff5252" d="M13 9h5.5L13 3.5zM6 2h8l6 6v12c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2m12 16v-2H9v2zm-4-4v-2H6v2z"/></svg>',
  "zip": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#afb42b" d="M14 17h-2v-2h-2v-2h2v2h2m0-6h-2v2h2v2h-2v-2h-2V9h2V7h-2V5h2v2h2m5-4H5c-1.11 0-2 .89-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2"/></svg>'
};
var EXT_MAP = {
  md: "markdown",
  markdown: "markdown",
  mdx: "markdown",
  json: "json",
  jsonc: "json",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  mts: "typescript",
  cts: "typescript",
  py: "python",
  pyi: "python",
  yml: "yaml",
  yaml: "yaml",
  html: "html",
  htm: "html",
  css: "css",
  scss: "css",
  less: "css",
  pdf: "pdf",
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  webp: "image",
  bmp: "image",
  ico: "image",
  svg: "svg",
  zip: "zip",
  gz: "zip",
  tar: "zip",
  tgz: "zip",
  "7z": "zip",
  db: "database",
  sqlite: "database",
  sqlite3: "database",
  sql: "database",
  toml: "toml",
  xml: "xml",
  csv: "table",
  tsv: "table",
  log: "log",
  lock: "lock",
  gitignore: "git",
  gitattributes: "git",
  txt: "document",
  text: "document",
  rst: "document",
  doc: "document",
  docx: "document"
};
var DOTFILE_MAP = {
  ".gitignore": "git",
  ".gitattributes": "git",
  ".git": "git",
  "license": "document",
  "licence": "document",
  "readme": "markdown",
  "makefile": "document",
  "dockerfile": "document"
};
function iconKeyFor(name, kind) {
  if (kind === "dir") return "folder";
  const lower = String(name || "").toLowerCase();
  if (DOTFILE_MAP[lower]) return DOTFILE_MAP[lower];
  const base = DOTFILE_MAP[lower.replace(/^readme(.|$)/, "readme")];
  if (base) return base;
  const dot = lower.lastIndexOf(".");
  const ext = dot >= 0 ? lower.slice(dot + 1) : "";
  if (ext && EXT_MAP[ext]) return EXT_MAP[ext];
  if (lower.startsWith(".") && EXT_MAP[lower.slice(1)]) return EXT_MAP[lower.slice(1)];
  return "file";
}
function fileIconSvg(name, kind) {
  const key = iconKeyFor(name, kind);
  return FILE_ICON_SVG[key] || FILE_ICON_SVG.file;
}

// node_modules/.pnpm/marked@18.4.1/node_modules/marked/lib/marked.esm.js
function X() {
  return { async: false, breaks: false, extensions: null, gfm: true, hooks: null, pedantic: false, renderer: null, silent: false, tokenizer: null, walkTokens: null };
}
var $ = X();
function Oe(l3) {
  $ = l3;
}
var W = { exec: () => null };
function Q(l3) {
  let e = [];
  return (t) => {
    let n = Math.max(0, Math.min(3, t - 1)), r = e[n];
    return r || (r = l3(n), e[n] = r), r;
  };
}
function h(l3, e = "") {
  let t = typeof l3 == "string" ? l3 : l3.source, n = { replace: (r, s) => {
    let i = typeof s == "string" ? s : s.source;
    return i = i.replace(x.caret, "$1"), t = t.replace(r, i), n;
  }, getRegex: () => new RegExp(t, e) };
  return n;
}
var Te = ((l3 = "") => {
  try {
    return !!new RegExp("(?<=1)(?<!1)" + l3);
  } catch {
    return false;
  }
})();
var Ge = "^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)";
var x = { codeRemoveIndent: /^(?: {0,3}\t| {1,4})/gm, listInterruptsParagraph: /^ {0,3}(?:[*+-]|0{0,8}1[.)])[ \t]+[^ \t\n]/, outputLinkReplace: /\\([\[\]])/g, indentCodeCompensation: /^( {1,3})(?:`{3}|~{3})/, beginningSpace: /^[ \t]{1,3}/, endingHash: /#$/, startingSpaceChar: /^ /, endingSpaceChar: / $/, endingSpaceTabChar: /[ \t]$/, nonSpaceChar: /[^ ]/, newLineCharGlobal: /\n/g, tabCharGlobal: /\t/g, leadingSpaceTab: /^[ \t]+/, multipleSpaceGlobal: /\s+/g, multipleSpaceTabGlobal: /[ \t\r\n]+/g, blankLine: /^[ \t]*$/, doubleBlankLine: /\n[ \t]*\n[ \t]*$/, textIndentedContinuation: /^(?:\n(?: {4}| {0,3}\t)[ \t]*[^ \t\n][^\n]*)+/, blockquoteStart: /^ {0,3}>/, blockquoteSetextReplace: /\n {0,3}((?:=+|-+)[ \t]*)(?=\n|$)/g, blockquoteSetextReplace2: /^ {0,3}>[ \t]?/gm, blockquoteMarkerWhitespace: /^( {0,3}>)(\t[ \t]*)/gm, blockquoteFenceOpen: /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/, blockquoteFenceClose: /^ {0,3}(`{3,}|~{3,})[ \t]*$/, blockquoteListItemStart: /^ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)/, nestedBlockMarker: /^ {0,3}(?:(?:[*+-]|\d{1,9}[.)])(?: |$)|> ?)/, listSetextUnderline: /^ {0,3}(?:=+|-+)[ \t]*$/, listReplaceNesting: /^ {1,4}(?=( {4})*[^ ])/g, listIsTask: /^\[[ xX]\][ \t]+\S/, listReplaceTask: /^\[[ xX]\][ \t]+/, listTaskCheckbox: /\[[ xX]\]/, anyLine: /\n.*\n/, hrefBrackets: /^<(.*)>$/, tableHeader: new RegExp(Ge + "(?:\\n|$)"), tableDelimiter: /[:|]/, tableContent: /[^ \t\r\n]/, tableAlignChars: /^\||\| *$/g, tableRowBlankLine: /\n[ \t]*$/, tableAlignRight: /^ *-+: *$/, tableAlignCenter: /^ *:-+: *$/, tableAlignLeft: /^ *:-+ *$/, startATag: /^<a /i, endATag: /^<\/a>/i, startPreScriptTag: /^<(pre|code|kbd|script)(\s|>)/i, endPreScriptTag: /^<\/(pre|code|kbd|script)(\s|>)/i, startAngleBracket: /^</, endAngleBracket: />$/, pedanticHrefTitle: /^([^'"]*[^\s])\s+(['"])(.*)\2/, unicodeAlphaNumeric: /[\p{L}\p{N}]/u, numericCharacterReference: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));/, numericCharacterReferenceOrAmpersand: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, escapeTest: /[&<>"']/, escapeReplace: /[&<>"']/g, escapeTestNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/, escapeReplaceNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, caret: /(^|[^\[])\^/g, percentDecode: /%25/g, findPipe: /\|/g, splitPipe: / \|/, slashPipe: /\\\|/g, carriageReturn: /\r\n|\r/g, spaceLine: /^ +$/gm, notSpaceStart: /^\S*/, endingNewline: /\n$/, listItemRegex: (l3) => new RegExp(`^( {0,3}${l3})((?:[	 ][^\\n]*)?(?:\\n|$))`), nextBulletRegex: Q((l3) => new RegExp(`^ {0,${l3}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`)), hrRegex: Q((l3) => new RegExp(`^ {0,${l3}}((?:-[ 	]*){3,}|(?:_[ 	]*){3,}|(?:\\*[ 	]*){3,})(?:\\n+|$)`)), fencesBeginRegex: Q((l3) => new RegExp(`^ {0,${l3}}(?:\`{3,}(?=[^\`\\n]*(?:\\n|$))|~~~)`)), headingBeginRegex: Q((l3) => new RegExp(`^ {0,${l3}}#{1,6}(?:[ \\t\\n]|$)`)), pedanticHeadingBeginRegex: Q((l3) => new RegExp(`^ {0,${l3}}#`)), htmlBeginRegex: Q((l3) => new RegExp(`^ {0,${l3}}(?:</?(?:${ye})(?:[ \\t]+|\\n|$|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)`, "i")), blockquoteBeginRegex: Q((l3) => new RegExp(`^ {0,${l3}}>`)), nestedContainerMarkers: /^(?: {0,3}(?:(?:[*+-]|\d{1,9}[.)])[ \t]+|>[ \t]?))+/, listTextInterrupt: /^(?:[><]|#{1,6}(?:[ \t]|$)|```|~~~|(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)|(?:=+|-+)[ \t]*$|(?:[-*_][ \t]*){3,}$)|\|/ };
var ct = /^(?:[ \t]*(?:\n|$))+/;
var ht = /^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/;
var dt = /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}(?:(?=`)\1`*|(?=~)\1~*)[ \t]*(?=\n|$)|$)/;
var ie = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/;
var gt = /^ {0,3}(#{1,6})(?=[ \t\n]|$)(.*)(?:\n+|$)/;
var oe = / {0,3}#{1,6}(?:[ \t\n]|$)/;
var Pe = / {0,3}(?:[*+-]|\d{1,9}[.)])/;
var ye = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
var ae = h(" {0,3}(?:</?(?:tag)(?:[ \\t]+|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)").replace("tag", ye).getRegex();
var Qe = /^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?![ \t]*\n|bull |fences|blockquote|heading|hr|html|table))+?)\n {0,3}(=+|-+)[ \t]*(?:\n+|$)/;
var We = (l3) => h(Qe).replace(/bull/g, Pe).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, l3).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/\|table/g, "").replace(/html/g, ae).getRegex();
var ve = We(oe);
var je = h(Qe).replace(/bull/g, Pe).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, oe).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/table/g, / {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).replace(/html/g, ae).getRegex();
var Se = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table|[ \t]+\n)[^\n]+)*)/;
var kt = /^[^\n]+/;
var _e = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\\n]|\n(?![ \t]*\n))+/;
var ft = h(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<(?:\\.|[^\n<>\\])*>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", _e).replace("title", /(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\\n]|\n(?!\n))*'|\((?:\\[\s\S]|[^()\\])*\))/).getRegex();
var xt = h(/^(bull)([ \t][^\n]*?)?(?:\n|$)/).replace(/bull/g, Pe).getRegex();
var Ce = /<!--(?:-?>|[\s\S]*?(?:-->|$))/;
var mt = h("^ {0,3}(?:<(script|pre|style|textarea)(?:[\\s>]|$)[\\s\\S]*?(?:</\\1>[^\\n]*\\n*|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>[^\\n]*\\n*|$)|<![A-Z][\\s\\S]*?(?:>[^\\n]*\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>[^\\n]*\\n*|$)|</?(tag)(?:[ \\t]+|\\n|/?>|$)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!(?:script|pre|style|textarea)(?![a-z0-9-]))([a-z][a-z0-9-]*)(?:attribute)*?[ \\t]*/?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</[a-z][a-z0-9-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))", "i").replace("comment", Ce).replace("tag", ye).replace("attribute", /[ \t]+[a-zA-Z:_][\w.:-]*(?:[ \t]*=[ \t]*"[^"\n]*"|[ \t]*=[ \t]*'[^'\n]*'|[ \t]*=[ \t]*[^\s"'=<>`]+)?/).getRegex();
var $e = (l3, e = oe) => h(Se).replace("hr", ie).replace("heading", e).replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", l3).replace("html", ae).getRegex();
var bt = $e(x.listInterruptsParagraph);
var Ue = / {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|\n|$)/;
var Rt = $e(Ue);
var Ze = / {0,3}> ?(?:(?!blank)(paragraph)|[^\n]*)(?:\n|$)/;
var Ke = (l3) => h(/^(first)(?:next)*/).replace("first", h(Ze).replace("blank", /[ \t]*(?:\n|$)| {4}/).getRegex()).replace("next", h(Ze).replace("blank", /[ \t]*(?:\n|$)/).getRegex()).replace(/paragraph/g, l3).getRegex();
var Ot = Ke(Rt);
var Ie = { blockquote: Ot, code: ht, def: ft, fences: dt, heading: gt, hr: ie, html: mt, lheading: ve, lheadingAfterDef: h(ve).replace("(?: {4}| {0,3}\\t)|", "").getRegex(), list: xt, newline: ct, paragraph: bt, table: W, text: kt };
var Tt = h(Ge + "(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr", ie).replace("heading", oe).replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", " {0,3}(?:[*+-]|0{0,8}1[.)])[ \\t]").replace("html", ae).getRegex();
var wt = { ...Ie, lheading: je, lheadingAfterDef: h(je).replace("(?: {4}| {0,3}\\t)|", "").getRegex(), table: Tt, paragraph: h(Se).replace("hr", ie).replace("heading", oe).replace("|lheading", "").replace("table", x.tableHeader).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", x.listInterruptsParagraph).replace("html", ae).getRegex() };
var Xe = / {0,3}#{1,6}(?:\s|$)/;
var Pt = We(Xe);
var yt = { ...Ie, blockquote: Ke($e(Ue, Xe)), html: h(`^ *(?:comment(?: *\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1>(?: *\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?>(?: *\\n{2,}|\\s*$))`).replace("comment", Ce).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(), def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/, heading: /^(#{1,6})(.*)(?:\n+|$)/, fences: W, lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/, paragraph: h(Se).replace("hr", ie).replace("heading", ` *#{1,6} *[^
]`).replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("|tag", "").replace("lheading", Pt).getRegex() };
var St = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/;
var _t = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/;
var Ve = /^( {2,}|\\)\n(?!\s*$)[ \t]*/;
var Ct = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/;
var M = /[\p{P}\p{S}]/u;
var V = /[\s\p{P}\p{S}]/u;
var J = /[^\s\p{P}\p{S}]/u;
var $t = h(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, V).getRegex();
var It = /[\p{Pi}\p{Ps}"']/u;
var Je = /(?!~)[\p{P}\p{S}]/u;
var Lt = /(?!~)[\s\p{P}\p{S}]/u;
var At = /(?:[^\s\p{P}\p{S}]|~)/u;
var Et = h(/link|precode-code|html/, "g").replace("link", /\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-", Te ? "(?<!`)()" : "(^^|[^`])").replace("code", /(?<b>`+)[^`]+\k<b>(?!`)/).replace("html", /<(?! )[^<>]*?>/).getRegex();
var Ye = /^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/;
var zt = h(Ye, "u").replace(/punct/g, M).getRegex();
var Mt = h(Ye, "u").replace(/punct/g, Je).getRegex();
var Bt = /^(?:\*+(?:((?!\*)(?!openQuote)punct)|([^\s*]))?)|^_+(?:((?!_)(?!openQuote)punct)|([^\s_]))?/;
var Dt = h(Bt, "u").replace(/openQuote/g, It).replace(/punct/g, M).getRegex();
var et = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)";
var qt = h(et, "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Ht = h(et, "gu").replace(/\(\?=\[\\s\]\|\$\)/g, "(?=~*(?:[\\s]|$))").replace(/\(\?=punctSpace\|\$\)/g, "(?=~*(?:punctSpace|$))").replace(/\(\?=notPunctSpace\)/g, `(?=~*${J.source})`).replace(/\(\?=punct\)/g, "(?=~*punct)").replace(/notPunctSpace/g, At).replace(/punctSpace/g, Lt).replace(/punct/g, Je).getRegex();
var vt = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)[\\s](\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|(?:(?!\\*)punct|notPunctSpace)(\\*+)(?!\\*)(?=notPunctSpace)";
var jt = h(vt, "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Zt = h("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)", "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Nt = "^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)[\\s](_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)|(?:(?!_)punct|notPunctSpace)(_+)(?!_)(?=notPunctSpace)";
var Ft = h(Nt, "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Gt = h(/^~~?(?:((?!~)punct)|[^\s~])/, "u").replace(/punct/g, M).getRegex();
var Qt = "^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)";
var Wt = h(Qt, "gu").replace(/notPunctSpace/g, J).replace(/punctSpace/g, V).replace(/punct/g, M).getRegex();
var Ut = h(/\\(punct)/, "gu").replace(/punct/g, M).getRegex();
var Kt = h(/(`+)(?:[^`]|[^`][\s\S]*?[^`])\1(?!`)|`+|\\(punct)/, "gu").replace(/punct/g, M).getRegex();
var Xt = h(/^<(scheme:[^ \x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex();
var Vt = h(Ce).replace("(?:-->|$)", "-->").getRegex();
var Jt = h("^comment|^</[a-zA-Z][a-zA-Z0-9-]*\\s*>|^<[a-zA-Z][a-zA-Z0-9-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment", Vt).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex();
var tt = /\[(?:\\[\s\S]|[^\[\]\\])*\]/;
var de = h(/(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/).replace("brackets", tt).getRegex();
var ge = /\\[^ \t\n\x00-\x1f]|\\(?=[ \t\n])|[^ \t\n\x00-\x1f\\()]/;
var Yt = h(/\((?:char)*\)/).replace("char", ge).getRegex();
var en = h(/\((?:char|p1)*\)/).replace("char", ge).replace("p1", Yt).getRegex();
var tn = h(/\((?:char|p2)*\)/).replace("char", ge).replace("p2", en).getRegex();
var nn = h(/(?!<)(?:char|p3)+/).replace("char", ge).replace("p3", tn).getRegex();
var rn = h(/^!?\[(label)\]\([ \t\n]*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?[ \t\n]*\)/).replace("label", de).replace("href", h(/<(?:\\.|[^\n<>\\])*>|bareHref|(?=\))/).replace("bareHref", nn).getRegex()).replace("title", /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^()\\])*\)/).getRegex();
var sn = h(/^!?\[(label)\]\[(ref)\]/).replace("label", de).replace("ref", _e).getRegex();
var on = h(/^!?\[(ref)\](?:\[\])?/).replace("ref", _e).getRegex();
var Ne = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\]){1,999}/;
var an = h(/(?:[^\[\]\\`]*(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\]))){0,999}?[^\[\]\\`]*?/).replace("brackets", tt).getRegex();
var ln = h("reflink|nolink(?!\\()", "g").replace("reflink", h(/^!?\[(label)\]\[(ref)\]/).replace("label", an).replace("ref", Ne).getRegex()).replace("nolink", h(/^!?\[(ref)\](?:\[\])?/).replace("ref", Ne).getRegex()).getRegex();
var Fe = /[hH][tT][tT][pP][sS]?|[fF][tT][pP]/;
var un = /[A-Za-z0-9._+-]+@[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/;
var pn = h(/(?:mailto:email|xmpp:email(?:\/[A-Za-z0-9@.]+)?)/).replace(/email/g, un).getRegex();
var Le = { _backpedal: W, anyPunctuation: Ut, anyPunctuationOutsideCode: Kt, autolink: Xt, blockSkip: Et, br: Ve, code: _t, del: W, delLDelim: W, delRDelim: W, emStrongLDelim: zt, emStrongRDelimAst: qt, emStrongRDelimUnd: Zt, escape: St, link: rn, nolink: on, punctuation: $t, reflink: sn, reflinkSearch: ln, tag: Jt, text: Ct, url: W };
var cn = { ...Le, emStrongLDelim: Dt, emStrongRDelimAst: jt, emStrongRDelimUnd: Ft, link: h(/^!?\[(label)\]\((.*?)\)/).replace("label", de).getRegex(), reflink: h(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", de).getRegex() };
var we = { ...Le, emStrongRDelimAst: Ht, emStrongLDelim: Mt, delLDelim: Gt, delRDelim: Wt, url: h(/^emailProtocol|^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("emailProtocol", pn).replace("protocol", Fe).replace("email", /[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/).getRegex(), _backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/, del: /^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/, text: h(/^(?:[A-Za-z0-9.+-]+(?=@)|[^a-zA-Z0-9](?=emailProtocol)|(`+|~+|[^`~])(?:(?=[`~])|(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocolStart(?:protocol):\/\/|wwwStart|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9](?=emailProtocol)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@))))/).replace("protocolStart", Te ? "(?<![a-zA-Z])" : "").replace("protocol", Fe).replace(/emailProtocol/g, /(?:mailto|xmpp):/).replace("wwwStart", Te ? "(?<![^\\s*_~(])www\\." : "www\\.").getRegex() };
var hn = { ...we, br: h(Ve).replace("{2,}", "*").getRegex(), text: h(we.text).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex() };
var le = { normal: Ie, gfm: wt, pedantic: yt };
var Y = { normal: Le, gfm: we, breaks: hn, pedantic: cn };
var dn = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
var nt = (l3) => dn[l3];
function P(l3, e) {
  if (e) {
    if (x.escapeTest.test(l3)) return l3.replace(x.escapeReplace, nt);
  } else if (x.escapeTestNoEncode.test(l3)) return l3.replace(x.escapeReplaceNoEncode, nt);
  return l3;
}
function st(l3) {
  return x.numericCharacterReference.test(l3) ? l3.replace(x.numericCharacterReferenceOrAmpersand, (e, t, n) => {
    if (t === void 0 && n === void 0) return "&amp;";
    let r = t === void 0 ? Number.parseInt(n, 16) : Number.parseInt(t, 10);
    return r === 0 || r > 1114111 || r >= 55296 && r <= 57343 ? "�" : r === 38 ? "&amp;" : String.fromCodePoint(r);
  }) : l3;
}
function Ae(l3) {
  try {
    l3 = encodeURI(l3).replace(x.percentDecode, "%");
  } catch {
    return null;
  }
  return l3;
}
function ke(l3, e) {
  let t = l3.replace(x.findPipe, (s, i, o) => {
    let a = false, p = i;
    for (; --p >= 0 && o[p] === "\\"; ) a = !a;
    return a ? "|" : " |";
  }), n = t.split(x.splitPipe), r = 0;
  if (x.tableContent.test(n[0]) || n.shift(), n.length > 0 && !x.tableContent.test(n[n.length - 1]) && n.pop(), e) if (n.length > e) n.splice(e);
  else for (; n.length < e; ) n.push("");
  for (; r < n.length; r++) {
    let s = n[r], i = s.search(x.tableContent);
    if (i === -1) {
      n[r] = "";
      continue;
    }
    let o = s.length;
    for (; !x.tableContent.test(s[o - 1]); ) o--;
    n[r] = s.slice(i, o).replace(x.slashPipe, "|");
  }
  return n;
}
function B(l3, e, t) {
  let n = l3.length;
  if (n === 0) return "";
  let r = 0;
  for (; r < n; ) {
    let s = l3.charAt(n - r - 1);
    if (s === e && !t) r++;
    else if (s !== e && t) r++;
    else break;
  }
  return l3.slice(0, n - r);
}
function Ee(l3) {
  let e = l3.split(`
`), t = e.length - 1;
  for (; t >= 0 && x.blankLine.test(e[t]); ) t--;
  return e.length - t <= 2 ? l3 : e.slice(0, t + 1).join(`
`);
}
function te(l3, e = false) {
  let t = e ? x.multipleSpaceGlobal : x.multipleSpaceTabGlobal;
  return l3.trim().replace(t, " ").toLowerCase().toUpperCase().toLowerCase();
}
function ze(l3, e) {
  if (l3.indexOf(e[0]) === -1 && l3.indexOf(e[1]) === -1) return -1;
  let t = 0;
  for (let n = 0; n < l3.length; n++) if (l3[n] === "\\") n++;
  else if (l3[n] === e[0]) t++;
  else if (l3[n] === e[1] && (t--, t < 0)) return n;
  return t > 0 ? -2 : -1;
}
var ee = /* @__PURE__ */ new WeakMap();
function Me(l3) {
  let e = { "*": -1, _: -1 }, t = -1, n = l3.length;
  for (let r = 0; r < n; r++) {
    let s = l3[r];
    if (s !== "*" && s !== "_" && s !== "~") continue;
    let i = r === 0 ? `
` : l3[r - 1], o = r + 1;
    for (; o < n && l3[o] === s; ) o++;
    i !== " " && i !== "	" && i !== `
` && i !== "\r" && i !== "\f" && (s === "~" ? t = r : e[s] = r), r = o - 1;
  }
  return { maskedSrc: l3, lastPossibleEmStrongCloserIndex: e, lastPossibleDelCloserIndex: t };
}
function it(l3, e) {
  let t = Me(e), n = ee.get(l3);
  n ? n.push(t) : ee.set(l3, [t]);
}
function ot(l3) {
  let e = ee.get(l3);
  e && (e.pop(), e.length === 0 && ee.delete(l3));
}
function fe(l3, e, t) {
  let n = ee.get(l3)?.at(-1);
  return n && n.maskedSrc === e ? n.lastPossibleEmStrongCloserIndex[t] : Me(e).lastPossibleEmStrongCloserIndex[t];
}
function xe(l3, e) {
  let t = ee.get(l3)?.at(-1);
  return t && t.maskedSrc === e ? t.lastPossibleDelCloserIndex : Me(e).lastPossibleDelCloserIndex;
}
function ne(l3, e = 0) {
  let t = e, n = "";
  for (let r of l3) if (r === "	") {
    let s = 4 - t % 4;
    n += " ".repeat(s), t += s;
  } else n += r, t++;
  return n;
}
function at(l3) {
  let e, t = false;
  return l3.map((n) => {
    if (t) return n;
    let { depth: r, expanded: s, keptIndent: i, content: o } = gn(n, e?.depth ?? 1 / 0);
    if (e?.depth !== r && (e = void 0), e) {
      let p = x.blockquoteFenceClose.exec(o)?.[1];
      return !p || p[0] !== e.marker[0] || p.length < e.marker.length ? i : (e = void 0, s);
    }
    if (t = x.blockquoteListItemStart.test(o), t) return n;
    let a = x.blockquoteFenceOpen.exec(o)?.[1];
    return a && (e = { marker: a, depth: r }), s;
  }).join(`
`);
}
function gn(l3, e) {
  let t = 0, n = 0, r = 0, s = 0, i = "";
  for (; r < e; ) {
    let u = t, d = n;
    for (; l3[u] === " " || l3[u] === "	"; ) d += rt(l3[u], d), u++;
    if (l3[u] !== ">" || d - s > 3) break;
    i += " ".repeat(d - n) + ">", r++, t = u + 1, n = d + 1, s = l3[t] === " " || l3[t] === "	" ? n + 1 : n;
  }
  if (r === 0) return { depth: r, expanded: l3, keptIndent: l3, content: l3 };
  let o = "", a = "";
  for (; (l3[t] === " " || l3[t] === "	") && n < s + 4; ) {
    let u = rt(l3[t], n);
    o += " ".repeat(u), a += n < s && u > 1 ? " ".repeat(u) : l3[t], n += u, t++;
  }
  let p = l3.slice(t);
  return { depth: r, expanded: i + o + p, keptIndent: i + a + p, content: " ".repeat(Math.max(0, n - s)) + p };
}
function rt(l3, e) {
  return l3 === "	" ? 4 - e % 4 : 1;
}
function kn(l3, e) {
  let t = "";
  for (let n = 0; n < l3.length; n++) {
    if (l3[n] === "`") {
      let r = e.inline.code.exec(l3.slice(n));
      if (r) {
        t += r[0], n += r[0].length - 1;
        continue;
      }
    }
    if (l3[n] === "\\" && (l3[n + 1] === "[" || l3[n + 1] === "]")) {
      t += l3[n + 1], n++;
      continue;
    }
    t += l3[n];
  }
  return t;
}
function lt(l3, e, t, n, r) {
  let s = e.href, i = e.title || null, o = kn(l3[1], r), a = l3[0].charAt(0) === "!", p = n.state.inLink, u = n.state.linkEmitted, d = n.state.inRawBlock;
  n.state.inLink = true, n.state.linkEmitted = false;
  let k = n.inlineTokens(o), g = n.state.linkEmitted;
  if (n.state.linkEmitted = u, n.state.inLink = p, !a) {
    if (g) {
      n.state.inRawBlock = d;
      return;
    }
    n.state.linkEmitted = true;
  }
  return { type: a ? "image" : "link", raw: t, href: s, title: i, text: o, tokens: k };
}
function fn(l3, e, t, n) {
  let r = l3.match(t.other.indentCodeCompensation);
  if (r === null) return e;
  let s = r[1].length;
  return e.split(`
`).map((i) => {
    let o = i.match(t.other.beginningSpace);
    if (o === null) return i;
    let [a] = o, p = a.indexOf("	");
    if (p !== -1 && p < s) {
      if (n) return " ".repeat(4 - s) + i.slice(p + 1);
      if (l3[s] === "~") return i;
    }
    return i.slice(Math.min(a.length, s));
  }).join(`
`);
}
function ut(l3, e, t) {
  let n = l3, r;
  for (; !e.test(n) && (r = t.other.nestedBlockMarker.exec(n)); ) n = n.slice(r[0].length);
  return n;
}
function pt(l3, e, t, n) {
  if (!e.includes("<")) return false;
  for (let r = 0; r < e.length; r++) {
    if (e[r] === "\\") {
      r++;
      continue;
    }
    if (e[r] === "`") {
      let o = n.inline.code.exec(e.slice(r));
      if (o) {
        r += o[0].length - 1;
        continue;
      }
    }
    if (e[r] !== "<") continue;
    let s = l3.slice(t + r), i = n.inline.tag.exec(s) || n.inline.autolink.exec(s);
    if (i) {
      if (i[0].length > e.length - r) return true;
      r += i[0].length - 1;
    }
  }
  return false;
}
var I = class {
  options;
  rules;
  lexer;
  constructor(e) {
    this.options = e || $;
  }
  space(e) {
    let t = this.rules.block.newline.exec(e);
    if (t && t[0].length > 0) return { type: "space", raw: t[0] };
  }
  code(e) {
    if (!this.options.pedantic && this.lexer?.state.lastToken?.type === "def") return;
    let t = this.rules.block.code.exec(e);
    if (t) {
      let n = this.options.pedantic ? t[0] : Ee(t[0]), r = n.replace(this.rules.other.codeRemoveIndent, "");
      return { type: "code", raw: n, codeBlockStyle: "indented", text: r };
    }
  }
  fences(e) {
    let t = this.rules.block.fences.exec(e);
    if (t) {
      let n = t[0], r = fn(n, t[3] || "", this.rules, this.lexer.state.top && !this.lexer.state.inBlockquote);
      t[3] !== void 0 && (r === "" || r.endsWith(`
`)) && (r += `
`);
      let s = t[2];
      if (s) {
        let i = 0, o = s.length;
        for (; i < o && (s[i] === " " || s[i] === "	"); ) i++;
        for (; o > i && (s[o - 1] === " " || s[o - 1] === "	"); ) o--;
        s = s.slice(i, o).replace(this.rules.inline.anyPunctuation, "$1");
      }
      return { type: "code", raw: n, lang: s, text: r };
    }
  }
  heading(e) {
    let t = this.rules.block.heading.exec(e);
    if (t) {
      let n = t[2].trim();
      if (this.rules.other.endingHash.test(n)) {
        let r = B(n, "#");
        (this.options.pedantic || !r || this.rules.other.endingSpaceTabChar.test(r)) && (n = r.trim());
      }
      return { type: "heading", raw: B(t[0], `
`), depth: t[1].length, text: n, tokens: this.lexer.inline(n) };
    }
  }
  hr(e) {
    let t = this.rules.block.hr.exec(e);
    if (t) return { type: "hr", raw: B(t[0], `
`) };
  }
  blockquote(e) {
    let t = this.rules.block.blockquote.exec(e);
    if (t) {
      let n = B(t[0], `
`).split(`
`), r = "", s = "", i = [];
      for (; n.length > 0; ) {
        let o = false, a = [], p;
        for (p = 0; p < n.length; p++) if (this.rules.other.blockquoteStart.test(n[p])) a.push(n[p]), o = true;
        else if (!o) a.push(n[p]);
        else break;
        n = n.slice(p);
        let u = a.join(`
`), k = (this.lexer.state.top && !this.lexer.state.inBlockquote && u.includes("	") ? at(a) : u).replace(this.rules.other.blockquoteMarkerWhitespace, (R, _, b) => b.startsWith(" ") ? _ + " " + b.slice(1) : _ + ne(b, _.length)).replace(this.rules.other.blockquoteSetextReplace, `
    $1`).replace(this.rules.other.blockquoteSetextReplace2, "");
        r = r ? `${r}
${u}` : u, s = s ? `${s}
${k}` : k;
        let g = this.lexer.state.top, c = this.lexer.state.inBlockquote, O = this.lexer.state.lastToken;
        if (this.lexer.state.top = true, this.lexer.state.inBlockquote = true, this.lexer.blockTokens(k, i, true), this.lexer.state.top = g, this.lexer.state.inBlockquote = c, n.length === 0) break;
        let m = i.length - 1;
        for (; !this.options.pedantic && m >= 0 && i[m].type === "space"; ) m--;
        let w = i[m], f = i.slice(m + 1).map((R) => R.raw).join("");
        if (w?.type === "code" || w?.type === "heading" || w?.type === "hr" || w?.type === "html" || w?.type === "table") break;
        if (w?.type === "blockquote") {
          let R = w, _ = n.join(`
`), b = R.raw + f + `
` + _.replace(this.rules.other.blockquoteSetextReplace2, "");
          this.lexer.state.inBlockquote = true, this.lexer.state.lastToken = i[m - 1];
          let L = this.blockquote(b);
          this.lexer.state.inBlockquote = c, this.lexer.state.lastToken = O, i.splice(m, i.length - m, L);
          let A = b.substring(L.raw.length).replace(/^\n/, ""), E = A ? A.split(`
`).length : 0, Z = E ? n.slice(0, -E) : n;
          if (Z.length > 0 && (r = `${r}
${Z.join(`
`)}`), s = s.substring(0, s.length - f.length - R.text.length) + L.text, n = n.slice(Z.length), n.length > 0 && this.rules.other.blockquoteStart.test(n[0])) continue;
          break;
        } else if (w?.type === "list") {
          let R = w, _ = R.raw + f + `
` + n.join(`
`);
          this.lexer.state.inBlockquote = true, this.lexer.state.lastToken = i[m - 1];
          let b = this.list(_);
          this.lexer.state.top = g, this.lexer.state.inBlockquote = c, this.lexer.state.lastToken = O, i.splice(m, i.length - m, b);
          let L = R.raw.length + f.length, A = b.raw.length > L ? _.slice(L + 1, b.raw.length).split(`
`).length : 0;
          if (A > 0) {
            let E = n.slice(0, A).join(`
`);
            r = `${r}
${E}`, s = `${s}
${E}`;
          }
          if (n = n.slice(A), n.length > 0 && !this.rules.other.blockquoteStart.test(n[0])) break;
          continue;
        }
      }
      return { type: "blockquote", raw: r, tokens: i, text: s };
    }
  }
  list(e) {
    let t = this.rules.block.list.exec(e);
    if (t) {
      if (!this.options.pedantic && this.lexer.state.lastToken?.type === "text" && !this.rules.other.listInterruptsParagraph.test(e)) return;
      let n = e, r = () => n.length - e.length, s = t[1].trim(), i = s.length > 1, o = { type: "list", raw: "", ordered: i, start: i ? +s.slice(0, -1) : "", loose: false, items: [] };
      s = i ? `\\d{1,9}\\${s.slice(-1)}` : `\\${s}`, this.options.pedantic && (s = i ? s : "[*+-]");
      let a = this.rules.other.listItemRegex(s), p = false;
      for (; e; ) {
        let g = false, c = "";
        if (!(t = a.exec(e)) || this.rules.block.hr.test(e)) break;
        let O = r();
        e = e.substring(t[0].length);
        let m = t[2].split(`
`, 1)[0], w = t[1].length, f = this.options.pedantic ? ne(m, w) : m.replace(this.rules.other.leadingSpaceTab, (A) => ne(A, w)), R = e.split(`
`, 1)[0], _ = !f.trim(), b = 0;
        if (this.options.pedantic ? (b = 2, c = f.trimStart()) : _ ? b = w + 1 : (b = f.search(this.rules.other.nonSpaceChar), b = b > 4 ? 1 : b, c = f.slice(b), f = c, b += w), _ && this.rules.other.blankLine.test(R) && (e = e.substring(R.length + 1), g = true), !g) {
          let A = this.rules.other.nextBulletRegex(b), E = this.rules.other.hrRegex(b), Z = this.rules.other.fencesBeginRegex(b), G = this.options.pedantic ? this.rules.other.pedanticHeadingBeginRegex(b) : this.rules.other.headingBeginRegex(b), re = this.rules.other.htmlBeginRegex(b), pe = this.rules.other.blockquoteBeginRegex(b), ce = false, N = this.options.pedantic ? -2 : -1, De = 0, he = 0;
          for (; e; ) {
            let qe = e.split(`
`, 1)[0], q;
            if (R = qe, this.options.pedantic ? (R = R.replace(this.rules.other.listReplaceNesting, "  "), q = R) : q = R.replace(this.rules.other.leadingSpaceTab, (H) => ne(H)), Z.test(R) || G.test(R) || re.test(R) || pe.test(R) || A.test(R) || E.test(R)) break;
            if (q.search(this.rules.other.nonSpaceChar) >= b || !R.trim()) c += `
` + q.slice(b), ce = false;
            else {
              if (_) break;
              if (N > -2 && he <= c.length) {
                for (let C of c.slice(he).split(`
`)) {
                  let K = C.search(this.rules.other.nonSpaceChar);
                  if (N >= 0 && K >= 0 && (K >= N + 4 || !this.rules.other.listTextInterrupt.test(C.slice(K)))) continue;
                  N = -1;
                  let v = C.includes("	") ? C : ut(C, E, this.rules), se = v.search(this.rules.other.nonSpaceChar);
                  if (se < 0 || se > 3) continue;
                  let Re = v.slice(se);
                  if (!this.rules.other.listTextInterrupt.test(Re)) N = C.length - Re.length, De = v === C ? N + 4 : 0;
                  else if ("`~<".includes(Re[0])) {
                    N = -2;
                    break;
                  }
                }
                he = c.length + 1;
              }
              let H = f;
              if (!this.options.pedantic && !c.includes(`
`) && !f.includes("	") && (H = ut(f, E, this.rules), !H.trim())) break;
              let me = H.replace(this.rules.other.tabCharGlobal, "    ").search(this.rules.other.nonSpaceChar) >= 4;
              if (me && N < 0 || Z.test(H) || G.test(H) || re.test(H) || E.test(H)) break;
              if (!this.options.pedantic && !ce) {
                let C = f.replace(this.rules.other.nestedContainerMarkers, "");
                if (this.rules.block.fences.test(C) || this.rules.block.heading.test(C) || this.rules.block.hr.test(C)) break;
              }
              let He = !this.options.pedantic && this.rules.other.listSetextUnderline.test(R) && (me || !R.includes("	") && this.rules.block.lheading.test(`${f}
${R}`)) ? " ".repeat(me ? De : 4) + R.trimStart() : R, be = !this.options.pedantic && !ce && q.startsWith("    ") ? this.rules.block.list.exec(f) : null;
              if (be?.[2]) {
                let C = be[1].length, K = be[2].replace(this.rules.other.leadingSpaceTab, (se) => ne(se, C)), v = K.search(this.rules.other.nonSpaceChar);
                v > 0 && v <= 4 && !this.rules.other.nestedBlockMarker.test(K.slice(v)) && q.search(this.rules.other.nonSpaceChar) >= C + v && this.rules.other.listInterruptsParagraph.test(q.slice(C + v)) && (He = `    ${q}`);
              }
              c += `
` + He, he = c.length + 1, ce = true;
            }
            _ = !R.trim(), e = e.substring(qe.length + 1), f = q.slice(b);
          }
        }
        let L = n.slice(O, r());
        o.loose || (p ? o.loose = true : this.rules.other.doubleBlankLine.test(L) && (p = true)), o.items.push({ type: "list_item", raw: L, task: !!this.options.gfm && this.rules.other.listIsTask.test(c), loose: false, text: c, tokens: [] });
      }
      let u = o.items.at(-1);
      if (u) u.raw = u.raw.trimEnd(), u.text = u.text.trimEnd();
      else return;
      o.raw = n.slice(0, r()).trimEnd();
      let d = [], k = this.lexer.state.top;
      for (let g of o.items) if (this.lexer.state.top = false, d.push(this.lexer.inlineQueue.length), g.tokens = this.lexer.blockTokens(g.text, []), !o.loose) {
        let c = g.tokens.filter((m) => m.type === "space"), O = c.length > 0 && c.some((m) => this.rules.other.anyLine.test(m.raw));
        o.loose = O;
      }
      this.lexer.state.top = k;
      for (let g = 0; g < o.items.length; g++) {
        let c = o.items[g], O = c.tokens[0];
        if (c.task && (O?.type === "text" || O?.type === "paragraph")) {
          c.text = c.text.replace(this.rules.other.listReplaceTask, ""), O.raw = O.raw.replace(this.rules.other.listReplaceTask, ""), O.text = O.text.replace(this.rules.other.listReplaceTask, "");
          let m = this.lexer.inlineQueue;
          for (let f = d[g]; f < m.length; f++) if (m[f].tokens === O.tokens) {
            m[f].src = m[f].src.replace(this.rules.other.listReplaceTask, "");
            break;
          }
          let w = this.rules.other.listTaskCheckbox.exec(c.raw);
          if (w) {
            let f = { type: "checkbox", raw: w[0] + " ", checked: w[0] !== "[ ]" };
            c.checked = f.checked, o.loose ? c.tokens[0] && ["paragraph", "text"].includes(c.tokens[0].type) && "tokens" in c.tokens[0] && c.tokens[0].tokens ? (c.tokens[0].raw = f.raw + c.tokens[0].raw, c.tokens[0].text = f.raw + c.tokens[0].text, c.tokens[0].tokens.unshift(f)) : c.tokens.unshift({ type: "paragraph", raw: f.raw, text: f.raw, tokens: [f] }) : c.tokens.unshift(f);
          }
        } else c.task && (c.task = false);
      }
      if (o.loose) for (let g of o.items) {
        g.loose = true;
        for (let c of g.tokens) c.type === "text" && (c.type = "paragraph");
      }
      return o;
    }
  }
  html(e) {
    let t = this.rules.block.html.exec(e);
    if (t) {
      let n = this.lexer.state.lastToken?.type;
      if (!this.options.pedantic && (n === "paragraph" || n === "text") && !this.rules.other.htmlBeginRegex(4).test(e)) return;
      let r = Ee(t[0]);
      return { type: "html", block: true, raw: r, pre: t[1] === "pre" || t[1] === "script" || t[1] === "style", text: r };
    }
  }
  def(e) {
    let t = this.rules.block.def.exec(e);
    if (t) {
      if (!this.rules.other.startAngleBracket.test(t[2]) && ze(t[2], "()") !== -1) return;
      let n = te(t[1], this.options.pedantic), r = t[2] ? t[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "", s = t[3] ? t[3].substring(1, t[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : t[3];
      return { type: "def", tag: n, raw: B(t[0], `
`), href: r, title: s };
    }
  }
  table(e) {
    let t, n;
    if (this.options.gfm && !this.options.pedantic) {
      let o = this.rules.other.tableHeader.exec(e);
      if (!o || !this.rules.other.tableDelimiter.test(o[2]) || (t = ke(o[1]), n = o[2].replace(this.rules.other.tableAlignChars, "").split("|"), t.length !== n.length)) return;
    }
    let r = this.rules.block.table.exec(e);
    if (!r || !this.rules.other.tableDelimiter.test(r[2])) return;
    t ??= ke(r[1]), n ??= r[2].replace(this.rules.other.tableAlignChars, "").split("|");
    let s = this.rules.other.tableContent.test(r[3] ?? "") ? r[3].replace(this.rules.other.tableRowBlankLine, "").split(`
`) : [], i = { type: "table", raw: B(r[0], `
`), header: [], align: [], rows: [] };
    if (t.length === n.length) {
      for (let o of n) this.rules.other.tableAlignRight.test(o) ? i.align.push("right") : this.rules.other.tableAlignCenter.test(o) ? i.align.push("center") : this.rules.other.tableAlignLeft.test(o) ? i.align.push("left") : i.align.push(null);
      for (let o = 0; o < t.length; o++) i.header.push({ text: t[o], tokens: this.lexer.inline(t[o]), header: true, align: i.align[o] });
      for (let o of s) i.rows.push(ke(o, i.header.length).map((a, p) => ({ text: a, tokens: this.lexer.inline(a), header: false, align: i.align[p] })));
      return i;
    }
  }
  lheading(e) {
    let n = (!this.options.pedantic && this.lexer?.state.lastToken?.type === "def" ? this.rules.block.lheadingAfterDef : this.rules.block.lheading).exec(e);
    if (n) {
      let r = n[1].trim();
      return { type: "heading", raw: B(n[0], `
`), depth: n[2].charAt(0) === "=" ? 1 : 2, text: r, tokens: this.lexer.inline(r) };
    }
  }
  paragraph(e) {
    let t = this.rules.block.paragraph.exec(e);
    if (t) {
      let n = t[1].charAt(t[1].length - 1) === `
` ? t[1].slice(0, -1) : t[1];
      return { type: "paragraph", raw: t[0], text: n, tokens: this.lexer.inline(n) };
    }
  }
  text(e) {
    let t = this.rules.block.text.exec(e);
    if (t) {
      let n = t[0], r = t[0], s = this.rules.other.textIndentedContinuation.exec(e.slice(n.length));
      return s && (n += s[0], r += s[0].replace(this.rules.other.codeRemoveIndent, "")), { type: "text", raw: n, text: r, tokens: this.lexer.inline(r) };
    }
  }
  escape(e) {
    if (e.charCodeAt(0) !== 92) return;
    let t = this.rules.inline.escape.exec(e);
    if (t) return { type: "escape", raw: t[0], text: t[1] };
  }
  tag(e) {
    if (e.charCodeAt(0) !== 60) return;
    let t = this.rules.inline.tag.exec(e);
    if (t) return !this.lexer.state.inLink && this.rules.other.startATag.test(t[0]) ? this.lexer.state.inLink = true : this.lexer.state.inLink && this.rules.other.endATag.test(t[0]) && (this.lexer.state.inLink = false), !this.lexer.state.inRawBlock && this.rules.other.startPreScriptTag.test(t[0]) ? this.lexer.state.inRawBlock = true : this.lexer.state.inRawBlock && this.rules.other.endPreScriptTag.test(t[0]) && (this.lexer.state.inRawBlock = false), { type: "html", raw: t[0], inLink: this.lexer.state.inLink, inRawBlock: this.lexer.state.inRawBlock, block: false, text: t[0] };
  }
  link(e) {
    if (this.lexer.state.linkParenPossible === false) return;
    let t = e.charCodeAt(0);
    if (t !== 91 && t !== 33) return;
    let n = this.rules.inline.link.exec(e);
    if (n) {
      let r = n[0].charAt(0) === "!" ? 2 : 1;
      if (!this.options.pedantic && pt(e, n[1], r, this.rules)) return;
      let s = n[2].trim();
      if (!this.options.pedantic && this.rules.other.startAngleBracket.test(s)) {
        if (!this.rules.other.endAngleBracket.test(s)) return;
        let p = B(s.slice(0, -1), "\\");
        if ((s.length - p.length) % 2 === 0) return;
      } else {
        let p = ze(n[2], "()");
        if (p === -2) return;
        if (p > -1) {
          let d = (n[0].indexOf("!") === 0 ? 5 : 4) + n[1].length + p;
          n[2] = n[2].substring(0, p), n[0] = n[0].substring(0, d).trim(), n[3] = "";
        }
      }
      let i = B(n[0].slice(0, -1), "\\");
      if ((n[0].length - i.length) % 2 === 0) return;
      let o = n[2], a = "";
      if (this.options.pedantic) {
        let p = this.rules.other.pedanticHrefTitle.exec(o);
        p && (o = p[1], a = p[3]);
      } else a = n[3] ? n[3].slice(1, -1) : "";
      return this.options.pedantic && (o = o.trim()), this.rules.other.startAngleBracket.test(o) && (this.options.pedantic && !this.rules.other.endAngleBracket.test(s) ? o = o.slice(1) : o = o.slice(1, -1)), lt(n, { href: o && o.replace(this.rules.inline.anyPunctuation, "$1"), title: a && a.replace(this.rules.inline.anyPunctuation, "$1") }, n[0], this.lexer, this.rules);
    }
  }
  reflink(e, t) {
    let n = e.charCodeAt(0);
    if (n !== 91 && n !== 33) return;
    let r;
    if ((r = this.rules.inline.reflink.exec(e)) || (r = this.rules.inline.nolink.exec(e))) {
      let s = r[0].charAt(0) === "!" ? 2 : 1;
      if (!this.options.pedantic && pt(e, r[1], s, this.rules)) return;
      let i = t[te(r[2] || r[1], this.options.pedantic)];
      if (!i) {
        let o = r[0].charAt(0);
        return { type: "text", raw: o, text: o };
      }
      return lt(r, i, r[0], this.lexer, this.rules);
    }
  }
  emStrong(e, t, n = "") {
    let r = this.rules.inline.emStrongLDelim.exec(e);
    if (!r || !r[1] && !r[2] && !r[3] && !r[4]) return;
    let s = r[0][0], i = n === s, o = t.length - e.length, a = o;
    for (; !this.options.pedantic && a > 0 && t[a - 1] === s; ) a--;
    let p = [...t.slice(Math.max(0, a - 2), a)].at(-1) ?? "", u = p === "*" || p === "_" || !!this.rules.inline.punctuation.exec(p);
    a < o && (n = p);
    let d = a < o ? u : n === "*" || n === "_" || !!this.rules.inline.punctuation.exec(n);
    if (r[4] && n.match(this.rules.other.unicodeAlphaNumeric)) return;
    let k = r[1] || r[3] || "";
    if (!k || !n || d) {
      let g = [...r[0]].length - 1, c, O, m = g, w = 0, f = o - a + g, R = !this.options.pedantic && !!p.trim() && (!!k || s === "*" && !u);
      if (s !== "*" && s !== "_") return;
      let _ = s === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd, b = fe(this, t, s), L = t.length - e.length + g;
      if (b < L) return;
      t = t.slice(-1 * e.length + g);
      let A = b - L;
      for (_.lastIndex = 0; (r = _.exec(t)) !== null && !(r.index > A); ) {
        if (c = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !c) continue;
        O = [...c].length;
        let E = O > m - g;
        if (r[3] || r[4]) {
          m += O;
          continue;
        } else if ((r[5] || r[6] || R && E) && f % 3 && !((f + O) % 3)) {
          if (i && (r[5] || r[6])) break;
          w += O;
          continue;
        }
        if (m -= O, m > 0) continue;
        O = Math.min(O, O + m + w);
        let Z = [...r[0]][0].length, G = e.slice(0, g + r.index + Z + O);
        if (Math.min(g, O) % 2) {
          let pe = G.slice(1, -1);
          return { type: "em", raw: G, text: pe, tokens: this.lexer.inlineTokens(pe) };
        }
        let re = G.slice(2, -2);
        return { type: "strong", raw: G, text: re, tokens: this.lexer.inlineTokens(re) };
      }
    }
  }
  codespan(e) {
    if (e.charCodeAt(0) !== 96) return;
    let t = this.rules.inline.code.exec(e);
    if (t) {
      let n = t[2].replace(this.rules.other.newLineCharGlobal, " "), r = this.rules.other.nonSpaceChar.test(n), s = this.rules.other.startingSpaceChar.test(n) && this.rules.other.endingSpaceChar.test(n);
      return r && s && (n = n.substring(1, n.length - 1)), { type: "codespan", raw: t[0], text: n };
    }
  }
  br(e) {
    let t = e.charCodeAt(0);
    if (t !== 32 && t !== 92 && t !== 10) return;
    let n = this.rules.inline.br.exec(e);
    if (n) return { type: "br", raw: n[0] };
  }
  del(e, t, n = "") {
    if (e.charCodeAt(0) !== 126) return;
    let r = this.rules.inline.delLDelim.exec(e);
    if (!r) return;
    if (!(r[1] || "") || !n || this.rules.inline.punctuation.exec(n)) {
      let i = [...r[0]].length - 1, o, a, p = i, u = this.rules.inline.delRDelim, d = xe(this, t), k = t.length - e.length + i;
      if (d < k) return;
      t = t.slice(-1 * e.length + i);
      let g = d - k;
      for (u.lastIndex = 0; (r = u.exec(t)) !== null && !(r.index > g); ) {
        if (o = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !o || (a = [...o].length, a !== i)) continue;
        if (r[3] || r[4]) {
          p += a;
          continue;
        }
        if (p -= a, p > 0) continue;
        a = Math.min(a, a + p);
        let c = [...r[0]][0].length, O = e.slice(0, i + r.index + c + a), m = O.slice(i, -i);
        return { type: "del", raw: O, text: m, tokens: this.lexer.inlineTokens(m) };
      }
    }
  }
  autolink(e) {
    if (e.charCodeAt(0) !== 60) return;
    let t = this.rules.inline.autolink.exec(e);
    if (t) {
      let n, r;
      return t[2] === "@" ? (n = t[1], r = "mailto:" + n) : (n = t[1], r = n), { type: "link", raw: t[0], text: n, href: r, autolink: true, tokens: [{ type: "text", raw: n, text: n }] };
    }
  }
  url(e) {
    let t;
    if (t = this.rules.inline.url.exec(e)) {
      let n, r;
      if (t[2] === "@") n = t[0], r = "mailto:" + n;
      else {
        let s;
        do
          s = t[0], t[0] = this.rules.inline._backpedal.exec(t[0])?.[0] ?? "";
        while (s !== t[0]);
        n = t[0], t[1] === "www." ? r = "http://" + t[0] : r = t[0];
      }
      return { type: "link", raw: t[0], text: n, href: r, autolink: true, tokens: [{ type: "text", raw: n, text: n }] };
    }
  }
  inlineText(e) {
    let t = this.rules.inline.text.exec(e);
    if (t) {
      let n = this.lexer.state.inRawBlock;
      return { type: "text", raw: t[0], text: n ? t[0] : st(t[0]), escaped: n };
    }
  }
};
var y = class l {
  tokens;
  options;
  state;
  inlineQueue;
  tokenizer;
  constructor(e) {
    this.tokens = [], this.tokens.links = /* @__PURE__ */ Object.create(null), this.options = e || $, this.options.tokenizer = this.options.tokenizer || new I(), this.tokenizer = this.options.tokenizer, this.tokenizer.options = this.options, this.tokenizer.lexer = this, this.inlineQueue = [], this.state = { inLink: false, inRawBlock: false, linkEmitted: false, linkParenPossible: true, top: true, inBlockquote: false };
    let t = { other: x, block: le.normal, inline: Y.normal };
    this.options.pedantic ? (t.block = le.pedantic, t.inline = Y.pedantic) : this.options.gfm && (t.block = le.gfm, this.options.breaks ? t.inline = Y.breaks : t.inline = Y.gfm), this.tokenizer.rules = t;
  }
  static get rules() {
    return { block: le, inline: Y };
  }
  static lex(e, t) {
    return new l(t).lex(e);
  }
  static lexInline(e, t) {
    let n = new l(t);
    return e.includes("\r") && (e = e.replace(x.carriageReturn, `
`)), n.inlineTokens(e);
  }
  lex(e) {
    e = e.replace(x.carriageReturn, `
`), this.blockTokens(e, this.tokens);
    for (let t = 0; t < this.inlineQueue.length; t++) {
      let n = this.inlineQueue[t];
      this.state.inRawBlock = false, this.inlineTokens(n.src, n.tokens);
    }
    return this.inlineQueue = [], this.tokens;
  }
  blockTokens(e, t = [], n = false) {
    this.tokenizer.lexer = this;
    let r = this.state.lastToken;
    this.options.pedantic && (e = e.replace(x.tabCharGlobal, "    ").replace(x.spaceLine, ""));
    let s = 1 / 0, i, o = this.options.gfm && !this.options.pedantic && this.tokenizer.paragraph === I.prototype.paragraph;
    for (; e; ) {
      if (e.length < s) s = e.length;
      else {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
      this.state.lastToken = t.at(-1);
      let a;
      if (this.options.extensions?.block?.some((u) => (a = u.call({ lexer: this }, e, t)) ? (e = e.substring(a.raw.length), t.push(a), true) : false)) continue;
      if (a = this.tokenizer.space(e)) {
        e = e.substring(a.raw.length);
        let u = t.at(-1);
        a.raw.length === 1 && u !== void 0 ? u.raw += `
` : t.push(a);
        continue;
      }
      if (a = this.tokenizer.code(e)) {
        e = e.substring(a.raw.length);
        let u = t.at(-1);
        u?.type === "paragraph" || u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.text, this.inlineQueue.at(-1).src = u.text) : t.push(a);
        continue;
      }
      if (a = this.tokenizer.fences(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.heading(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.hr(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.blockquote(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.list(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.html(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.def(e)) {
        e = e.substring(a.raw.length);
        let u = t.at(-1);
        u?.type === "paragraph" || u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.raw, this.inlineQueue.at(-1).src = u.text) : (this.tokens.links[a.tag] || (this.tokens.links[a.tag] = { href: a.href, title: a.title }), t.push(a));
        continue;
      }
      if (a = this.tokenizer.table(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.lheading(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      let p = e;
      if (this.options.extensions?.startBlock) {
        let u = 1 / 0, d = e.slice(1), k;
        this.options.extensions.startBlock.forEach((g) => {
          k = g.call({ lexer: this }, d), typeof k == "number" && k >= 0 && (u = Math.min(u, k));
        }), u < 1 / 0 && u >= 0 && (p = e.substring(0, u + 1));
      }
      if (this.state.top && (a = this.tokenizer.paragraph(p))) {
        let u = t.at(-1);
        (n || u === i && o) && u?.type === "paragraph" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = u.text, i = u) : (t.push(a), i = a), n = p.length !== e.length, e = e.substring(a.raw.length);
        continue;
      }
      if (a = this.tokenizer.text(e)) {
        e = e.substring(a.raw.length);
        let u = t.at(-1);
        u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = u.text) : t.push(a);
        continue;
      }
      if (e) {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
    }
    return this.state.top = true, this.state.lastToken = r, t;
  }
  inline(e, t = []) {
    return this.inlineQueue.push({ src: e, tokens: t }), t;
  }
  linkInText(e) {
    if (!e.includes("[")) return false;
    let t = this.tokenizer.rules.inline.link;
    for (let n of e.matchAll(this.tokenizer.rules.inline.blockSkip)) if (t.test(n[0]) && e.charAt(n.index - 1) !== "!") return true;
    for (let n of e.matchAll(this.tokenizer.rules.inline.reflinkSearch)) {
      let r = n[0], s = r.lastIndexOf("[");
      if (!(r.charAt(0) === "!" || !Object.hasOwn(this.tokens.links, te(r.slice(s + 1, -1), this.options.pedantic))) && !(s > 1 && this.linkInText(r.slice(1, s - 1)))) return true;
    }
    return false;
  }
  inlineTokens(e, t = []) {
    this.tokenizer.lexer = this;
    let n = this.state.linkParenPossible;
    this.state.linkParenPossible = e.includes(")");
    try {
      return this.#t(e, t);
    } finally {
      this.state.linkParenPossible = n;
    }
  }
  #t(e, t) {
    let n = e.includes("*") || e.includes("_") || e.includes("~"), r = n || this.options.hooks?.emStrongMask || this.tokenizer.emStrong !== I.prototype.emStrong || this.tokenizer.del !== I.prototype.del ? this.#r(e) : e;
    if (!n) return this.#e(e, r, t);
    it(this.tokenizer, r);
    try {
      return this.#e(e, r, t);
    } finally {
      ot(this.tokenizer);
    }
  }
  #e(e, t, n) {
    let r = false, s = "", i = 1 / 0;
    for (; e; ) {
      if (e.length < i) i = e.length;
      else {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
      r || (s = ""), r = false;
      let o;
      if (this.options.extensions?.inline?.some((u) => (o = u.call({ lexer: this }, e, n)) ? (e = e.substring(o.raw.length), n.push(o), true) : false)) continue;
      if (o = this.tokenizer.escape(e)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.tag(e)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.link(e)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.reflink(e, this.tokens.links)) {
        e = e.substring(o.raw.length);
        let u = n.at(-1);
        o.type === "text" && u?.type === "text" ? (u.raw += o.raw, u.text += o.text) : n.push(o);
        continue;
      }
      let a = e[0];
      if (a === "*" || a === "_") {
        let u = t.length - e.length;
        if (fe(this.tokenizer, t, a) <= u) {
          let k = 1;
          for (; k < e.length && e.charCodeAt(k) === a.charCodeAt(0); ) k++;
          let g = e.substring(0, k), c = n.at(-1);
          c?.type === "text" && !!c.escaped === this.state.inRawBlock ? (c.raw += g, c.text += g) : n.push({ type: "text", raw: g, text: g, escaped: this.state.inRawBlock }), e = e.substring(k), s = a, r = true;
          continue;
        }
      } else if (a === "~") {
        let u = t.length - e.length;
        if (xe(this.tokenizer, t) <= u) {
          let k = 1;
          for (; k < e.length && e.charCodeAt(k) === 126; ) k++;
          let g = e.substring(0, k), c = n.at(-1);
          c?.type === "text" && !!c.escaped === this.state.inRawBlock ? (c.raw += g, c.text += g) : n.push({ type: "text", raw: g, text: g, escaped: this.state.inRawBlock }), e = e.substring(k), s = a, r = true;
          continue;
        }
      }
      if (o = this.tokenizer.emStrong(e, t, s)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.codespan(e)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.br(e)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.del(e, t, s)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (o = this.tokenizer.autolink(e)) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      if (!this.state.inLink && (o = this.tokenizer.url(e))) {
        e = e.substring(o.raw.length), n.push(o);
        continue;
      }
      let p = e;
      if (this.options.extensions?.startInline) {
        let u = 1 / 0, d = e.slice(1), k;
        this.options.extensions.startInline.forEach((g) => {
          k = g.call({ lexer: this }, d), typeof k == "number" && k >= 0 && (u = Math.min(u, k));
        }), u < 1 / 0 && u >= 0 && (p = e.substring(0, u + 1));
      }
      if (o = this.tokenizer.inlineText(p)) {
        e = e.substring(o.raw.length), o.raw.slice(-1) !== "_" && (s = o.raw.slice(-1)), r = true;
        let u = n.at(-1);
        u?.type === "text" ? (u.raw += o.raw, u.text += o.text) : n.push(o);
        continue;
      }
      if (e) {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
    }
    return n;
  }
  #n(e, t) {
    let { blockSkip: n, tag: r, autolink: s } = this.tokenizer.rules.inline, i = "", o = 0, a;
    for (n.lastIndex = 0; a = n.exec(e); ) {
      let p = a.index + (a[2] ? a[2].length : 0), u = a.index + a[0].length;
      if (e.charAt(p) === "<") {
        let d = t.slice(p), k = r.exec(d) || s.exec(d);
        if (!k) {
          n.lastIndex = p + 1;
          continue;
        }
        u = p + k[0].length, n.lastIndex = u;
      }
      i += e.slice(o, p) + "[" + "a".repeat(u - p - 2) + "]", o = u;
    }
    return i + e.slice(o);
  }
  #r(e) {
    let t = e;
    if (this.tokens.links && e.includes("[")) {
      let n = this.tokenizer.rules.inline.reflinkSearch, r = (s) => {
        let i = s.lastIndexOf("[");
        if (!Object.hasOwn(this.tokens.links, te(s.slice(i + 1, -1), this.options.pedantic))) return s;
        if (i > 1 && s.charAt(0) !== "!") {
          let o = s.slice(1, i - 1);
          if (this.linkInText(o)) return "[" + o.replace(n, r) + "][" + "a".repeat(s.length - i - 2) + "]";
        }
        return "[" + "a".repeat(s.length - 2) + "]";
      };
      t = t.replace(n, r);
    }
    return t = t.replace(this.tokenizer.rules.inline.anyPunctuationOutsideCode, (n, r, s) => s ? "+".repeat(n.length) : r ? r + n.slice(r.length, -r.length).replace(/`/g, "+") + r : n), t = this.#n(t, e), t = this.options.hooks?.emStrongMask?.call({ lexer: this }, t) ?? t, t;
  }
  infiniteLoopError(e) {
    let t = "Infinite loop on byte: " + e;
    if (this.options.silent) console.error(t);
    else throw new Error(t);
  }
};
function Be(l3, e = false) {
  let t;
  for (let n = 0; n < l3.length; n++) {
    let r = l3[n], s = r;
    if (r.type === "codespan" || r.type === "escape" || e && r.type === "text") {
      let i = P(r.text, true);
      i !== r.text && (s = { ...r, text: i });
    } else if (r.type === "link" && r.autolink) {
      let i = P(r.text, true), o = r.tokens, a = o && (o.length === 1 && o[0].type === "text" && o[0].text === r.text ? i !== r.text ? [{ ...o[0], text: i }] : o : Be(o, true));
      (i !== r.text || a !== o) && (s = a !== o ? { ...r, text: i, tokens: a } : { ...r, text: i });
    } else if ("tokens" in r && r.tokens) {
      let i = Be(r.tokens, e);
      i !== r.tokens && (s = { ...r, tokens: i });
    }
    s !== r ? (t || (t = l3.slice(0, n)), t.push(s)) : t && t.push(r);
  }
  return t || l3;
}
var D = class {
  options;
  parser;
  constructor(e) {
    this.options = e || $;
  }
  space(e) {
    return "";
  }
  code({ text: e, lang: t, escaped: n }) {
    let r = (t || "").trim().match(x.notSpaceStart)?.[0], s = e ? e.replace(x.endingNewline, "") + `
` : "";
    return r ? '<pre><code class="language-' + P(r) + '">' + (n ? s : P(s, true)) + `</code></pre>
` : "<pre><code>" + (n ? s : P(s, true)) + `</code></pre>
`;
  }
  blockquote({ tokens: e }) {
    return `<blockquote>
${this.parser.parse(e)}</blockquote>
`;
  }
  html({ text: e }) {
    return e;
  }
  def(e) {
    return "";
  }
  heading({ tokens: e, depth: t }) {
    return `<h${t}>${this.parser.parseInline(e)}</h${t}>
`;
  }
  hr(e) {
    return `<hr>
`;
  }
  list(e) {
    let t = e.ordered, n = e.start, r = "";
    for (let o = 0; o < e.items.length; o++) {
      let a = e.items[o];
      r += this.listitem(a);
    }
    let s = t ? "ol" : "ul", i = t && n !== 1 ? ' start="' + n + '"' : "";
    return "<" + s + i + `>
` + r + "</" + s + `>
`;
  }
  listitem(e) {
    return `<li>${this.parser.parse(e.tokens)}</li>
`;
  }
  checkbox({ checked: e }) {
    return "<input " + (e ? 'checked="" ' : "") + 'disabled="" type="checkbox"> ';
  }
  paragraph({ tokens: e }) {
    return `<p>${this.parser.parseInline(e)}</p>
`;
  }
  table(e) {
    let t = "", n = "";
    for (let s = 0; s < e.header.length; s++) n += this.tablecell(e.header[s]);
    t += this.tablerow({ text: n });
    let r = "";
    for (let s = 0; s < e.rows.length; s++) {
      let i = e.rows[s];
      n = "";
      for (let o = 0; o < i.length; o++) n += this.tablecell(i[o]);
      r += this.tablerow({ text: n });
    }
    return r && (r = `<tbody>${r}</tbody>`), `<table>
<thead>
` + t + `</thead>
` + r + `</table>
`;
  }
  tablerow({ text: e }) {
    return `<tr>
${e}</tr>
`;
  }
  tablecell(e) {
    let t = this.parser.parseInline(e.tokens), n = e.header ? "th" : "td";
    return (e.align ? `<${n} align="${e.align}">` : `<${n}>`) + t + `</${n}>
`;
  }
  strong({ tokens: e }) {
    return `<strong>${this.parser.parseInline(e)}</strong>`;
  }
  em({ tokens: e }) {
    return `<em>${this.parser.parseInline(e)}</em>`;
  }
  codespan({ text: e }) {
    return `<code>${P(e, true)}</code>`;
  }
  br(e) {
    return "<br>";
  }
  del({ tokens: e }) {
    return `<del>${this.parser.parseInline(e)}</del>`;
  }
  link({ href: e, title: t, text: n, tokens: r, autolink: s }) {
    let i = s ? P(n, true) : this.parser.parseInline(r), o = Ae(e);
    if (o === null) return i;
    e = P(o, s);
    let a = '<a href="' + e + '"';
    return t && (a += ' title="' + P(t) + '"'), a += ">" + i + "</a>", a;
  }
  image({ href: e, title: t, text: n, tokens: r }) {
    r && (n = this.parser.parseInline(Be(r), this.parser.textRenderer));
    let s = Ae(e);
    if (s === null) return P(n);
    e = s;
    let i = `<img src="${P(e)}" alt="${P(n)}"`;
    return t && (i += ` title="${P(t)}"`), i += ">", i;
  }
  text(e) {
    return "tokens" in e && e.tokens ? this.parser.parseInline(e.tokens) : "escaped" in e && e.escaped ? e.text : P(e.text);
  }
};
var j = class {
  parser;
  strong({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  em({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  codespan({ text: e }) {
    return e;
  }
  del({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  html({ text: e }) {
    return e;
  }
  text({ text: e }) {
    return e;
  }
  link({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  image({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  br() {
    return `
`;
  }
  checkbox({ raw: e }) {
    return e;
  }
};
var S = class l2 {
  options;
  renderer;
  textRenderer;
  constructor(e) {
    this.options = e || $, this.options.renderer = this.options.renderer || new D(), this.renderer = this.options.renderer, this.renderer.options = this.options, this.renderer.parser = this, this.textRenderer = new j(), this.textRenderer.parser = this;
  }
  static parse(e, t) {
    return new l2(t).parse(e);
  }
  static parseInline(e, t) {
    return new l2(t).parseInline(e);
  }
  parse(e) {
    this.renderer.parser = this;
    let t = "";
    for (let n = 0; n < e.length; n++) {
      let r = e[n], s = this.options.extensions?.renderers;
      if (s && Object.hasOwn(s, r.type) && s[r.type]) {
        let o = r, a = s[o.type].call({ parser: this }, o);
        if (a !== false || !["space", "hr", "heading", "code", "table", "blockquote", "list", "checkbox", "html", "def", "paragraph", "text"].includes(o.type)) {
          t += a === false ? "" : a ?? "";
          continue;
        }
      }
      let i = r;
      switch (i.type) {
        case "space": {
          t += this.renderer.space(i);
          break;
        }
        case "hr": {
          t += this.renderer.hr(i);
          break;
        }
        case "heading": {
          t += this.renderer.heading(i);
          break;
        }
        case "code": {
          t += this.renderer.code(i);
          break;
        }
        case "table": {
          t += this.renderer.table(i);
          break;
        }
        case "blockquote": {
          t += this.renderer.blockquote(i);
          break;
        }
        case "list": {
          t += this.renderer.list(i);
          break;
        }
        case "checkbox": {
          t += this.renderer.checkbox(i);
          break;
        }
        case "html": {
          t += this.renderer.html(i);
          break;
        }
        case "def": {
          t += this.renderer.def(i);
          break;
        }
        case "paragraph": {
          t += this.renderer.paragraph(i);
          break;
        }
        case "text": {
          t += this.renderer.text(i);
          break;
        }
        default: {
          let o = 'Token with "' + i.type + '" type was not found.';
          if (this.options.silent) return console.error(o), "";
          throw new Error(o);
        }
      }
    }
    return t;
  }
  parseInline(e, t = this.renderer) {
    t.parser = this;
    let n = "";
    for (let r = 0; r < e.length; r++) {
      let s = e[r], i = this.options.extensions?.renderers;
      if (i && Object.hasOwn(i, s.type) && i[s.type]) {
        let a = i[s.type].call({ parser: this }, s);
        if (a !== false || !["escape", "html", "link", "image", "checkbox", "strong", "em", "codespan", "br", "del", "text"].includes(s.type)) {
          n += a === false ? "" : a ?? "";
          continue;
        }
      }
      let o = s;
      switch (o.type) {
        case "escape": {
          n += t.text(o);
          break;
        }
        case "html": {
          n += t.html(o);
          break;
        }
        case "link": {
          n += t.link(o);
          break;
        }
        case "image": {
          n += t.image(o);
          break;
        }
        case "checkbox": {
          n += t.checkbox(o);
          break;
        }
        case "strong": {
          n += t.strong(o);
          break;
        }
        case "em": {
          n += t.em(o);
          break;
        }
        case "codespan": {
          n += t.codespan(o);
          break;
        }
        case "br": {
          n += t.br(o);
          break;
        }
        case "del": {
          n += t.del(o);
          break;
        }
        case "text": {
          n += t.text(o);
          break;
        }
        default: {
          let a = 'Token with "' + o.type + '" type was not found.';
          if (this.options.silent) return console.error(a), "";
          throw new Error(a);
        }
      }
    }
    return n;
  }
};
var z = class {
  options;
  block;
  constructor(e) {
    this.options = e || $;
  }
  static passThroughHooks = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens", "emStrongMask"]);
  static passThroughHooksRespectAsync = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens"]);
  preprocess(e) {
    return e;
  }
  postprocess(e) {
    return e;
  }
  processAllTokens(e) {
    return e;
  }
  emStrongMask(e) {
    return e;
  }
  provideLexer(e = this.block) {
    return e ? y.lex : y.lexInline;
  }
  provideParser(e = this.block) {
    return e ? S.parse : S.parseInline;
  }
};
function F(l3, e) {
  if (Array.isArray(e)) for (let t = 0; t < e.length; t++) l3.push(e[t]);
  else l3.push(e);
}
var ue = class {
  defaults = X();
  options = this.setOptions;
  parse = this.parseMarkdown(true);
  parseInline = this.parseMarkdown(false);
  Parser = S;
  Renderer = D;
  TextRenderer = j;
  Lexer = y;
  Tokenizer = I;
  Hooks = z;
  constructor(...e) {
    this.use(...e);
  }
  walkTokens(e, t) {
    let n = [];
    for (let r of e) switch (F(n, t.call(this, r)), r.type) {
      case "table": {
        let s = r;
        for (let i of s.header) F(n, this.walkTokens(i.tokens, t));
        for (let i of s.rows) for (let o of i) F(n, this.walkTokens(o.tokens, t));
        break;
      }
      case "list": {
        let s = r;
        F(n, this.walkTokens(s.items, t));
        break;
      }
      default: {
        let s = r;
        this.defaults.extensions?.childTokens?.[s.type] ? this.defaults.extensions.childTokens[s.type].forEach((i) => {
          if (s[i]) {
            let o = s[i].flat(1 / 0);
            F(n, this.walkTokens(o, t));
          }
        }) : s.tokens && F(n, this.walkTokens(s.tokens, t));
      }
    }
    return n;
  }
  use(...e) {
    let t = this.defaults.extensions || { renderers: /* @__PURE__ */ Object.create(null), childTokens: /* @__PURE__ */ Object.create(null) };
    return e.forEach((n) => {
      let r = { ...n };
      if (r.async = this.defaults.async || r.async || false, n.extensions && (n.extensions.forEach((s) => {
        if (!s.name) throw new Error("extension name required");
        if ("renderer" in s && s.renderer) {
          let i = s.renderer, o = t.renderers[s.name];
          o ? t.renderers[s.name] = function(...a) {
            let p = i.apply(this, a);
            return p === false && (p = o.apply(this, a)), p;
          } : t.renderers[s.name] = i;
        }
        if ("tokenizer" in s && s.tokenizer) {
          if (!s.level || s.level !== "block" && s.level !== "inline") throw new Error("extension level must be 'block' or 'inline'");
          let i = t[s.level];
          i ? i.unshift(s.tokenizer) : t[s.level] = [s.tokenizer], s.start && (s.level === "block" ? t.startBlock ? t.startBlock.push(s.start) : t.startBlock = [s.start] : s.level === "inline" && (t.startInline ? t.startInline.push(s.start) : t.startInline = [s.start]));
        }
        "childTokens" in s && s.childTokens && (t.childTokens[s.name] = s.childTokens);
      }), r.extensions = t), n.renderer) {
        let s = this.defaults.renderer || new D(this.defaults);
        for (let i in n.renderer) {
          if (!(i in s)) throw new Error(`renderer '${i}' does not exist`);
          if (["options", "parser"].includes(i)) continue;
          let o = i, a = n.renderer[o];
          if (a === void 0) continue;
          let p = s[o];
          s[o] = (...u) => {
            let d = a.apply(s, u);
            return d === false && (d = p.apply(s, u)), d === false ? "" : d ?? "";
          };
        }
        r.renderer = s;
      }
      if (n.tokenizer) {
        let s = this.defaults.tokenizer || new I(this.defaults);
        for (let i in n.tokenizer) {
          if (!(i in s)) throw new Error(`tokenizer '${i}' does not exist`);
          if (["options", "rules", "lexer"].includes(i)) continue;
          let o = i, a = n.tokenizer[o];
          if (a === void 0) continue;
          let p = s[o];
          s[o] = (...u) => {
            let d = a.apply(s, u);
            return d === false && (d = p.apply(s, u)), d;
          };
        }
        r.tokenizer = s;
      }
      if (n.hooks) {
        let s = this.defaults.hooks || new z();
        for (let i in n.hooks) {
          if (!(i in s)) throw new Error(`hook '${i}' does not exist`);
          if (["options", "block"].includes(i)) continue;
          let o = i, a = n.hooks[o];
          if (a === void 0) continue;
          let p = s[o];
          if (z.passThroughHooks.has(i)) {
            let u = z.passThroughHooksRespectAsync.has(i);
            s[o] = function(d) {
              let k = (this && typeof this == "object" ? "options" in this && this.options ? this : "lexer" in this ? this.lexer?.options?.hooks : void 0 : void 0) ?? s;
              if (u && k.options.async) return (async () => {
                let c = await a.call(k, d);
                return p.call(k, c);
              })();
              let g = a.call(k, d);
              return p.call(k, g);
            };
          } else s[o] = function(...u) {
            let d = this && typeof this == "object" && this.options ? this : s;
            if (d.options.async) return (async () => {
              let g = await a.apply(d, u);
              return g === false && (g = await p.apply(d, u)), g;
            })();
            let k = a.apply(d, u);
            return k === false && (k = p.apply(d, u)), k;
          };
        }
        r.hooks = s;
      }
      if (n.walkTokens) {
        let s = this.defaults.walkTokens, i = n.walkTokens;
        r.walkTokens = function(o) {
          let a = [];
          return F(a, i.call(this, o)), s && F(a, s.call(this, o)), a;
        };
      }
      this.defaults = { ...this.defaults, ...r };
    }), this;
  }
  setOptions(e) {
    return this.defaults = { ...this.defaults, ...e }, this;
  }
  lexer(e, t) {
    return y.lex(e, t ?? this.defaults);
  }
  parser(e, t) {
    return S.parse(e, t ?? this.defaults);
  }
  parseMarkdown(e) {
    return (n, r) => {
      let s = { ...r }, i = { ...this.defaults, ...s }, o = this.onError(!!i.silent, !!i.async);
      if (this.defaults.async === true && s.async === false) return o(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
      if (typeof n > "u" || n === null) return o(new Error("marked(): input parameter is undefined or null"));
      if (typeof n != "string") return o(new Error("marked(): input parameter is of type " + Object.prototype.toString.call(n) + ", string expected"));
      if (i.hooks && ((i.async || i.hooks !== this.defaults.hooks) && Object.getPrototypeOf(i.hooks) === z.prototype && (i.hooks = Object.assign(Object.create(z.prototype), i.hooks)), i.hooks.options = i, i.hooks.block = e), i.async) return (async () => {
        let a = i.hooks ? await i.hooks.preprocess(n) : n, u = await (i.hooks ? await i.hooks.provideLexer(e) : e ? y.lex : y.lexInline)(a, i), d = i.hooks ? await i.hooks.processAllTokens(u) : u;
        i.walkTokens && await Promise.all(this.walkTokens(d, i.walkTokens));
        let g = await (i.hooks ? await i.hooks.provideParser(e) : e ? S.parse : S.parseInline)(d, i);
        return i.hooks ? await i.hooks.postprocess(g) : g;
      })().catch(o);
      try {
        i.hooks && (n = i.hooks.preprocess(n));
        let p = (i.hooks ? i.hooks.provideLexer(e) : e ? y.lex : y.lexInline)(n, i);
        i.hooks && (p = i.hooks.processAllTokens(p)), i.walkTokens && this.walkTokens(p, i.walkTokens);
        let d = (i.hooks ? i.hooks.provideParser(e) : e ? S.parse : S.parseInline)(p, i);
        return i.hooks && (d = i.hooks.postprocess(d)), d;
      } catch (a) {
        return o(a);
      }
    };
  }
  onError(e, t) {
    return (n) => {
      let r = n instanceof Error ? n : new Error(String(n)), s = r.message + `
Please report this to https://github.com/markedjs/marked.`;
      if (e) {
        let i = "<p>An error occurred:</p><pre>" + P(s, true) + "</pre>";
        return t ? Promise.resolve(i) : i;
      }
      try {
        r.message = s;
      } catch {
      }
      if (t) return Promise.reject(r);
      throw r;
    };
  }
};
var U = new ue();
function T(l3, e) {
  return U.parse(l3, e);
}
function xn(l3, e) {
  return U.parseInline(l3, e);
}
T.options = T.setOptions = function(l3) {
  return U.setOptions(l3), T.defaults = U.defaults, Oe(T.defaults), T;
};
T.getDefaults = X;
T.defaults = $;
function mn(...l3) {
  return U.use(...l3), T.defaults = U.defaults, Oe(T.defaults), T;
}
T.use = mn;
T.walkTokens = function(l3, e) {
  return U.walkTokens(l3, e);
};
T.parseInline = xn;
T.Parser = S;
T.parser = S.parse;
T.Renderer = D;
T.TextRenderer = j;
T.Lexer = y;
T.lexer = y.lex;
T.Tokenizer = I;
T.Hooks = z;
T.parse = T;
var lr = T.options;
var ur = T.setOptions;
var pr = T.walkTokens;
var cr = T.parseInline;
var dr = S.parse;
var gr = y.lex;

// node_modules/.pnpm/dompurify@3.5.1/node_modules/dompurify/dist/purify.es.mjs
function _OverloadYield(e, d) {
  this.v = e, this.k = d;
}
function _arrayLikeToArray(r, a) {
  (null == a || a > r.length) && (a = r.length);
  for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e];
  return n;
}
function _iterableToArrayLimit(r, t) {
  var e = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];
  if (Array.isArray(r) && (null == e || e === ("undefined" != typeof Symbol && [][Symbol.iterator]) || e === []["@@iterator"])) return r;
  if (null != e) {
    var l3, n, i, a, u = [], o = true, f = false;
    try {
      if (i = (e = e.call(r)).next, 0 === t) {
        if (Object(e) !== e) return;
        o = false;
      } else for (; !(o = (l3 = i.call(e)).done) && (u.push(l3.value), u.length !== t); o = true) ;
    } catch (r2) {
      f = true, n = r2;
    } finally {
      try {
        if (!o && null != e.return && (a = e.return(), Object(a) !== a)) return;
      } finally {
        if (f) throw n;
      }
    }
    return u;
  }
}
function _nonIterableRest() {
  throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function _slicedToArray(r, e) {
  return _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest();
}
function _unsupportedIterableToArray(r, a) {
  if (r) {
    if ("string" == typeof r) return _arrayLikeToArray(r, a);
    var t = {}.toString.call(r).slice(8, -1);
    return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0;
  }
}
function AsyncGenerator(e) {
  var t, n;
  function resume(t2, n2) {
    try {
      var r = e[t2](n2), o = r.value, u = o instanceof _OverloadYield;
      Promise.resolve(u ? o.v : o).then(function(n3) {
        if (u) {
          var i = "return" === t2 && o.k ? t2 : "next";
          if (!o.k || n3.done) return resume(i, n3);
          n3 = e[i](n3).value;
        }
        settle(!!r.done, n3);
      }, function(e2) {
        resume("throw", e2);
      });
    } catch (e2) {
      settle(2, e2);
    }
  }
  function settle(e2, r) {
    2 === e2 ? t.reject(r) : t.resolve({
      value: r,
      done: e2
    }), (t = t.next) ? resume(t.key, t.arg) : n = null;
  }
  this._invoke = function(e2, r) {
    return new Promise(function(o, u) {
      var i = {
        key: e2,
        arg: r,
        resolve: o,
        reject: u,
        next: null
      };
      n ? n = n.next = i : (t = n = i, resume(e2, r));
    });
  }, "function" != typeof e.return && (this.return = void 0);
}
AsyncGenerator.prototype["function" == typeof Symbol && Symbol.asyncIterator || "@@asyncIterator"] = function() {
  return this;
}, AsyncGenerator.prototype.next = function(e) {
  return this._invoke("next", e);
}, AsyncGenerator.prototype.throw = function(e) {
  return this._invoke("throw", e);
}, AsyncGenerator.prototype.return = function(e) {
  return this._invoke("return", e);
};
var entries = Object.entries;
var objectKeys = Object.keys;
var setPrototypeOf = Object.setPrototypeOf;
var isFrozen = Object.isFrozen;
var getPrototypeOf = Object.getPrototypeOf;
var getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
var freeze = Object.freeze;
var seal = Object.seal;
var create = Object.create;
var _ref = typeof Reflect !== "undefined" && Reflect;
var apply = _ref.apply;
var construct = _ref.construct;
if (!freeze) freeze = function freeze2(x2) {
  return x2;
};
if (!seal) seal = function seal2(x2) {
  return x2;
};
if (!apply) apply = function apply2(func, thisArg) {
  for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
  return func.apply(thisArg, args);
};
if (!construct) construct = function construct2(Func) {
  for (var _len2 = arguments.length, args = new Array(_len2 > 1 ? _len2 - 1 : 0), _key2 = 1; _key2 < _len2; _key2++) args[_key2 - 1] = arguments[_key2];
  return new Func(...args);
};
var arrayForEach = unapply(Array.prototype.forEach);
var arrayLastIndexOf = unapply(Array.prototype.lastIndexOf);
var arrayPop = unapply(Array.prototype.pop);
var arrayPush = unapply(Array.prototype.push);
var arraySlice = unapply(Array.prototype.slice);
var arraySplice = unapply(Array.prototype.splice);
var arrayIsArray = Array.isArray;
var setCreate = unconstruct(Set);
var setAdd = unapply(Set.prototype.add);
var setHas = unapply(Set.prototype.has);
var setDelete = unapply(Set.prototype.delete);
var mapCreate = unconstruct(Map);
var mapGet = unapply(Map.prototype.get);
var mapSet = unapply(Map.prototype.set);
var stringToLowerCase = unapply(String.prototype.toLowerCase);
var stringToString = unapply(String.prototype.toString);
var stringMatch = unapply(String.prototype.match);
var stringReplace = unapply(String.prototype.replace);
var stringIndexOf = unapply(String.prototype.indexOf);
var stringTrim = unapply(String.prototype.trim);
var numberToString = unapply(Number.prototype.toString);
var booleanToString = unapply(Boolean.prototype.toString);
var bigintToString = typeof BigInt === "undefined" ? null : unapply(BigInt.prototype.toString);
var symbolToString = typeof Symbol === "undefined" ? null : unapply(Symbol.prototype.toString);
var objectHasOwnProperty = unapply(Object.prototype.hasOwnProperty);
var objectToString = unapply(Object.prototype.toString);
var regExpTestRaw = RegExp.prototype.test;
var regExpTest = function regExpTest2(regExp, value) {
  if (regExp instanceof RegExp) regExp.lastIndex = 0;
  return apply(regExpTestRaw, regExp, [value]);
};
var typeErrorCreate = unconstruct(TypeError);
function unapply(func) {
  return function(thisArg) {
    for (var _len3 = arguments.length, args = new Array(_len3 > 1 ? _len3 - 1 : 0), _key3 = 1; _key3 < _len3; _key3++) args[_key3 - 1] = arguments[_key3];
    return apply(func, thisArg, args);
  };
}
function unconstruct(Func) {
  return function() {
    for (var _len4 = arguments.length, args = new Array(_len4), _key4 = 0; _key4 < _len4; _key4++) args[_key4] = arguments[_key4];
    return construct(Func, args);
  };
}
function addToSet(set, array) {
  let transformCaseFunc = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : stringToLowerCase;
  if (setPrototypeOf) setPrototypeOf(set, null);
  if (!arrayIsArray(array)) return set;
  let l3 = array.length;
  while (l3--) {
    let element = array[l3];
    if (typeof element === "string") {
      const lcElement = transformCaseFunc(element);
      if (lcElement !== element) {
        if (!isFrozen(array)) array[l3] = lcElement;
        element = lcElement;
      }
    }
    set[element] = true;
  }
  return set;
}
function cleanArray(array) {
  for (let index = 0; index < array.length; index++) if (!objectHasOwnProperty(array, index)) array[index] = null;
  return array;
}
function clone(object) {
  const newObject = create(null);
  for (const _ref2 of entries(object)) {
    var _ref3 = _slicedToArray(_ref2, 2);
    const property = _ref3[0];
    const value = _ref3[1];
    if (objectHasOwnProperty(object, property)) {
      if (arrayIsArray(value)) newObject[property] = cleanArray(value);
      else if (value && typeof value === "object" && value.constructor === Object) newObject[property] = clone(value);
      else newObject[property] = value;
    }
  }
  return newObject;
}
function cloneSet(set) {
  const newSet = create(null);
  const keys = objectKeys(set);
  let l3 = keys.length;
  while (l3--) newSet[keys[l3]] = set[keys[l3]];
  return newSet;
}
function stringifyValue(value) {
  switch (typeof value) {
    case "string":
      return value;
    case "number":
      return numberToString(value);
    case "boolean":
      return booleanToString(value);
    case "bigint":
      return bigintToString ? bigintToString(value) : "0";
    case "symbol":
      return symbolToString ? symbolToString(value) : "Symbol()";
    case "undefined":
      return objectToString(value);
    case "function":
    case "object": {
      if (value === null) return objectToString(value);
      const valueAsRecord = value;
      const valueToString = lookupGetter(valueAsRecord, "toString");
      if (typeof valueToString === "function") {
        const stringified = valueToString(valueAsRecord);
        return typeof stringified === "string" ? stringified : objectToString(stringified);
      }
      return objectToString(value);
    }
    default:
      return objectToString(value);
  }
}
function lookupGetter(object, prop) {
  while (object !== null) {
    const desc = getOwnPropertyDescriptor(object, prop);
    if (desc) {
      if (desc.get) return unapply(desc.get);
      if (typeof desc.value === "function") return unapply(desc.value);
    }
    object = getPrototypeOf(object);
  }
  function fallbackValue() {
    return null;
  }
  return fallbackValue;
}
function lookupAccessor(object, prop) {
  while (object !== null) {
    const desc = getOwnPropertyDescriptor(object, prop);
    if (desc) return desc.get ? unapply(desc.get) : null;
    object = getPrototypeOf(object);
  }
  return null;
}
function isRegex(value) {
  if (!value) return false;
  try {
    regExpTest(value, "");
    return true;
  } catch (_unused) {
    return false;
  }
}
var html$1 = freeze([
  "a",
  "abbr",
  "acronym",
  "address",
  "area",
  "article",
  "aside",
  "audio",
  "b",
  "bdi",
  "bdo",
  "big",
  "blink",
  "blockquote",
  "body",
  "br",
  "button",
  "canvas",
  "caption",
  "center",
  "cite",
  "code",
  "col",
  "colgroup",
  "content",
  "data",
  "datalist",
  "dd",
  "decorator",
  "del",
  "details",
  "dfn",
  "dialog",
  "dir",
  "div",
  "dl",
  "dt",
  "element",
  "em",
  "fieldset",
  "figcaption",
  "figure",
  "font",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "head",
  "header",
  "hgroup",
  "hr",
  "html",
  "i",
  "img",
  "input",
  "ins",
  "kbd",
  "label",
  "legend",
  "li",
  "main",
  "map",
  "mark",
  "marquee",
  "menu",
  "menuitem",
  "meter",
  "nav",
  "nobr",
  "ol",
  "optgroup",
  "option",
  "output",
  "p",
  "picture",
  "pre",
  "progress",
  "q",
  "rp",
  "rt",
  "ruby",
  "s",
  "samp",
  "search",
  "section",
  "select",
  "shadow",
  "slot",
  "small",
  "source",
  "spacer",
  "span",
  "strike",
  "strong",
  "style",
  "sub",
  "summary",
  "sup",
  "table",
  "tbody",
  "td",
  "template",
  "textarea",
  "tfoot",
  "th",
  "thead",
  "time",
  "tr",
  "track",
  "tt",
  "u",
  "ul",
  "var",
  "video",
  "wbr"
]);
var svg$1 = freeze([
  "svg",
  "a",
  "altglyph",
  "altglyphdef",
  "altglyphitem",
  "animatecolor",
  "animatemotion",
  "animatetransform",
  "circle",
  "clippath",
  "defs",
  "desc",
  "ellipse",
  "filter",
  "font",
  "g",
  "glyph",
  "glyphref",
  "hkern",
  "image",
  "line",
  "lineargradient",
  "marker",
  "mask",
  "metadata",
  "mpath",
  "path",
  "pattern",
  "polygon",
  "polyline",
  "radialgradient",
  "rect",
  "stop",
  "style",
  "switch",
  "symbol",
  "text",
  "textpath",
  "title",
  "tref",
  "tspan",
  "view",
  "vkern"
]);
var svgFilters = freeze([
  "feBlend",
  "feColorMatrix",
  "feComponentTransfer",
  "feComposite",
  "feConvolveMatrix",
  "feDiffuseLighting",
  "feDisplacementMap",
  "feDistantLight",
  "feDropShadow",
  "feFlood",
  "feFuncA",
  "feFuncB",
  "feFuncG",
  "feFuncR",
  "feGaussianBlur",
  "feImage",
  "feMerge",
  "feMergeNode",
  "feMorphology",
  "feOffset",
  "fePointLight",
  "feSpecularLighting",
  "feSpotLight",
  "feTile",
  "feTurbulence"
]);
var svgDisallowed = freeze([
  "animate",
  "color-profile",
  "cursor",
  "discard",
  "font-face",
  "font-face-format",
  "font-face-name",
  "font-face-src",
  "font-face-uri",
  "foreignobject",
  "hatch",
  "hatchpath",
  "mesh",
  "meshgradient",
  "meshpatch",
  "meshrow",
  "missing-glyph",
  "script",
  "set",
  "solidcolor",
  "unknown",
  "use"
]);
var mathMl$1 = freeze([
  "math",
  "menclose",
  "merror",
  "mfenced",
  "mfrac",
  "mglyph",
  "mi",
  "mlabeledtr",
  "mmultiscripts",
  "mn",
  "mo",
  "mover",
  "mpadded",
  "mphantom",
  "mroot",
  "mrow",
  "ms",
  "mspace",
  "msqrt",
  "mstyle",
  "msub",
  "msup",
  "msubsup",
  "mtable",
  "mtd",
  "mtext",
  "mtr",
  "munder",
  "munderover",
  "mprescripts"
]);
var mathMlDisallowed = freeze([
  "maction",
  "maligngroup",
  "malignmark",
  "mlongdiv",
  "mscarries",
  "mscarry",
  "msgroup",
  "mstack",
  "msline",
  "msrow",
  "semantics",
  "annotation",
  "annotation-xml",
  "mprescripts",
  "none"
]);
var text = freeze(["#text"]);
var html = freeze([
  "accept",
  "action",
  "align",
  "alt",
  "autocapitalize",
  "autocomplete",
  "autopictureinpicture",
  "autoplay",
  "background",
  "bgcolor",
  "border",
  "capture",
  "cellpadding",
  "cellspacing",
  "checked",
  "cite",
  "class",
  "clear",
  "color",
  "cols",
  "colspan",
  "command",
  "commandfor",
  "controls",
  "controlslist",
  "coords",
  "crossorigin",
  "datetime",
  "decoding",
  "default",
  "dir",
  "disabled",
  "disablepictureinpicture",
  "disableremoteplayback",
  "download",
  "draggable",
  "enctype",
  "enterkeyhint",
  "exportparts",
  "face",
  "for",
  "headers",
  "height",
  "hidden",
  "high",
  "href",
  "hreflang",
  "id",
  "inert",
  "inputmode",
  "integrity",
  "ismap",
  "kind",
  "label",
  "lang",
  "list",
  "loading",
  "loop",
  "low",
  "max",
  "maxlength",
  "media",
  "method",
  "min",
  "minlength",
  "multiple",
  "muted",
  "name",
  "nonce",
  "noshade",
  "novalidate",
  "nowrap",
  "open",
  "optimum",
  "part",
  "pattern",
  "placeholder",
  "playsinline",
  "popover",
  "popovertarget",
  "popovertargetaction",
  "poster",
  "preload",
  "pubdate",
  "radiogroup",
  "readonly",
  "rel",
  "required",
  "rev",
  "reversed",
  "role",
  "rows",
  "rowspan",
  "spellcheck",
  "scope",
  "selected",
  "shape",
  "size",
  "sizes",
  "slot",
  "span",
  "srclang",
  "start",
  "src",
  "srcset",
  "step",
  "style",
  "summary",
  "tabindex",
  "title",
  "translate",
  "type",
  "usemap",
  "valign",
  "value",
  "width",
  "wrap",
  "xmlns"
]);
var svg = freeze([
  "accent-height",
  "accumulate",
  "additive",
  "alignment-baseline",
  "amplitude",
  "ascent",
  "attributename",
  "attributetype",
  "azimuth",
  "basefrequency",
  "baseline-shift",
  "begin",
  "bias",
  "by",
  "class",
  "clip",
  "clippathunits",
  "clip-path",
  "clip-rule",
  "color",
  "color-interpolation",
  "color-interpolation-filters",
  "color-profile",
  "color-rendering",
  "cx",
  "cy",
  "d",
  "dx",
  "dy",
  "diffuseconstant",
  "direction",
  "display",
  "divisor",
  "dominant-baseline",
  "dur",
  "edgemode",
  "elevation",
  "end",
  "exponent",
  "fill",
  "fill-opacity",
  "fill-rule",
  "filter",
  "filterunits",
  "flood-color",
  "flood-opacity",
  "font-family",
  "font-size",
  "font-size-adjust",
  "font-stretch",
  "font-style",
  "font-variant",
  "font-weight",
  "fx",
  "fy",
  "g1",
  "g2",
  "glyph-name",
  "glyphref",
  "gradientunits",
  "gradienttransform",
  "height",
  "href",
  "id",
  "image-rendering",
  "in",
  "in2",
  "intercept",
  "k",
  "k1",
  "k2",
  "k3",
  "k4",
  "kerning",
  "keypoints",
  "keysplines",
  "keytimes",
  "lang",
  "lengthadjust",
  "letter-spacing",
  "kernelmatrix",
  "kernelunitlength",
  "lighting-color",
  "local",
  "marker-end",
  "marker-mid",
  "marker-start",
  "markerheight",
  "markerunits",
  "markerwidth",
  "maskcontentunits",
  "maskunits",
  "max",
  "mask",
  "mask-type",
  "media",
  "method",
  "mode",
  "min",
  "name",
  "numoctaves",
  "offset",
  "operator",
  "opacity",
  "order",
  "orient",
  "orientation",
  "origin",
  "overflow",
  "paint-order",
  "path",
  "pathlength",
  "patterncontentunits",
  "patterntransform",
  "patternunits",
  "pointer-events",
  "points",
  "preservealpha",
  "preserveaspectratio",
  "primitiveunits",
  "r",
  "rx",
  "ry",
  "radius",
  "refx",
  "refy",
  "repeatcount",
  "repeatdur",
  "restart",
  "result",
  "rotate",
  "scale",
  "seed",
  "shape-rendering",
  "slope",
  "specularconstant",
  "specularexponent",
  "spreadmethod",
  "startoffset",
  "stddeviation",
  "stitchtiles",
  "stop-color",
  "stop-opacity",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-opacity",
  "stroke",
  "stroke-width",
  "style",
  "surfacescale",
  "systemlanguage",
  "tabindex",
  "tablevalues",
  "targetx",
  "targety",
  "transform",
  "transform-origin",
  "text-anchor",
  "text-decoration",
  "text-orientation",
  "text-rendering",
  "textlength",
  "type",
  "u1",
  "u2",
  "unicode",
  "values",
  "vector-effect",
  "viewbox",
  "visibility",
  "version",
  "vert-adv-y",
  "vert-origin-x",
  "vert-origin-y",
  "width",
  "word-spacing",
  "wrap",
  "writing-mode",
  "xchannelselector",
  "ychannelselector",
  "x",
  "x1",
  "x2",
  "xmlns",
  "y",
  "y1",
  "y2",
  "z",
  "zoomandpan"
]);
var mathMl = freeze([
  "accent",
  "accentunder",
  "align",
  "bevelled",
  "close",
  "columnalign",
  "columnlines",
  "columnspacing",
  "columnspan",
  "denomalign",
  "depth",
  "dir",
  "display",
  "displaystyle",
  "encoding",
  "fence",
  "frame",
  "height",
  "href",
  "id",
  "largeop",
  "length",
  "linethickness",
  "lquote",
  "lspace",
  "mathbackground",
  "mathcolor",
  "mathsize",
  "mathvariant",
  "maxsize",
  "minsize",
  "movablelimits",
  "notation",
  "numalign",
  "open",
  "rowalign",
  "rowlines",
  "rowspacing",
  "rowspan",
  "rspace",
  "rquote",
  "scriptlevel",
  "scriptminsize",
  "scriptsizemultiplier",
  "selection",
  "separator",
  "separators",
  "stretchy",
  "subscriptshift",
  "supscriptshift",
  "symmetric",
  "voffset",
  "width",
  "xmlns"
]);
var xml = freeze([
  "xlink:href",
  "xml:id",
  "xlink:title",
  "xml:space",
  "xmlns:xlink"
]);
var MUSTACHE_EXPR = seal(/{{[\w\W]*|^[\w\W]*}}/g);
var ERB_EXPR = seal(/<%[\w\W]*|^[\w\W]*%>/g);
var TMPLIT_EXPR = seal(/\${[\w\W]*/g);
var TMPL_MARKER = seal(/{{|}}|\${|<%|%>/);
var NON_WHITESPACE = seal(/[^\t\n\f\r ]/);
var NUL = seal(/\u0000/g);
var DATA_ATTR = seal(/^data-[\-\w.\u00B7-\uFFFF]+$/);
var ARIA_ATTR = seal(/^aria-[\-\w]+$/);
var IS_ALLOWED_URI = seal(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i);
var IS_SCRIPT_OR_DATA = seal(/^(?:\w+script|data):/i);
var ATTR_WHITESPACE = seal(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g);
var DOCTYPE_NAME = seal(/^html$/i);
var CUSTOM_ELEMENT = seal(/^[a-z][.\w]*(-[.\w]+)+$/i);
var ELEMENT_MARKUP_PROBE = seal(/<[/\w!]/g);
var COMMENT_MARKUP_PROBE = seal(/<[/\w]/g);
var COMMENT_UNSAFE = seal(/<[/\w]|^-?>|--!?>|<!-$/g);
var FALLBACK_TAG_CLOSE = seal(/<\/no(script|embed|frames)/i);
var SELF_CLOSING_TAG = seal(/\/>/i);
var ATTR_VALUE_BREAKOUT = seal(/((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i);
var LEADING_WHITESPACE = seal(/^[\r\n\t ]+/);
var NODE_TYPE = {
  element: 1,
  text: 3,
  processingInstruction: 7,
  comment: 8,
  document: 9,
  documentFragment: 11
};
var LITERAL_TEXT_ELEMENTS = freeze(addToSet({}, [
  "style",
  "script",
  "xmp",
  "iframe",
  "noembed",
  "noframes",
  "plaintext",
  "noscript"
]));
var ESCAPABLE_TEXT_ELEMENTS = freeze(addToSet({}, ["textarea", "title"]));
var VOID_ELEMENTS = freeze(addToSet({}, [
  "area",
  "base",
  "basefont",
  "bgsound",
  "br",
  "col",
  "embed",
  "frame",
  "hr",
  "img",
  "input",
  "keygen",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr"
]));
var getGlobal = function getGlobal2() {
  return typeof window === "undefined" ? null : window;
};
var _createTrustedTypesPolicy = function _createTrustedTypesPolicy2(trustedTypes, purifyHostElement) {
  if (typeof trustedTypes !== "object" || typeof trustedTypes.createPolicy !== "function") return null;
  let suffix = null;
  const ATTR_NAME = "data-tt-policy-suffix";
  if (purifyHostElement && purifyHostElement.hasAttribute(ATTR_NAME)) suffix = purifyHostElement.getAttribute(ATTR_NAME);
  const policyName = "dompurify" + (suffix ? "#" + suffix : "");
  try {
    return trustedTypes.createPolicy(policyName, {
      createHTML(html2) {
        return html2;
      },
      createScriptURL(scriptUrl) {
        return scriptUrl;
      }
    });
  } catch (_) {
    console.warn("TrustedTypes policy " + policyName + " could not be created.");
    return null;
  }
};
var _createHooksMap = function _createHooksMap2() {
  return {
    afterSanitizeAttributes: [],
    afterSanitizeElements: [],
    afterSanitizeShadowDOM: [],
    beforeSanitizeAttributes: [],
    beforeSanitizeElements: [],
    beforeSanitizeShadowDOM: [],
    uponSanitizeAttribute: [],
    uponSanitizeElement: [],
    uponSanitizeShadowNode: []
  };
};
var _resolveSetOption = function _resolveSetOption2(cfg, key, fallback, options) {
  return objectHasOwnProperty(cfg, key) && arrayIsArray(cfg[key]) ? addToSet(options.base ? cloneSet(options.base) : {}, cfg[key], options.transform) : fallback;
};
var _resolveObjectOption = function _resolveObjectOption2(cfg, key, fallback) {
  const value = objectHasOwnProperty(cfg, key) ? cfg[key] : void 0;
  return value && typeof value === "object" ? clone(value) : fallback;
};
function createDOMPurify() {
  let window2 = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : getGlobal();
  const DOMPurify = (root) => createDOMPurify(root);
  DOMPurify.version = "3.5.1";
  DOMPurify.removed = [];
  if (!window2 || !window2.document || window2.document.nodeType !== NODE_TYPE.document || !window2.Element) {
    DOMPurify.isSupported = false;
    return DOMPurify;
  }
  let document2 = window2.document;
  const originalDocument = document2;
  const currentScript = originalDocument.currentScript;
  const HTMLTemplateElement = window2.HTMLTemplateElement, Node = window2.Node, Element = window2.Element, NodeFilter = window2.NodeFilter, DOMParser = window2.DOMParser, MutationObserver = window2.MutationObserver, trustedTypes = window2.trustedTypes;
  const ElementPrototype = Element.prototype;
  const remove = lookupGetter(ElementPrototype, "remove");
  const removeChild = lookupGetter(ElementPrototype, "removeChild");
  const removeAttributeNode = lookupGetter(ElementPrototype, "removeAttributeNode");
  const getNextSibling = lookupGetter(ElementPrototype, "nextSibling");
  const getChildNodes = lookupGetter(ElementPrototype, "childNodes");
  const getParentNode = lookupGetter(ElementPrototype, "parentNode");
  const getShadowRoot = lookupGetter(ElementPrototype, "shadowRoot");
  const getAttributes = lookupGetter(ElementPrototype, "attributes");
  const getNodeType = Node && Node.prototype ? lookupGetter(Node.prototype, "nodeType") : null;
  const getNodeName = Node && Node.prototype ? lookupGetter(Node.prototype, "nodeName") : null;
  const getOwnerDocument = Node && Node.prototype ? lookupGetter(Node.prototype, "ownerDocument") : null;
  const _readNodeType = function _readNodeType2(node) {
    return getNodeType ? getNodeType(node) : node.nodeType;
  };
  const _readNodeName = function _readNodeName2(node) {
    return getNodeName ? getNodeName(node) : node.nodeName;
  };
  const getNamespaceURI = lookupAccessor(ElementPrototype, "namespaceURI");
  const _readNamespaceURI = function _readNamespaceURI2(element) {
    return getNamespaceURI ? getNamespaceURI(element) : element.namespaceURI;
  };
  const _readAttributes = function _readAttributes2(node) {
    return _readNodeType(node) === NODE_TYPE.element ? getAttributes(node) : null;
  };
  if (typeof HTMLTemplateElement === "function") {
    const template = document2.createElement("template");
    if (template.content && template.content.ownerDocument) document2 = template.content.ownerDocument;
  }
  let trustedTypesPolicy;
  let emptyHTML = "";
  let defaultTrustedTypesPolicy;
  let defaultTrustedTypesPolicyResolved = false;
  let IN_TRUSTED_TYPES_POLICY = 0;
  const _assertNotInTrustedTypesPolicy = function _assertNotInTrustedTypesPolicy2() {
    if (IN_TRUSTED_TYPES_POLICY > 0) throw typeErrorCreate('A configured TRUSTED_TYPES_POLICY callback (createHTML or createScriptURL) must not call DOMPurify.sanitize, as that causes infinite recursion. Do not pass a policy whose callbacks wrap DOMPurify as TRUSTED_TYPES_POLICY; see the "DOMPurify and Trusted Types" section of the README.');
  };
  const _createTrustedHTML = function _createTrustedHTML2(html2) {
    _assertNotInTrustedTypesPolicy();
    IN_TRUSTED_TYPES_POLICY++;
    try {
      return trustedTypesPolicy.createHTML(html2);
    } finally {
      IN_TRUSTED_TYPES_POLICY--;
    }
  };
  const _signOutput = function _signOutput2(html2) {
    return trustedTypesPolicy && RETURN_TRUSTED_TYPE ? _createTrustedHTML(html2) : html2;
  };
  const _createTrustedScriptURL = function _createTrustedScriptURL2(scriptUrl) {
    _assertNotInTrustedTypesPolicy();
    IN_TRUSTED_TYPES_POLICY++;
    try {
      return trustedTypesPolicy.createScriptURL(scriptUrl);
    } finally {
      IN_TRUSTED_TYPES_POLICY--;
    }
  };
  const _getDefaultTrustedTypesPolicy = function _getDefaultTrustedTypesPolicy2() {
    if (!defaultTrustedTypesPolicyResolved) {
      defaultTrustedTypesPolicy = _createTrustedTypesPolicy(trustedTypes, currentScript);
      defaultTrustedTypesPolicyResolved = true;
    }
    return defaultTrustedTypesPolicy;
  };
  const _document = document2, implementation = _document.implementation, createNodeIterator = _document.createNodeIterator, createDocumentFragment = _document.createDocumentFragment, getElementsByTagName = _document.getElementsByTagName;
  const importNode = originalDocument.importNode;
  let hooks = _createHooksMap();
  DOMPurify.isSupported = typeof entries === "function" && typeof getParentNode === "function" && implementation && implementation.createHTMLDocument !== void 0;
  const MUSTACHE_EXPR$1 = MUSTACHE_EXPR, ERB_EXPR$1 = ERB_EXPR, TMPLIT_EXPR$1 = TMPLIT_EXPR, DATA_ATTR$1 = DATA_ATTR, ARIA_ATTR$1 = ARIA_ATTR, IS_SCRIPT_OR_DATA$1 = IS_SCRIPT_OR_DATA, ATTR_WHITESPACE$1 = ATTR_WHITESPACE, CUSTOM_ELEMENT$1 = CUSTOM_ELEMENT;
  let IS_ALLOWED_URI$1 = IS_ALLOWED_URI;
  let ALLOWED_TAGS = null;
  const DEFAULT_ALLOWED_TAGS = addToSet({}, [
    ...html$1,
    ...svg$1,
    ...svgFilters,
    ...mathMl$1,
    ...text
  ]);
  let ALLOWED_ATTR = null;
  const DEFAULT_ALLOWED_ATTR = addToSet({}, [
    ...html,
    ...svg,
    ...mathMl,
    ...xml
  ]);
  let CUSTOM_ELEMENT_HANDLING = null;
  let FORBID_TAGS = null;
  let FORBID_ATTR = null;
  const EXTRA_ELEMENT_HANDLING = Object.seal(create(null, {
    tagCheck: {
      writable: true,
      configurable: false,
      enumerable: true,
      value: null
    },
    attributeCheck: {
      writable: true,
      configurable: false,
      enumerable: true,
      value: null
    }
  }));
  let ALLOW_ARIA_ATTR = true;
  let ALLOW_DATA_ATTR = true;
  let ALLOW_UNKNOWN_PROTOCOLS = false;
  let ALLOW_SELF_CLOSE_IN_ATTR = true;
  let SAFE_FOR_TEMPLATES = false;
  let SAFE_FOR_XML = true;
  let WHOLE_DOCUMENT = false;
  let SET_CONFIG = false;
  let SET_CONFIG_ALLOWED_TAGS = null;
  let SET_CONFIG_ALLOWED_ATTR = null;
  let FORCE_BODY = false;
  let RETURN_DOM = false;
  let RETURN_DOM_FRAGMENT = false;
  let RETURN_TRUSTED_TYPE = false;
  let SANITIZE_DOM = true;
  let SANITIZE_NAMED_PROPS = false;
  const SANITIZE_NAMED_PROPS_PREFIX = "user-content-";
  let KEEP_CONTENT = true;
  let IN_PLACE = false;
  let IN_PLACE_VISITED = null;
  let IN_PLACE_RETURNS = null;
  let USE_PROFILES = false;
  let FORBID_CONTENTS = null;
  const DEFAULT_FORBID_CONTENTS = addToSet({}, [
    "annotation-xml",
    "audio",
    "colgroup",
    "desc",
    "foreignobject",
    "head",
    "iframe",
    "math",
    "mi",
    "mn",
    "mo",
    "ms",
    "mtext",
    "noembed",
    "noframes",
    "noscript",
    "plaintext",
    "script",
    "selectedcontent",
    "style",
    "svg",
    "template",
    "thead",
    "title",
    "video",
    "xmp"
  ]);
  let DATA_URI_TAGS = null;
  const DEFAULT_DATA_URI_TAGS = addToSet({}, [
    "audio",
    "video",
    "img",
    "source",
    "image",
    "track"
  ]);
  let URI_SAFE_ATTRIBUTES = null;
  const DEFAULT_URI_SAFE_ATTRIBUTES = addToSet({}, [
    "alt",
    "class",
    "for",
    "id",
    "label",
    "name",
    "pattern",
    "placeholder",
    "role",
    "summary",
    "title",
    "value",
    "style",
    "xmlns"
  ]);
  const MATHML_NAMESPACE = "http://www.w3.org/1998/Math/MathML";
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
  let NAMESPACE = HTML_NAMESPACE;
  let IS_EMPTY_INPUT = false;
  let ALLOWED_NAMESPACES = null;
  const DEFAULT_ALLOWED_NAMESPACES = addToSet({}, [
    MATHML_NAMESPACE,
    SVG_NAMESPACE,
    HTML_NAMESPACE
  ], stringToString);
  const DEFAULT_MATHML_TEXT_INTEGRATION_POINTS = freeze(addToSet({}, [
    "mi",
    "mo",
    "mn",
    "ms",
    "mtext"
  ]));
  let MATHML_TEXT_INTEGRATION_POINTS = null;
  const DEFAULT_HTML_INTEGRATION_POINTS = freeze(addToSet({}, ["annotation-xml"]));
  let HTML_INTEGRATION_POINTS = null;
  const DEFAULT_CUSTOM_ELEMENT_HANDLING = freeze(create(null));
  const COMMON_SVG_AND_HTML_ELEMENTS = addToSet({}, [
    "title",
    "style",
    "font",
    "a",
    "script"
  ]);
  let PARSER_MEDIA_TYPE = null;
  const SUPPORTED_PARSER_MEDIA_TYPES = ["application/xhtml+xml", "text/html"];
  const DEFAULT_PARSER_MEDIA_TYPE = "text/html";
  let transformCaseFunc = null;
  let CONFIG = null;
  let ACTIVE_CONFIG = null;
  const formElement = document2.createElement("form");
  const isRegexOrFunction = function isRegexOrFunction2(testValue) {
    return testValue instanceof RegExp || testValue instanceof Function;
  };
  const _parseConfig = function _parseConfig2() {
    let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
    if (!cfg || typeof cfg !== "object") cfg = {};
    cfg = clone(cfg);
    PARSER_MEDIA_TYPE = SUPPORTED_PARSER_MEDIA_TYPES.indexOf(cfg.PARSER_MEDIA_TYPE) === -1 ? DEFAULT_PARSER_MEDIA_TYPE : cfg.PARSER_MEDIA_TYPE;
    transformCaseFunc = PARSER_MEDIA_TYPE === "application/xhtml+xml" ? stringToString : stringToLowerCase;
    ALLOWED_TAGS = _resolveSetOption(cfg, "ALLOWED_TAGS", DEFAULT_ALLOWED_TAGS, { transform: transformCaseFunc });
    ALLOWED_ATTR = _resolveSetOption(cfg, "ALLOWED_ATTR", DEFAULT_ALLOWED_ATTR, { transform: transformCaseFunc });
    ALLOWED_NAMESPACES = _resolveSetOption(cfg, "ALLOWED_NAMESPACES", DEFAULT_ALLOWED_NAMESPACES, { transform: stringToString });
    URI_SAFE_ATTRIBUTES = _resolveSetOption(cfg, "ADD_URI_SAFE_ATTR", DEFAULT_URI_SAFE_ATTRIBUTES, {
      transform: transformCaseFunc,
      base: DEFAULT_URI_SAFE_ATTRIBUTES
    });
    DATA_URI_TAGS = _resolveSetOption(cfg, "ADD_DATA_URI_TAGS", DEFAULT_DATA_URI_TAGS, {
      transform: transformCaseFunc,
      base: DEFAULT_DATA_URI_TAGS
    });
    FORBID_CONTENTS = _resolveSetOption(cfg, "FORBID_CONTENTS", DEFAULT_FORBID_CONTENTS, { transform: transformCaseFunc });
    FORBID_TAGS = _resolveSetOption(cfg, "FORBID_TAGS", create(null), { transform: transformCaseFunc });
    FORBID_ATTR = _resolveSetOption(cfg, "FORBID_ATTR", create(null), { transform: transformCaseFunc });
    USE_PROFILES = objectHasOwnProperty(cfg, "USE_PROFILES") ? cfg.USE_PROFILES && typeof cfg.USE_PROFILES === "object" ? clone(cfg.USE_PROFILES) : cfg.USE_PROFILES : false;
    ALLOW_ARIA_ATTR = cfg.ALLOW_ARIA_ATTR !== false;
    ALLOW_DATA_ATTR = cfg.ALLOW_DATA_ATTR !== false;
    ALLOW_UNKNOWN_PROTOCOLS = cfg.ALLOW_UNKNOWN_PROTOCOLS || false;
    ALLOW_SELF_CLOSE_IN_ATTR = cfg.ALLOW_SELF_CLOSE_IN_ATTR !== false;
    SAFE_FOR_TEMPLATES = cfg.SAFE_FOR_TEMPLATES || false;
    SAFE_FOR_XML = cfg.SAFE_FOR_XML !== false;
    WHOLE_DOCUMENT = cfg.WHOLE_DOCUMENT || false;
    RETURN_DOM = cfg.RETURN_DOM || false;
    RETURN_DOM_FRAGMENT = cfg.RETURN_DOM_FRAGMENT || false;
    RETURN_TRUSTED_TYPE = cfg.RETURN_TRUSTED_TYPE || false;
    FORCE_BODY = cfg.FORCE_BODY || false;
    SANITIZE_DOM = cfg.SANITIZE_DOM !== false;
    SANITIZE_NAMED_PROPS = cfg.SANITIZE_NAMED_PROPS || false;
    KEEP_CONTENT = cfg.KEEP_CONTENT !== false;
    IN_PLACE = cfg.IN_PLACE || false;
    IS_ALLOWED_URI$1 = isRegex(cfg.ALLOWED_URI_REGEXP) ? cfg.ALLOWED_URI_REGEXP : IS_ALLOWED_URI;
    NAMESPACE = typeof cfg.NAMESPACE === "string" ? cfg.NAMESPACE : HTML_NAMESPACE;
    MATHML_TEXT_INTEGRATION_POINTS = _resolveObjectOption(cfg, "MATHML_TEXT_INTEGRATION_POINTS", DEFAULT_MATHML_TEXT_INTEGRATION_POINTS);
    HTML_INTEGRATION_POINTS = _resolveObjectOption(cfg, "HTML_INTEGRATION_POINTS", DEFAULT_HTML_INTEGRATION_POINTS);
    const customElementHandling = _resolveObjectOption(cfg, "CUSTOM_ELEMENT_HANDLING", DEFAULT_CUSTOM_ELEMENT_HANDLING);
    CUSTOM_ELEMENT_HANDLING = create(null);
    if (objectHasOwnProperty(customElementHandling, "tagNameCheck") && isRegexOrFunction(customElementHandling.tagNameCheck)) CUSTOM_ELEMENT_HANDLING.tagNameCheck = customElementHandling.tagNameCheck;
    if (objectHasOwnProperty(customElementHandling, "attributeNameCheck") && isRegexOrFunction(customElementHandling.attributeNameCheck)) CUSTOM_ELEMENT_HANDLING.attributeNameCheck = customElementHandling.attributeNameCheck;
    if (objectHasOwnProperty(customElementHandling, "allowCustomizedBuiltInElements") && typeof customElementHandling.allowCustomizedBuiltInElements === "boolean") CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements = customElementHandling.allowCustomizedBuiltInElements;
    seal(CUSTOM_ELEMENT_HANDLING);
    if (SAFE_FOR_TEMPLATES) ALLOW_DATA_ATTR = false;
    if (RETURN_DOM_FRAGMENT) RETURN_DOM = true;
    if (USE_PROFILES) {
      if ((objectHasOwnProperty(cfg, "ALLOWED_TAGS") || objectHasOwnProperty(cfg, "ALLOWED_ATTR")) && typeof console !== "undefined" && typeof console.warn === "function") console.warn("DOMPurify: USE_PROFILES overrides ALLOWED_TAGS and ALLOWED_ATTR. Do not use these options together.");
      ALLOWED_TAGS = addToSet({}, text);
      ALLOWED_ATTR = create(null);
      if (USE_PROFILES.html === true) {
        addToSet(ALLOWED_TAGS, html$1);
        addToSet(ALLOWED_ATTR, html);
      }
      if (USE_PROFILES.svg === true) {
        addToSet(ALLOWED_TAGS, svg$1);
        addToSet(ALLOWED_ATTR, svg);
        addToSet(ALLOWED_ATTR, xml);
      }
      if (USE_PROFILES.svgFilters === true) {
        addToSet(ALLOWED_TAGS, svgFilters);
        addToSet(ALLOWED_ATTR, svg);
        addToSet(ALLOWED_ATTR, xml);
      }
      if (USE_PROFILES.mathMl === true) {
        addToSet(ALLOWED_TAGS, mathMl$1);
        addToSet(ALLOWED_ATTR, mathMl);
        addToSet(ALLOWED_ATTR, xml);
      }
    }
    EXTRA_ELEMENT_HANDLING.tagCheck = null;
    EXTRA_ELEMENT_HANDLING.attributeCheck = null;
    if (objectHasOwnProperty(cfg, "ADD_TAGS")) {
      if (typeof cfg.ADD_TAGS === "function") EXTRA_ELEMENT_HANDLING.tagCheck = cfg.ADD_TAGS;
      else if (arrayIsArray(cfg.ADD_TAGS)) {
        if (ALLOWED_TAGS === DEFAULT_ALLOWED_TAGS) ALLOWED_TAGS = cloneSet(ALLOWED_TAGS);
        addToSet(ALLOWED_TAGS, cfg.ADD_TAGS, transformCaseFunc);
      }
    }
    if (objectHasOwnProperty(cfg, "ADD_ATTR")) {
      if (typeof cfg.ADD_ATTR === "function") EXTRA_ELEMENT_HANDLING.attributeCheck = cfg.ADD_ATTR;
      else if (arrayIsArray(cfg.ADD_ATTR)) {
        if (ALLOWED_ATTR === DEFAULT_ALLOWED_ATTR) ALLOWED_ATTR = cloneSet(ALLOWED_ATTR);
        addToSet(ALLOWED_ATTR, cfg.ADD_ATTR, transformCaseFunc);
      }
    }
    if (objectHasOwnProperty(cfg, "ADD_FORBID_CONTENTS") && arrayIsArray(cfg.ADD_FORBID_CONTENTS)) {
      if (FORBID_CONTENTS === DEFAULT_FORBID_CONTENTS) FORBID_CONTENTS = cloneSet(FORBID_CONTENTS);
      addToSet(FORBID_CONTENTS, cfg.ADD_FORBID_CONTENTS, transformCaseFunc);
    }
    if (KEEP_CONTENT) ALLOWED_TAGS["#text"] = true;
    if (WHOLE_DOCUMENT) addToSet(ALLOWED_TAGS, [
      "html",
      "head",
      "body"
    ]);
    if (ALLOWED_TAGS.table) {
      ALLOWED_TAGS.tbody = true;
      delete FORBID_TAGS.tbody;
    }
    if (cfg.TRUSTED_TYPES_POLICY) {
      if (typeof cfg.TRUSTED_TYPES_POLICY.createHTML !== "function") throw typeErrorCreate('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');
      if (typeof cfg.TRUSTED_TYPES_POLICY.createScriptURL !== "function") throw typeErrorCreate('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');
      const previousTrustedTypesPolicy = trustedTypesPolicy;
      trustedTypesPolicy = cfg.TRUSTED_TYPES_POLICY;
      try {
        emptyHTML = _createTrustedHTML("");
      } catch (error) {
        trustedTypesPolicy = previousTrustedTypesPolicy;
        throw error;
      }
    } else if (cfg.TRUSTED_TYPES_POLICY === null) {
      trustedTypesPolicy = void 0;
      emptyHTML = "";
    } else {
      if (trustedTypesPolicy === void 0) trustedTypesPolicy = _getDefaultTrustedTypesPolicy();
      if (trustedTypesPolicy && typeof emptyHTML === "string") emptyHTML = _createTrustedHTML("");
    }
    CONFIG = freeze(cfg);
  };
  const ALL_SVG_TAGS = addToSet({}, [
    ...svg$1,
    ...svgFilters,
    ...svgDisallowed
  ]);
  const ALL_MATHML_TAGS = addToSet({}, [...mathMl$1, ...mathMlDisallowed]);
  const _checkSvgNamespace = function _checkSvgNamespace2(tagName, parentNamespace, parentTagName) {
    if (parentNamespace === HTML_NAMESPACE) return tagName === "svg";
    if (parentNamespace === MATHML_NAMESPACE) return tagName === "svg" && (parentTagName === "annotation-xml" || MATHML_TEXT_INTEGRATION_POINTS[parentTagName]);
    return Boolean(ALL_SVG_TAGS[tagName]);
  };
  const _checkMathMlNamespace = function _checkMathMlNamespace2(tagName, parentNamespace, parentTagName) {
    if (parentNamespace === HTML_NAMESPACE) return tagName === "math";
    if (parentNamespace === SVG_NAMESPACE) return tagName === "math" && HTML_INTEGRATION_POINTS[parentTagName];
    return Boolean(ALL_MATHML_TAGS[tagName]);
  };
  const _checkHtmlNamespace = function _checkHtmlNamespace2(tagName, parentNamespace, parentTagName) {
    if (parentNamespace === SVG_NAMESPACE && !HTML_INTEGRATION_POINTS[parentTagName]) return false;
    if (parentNamespace === MATHML_NAMESPACE && !MATHML_TEXT_INTEGRATION_POINTS[parentTagName]) return false;
    return !ALL_MATHML_TAGS[tagName] && (COMMON_SVG_AND_HTML_ELEMENTS[tagName] || !ALL_SVG_TAGS[tagName]);
  };
  const _checkValidNamespace = function _checkValidNamespace2(element) {
    const elementNamespace = _readNamespaceURI(element);
    const tagName = stringToLowerCase(_readNodeName(element));
    const parentNode = getParentNode(element);
    let parentNamespace = NAMESPACE;
    let parentTagName = "template";
    if (parentNode && _readNodeType(parentNode) === NODE_TYPE.element) {
      parentNamespace = _readNamespaceURI(parentNode);
      parentTagName = stringToLowerCase(_readNodeName(parentNode));
    }
    if (!ALLOWED_NAMESPACES[elementNamespace]) return false;
    if (elementNamespace === SVG_NAMESPACE) return _checkSvgNamespace(tagName, parentNamespace, parentTagName);
    if (elementNamespace === MATHML_NAMESPACE) return _checkMathMlNamespace(tagName, parentNamespace, parentTagName);
    if (elementNamespace === HTML_NAMESPACE) return _checkHtmlNamespace(tagName, parentNamespace, parentTagName);
    return PARSER_MEDIA_TYPE === "application/xhtml+xml";
  };
  const _forceRemove = function _forceRemove2(node) {
    arrayPush(DOMPurify.removed, { element: node });
    _unmarkVisited(node);
    try {
      getParentNode(node).removeChild(node);
    } catch (_) {
      remove(node);
      if (!getParentNode(node)) throw typeErrorCreate("a node selected for removal could not be detached from its tree and cannot be safely returned; refusing to sanitize in place");
    }
  };
  const _stripAttributeNode = function _stripAttributeNode2(element, attribute, name) {
    try {
      removeAttributeNode(element, attribute);
    } catch (_) {
      try {
        element.removeAttribute(name);
      } catch (_2) {
      }
    }
  };
  const _neutralizeRoot = function _neutralizeRoot2(root) {
    _neutralizeSubtree(root);
    const childNodes = getChildNodes(root);
    if (childNodes) arrayForEach(arraySlice(childNodes), (child) => {
      try {
        removeChild(root, child);
      } catch (_) {
      }
    });
    if (_readNodeType(root) === NODE_TYPE.element) _stripAttributes(root, false);
  };
  const _removeAttribute = function _removeAttribute2(name, element, attr) {
    if (!attr) try {
      attr = element.getAttributeNode(name);
    } catch (_) {
      attr = null;
    }
    arrayPush(DOMPurify.removed, {
      attribute: attr || null,
      from: element
    });
    if (attr) _stripAttributeNode(element, attr, name);
    else try {
      element.removeAttribute(name);
    } catch (_) {
    }
    if (name === "is") {
      if (RETURN_DOM || RETURN_DOM_FRAGMENT) try {
        _forceRemove(element);
      } catch (_) {
      }
      else try {
        element.setAttribute(name, "");
      } catch (_) {
      }
    }
  };
  const _stripAttributes = function _stripAttributes2(element, keepAllowed) {
    const attributes = getAttributes(element);
    if (!attributes) return;
    for (let i = attributes.length - 1; i >= 0; --i) {
      const attribute = attributes[i];
      const name = attribute && attribute.name;
      if (typeof name === "string" && !(keepAllowed && ALLOWED_ATTR[transformCaseFunc(name)])) _stripAttributeNode(element, attribute, name);
    }
  };
  const _walkTree = function _walkTree2(root, visit) {
    let intoShadow = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : false;
    const stack = [root];
    while (stack.length > 0) {
      const node = stack.pop();
      if (visit(node) === false) continue;
      if (intoShadow && _readNodeType(node) === NODE_TYPE.element) {
        const shadowRoot = getShadowRoot(node);
        if (_isDocumentFragment(shadowRoot)) stack.push(shadowRoot);
      }
      const childNodes = getChildNodes(node);
      if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push(childNodes[i]);
    }
  };
  const _neutralizeSubtree = function _neutralizeSubtree2(root) {
    _walkTree(root, (node) => {
      if (_readNodeType(node) === NODE_TYPE.element) _stripAttributes(node, true);
    });
  };
  const _collectLiveNodes = function _collectLiveNodes2(root) {
    const nodes = [];
    _walkTree(root, (node) => {
      nodes.push(node);
    }, true);
    return nodes;
  };
  const _observeMirrorTargets = function _observeMirrorTargets2(before) {
    let observer = null;
    if (!MutationObserver) return observer;
    arrayForEach(before, (node) => {
      if (_readNodeType(node) === NODE_TYPE.element && transformCaseFunc(_readNodeName(node)) === "selectedcontent") {
        observer = observer || new MutationObserver(() => void 0);
        observer.observe(node, { childList: true });
      }
    });
    return observer;
  };
  const _neutralizeMirrorCopies = function _neutralizeMirrorCopies2(observer) {
    arrayForEach(observer.takeRecords(), (record) => {
      arrayForEach(record.addedNodes, _neutralizeSubtree);
      arrayForEach(record.removedNodes, _neutralizeSubtree);
    });
    observer.disconnect();
  };
  const _neutralizeEscapedElements = function _neutralizeEscapedElements2(root, before) {
    const reachable = setCreate();
    arrayForEach(_collectLiveNodes(root), (node) => {
      if (_readNodeType(node) === NODE_TYPE.element) setAdd(reachable, node);
    });
    arrayForEach(before, (node) => {
      if (_readNodeType(node) === NODE_TYPE.element && !setHas(reachable, node)) _stripAttributes(node, true);
    });
  };
  const _neutralizeDiscarded = function _neutralizeDiscarded2(root, before) {
    let rootRemoved = false;
    arrayForEach(DOMPurify.removed, (entry) => {
      if (entry.element) {
        rootRemoved = rootRemoved || entry.element === root;
        _neutralizeSubtree(entry.element);
      }
    });
    _neutralizeEscapedElements(root, before);
    return rootRemoved;
  };
  const _failClosed = function _failClosed2(root, before) {
    _neutralizeRoot(root);
    _neutralizeDiscarded(root, before);
  };
  const MAX_UNVISITED_ROUNDS = 8;
  const _sanitizeUnvisitedNodes = function _sanitizeUnvisitedNodes2(root, before) {
    const visited = IN_PLACE_VISITED;
    let original = null;
    const getOriginal = () => {
      if (!original) {
        original = setCreate();
        arrayForEach(before, (beforeNode) => {
          setAdd(original, beforeNode);
        });
      }
      return original;
    };
    for (let round = 0; ; round++) {
      const live = _collectLiveNodes(root);
      const containers = [root];
      let pending = false;
      arrayForEach(live, (node) => {
        if (_readNodeType(node) === NODE_TYPE.documentFragment) arrayPush(containers, node);
        else if (!pending && !setHas(visited, node)) pending = setHas(getOriginal(), node);
      });
      if (!pending) return;
      if (round >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate("the tree kept changing during in-place sanitization; refusing to return it");
      arrayForEach(containers, (container, index) => {
        _sanitizeUnvisitedIn(container, index > 0, root, getOriginal());
      });
    }
  };
  const _sanitizeUnvisitedIn = function _sanitizeUnvisitedIn2(container, inShadow, root, original) {
    const iterator = _createNodeIterator(container);
    let node;
    while (node = iterator.nextNode()) {
      if (!setHas(original, node) || setHas(IN_PLACE_VISITED, node)) continue;
      if (inShadow) _executeHooks(hooks.uponSanitizeShadowNode, node, null);
      _sanitizeNode(node, root);
    }
  };
  const _markVisited = function _markVisited2(node) {
    if (!IN_PLACE_VISITED) return;
    setAdd(IN_PLACE_VISITED, node);
    const returns = mapGet(IN_PLACE_RETURNS, node);
    if (returns === void 0) return;
    if (returns >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate("the tree kept changing during in-place sanitization; refusing to return it");
    mapSet(IN_PLACE_RETURNS, node, returns + 1);
  };
  const _unmarkVisited = function _unmarkVisited2(node) {
    if (!IN_PLACE_VISITED) return;
    setDelete(IN_PLACE_VISITED, node);
    if (mapGet(IN_PLACE_RETURNS, node) === void 0) mapSet(IN_PLACE_RETURNS, node, 0);
  };
  const _isPatchLinkageAttribute = function _isPatchLinkageAttribute2(lcName, lcTag) {
    if (!SAFE_FOR_XML) return false;
    if (lcName === "patchsrc") return true;
    return lcName === "for" && lcTag !== "label" && lcTag !== "output";
  };
  const _neutralizePatchLinkage = function _neutralizePatchLinkage2(root) {
    if (!SAFE_FOR_XML) return;
    _walkTree(root, (node) => {
      const nodeType = _readNodeType(node);
      if (nodeType === NODE_TYPE.processingInstruction || nodeType === NODE_TYPE.comment && regExpTest(COMMENT_MARKUP_PROBE, node.data)) {
        try {
          remove(node);
        } catch (_) {
        }
        return false;
      }
      if (nodeType === NODE_TYPE.element) {
        const element = node;
        const lcTag = transformCaseFunc(_readNodeName(node));
        try {
          if (element.hasAttribute && element.hasAttribute("patchsrc")) element.removeAttribute("patchsrc");
          if (element.hasAttribute && element.hasAttribute("for") && _isPatchLinkageAttribute("for", lcTag)) element.removeAttribute("for");
        } catch (_) {
        }
      }
      return true;
    });
  };
  const _initDocument = function _initDocument2(dirty) {
    let doc = null;
    let leadingWhitespace = null;
    if (FORCE_BODY) dirty = "<remove></remove>" + dirty;
    else {
      const matches = stringMatch(dirty, LEADING_WHITESPACE);
      leadingWhitespace = matches && matches[0];
    }
    if (PARSER_MEDIA_TYPE === "application/xhtml+xml" && NAMESPACE === HTML_NAMESPACE) dirty = '<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>' + dirty + "</body></html>";
    const dirtyPayload = trustedTypesPolicy ? _createTrustedHTML(dirty) : dirty;
    if (NAMESPACE === HTML_NAMESPACE) try {
      doc = new DOMParser().parseFromString(dirtyPayload, PARSER_MEDIA_TYPE);
    } catch (_) {
    }
    if (!doc || !doc.documentElement) {
      doc = implementation.createDocument(NAMESPACE, "template", null);
      try {
        doc.documentElement.innerHTML = IS_EMPTY_INPUT ? emptyHTML : dirtyPayload;
      } catch (_) {
      }
    }
    const body = doc.body || doc.documentElement;
    if (dirty && leadingWhitespace) body.insertBefore(document2.createTextNode(leadingWhitespace), body.childNodes[0] || null);
    if (NAMESPACE === HTML_NAMESPACE) return getElementsByTagName.call(doc, WHOLE_DOCUMENT ? "html" : "body")[0];
    return WHOLE_DOCUMENT ? doc.documentElement : body;
  };
  const _createNodeIterator = function _createNodeIterator2(root) {
    let characterDataOnly = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : false;
    const doc = getOwnerDocument ? getOwnerDocument(root) : root.ownerDocument;
    return createNodeIterator.call(doc || root, root, (characterDataOnly ? 0 : NodeFilter.SHOW_ELEMENT) | NodeFilter.SHOW_COMMENT | NodeFilter.SHOW_TEXT | NodeFilter.SHOW_PROCESSING_INSTRUCTION | NodeFilter.SHOW_CDATA_SECTION, null);
  };
  const _stripTemplateExpressions = function _stripTemplateExpressions2(value) {
    value = stringReplace(value, MUSTACHE_EXPR$1, " ");
    value = stringReplace(value, ERB_EXPR$1, " ");
    value = stringReplace(value, TMPLIT_EXPR$1, " ");
    return value;
  };
  const _scrubTemplateExpressions2 = function _scrubTemplateExpressions(node) {
    var _node$querySelectorAl;
    _scrubOwnCharacterData(node);
    const templates = (_node$querySelectorAl = node.querySelectorAll) === null || _node$querySelectorAl === void 0 ? void 0 : _node$querySelectorAl.call(node, "template");
    if (templates) arrayForEach(templates, (tmpl) => {
      if (_isDocumentFragment(tmpl.content)) _scrubTemplateExpressions2(tmpl.content);
    });
  };
  const TABLE_STRUCTURE = "table,tbody,thead,tfoot,tr,colgroup";
  const TABLE_CONTENT = addToSet({}, [
    "caption",
    "colgroup",
    "col",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "td",
    "th",
    "style",
    "script",
    "template"
  ]);
  const _fosterTableContent = function _fosterTableContent2(root) {
    var _root$querySelectorAl;
    if (PARSER_MEDIA_TYPE === "application/xhtml+xml") return;
    const structures = (_root$querySelectorAl = root.querySelectorAll) === null || _root$querySelectorAl === void 0 ? void 0 : _root$querySelectorAl.call(root, TABLE_STRUCTURE);
    if (!structures || structures.length === 0) return;
    arrayForEach(structures, (structure) => {
      arrayForEach(arraySlice(getChildNodes(structure)), (child) => {
        const nodeType = _readNodeType(child);
        if (!(nodeType === NODE_TYPE.text ? regExpTest(NON_WHITESPACE, child.data) : nodeType === NODE_TYPE.element && !TABLE_CONTENT[stringToLowerCase(_readNodeName(child))])) return;
        let table = structure;
        while (table && stringToLowerCase(_readNodeName(table)) !== "table") table = table === root ? null : getParentNode(table);
        const tableParent = table && table !== root ? getParentNode(table) : null;
        if (tableParent) try {
          tableParent.insertBefore(child, table);
        } catch (_) {
        }
      });
    });
  };
  const _scrubOwnCharacterData = function _scrubOwnCharacterData2(node) {
    _fosterTableContent(node);
    node.normalize();
    const walker = _createNodeIterator(node, true);
    let previousText = null;
    let currentNode = walker.nextNode();
    while (currentNode) {
      let data = currentNode.data;
      if (regExpTest(NUL, data)) {
        data = stringReplace(data, NUL, "");
        currentNode.data = data;
      }
      if (regExpTest(TMPL_MARKER, data)) {
        data = _stripTemplateExpressions(data);
        currentNode.data = data;
      }
      if (data && _readNodeType(currentNode) === NODE_TYPE.text) {
        if (previousText) {
          const tail = previousText.data;
          const boundary = tail[tail.length - 1] + data[0];
          if (regExpTest(TMPL_MARKER, boundary)) previousText.data = _stripTemplateExpressions(tail + data[0]);
        }
        previousText = currentNode;
      }
      currentNode = walker.nextNode();
    }
  };
  const _isClobbered = function _isClobbered2(element) {
    const realTagName = getNodeName ? getNodeName(element) : null;
    if (typeof realTagName !== "string") return false;
    if (transformCaseFunc(realTagName) !== "form") return false;
    return typeof element.nodeName !== "string" || typeof element.textContent !== "string" || typeof element.removeChild !== "function" || element.attributes !== getAttributes(element) || typeof element.removeAttribute !== "function" || typeof element.removeAttributeNode !== "function" || typeof element.getAttributeNode !== "function" || typeof element.setAttribute !== "function" || typeof element.namespaceURI !== "string" || typeof element.insertBefore !== "function" || typeof element.hasChildNodes !== "function" || element.nodeType !== getNodeType(element) || element.childNodes !== getChildNodes(element);
  };
  const _nodeTypeOf = function _nodeTypeOf2(value) {
    if (!getNodeType || typeof value !== "object" || value === null) return null;
    try {
      const nodeType = getNodeType(value);
      return typeof nodeType === "number" ? nodeType : null;
    } catch (_) {
      return null;
    }
  };
  const _isDocumentFragment = function _isDocumentFragment2(value) {
    return _nodeTypeOf(value) === NODE_TYPE.documentFragment;
  };
  const _isNode = function _isNode2(value) {
    return _nodeTypeOf(value) !== null;
  };
  function _executeHooks(hooks2, currentNode, data) {
    if (hooks2.length === 0) return;
    arrayForEach(hooks2, (hook) => {
      hook.call(DOMPurify, currentNode, data, CONFIG);
    });
  }
  const _isMalformedElement = function _isMalformedElement2(currentNode, tagName) {
    const isVoid = Boolean(VOID_ELEMENTS[tagName]);
    const literal = Boolean(LITERAL_TEXT_ELEMENTS[tagName]);
    if (!isVoid && !literal && !ESCAPABLE_TEXT_ELEMENTS[tagName]) return false;
    if (_readNamespaceURI(currentNode) !== HTML_NAMESPACE) return false;
    if (isVoid) return currentNode.hasChildNodes();
    if (_isNode(currentNode.firstElementChild)) return true;
    return literal && typeof currentNode.textContent === "string" && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent);
  };
  const _isUnsafeNode = function _isUnsafeNode2(currentNode, tagName, nodeType, root) {
    if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && !(tagName === "body" && getParentNode(currentNode) === root) && currentNode.hasChildNodes() && !_isNode(currentNode.firstElementChild) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.innerHTML)) return true;
    if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && _isMalformedElement(currentNode, tagName)) return true;
    if (nodeType === NODE_TYPE.processingInstruction) return true;
    if (SAFE_FOR_XML && nodeType === NODE_TYPE.comment && regExpTest(COMMENT_UNSAFE, currentNode.data)) return true;
    return false;
  };
  const _matchesNameCheck = function _matchesNameCheck2(check, name) {
    if (check instanceof RegExp) return regExpTest(check, name);
    if (check instanceof Function) {
      for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
      return Boolean(check(name, ...args));
    }
    return false;
  };
  const _sanitizeDisallowedNode = function _sanitizeDisallowedNode2(currentNode, tagName, root) {
    if (!FORBID_TAGS[tagName] && _isBasicCustomElement(tagName) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, tagName)) return false;
    if (KEEP_CONTENT && !FORBID_CONTENTS[tagName] && !FORBID_CONTENTS[stringToLowerCase(tagName)]) {
      const parentNode = getParentNode(currentNode);
      const childNodes = getChildNodes(currentNode);
      if (childNodes && parentNode && currentNode !== root) {
        const childCount = childNodes.length;
        for (let i = childCount - 1; i >= 0; --i) parentNode.insertBefore(childNodes[i], getNextSibling(currentNode));
      }
    }
    _forceRemove(currentNode);
    return true;
  };
  const _forkSharedAllowlist = function _forkSharedAllowlist2(hookList, set, defaultSet, setConfigSet) {
    if (hookList.length === 0) return set;
    return set === defaultSet || set === setConfigSet ? cloneSet(set) : set;
  };
  const _handleHookDetachedNode = function _handleHookDetachedNode2(currentNode, root) {
    if (currentNode === root || getParentNode(currentNode) !== null) return false;
    if (IN_PLACE) _neutralizeSubtree(currentNode);
    _unmarkVisited(currentNode);
    return true;
  };
  const _sanitizeElements = function _sanitizeElements2(currentNode, root) {
    _markVisited(currentNode);
    _executeHooks(hooks.beforeSanitizeElements, currentNode, null);
    if (_handleHookDetachedNode(currentNode, root)) return true;
    if (_isClobbered(currentNode)) {
      _forceRemove(currentNode);
      return true;
    }
    const tagName = transformCaseFunc(_readNodeName(currentNode));
    const nodeType = _readNodeType(currentNode);
    ALLOWED_TAGS = _forkSharedAllowlist(hooks.uponSanitizeElement, ALLOWED_TAGS, DEFAULT_ALLOWED_TAGS, SET_CONFIG_ALLOWED_TAGS);
    _executeHooks(hooks.uponSanitizeElement, currentNode, {
      tagName,
      allowedTags: ALLOWED_TAGS
    });
    if (_handleHookDetachedNode(currentNode, root)) return true;
    if (_isUnsafeNode(currentNode, tagName, nodeType, root)) {
      _forceRemove(currentNode);
      return true;
    }
    if ((FORBID_TAGS[tagName] || !(EXTRA_ELEMENT_HANDLING.tagCheck instanceof Function && EXTRA_ELEMENT_HANDLING.tagCheck(tagName)) && !ALLOWED_TAGS[tagName]) && _sanitizeDisallowedNode(currentNode, tagName, root)) return true;
    if (nodeType === NODE_TYPE.element && !_checkValidNamespace(currentNode)) {
      _forceRemove(currentNode);
      return true;
    }
    if ((tagName === "noscript" || tagName === "noembed" || tagName === "noframes") && regExpTest(FALLBACK_TAG_CLOSE, currentNode.innerHTML)) {
      _forceRemove(currentNode);
      return true;
    }
    if (SAFE_FOR_TEMPLATES && nodeType === NODE_TYPE.text) {
      const text2 = currentNode.textContent;
      const content = _stripTemplateExpressions(text2);
      if (text2 !== content) {
        arrayPush(DOMPurify.removed, { element: currentNode.cloneNode() });
        currentNode.textContent = content;
      }
    }
    _executeHooks(hooks.afterSanitizeElements, currentNode, null);
    return _handleHookDetachedNode(currentNode, root);
  };
  const _isValidAttribute = function _isValidAttribute2(lcTag, lcName, value) {
    if (FORBID_ATTR[lcName]) return false;
    if (_isPatchLinkageAttribute(lcName, lcTag)) return false;
    if (SANITIZE_DOM && (lcName === "id" || lcName === "name") && (value in document2 || value in formElement)) return false;
    const nameIsPermitted = ALLOWED_ATTR[lcName] || EXTRA_ELEMENT_HANDLING.attributeCheck instanceof Function && EXTRA_ELEMENT_HANDLING.attributeCheck(lcName, lcTag);
    if (ALLOW_DATA_ATTR && regExpTest(DATA_ATTR$1, lcName)) return true;
    if (ALLOW_ARIA_ATTR && regExpTest(ARIA_ATTR$1, lcName)) return true;
    if (!nameIsPermitted) return _isBasicCustomElement(lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.attributeNameCheck, lcName, lcTag) || lcName === "is" && CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, value);
    if (URI_SAFE_ATTRIBUTES[lcName]) return true;
    const compactValue = stringReplace(value, ATTR_WHITESPACE$1, "");
    if (regExpTest(IS_ALLOWED_URI$1, compactValue)) return true;
    if ((lcName === "src" || lcName === "xlink:href" || lcName === "href") && lcTag !== "script" && stringIndexOf(value, "data:") === 0 && DATA_URI_TAGS[lcTag]) return true;
    if (ALLOW_UNKNOWN_PROTOCOLS && !regExpTest(IS_SCRIPT_OR_DATA$1, compactValue)) return true;
    return !value;
  };
  const RESERVED_CUSTOM_ELEMENT_NAMES = addToSet({}, [
    "annotation-xml",
    "color-profile",
    "font-face",
    "font-face-format",
    "font-face-name",
    "font-face-src",
    "font-face-uri",
    "missing-glyph"
  ]);
  const _isBasicCustomElement = function _isBasicCustomElement2(tagName) {
    return !RESERVED_CUSTOM_ELEMENT_NAMES[stringToLowerCase(tagName)] && regExpTest(CUSTOM_ELEMENT$1, tagName);
  };
  const _applyTrustedTypesToAttribute = function _applyTrustedTypesToAttribute2(lcTag, lcName, namespaceURI, value) {
    if (trustedTypesPolicy && typeof trustedTypes === "object" && typeof trustedTypes.getAttributeType === "function" && !namespaceURI) switch (trustedTypes.getAttributeType(lcTag, lcName)) {
      case "TrustedHTML":
        return _createTrustedHTML(value);
      case "TrustedScriptURL":
        return _createTrustedScriptURL(value);
    }
    return value;
  };
  const _setAttributeValue = function _setAttributeValue2(currentNode, name, namespaceURI, value) {
    try {
      if (namespaceURI) currentNode.setAttributeNS(namespaceURI, name, value);
      else currentNode.setAttribute(name, value);
      if (_isClobbered(currentNode)) {
        _forceRemove(currentNode);
        return false;
      }
      return true;
    } catch (_) {
      _removeAttribute(name, currentNode);
      return false;
    }
  };
  const _isUnsafeAttributeValue = function _isUnsafeAttributeValue2(name, value) {
    if (SAFE_FOR_XML && regExpTest(ATTR_VALUE_BREAKOUT, value)) return true;
    return stringToLowerCase(name) === "attributename" && stringIndexOf(value, "href") !== -1;
  };
  const _sanitizeAttributes = function _sanitizeAttributes2(currentNode, root) {
    _executeHooks(hooks.beforeSanitizeAttributes, currentNode, null);
    if (_handleHookDetachedNode(currentNode, root)) return;
    const attributes = _readAttributes(currentNode);
    if (!attributes || _isClobbered(currentNode)) return;
    ALLOWED_ATTR = _forkSharedAllowlist(hooks.uponSanitizeAttribute, ALLOWED_ATTR, DEFAULT_ALLOWED_ATTR, SET_CONFIG_ALLOWED_ATTR);
    const hookEvent = {
      attrName: "",
      attrValue: "",
      keepAttr: true,
      allowedAttributes: ALLOWED_ATTR,
      forceKeepAttr: void 0
    };
    let l3 = attributes.length;
    const lcTag = transformCaseFunc(_readNodeName(currentNode));
    while (l3--) {
      const attr = attributes[l3];
      if (!attr) continue;
      const name = attr.name, namespaceURI = attr.namespaceURI, attrValue = attr.value;
      const lcName = transformCaseFunc(name);
      const initValue = attrValue;
      let value = name === "value" ? initValue : stringTrim(initValue);
      let recreatedNamedProp = false;
      hookEvent.attrName = lcName;
      hookEvent.attrValue = value;
      hookEvent.keepAttr = true;
      hookEvent.forceKeepAttr = void 0;
      _executeHooks(hooks.uponSanitizeAttribute, currentNode, hookEvent);
      value = hookEvent.attrValue;
      if (SANITIZE_NAMED_PROPS && (lcName === "id" || lcName === "name") && stringIndexOf(value, SANITIZE_NAMED_PROPS_PREFIX) !== 0) {
        _removeAttribute(name, currentNode, attr);
        value = SANITIZE_NAMED_PROPS_PREFIX + value;
        recreatedNamedProp = true;
      }
      if (_isUnsafeAttributeValue(name, value)) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      if (hookEvent.forceKeepAttr) continue;
      if (!hookEvent.keepAttr) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      if (!ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value)) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      if (SAFE_FOR_TEMPLATES) value = _stripTemplateExpressions(value);
      if (!_isValidAttribute(lcTag, lcName, value)) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      value = _applyTrustedTypesToAttribute(lcTag, lcName, namespaceURI, value);
      if (value !== initValue) {
        if (_setAttributeValue(currentNode, name, namespaceURI, value) && recreatedNamedProp) arrayPop(DOMPurify.removed);
      }
    }
    _executeHooks(hooks.afterSanitizeAttributes, currentNode, null);
    _handleHookDetachedNode(currentNode, root);
  };
  const _sanitizeNode = function _sanitizeNode2(node, root) {
    _sanitizeElements(node, root);
    _sanitizeAttributes(node, root);
    if (_isDocumentFragment(node.content)) _sanitizeShadowDOM2(node.content);
  };
  const _sanitizeShadowDOM2 = function _sanitizeShadowDOM(fragment) {
    let shadowNode = null;
    const shadowIterator = _createNodeIterator(fragment);
    _executeHooks(hooks.beforeSanitizeShadowDOM, fragment, null);
    while (shadowNode = shadowIterator.nextNode()) {
      _executeHooks(hooks.uponSanitizeShadowNode, shadowNode, null);
      _sanitizeNode(shadowNode, fragment);
      if (_readNodeType(shadowNode) === NODE_TYPE.element) {
        const innerSr = getShadowRoot(shadowNode);
        if (_isDocumentFragment(innerSr)) {
          _sanitizeAttachedShadowRoots(innerSr);
          _sanitizeShadowDOM2(innerSr);
        }
      }
    }
    if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(fragment);
    _executeHooks(hooks.afterSanitizeShadowDOM, fragment, null);
  };
  const _sanitizeAttachedShadowRoots = function _sanitizeAttachedShadowRoots2(root) {
    const stack = [{
      node: root,
      shadow: null
    }];
    while (stack.length > 0) {
      const item = stack.pop();
      if (item.shadow) {
        _sanitizeShadowDOM2(item.shadow);
        continue;
      }
      const node = item.node;
      const isElement = _readNodeType(node) === NODE_TYPE.element;
      const childNodes = getChildNodes(node);
      if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push({
        node: childNodes[i],
        shadow: null
      });
      if (isElement) {
        const rootName = getNodeName ? getNodeName(node) : null;
        if (typeof rootName === "string" && transformCaseFunc(rootName) === "template") {
          const content = node.content;
          if (_isDocumentFragment(content)) stack.push({
            node: content,
            shadow: null
          });
        }
      }
      if (isElement) {
        const sr = getShadowRoot(node);
        if (_isDocumentFragment(sr)) stack.push({
          node: null,
          shadow: sr
        }, {
          node: sr,
          shadow: null
        });
      }
    }
  };
  const _sanitize = function _sanitize2(dirty) {
    let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
    let body = null;
    let importedNode = null;
    let currentNode = null;
    let returnNode = null;
    IS_EMPTY_INPUT = !dirty;
    if (IS_EMPTY_INPUT) dirty = "<!-->";
    if (typeof dirty !== "string" && !_isNode(dirty)) {
      dirty = stringifyValue(dirty);
      if (typeof dirty !== "string") throw typeErrorCreate("dirty is not a string, aborting");
    }
    if (!DOMPurify.isSupported) return dirty;
    if (SET_CONFIG) {
      ALLOWED_TAGS = SET_CONFIG_ALLOWED_TAGS;
      ALLOWED_ATTR = SET_CONFIG_ALLOWED_ATTR;
    } else _parseConfig(cfg);
    ACTIVE_CONFIG = CONFIG;
    DOMPurify.removed = [];
    const inPlace = IN_PLACE && typeof dirty !== "string" && _isNode(dirty);
    let inPlaceNodes = [];
    const outerVisited = IN_PLACE_VISITED;
    const outerReturns = IN_PLACE_RETURNS;
    if (inPlace) {
      _neutralizePatchLinkage(dirty);
      inPlaceNodes = _collectLiveNodes(dirty);
      const nn2 = _readNodeName(dirty);
      if (typeof nn2 === "string") {
        const tagName = transformCaseFunc(nn2);
        if (!ALLOWED_TAGS[tagName] || FORBID_TAGS[tagName]) {
          _failClosed(dirty, inPlaceNodes);
          throw typeErrorCreate("root node is forbidden and cannot be sanitized in-place");
        }
      }
      if (_isClobbered(dirty)) {
        _failClosed(dirty, inPlaceNodes);
        throw typeErrorCreate("root node is clobbered and cannot be sanitized in-place");
      }
      IN_PLACE_VISITED = setCreate();
      IN_PLACE_RETURNS = mapCreate();
    } else if (_isNode(dirty)) {
      body = _initDocument("<!---->");
      const scratchDocument = body.ownerDocument;
      importedNode = scratchDocument.importNode(dirty, true);
      const isHtmlElement = importedNode.nodeType === NODE_TYPE.element && _readNamespaceURI(importedNode) === HTML_NAMESPACE;
      if (isHtmlElement && scratchDocument.body && importedNode.nodeName === "BODY") {
        scratchDocument.documentElement.replaceChild(importedNode, scratchDocument.body);
        body = importedNode;
      } else if (isHtmlElement && importedNode.nodeName === "HTML") {
        scratchDocument.replaceChild(importedNode, scratchDocument.documentElement);
        body = importedNode;
      } else body.appendChild(importedNode);
      _sanitizeAttachedShadowRoots(body);
    } else {
      if (!RETURN_DOM && !SAFE_FOR_TEMPLATES && !WHOLE_DOCUMENT && dirty.indexOf("<") === -1) return _signOutput(dirty);
      body = _initDocument(dirty);
      if (!body) return RETURN_DOM ? null : RETURN_TRUSTED_TYPE ? emptyHTML : "";
    }
    if (body && FORCE_BODY) _forceRemove(body.firstChild);
    const walkRoot = inPlace ? dirty : body;
    let mirrorObserver = null;
    try {
      if (inPlace) {
        mirrorObserver = _observeMirrorTargets(inPlaceNodes);
        _sanitizeAttachedShadowRoots(dirty);
      }
      const nodeIterator = _createNodeIterator(walkRoot);
      while (currentNode = nodeIterator.nextNode()) _sanitizeNode(currentNode, walkRoot);
      if (inPlace) _sanitizeUnvisitedNodes(dirty, inPlaceNodes);
    } catch (error) {
      if (inPlace) _failClosed(dirty, inPlaceNodes);
      throw error;
    } finally {
      if (mirrorObserver) _neutralizeMirrorCopies(mirrorObserver);
      IN_PLACE_VISITED = outerVisited;
      IN_PLACE_RETURNS = outerReturns;
    }
    if (inPlace) {
      if (_neutralizeDiscarded(dirty, inPlaceNodes)) throw typeErrorCreate("a node selected for removal could not be safely returned; refusing to sanitize in place");
      if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(dirty);
      return dirty;
    }
    if (RETURN_DOM) {
      if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(body);
      if (RETURN_DOM_FRAGMENT) {
        returnNode = createDocumentFragment.call(body.ownerDocument);
        while (body.firstChild) returnNode.appendChild(body.firstChild);
      } else returnNode = body;
      if (ALLOWED_ATTR.shadowroot || ALLOWED_ATTR.shadowrootmode) returnNode = importNode.call(originalDocument, returnNode, true);
      return returnNode;
    }
    if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(body);
    let serializedHTML = WHOLE_DOCUMENT ? body.outerHTML : body.innerHTML;
    if (WHOLE_DOCUMENT && ALLOWED_TAGS["!doctype"] && body.ownerDocument && body.ownerDocument.doctype && body.ownerDocument.doctype.name && regExpTest(DOCTYPE_NAME, body.ownerDocument.doctype.name)) serializedHTML = "<!DOCTYPE " + body.ownerDocument.doctype.name + ">\n" + serializedHTML;
    return _signOutput(serializedHTML);
  };
  DOMPurify.sanitize = function(dirty) {
    let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
    const outerConfig = ACTIVE_CONFIG;
    const outerTags = ALLOWED_TAGS;
    const outerAttr = ALLOWED_ATTR;
    const outerRemoved = DOMPurify.removed;
    ACTIVE_CONFIG = null;
    try {
      return _sanitize(dirty, cfg);
    } finally {
      ACTIVE_CONFIG = outerConfig;
      if (outerConfig) {
        if (!SET_CONFIG) _parseConfig(outerConfig);
        ALLOWED_TAGS = outerTags;
        ALLOWED_ATTR = outerAttr;
        DOMPurify.removed = outerRemoved;
      }
    }
  };
  DOMPurify.setConfig = function() {
    let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
    _parseConfig(cfg);
    SET_CONFIG = true;
    SET_CONFIG_ALLOWED_TAGS = ALLOWED_TAGS;
    SET_CONFIG_ALLOWED_ATTR = ALLOWED_ATTR;
  };
  DOMPurify.clearConfig = function() {
    CONFIG = null;
    SET_CONFIG = false;
    SET_CONFIG_ALLOWED_TAGS = null;
    SET_CONFIG_ALLOWED_ATTR = null;
    trustedTypesPolicy = defaultTrustedTypesPolicy;
    emptyHTML = "";
  };
  DOMPurify.isValidAttribute = function(tag, attr, value) {
    if (!CONFIG) _parseConfig({});
    const lcTag = transformCaseFunc(tag);
    const lcName = transformCaseFunc(attr);
    if (typeof value === "string" && (_isUnsafeAttributeValue(attr, value) || !ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value))) return false;
    return _isValidAttribute(lcTag, lcName, value);
  };
  DOMPurify.addHook = function(entryPoint, hookFunction) {
    if (typeof hookFunction !== "function") return;
    if (!objectHasOwnProperty(hooks, entryPoint)) return;
    arrayPush(hooks[entryPoint], hookFunction);
  };
  DOMPurify.removeHook = function(entryPoint, hookFunction) {
    if (!objectHasOwnProperty(hooks, entryPoint)) return;
    if (hookFunction !== void 0) {
      const index = arrayLastIndexOf(hooks[entryPoint], hookFunction);
      return index === -1 ? void 0 : arraySplice(hooks[entryPoint], index, 1)[0];
    }
    return arrayPop(hooks[entryPoint]);
  };
  DOMPurify.removeHooks = function(entryPoint) {
    if (!objectHasOwnProperty(hooks, entryPoint)) return;
    hooks[entryPoint] = [];
  };
  DOMPurify.removeAllHooks = function() {
    hooks = _createHooksMap();
  };
  return DOMPurify;
}
var purify_default = createDOMPurify();

// .build-client/client/markdown.ts
T.setOptions({ gfm: true, breaks: true });
function renderMarkdown(text2) {
  const src = typeof text2 === "string" ? text2 : String(text2 == null ? "" : text2);
  if (src.trim() === "") return "";
  const html2 = T.parse(src, { async: false });
  return purify_default.sanitize(html2, { USE_PROFILES: { html: true } });
}

// .build-client/shared/diff-lines.ts
var DIFF_MAX_LINES = 2e3;
function splitLines(text2) {
  const s = typeof text2 === "string" ? text2 : String(text2 == null ? "" : text2);
  return s.split("\n");
}
function diffLines(aText, bText) {
  const a = splitLines(aText);
  const b = splitLines(bText);
  const left = [];
  const right = [];
  let added = 0;
  let removed = 0;
  let coarse = false;
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    left.push({ text: a[start], kind: "equal" });
    right.push({ text: b[start], kind: "equal" });
    start += 1;
  }
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA -= 1;
    endB -= 1;
  }
  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);
  const n = midA.length;
  const m = midB.length;
  if (n > 0 && m > 0 && n + m <= DIFF_MAX_LINES) {
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i2 = n - 1; i2 >= 0; i2 -= 1) {
      for (let j3 = m - 1; j3 >= 0; j3 -= 1) {
        dp[i2][j3] = midA[i2] === midB[j3] ? dp[i2 + 1][j3 + 1] + 1 : Math.max(dp[i2 + 1][j3], dp[i2][j3 + 1]);
      }
    }
    let i = 0;
    let j2 = 0;
    while (i < n && j2 < m) {
      if (midA[i] === midB[j2]) {
        left.push({ text: midA[i], kind: "equal" });
        right.push({ text: midB[j2], kind: "equal" });
        i += 1;
        j2 += 1;
      } else if (dp[i + 1][j2] >= dp[i][j2 + 1]) {
        left.push({ text: midA[i], kind: "del" });
        removed += 1;
        i += 1;
      } else {
        right.push({ text: midB[j2], kind: "add" });
        added += 1;
        j2 += 1;
      }
    }
    for (; i < n; i += 1) {
      left.push({ text: midA[i], kind: "del" });
      removed += 1;
    }
    for (; j2 < m; j2 += 1) {
      right.push({ text: midB[j2], kind: "add" });
      added += 1;
    }
  } else if (n > 0 || m > 0) {
    coarse = n + m > DIFF_MAX_LINES;
    for (let i = 0; i < n; i += 1) {
      left.push({ text: midA[i], kind: "del" });
      removed += 1;
    }
    for (let j2 = 0; j2 < m; j2 += 1) {
      right.push({ text: midB[j2], kind: "add" });
      added += 1;
    }
  }
  for (let k = endA + 1; k < a.length; k += 1) left.push({ text: a[k], kind: "equal" });
  for (let k = endB + 1; k < b.length; k += 1) right.push({ text: b[k], kind: "equal" });
  return { left, right, added, removed, coarse };
}

// .build-client/shared/owned-skills.ts
var SKILL_NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
var RESERVED_SKILL_SOURCES = ["user-agents", "user-dsh", "bundled", "runtime"];
function parseSkillFrontmatter(text2) {
  const raw = String(text2 ?? "");
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);
  if (!match) return null;
  const header = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    let value = kv[2].trim();
    if (value.length >= 2 && (value.startsWith('"') && value.endsWith('"') || value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    header[kv[1]] = value;
  }
  return header;
}
function skillDescriptionOf(files) {
  if (!files || typeof files !== "object") return "";
  const header = parseSkillFrontmatter(files["SKILL.md"]);
  return String(header?.description || "").trim();
}
function parseOwnedSkills(raw) {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = value.trim() ? JSON.parse(value) : [];
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const files = {};
    if (item.files && typeof item.files === "object" && !Array.isArray(item.files)) {
      for (const [key, content] of Object.entries(item.files)) {
        if (typeof content === "string") files[key] = content;
      }
    }
    const headerName = files["SKILL.md"] ? String(parseSkillFrontmatter(files["SKILL.md"])?.name || "").trim() : "";
    out.push({ name: headerName || (typeof item.name === "string" ? item.name : ""), files });
  }
  return out;
}
function skillFilePathError(path) {
  const value = String(path ?? "");
  if (value === "") return "文件路径不能为空。";
  if (value.includes("..")) return `文件路径「${value}」含 “..”，禁止路径穿越。`;
  if (value.startsWith("/")) return `文件路径「${value}」不能以 / 开头，必须是相对路径。`;
  if (value.includes("\\")) return `文件路径「${value}」不能含反斜杠，路径分隔符统一用 /。`;
  if (value.includes("\0")) return `文件路径「${value}」不能含空字节。`;
  if (value.endsWith("/")) return `文件路径「${value}」是目录，不是文件。`;
  if (value.split("/").some((segment) => segment === "" || segment === ".")) {
    return `文件路径「${value}」不合法：不能有空段或 “.”。`;
  }
  return null;
}
function validateOwnedSkills(input, options = {}) {
  const label = options.label ? `${options.label}：` : "";
  const reserved = new Set(options.reservedNames || []);
  const errors = [];
  const skills = [];
  if (input === void 0 || input === null) return { ok: true, errors, skills };
  let value = input;
  if (typeof value === "string") {
    try {
      value = value.trim() ? JSON.parse(value) : [];
    } catch {
      return { ok: false, errors: [`${label}ownedSkills 不是合法 JSON。`], skills };
    }
  }
  if (!Array.isArray(value)) {
    return { ok: false, errors: [`${label}ownedSkills 必须是数组。`], skills };
  }
  const seenNames = /* @__PURE__ */ new Set();
  value.forEach((item, index) => {
    const where = `${label}ownedSkills[${index}]`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`${where} 必须是 { name, files } 对象。`);
      return;
    }
    if (typeof item.name !== "string" || !item.name.trim()) {
      errors.push(`${where} 缺少 name。`);
      return;
    }
    const files = item.files;
    if (!files || typeof files !== "object" || Array.isArray(files)) {
      errors.push(`${where}（${item.name}）缺少 files 对象。`);
      return;
    }
    const paths = Object.keys(files);
    let filesOk = true;
    for (const path of paths) {
      const pathError = skillFilePathError(path);
      if (pathError) {
        errors.push(`${where}（${item.name}）${pathError}`);
        filesOk = false;
      } else if (typeof files[path] !== "string") {
        errors.push(`${where}（${item.name}）的文件「${path}」内容必须是字符串。`);
        filesOk = false;
      }
    }
    if (!Object.prototype.hasOwnProperty.call(files, "SKILL.md")) {
      errors.push(`${where}（${item.name}）files 里必须有 SKILL.md。`);
      return;
    }
    if (typeof files["SKILL.md"] !== "string") return;
    const header = parseSkillFrontmatter(files["SKILL.md"]);
    if (!header) {
      errors.push(`${where}（${item.name}）SKILL.md 开头必须有 --- 包起来的 YAML 文件头。`);
      return;
    }
    const effectiveName = String(header.name || "").trim();
    if (!effectiveName) {
      errors.push(`${where}（${item.name}）SKILL.md 文件头缺少 name。`);
      return;
    }
    if (!SKILL_NAME_RE.test(effectiveName)) {
      errors.push(`${where} SKILL.md 文件头 name「${effectiveName}」不合法：只允许小写字母、数字与单个连字符（${SKILL_NAME_RE}）。`);
      return;
    }
    if (!String(header.description || "").trim()) {
      errors.push(`${where}（${effectiveName}）SKILL.md 文件头缺少 description。`);
      return;
    }
    if (seenNames.has(effectiveName)) {
      errors.push(`${where} Skill 名「${effectiveName}」在同一主人内重复。`);
      return;
    }
    seenNames.add(effectiveName);
    if (reserved.has(effectiveName)) {
      errors.push(`${where} Skill 名「${effectiveName}」与宿主已有 Skill 同名（系统目录 / 运行时注册），会静默覆盖或失效。`);
    }
    if (!filesOk) return;
    skills.push({ name: effectiveName, files: { ...files } });
  });
  return { ok: errors.length === 0, errors, skills };
}
var BINARY_EXTENSIONS = /* @__PURE__ */ new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "ico",
  "pdf",
  "zip",
  "gz",
  "tgz",
  "tar",
  "7z",
  "rar",
  "exe",
  "dll",
  "so",
  "dylib",
  "bin",
  "woff",
  "woff2",
  "ttf",
  "otf",
  "mp3",
  "mp4",
  "mov",
  "sqlite",
  "db"
]);
function looksBinary(path, content) {
  if (content.includes("\0")) return true;
  const ext = String(path || "").split(".").pop()?.toLowerCase() || "";
  if (BINARY_EXTENSIONS.has(ext)) return true;
  if (!content.length) return false;
  let control = 0;
  for (let i = 0; i < content.length; i++) {
    const code = content.charCodeAt(i);
    if (code < 32 && code !== 9 && code !== 10 && code !== 13) control++;
  }
  return control / content.length > 0.1;
}
function skillFromUpload(entries2) {
  const errors = [];
  const files = {};
  const JUNK = [".DS_Store", "Thumbs.db"];
  const list = (Array.isArray(entries2) ? entries2 : []).map((entry) => ({ path: String(entry?.path ?? "").replace(/\\/g, "/").replace(/^\/+/, ""), content: String(entry?.content ?? "") })).filter((entry) => entry.path !== "" && !JUNK.includes(entry.path.split("/").pop() || ""));
  if (!list.length) return { ok: false, errors: ["没有读到任何文件。"], name: "", files };
  const segments = list.map((entry) => entry.path.split("/"));
  const stripRoot = segments[0].length > 1 && segments.every((parts2) => parts2.length > 1 && parts2[0] === segments[0][0]);
  for (const entry of list) {
    const relative = stripRoot ? entry.path.split("/").slice(1).join("/") : entry.path;
    const pathError = skillFilePathError(relative);
    if (pathError) {
      errors.push(pathError);
      continue;
    }
    if (looksBinary(relative, entry.content)) {
      errors.push(`文件「${relative}」不是文本文件，暂不支持带二进制内容的 Skill。`);
      continue;
    }
    files[relative] = entry.content;
  }
  if (errors.length) return { ok: false, errors, name: "", files };
  if (!Object.prototype.hasOwnProperty.call(files, "SKILL.md")) {
    errors.push("选中的目录里没有顶层的 SKILL.md。");
    return { ok: false, errors, name: "", files };
  }
  const header = parseSkillFrontmatter(files["SKILL.md"]);
  if (!header) return { ok: false, errors: [...errors, "SKILL.md 开头必须有 --- 包起来的 YAML 文件头。"], name: "", files };
  const name = String(header.name || "").trim();
  if (!name) return { ok: false, errors: [...errors, "SKILL.md 文件头缺少 name。"], name: "", files };
  if (!SKILL_NAME_RE.test(name)) {
    return { ok: false, errors: [...errors, `SKILL.md 文件头 name「${name}」不合法：只允许小写字母、数字与单个连字符（${SKILL_NAME_RE}）。`], name: "", files };
  }
  if (!String(header.description || "").trim()) return { ok: false, errors: [...errors, "SKILL.md 文件头缺少 description。"], name: "", files };
  const checked = validateOwnedSkills([{ name, files }]);
  if (!checked.ok) return { ok: false, errors: checked.errors, name: "", files };
  return { ok: true, errors: [], name: checked.skills[0].name, files: checked.skills[0].files };
}
function mergeSkillSelection(input) {
  const base = new Set(input.baseNames || []);
  const previousOwned = new Set(input.previousOwnedNames || []);
  const keep = (input.skills || []).map((name) => String(name || "").trim()).filter((name) => name && !base.has(name) && !previousOwned.has(name));
  return [...new Set([...keep, ...input.selectedBase || [], ...input.ownedNames || []].map((name) => String(name || "").trim()).filter(Boolean))];
}
var SKILL_SOURCES = ["A", "B", "C", "D"];
function normalizeSkillSources(raw) {
  const set = /* @__PURE__ */ new Set();
  for (const item of Array.isArray(raw) ? raw : [raw]) set.add(String(item ?? "").trim().toUpperCase());
  return SKILL_SOURCES.filter((source) => set.has(source));
}
function skillMatchesSource(entry, source) {
  if (source === "all") return true;
  return normalizeSkillSources(entry?.sources).includes(source);
}
function filterSkillEntriesBySource(entries2, source) {
  return (Array.isArray(entries2) ? entries2 : []).filter((entry) => skillMatchesSource(entry, source));
}
function searchSkillEntries(entries2, query) {
  const needle = String(query || "").trim().toLowerCase();
  if (!needle) return [...Array.isArray(entries2) ? entries2 : []];
  return (Array.isArray(entries2) ? entries2 : []).filter((entry) => `${String(entry?.name || "")} ${String(entry?.description || "")}`.toLowerCase().includes(needle));
}
function sortSkillEntries(entries2, mode) {
  const list = [...Array.isArray(entries2) ? entries2 : []];
  if (mode === "refs") {
    list.sort((a, b) => (Array.isArray(b?.refs) ? b.refs.length : 0) - (Array.isArray(a?.refs) ? a.refs.length : 0) || String(a?.name || "").localeCompare(String(b?.name || "")));
    return list;
  }
  list.sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || "")));
  return list;
}
function skillRefIdentity(ref) {
  const kind = String(ref?.kind || "");
  const who = kind === "agent" ? String(ref?.name || "") : `${String(ref?.graphName || "")}/${String(ref?.nodeKey || "")}`;
  return `${String(ref?.scope || "")}:${kind}:${who}`;
}
function skillRefsExceptOwners(refs, owners) {
  const ownerKeys = new Set((Array.isArray(owners) ? owners : []).map((item) => skillRefIdentity(item)));
  return (Array.isArray(refs) ? refs : []).filter((item) => item && typeof item === "object" && !ownerKeys.has(skillRefIdentity(item)));
}
function countSkillSources(entries2, scope) {
  const list = Array.isArray(entries2) ? entries2 : [];
  const keys = scope === "workspace" ? ["all", "A", "B", "C", "D"] : ["all", "A", "C", "D"];
  const out = {};
  for (const key of keys) out[key] = key === "all" ? list.length : list.filter((e) => skillMatchesSource(e, key)).length;
  return out;
}
async function resolveSkillsStats(input) {
  const { scope, sessionId, boundSessionId, workspaceStats, globalStats } = input;
  const loadGlobal = async () => {
    if (!globalStats) throw new Error("skills.stats failed");
    return { data: await globalStats() };
  };
  const loadWorkspace = async () => {
    if (!workspaceStats) throw new Error("skills.stats failed");
    const r = await workspaceStats(String(boundSessionId || ""));
    if (!r || !r.ok) throw new Error(r && r.error || "skills.stats failed");
    return { data: r.data };
  };
  if (scope === "workspace" && boundSessionId) {
    try {
      const { data } = await loadWorkspace();
      return { ok: true, data, workspaceFallback: false };
    } catch (error) {
      return { ok: false, workspaceFallback: false, error: String(error && error.message || error) };
    }
  }
  if (boundSessionId && workspaceStats) {
    try {
      const { data } = await loadWorkspace();
      return { ok: true, data, workspaceFallback: false };
    } catch {
      try {
        const { data } = await loadGlobal();
        return { ok: true, data, workspaceFallback: true };
      } catch (error) {
        return { ok: false, workspaceFallback: true, error: String(error && error.message || error) };
      }
    }
  }
  try {
    const { data } = await loadGlobal();
    return { ok: true, data, workspaceFallback: false };
  } catch (error) {
    return { ok: false, workspaceFallback: false, error: String(error && error.message || error) };
  }
}

// .build-client/shared/contracts.ts
var TASK_COLUMN_IDS = [
  "id",
  "title",
  "priority",
  "module",
  "stage",
  "owner",
  "progress",
  "updated",
  "status"
];
var TASK_REQUIRED_COLUMNS = ["id", "title", "stage", "status"];
var DEFAULT_TASK_COLUMNS = [...TASK_COLUMN_IDS];
var READONLY_WORKSPACE_ACTIONS = /* @__PURE__ */ new Set([
  "skills.stats",
  "skill.read",
  "skill.get",
  "skill.list",
  "task.dir",
  "task.note.get",
  "task.columns.get",
  "workspace.prompt.preview",
  "config.status",
  "piline.diagnostics",
  "workspace.taskDirs.get"
]);
var READONLY_GLOBAL_ACTIONS = /* @__PURE__ */ new Set([
  "skills.stats",
  "skill.read"
]);
function isReadonlyAction(scope, type, payload) {
  const actionType = String(type || "");
  if (scope === "global") return READONLY_GLOBAL_ACTIONS.has(actionType);
  if (READONLY_WORKSPACE_ACTIONS.has(actionType)) return true;
  if (actionType === "file.open") {
    if (payload?.probe) return true;
    const mode = payload?.mode;
    return mode === void 0 || mode === null || mode === "" || mode === "probe";
  }
  return false;
}

// .build-client/client/index.ts
function pilineClientFactory(require2) {
  const React = require2("react");
  const { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } = React;
  const h2 = React.createElement;
  const CSS = `
/* 自有 token 层（视觉底座）：间距/圆角/字号/阴影/时长全部收敛到 --pl-* 变量；
   颜色一律继续走 --dsw-alias-*，此处禁止新增硬编码色值。 */
/* 插件局部主题（docs/ux-global-spec-v1.md §1.4）：只覆盖本插件用到的 12 个
   alias 令牌，只作用于自有两个根；auto 由 JS 解析后再落 light|dark 属性，
   CSS 只认解析值。不改 :root，也不写 DSH 壳与其他插件的 DOM。 */
[data-pl-theme="light"]{
  --pl-todo-color:color-mix(in srgb,var(--dsw-alias-state-idle-primary) 68%,#000);
  --dsw-alias-bg-base:#e9e9e9; --dsw-alias-bg-layer-1:#faf7f1; --dsw-alias-bg-layer-2:#f3efe7;
  --dsw-alias-border-l1:rgba(61,55,48,.12); --dsw-alias-border-l2:rgba(61,55,48,.16);
  --dsw-alias-brand-primary:#0e6e63; --dsw-alias-label-primary:#3d3730; --dsw-alias-label-secondary:#5a5348;
  --dsw-alias-state-error-primary:#9c4436; --dsw-alias-state-idle-primary:#857d70;
  --dsw-alias-state-success-primary:#4e7a4e; --dsw-alias-state-warn-primary:#a97323;
}
[data-pl-theme="dark"]{
  --pl-todo-color:var(--dsw-alias-state-idle-primary);
  --dsw-alias-bg-base:#1e1c1b; --dsw-alias-bg-layer-1:#262322; --dsw-alias-bg-layer-2:#2a2725;
  --dsw-alias-border-l1:rgba(207,199,189,.1); --dsw-alias-border-l2:rgba(207,199,189,.14);
  --dsw-alias-brand-primary:#6db3a3; --dsw-alias-label-primary:#cfc7bd; --dsw-alias-label-secondary:#b0a89c;
  --dsw-alias-state-error-primary:#c76f5e; --dsw-alias-state-idle-primary:#948d83;
  --dsw-alias-state-success-primary:#84b489; --dsw-alias-state-warn-primary:#d3a765;
}
.pl-root,.pl-overlay-host{
  --pl-space-1:4px; --pl-space-2:8px; --pl-space-3:12px; --pl-space-4:16px; --pl-space-5:22px;
  --pl-radius-1:6px; --pl-radius-2:8px; --pl-radius-3:12px;
  --pl-font-micro:9.5px; --pl-font-xs:10.5px; --pl-font-sm:11.5px; --pl-font-md:12.5px; --pl-font-sec:13px; --pl-font-lg:14px; --pl-font-xl:17px; --pl-font-2xl:20px;
  --pl-shadow-1:0 1px 2px rgba(0,0,0,.06),0 1px 3px rgba(0,0,0,.04); --pl-shadow-2:0 6px 18px rgba(0,0,0,.10);
  --pl-line-height:1.5; --pl-dur-1:120ms; --pl-dur-2:200ms;
  --pl-indent-step:12px;
  /* 优先级徽章（§6.12 S4）：P0 红/白字、P1 橙/深字、P2 黄/黑字、P3 蓝/白字、P4 白/黑字；
     底色由语义令牌派生（error/warn/新增 info），深浅主题自动跟随；文字色按对比度取深/白。 */
  --pl-pri-p0-bg:color-mix(in srgb,var(--dsw-alias-state-error-primary) 72%,#000);
  --pl-pri-p0-fg:#fff;
  --pl-pri-p1-bg:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 62%,#e07a24);
  --pl-pri-p1-fg:#1a1410;
  --pl-pri-p2-bg:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,#ffdf6b);
  --pl-pri-p2-fg:#1a1410;
  --pl-pri-p3-bg:color-mix(in srgb,#3b6ea5 88%,var(--dsw-alias-label-primary));
  --pl-pri-p3-fg:#fff;
  --pl-pri-p4-bg:#fff;
  --pl-pri-p4-fg:#12100e;
  /* 作用域色条（Agent 卡本轮；工作流卡片 ui-wf 复用同一对令牌）：
     独有 = 品牌色，全局 = 品牌色与次要文字色的 45% 混合；禁用琥珀/绿/红，避免与返工边、校验态混淆。 */
  --pl-scope-own:var(--dsw-alias-brand-primary);
  --pl-scope-global:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-label-secondary));
  /* 节点类型标识色（spec §8.3.4）：机器=品牌色，人类=次要文字色，人机协作=两者混合；
     禁用成功/警告/危险状态色（绿/黄/红）区分类型。 */
  --pl-node-agent:var(--dsw-alias-brand-primary);
  --pl-node-human:var(--dsw-alias-label-secondary);
  --pl-node-collab:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,var(--dsw-alias-label-secondary));
  /* 负责人列统一规则（选项 B，同时服务任务行与节点行）：
     负责人列定宽（宽档 col.pl-c2=14%、中档 96px、窄档 68px），行内内容不换行不溢出；
     任务行 = 头像 18 + 姓名（可省略）+ L1 徽标；节点行不放 L1 徽标（层级由
     Agent 树与任务行表达），只保留头像 + 完成/确认按钮，保证中档 96px 内零溢出。 */
}
.pl-root{position:relative;height:100%;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:var(--pl-font-sm)/var(--pl-line-height) -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB",sans-serif;padding:var(--pl-space-5) 26px 44px;box-sizing:border-box}
/* 页签栏与工具条固定：头部不随内容滚动，滚动只发生在各页的内容区（窄屏回退为整页滚动）。 */
.pl-root.narrow{overflow:auto}
.pl-root.narrow .pl-page{flex:none;overflow:visible}
.pl-root *{box-sizing:border-box}
.pl-root button,.pl-root input,.pl-root select,.pl-root textarea{font:inherit;color:inherit}
.pl-root button,.pl-root input,.pl-root select,.pl-root textarea,
.pl-overlay-host button,.pl-overlay-host input,.pl-overlay-host select,.pl-overlay-host textarea{font:inherit;font-size:var(--pl-font-sm)}
.pl-head{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px;flex:none}
.pl-page{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;min-width:0;overflow:hidden}
.pl-brand{display:flex;align-items:center;gap:10px}
/* G3：页头最左 16px PiLine 图标（复用 Icon 组件，icon.svg C 字形，单色 currentColor）。 */
.pl-brand>svg{flex:none;color:var(--dsw-alias-brand-primary)}
.pl-brand h1{font-size:var(--pl-font-xl);margin:0;font-weight:750;letter-spacing:-.02em}
.pl-brand p{margin:0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-tabs{display:flex;gap:2px;margin:0 10px}
.pl-tabs button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:var(--pl-font-md);padding:6px 11px;border-radius:var(--pl-radius-2);cursor:pointer}
.pl-tabs button:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pl-tabs button.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-spacer{flex:1}
.pl-live{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);white-space:nowrap;cursor:pointer}
.pl-live:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.pl-live .dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);flex:none}
.pl-live.on .dot{background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary) 18%,transparent)}
.pl-live.on{color:var(--dsw-alias-label-primary)}
.pl-live.wait .dot{background:var(--dsw-alias-state-warn-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-warn-primary) 18%,transparent)}
.pl-workspace{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-sub{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-button{height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.pl-button:hover{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.pl-button.primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:650}
.pl-button.primary:hover{filter:brightness(.96)}
.pl-button.ghost{background:transparent}
.pl-button.danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,var(--dsw-alias-border-l1))}
.pl-mini.danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,var(--dsw-alias-border-l1))}
.pl-button:disabled{opacity:.5;cursor:not-allowed}
.pl-toolbar{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;margin-bottom:10px}
.pl-seg{display:inline-flex;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);padding:2px}
.pl-seg button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-sm);padding:var(--pl-space-1) 9px;border-radius:var(--pl-radius-1);cursor:pointer}
.pl-seg button.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-weight:650}
.pl-root .pl-zen{height:28px;padding:0 11px;border-radius:var(--pl-radius-2);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);display:inline-flex;align-items:center;cursor:pointer;letter-spacing:.12em;font-weight:700}
.pl-zen.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary)}
.pl-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);overflow:hidden;box-shadow:var(--pl-shadow-1)}
.pl-table{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed}
.pl-table th{height:34px;text-align:left;padding:0 var(--pl-space-3);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-weight:600;font-size:var(--pl-font-xs);letter-spacing:.02em;border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-table th:last-child{text-align:right;padding-right:20px}
.pl-table td{padding:0 var(--pl-space-3);border-bottom:1px solid var(--dsw-alias-border-l1);vertical-align:middle;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-table tr:last-child td{border-bottom:0}
.pl-wf td{height:34px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));border-left:3px solid var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);font-weight:650;font-size:var(--pl-font-md)}
.pl-wf:hover td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-2))}
.pl-task td{min-height:48px;height:auto;background:var(--dsw-alias-bg-layer-1);cursor:pointer;padding-left:24px;border-left:3px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,transparent)}
.pl-task:hover td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 4%,var(--dsw-alias-bg-layer-1))}
.pl-node td{height:38px;background:var(--dsw-alias-bg-layer-2);padding-left:52px;border-left:3px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent);font-size:var(--pl-font-sm)}
.pl-node:hover td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-2))}
.pl-node.active td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-2))}
.pl-node.blocked td{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,var(--dsw-alias-bg-layer-2))}
.pl-chev-btn{border:0;background:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-md);width:24px;height:24px;display:grid;place-items:center;padding:0;border-radius:5px;cursor:pointer;flex:none}
.pl-fold-ico{display:block;transition:transform var(--pl-dur-1)}
.pl-fold-ico.open{transform:rotate(90deg)}
.pl-chev-btn:hover{color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1)}
.pl-flex{display:flex;align-items:center;gap:7px;min-width:0;overflow:hidden}
.pl-wf-name{font-size:var(--pl-font-md);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.pl-count{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);font-weight:400}
/* 编号徽章（§6.13 T1）：作用域选择器 (0,2,0) 高于全局 button 重置 (0,1,1)，
   否则 color/font 被重置吃掉，前景与背景同色变成一块色块。 */
.pl-root .pl-id,.pl-overlay-host .pl-id{display:inline-flex;align-items:center;height:20px;padding:0 6px;border-radius:5px;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);font-weight:700;line-height:1.4;flex:none}
.pl-pri{display:inline-flex;align-items:center;height:16px;padding:0 6px;border-radius:4px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700;border:1px solid transparent;flex:none}
.pl-pri.p0{background:var(--pl-pri-p0-bg);color:var(--pl-pri-p0-fg)}
.pl-pri.p1{background:var(--pl-pri-p1-bg);color:var(--pl-pri-p1-fg)}
.pl-pri.p2{background:var(--pl-pri-p2-bg);color:var(--pl-pri-p2-fg)}
.pl-pri.p3{background:var(--pl-pri-p3-bg);color:var(--pl-pri-p3-fg)}
.pl-pri.p4{background:var(--pl-pri-p4-bg);color:var(--pl-pri-p4-fg);border-color:var(--dsw-alias-border-l2)}
.pl-title{font-weight:650;font-size:var(--pl-font-md);cursor:pointer;overflow:hidden;text-overflow:ellipsis;flex:1 1 auto;min-width:96px;white-space:nowrap}
.pl-task .pl-flex{flex-wrap:wrap;row-gap:3px}
.pl-title:hover{color:var(--dsw-alias-brand-primary);text-decoration:underline;text-underline-offset:2px}
.pl-cycle{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);border:1px dashed var(--dsw-alias-border-l1);border-radius:4px;padding:0 var(--pl-space-1)}
.pl-st{display:inline-flex;align-items:center;justify-content:center;flex:none;line-height:0}
.pl-st svg{display:block;overflow:visible}
.pl-st .ring{fill:none;stroke:currentColor;stroke-width:2}
.pl-st .track{fill:none;stroke:currentColor;stroke-width:2;opacity:.16}
.pl-st .arc{fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
.pl-st .dot{fill:currentColor}
.pl-st.todo{color:var(--pl-todo-color,var(--dsw-alias-state-idle-primary))}
.pl-st.todo .ring{stroke-dasharray:2.6 3.4;opacity:.95;animation:plspin 7s linear infinite;transform-origin:12px 12px}
.pl-todo .ring{stroke:var(--dsw-alias-border-l2)}
.pl-st.run{color:var(--dsw-alias-brand-primary)}
.pl-st.run .arc{stroke-dasharray:18 40;animation:plspin 1.15s linear infinite;transform-origin:12px 12px}
.pl-st.run .dot{animation:plpulse 1.15s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.pl-st.done{color:var(--dsw-alias-state-success-primary)}
.pl-st.done .check{fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:16;animation:plcheck 640ms ease-out 1 both}
.pl-st.block{color:var(--dsw-alias-state-warn-primary)}
.pl-st.block rect{fill:currentColor;animation:plbreathe 2.2s ease-in-out infinite}
.pl-st.term{color:var(--dsw-alias-label-secondary)}
.pl-st.term rect{fill:currentColor;opacity:1}
.pl-st.term .ring{opacity:.95}
.pl-pstatus{display:inline-flex;align-items:center;gap:5px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-pstatus.run{color:var(--dsw-alias-brand-primary)}
.pl-pstatus.done{color:var(--dsw-alias-state-success-primary)}
.pl-pstatus.blocked{color:var(--dsw-alias-state-warn-primary)}
.pl-status{display:flex;align-items:center;justify-content:flex-end;gap:5px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
@keyframes plspin{to{transform:rotate(360deg)}}
@keyframes plbreathe{0%,100%{opacity:.45}50%{opacity:1}}
@keyframes plpulse{0%,100%{opacity:.35;transform:scale(.78)}50%{opacity:1;transform:scale(1.18)}}
@keyframes plcheck{from{stroke-dashoffset:16}to{stroke-dashoffset:0}}
/* 依据 §6.13（Geeson D2=B）：状态图标动画是唯一不受 prefers-reduced-motion 限制的一类；
   抽屉滑入、右侧树抽屉、骨架闪烁仍分别在各自 reduce 块内停用。 */

.pl-time{color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs)}
.pl-muted{color:var(--dsw-alias-label-secondary)}
.pl-node-no{width:18px;height:18px;border-radius:50%;border:1px solid var(--dsw-alias-border-l2);display:inline-grid;place-items:center;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);flex:none}
.pl-node-no.done{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent)}
.pl-node-no.cur{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.pl-node-no.blk{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}
.pl-chip{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:0 var(--pl-space-1);margin-left:2px}
.pl-mini{height:22px;padding:0 7px;border-radius:var(--pl-radius-1);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}
.pl-mini:hover{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent)}
.pl-empty{padding:50px 20px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-md)}
.pl-empty strong{display:block;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-lg);margin-bottom:6px}
/* T3：Zen 空态引导按钮组。 */
.pl-empty-actions{display:flex;gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap}
.pl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:var(--pl-space-3)}
.pl-gcard{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);padding:14px;cursor:pointer}
.pl-gcard:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.pl-gcard.on{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary)}
.pl-gcard h3{margin:0 0 var(--pl-space-1);font-size:var(--pl-font-lg)}
.pl-gcard p{margin:0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}
.pl-gmeta{display:flex;align-items:center;gap:6px;margin-top:10px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);flex-wrap:wrap}
.pl-gmeta .pill{border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 5px}
.pl-gactions{display:flex;gap:6px;margin-top:9px;flex-wrap:wrap}
.pl-badge{display:inline-flex;align-items:center;height:16px;padding:0 5px;border-radius:4px;font-size:var(--pl-font-micro);font-weight:600;letter-spacing:.04em;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2)}
.pl-badge.L1{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pl-badge.L2{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}
.pl-badge.both{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,transparent)}
.pl-badge.human{color:var(--dsw-alias-label-secondary)}
.pl-badge.shared{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,transparent)}
`;
  const CSS2 = `
.pl-canvas-wrap{flex:1;min-width:0;overflow:auto;background:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--dsw-alias-border-l1) 85%,transparent) 1px,transparent 0) 0 0/22px 22px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background-color:var(--dsw-alias-bg-layer-1);position:relative}
.pl-canvas{position:relative;margin:0 auto}
.pl-edges{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.pl-gedge{fill:none;stroke:var(--dsw-alias-label-secondary);stroke-width:1.2;opacity:.55}
.pl-gedge.loop{stroke:var(--dsw-alias-state-warn-primary);stroke-dasharray:5 4;opacity:.95;stroke-width:1.3}
.pl-glabel{fill:var(--dsw-alias-state-warn-primary);font-size:var(--pl-font-micro)}
.pl-gnode{position:absolute;width:120px;min-height:68px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);padding:var(--pl-space-2) 9px;box-shadow:0 1px 2px rgba(16,24,40,.05);cursor:pointer;text-align:left}
.pl-gnode:hover{border-color:var(--dsw-alias-brand-primary)}
.pl-gnode.sel{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.pl-gnode .gname{font-weight:650;font-size:var(--pl-font-sm);display:flex;align-items:center;gap:5px;padding-right:var(--pl-space-5);color:var(--dsw-alias-label-primary)}
.pl-gnode .kind{font-size:var(--pl-font-micro);color:var(--dsw-alias-state-warn-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,transparent);border-radius:4px;padding:0 var(--pl-space-1)}
.pl-gnode .gagent{display:flex;align-items:center;gap:5px;margin-top:7px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);overflow:hidden}
.pl-gnode .gprompt{margin-top:5px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-gnode .gstatus{position:absolute;right:6px;top:6px}
.pl-gnode.is-done{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,transparent)}
.pl-gnode.is-run{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.pl-gnode.is-block{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}
.pl-gnode.marker{width:44px;min-height:44px;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-radius:22px}
.pl-gnode.marker .marker-icon{font-size:var(--pl-font-xs);line-height:1;color:var(--dsw-alias-brand-primary)}
.pl-gnode.marker .marker-label{font-size:var(--pl-font-micro);line-height:1;color:var(--dsw-alias-label-secondary)}
.pl-gnode.marker.start{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-1))}
.pl-gnode.marker.end{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent)}
.pl-gnode.marker.is-done{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent)}
.pl-gnode.marker.is-done .marker-icon{color:var(--dsw-alias-state-success-primary)}
.pl-gnode .gxy{margin-top:var(--pl-space-1);color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro)}
.pl-inspector{width:300px;flex:none;border-left:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);padding:14px;overflow:auto;border-radius:0 12px 12px 0}
.pl-inspector h3{margin:0 0 3px;font-size:var(--pl-font-lg);font-weight:650}
.pl-inspector .hint{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}
.pl-canvas-split{display:flex;min-height:440px}
.pl-canvas-split .pl-canvas-wrap{border-radius:var(--pl-radius-3) 0 0 12px}
.pl-canvas-foot{display:flex;align-items:center;gap:var(--pl-space-2);padding:9px var(--pl-space-3);border-top:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);flex-wrap:wrap}
/* U7/D2：图例区提示文字不得截断——允许换行，禁止省略号。 */
.pl-canvas-foot > span{white-space:normal;overflow-wrap:anywhere;min-width:0}
.pl-edge-list{display:grid;gap:var(--pl-space-1);margin-top:6px}
.pl-edge-row{text-align:left;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);border-radius:var(--pl-radius-1);padding:5px 7px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);cursor:pointer;font-family:inherit}
.pl-edge-row:hover,.pl-edge-row.sel{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.pl-instance-band{display:flex;align-items:center;gap:10px;padding:10px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);margin-bottom:10px;flex-wrap:wrap;font-size:var(--pl-font-sm)}
.pl-instance-band .pl-id{flex:none}
/* workflow gallery/editor two-state (spec §5) */
.pl-wf-head{display:flex;align-items:flex-start;gap:10px;margin-bottom:var(--pl-space-3);flex-wrap:wrap}
.pl-wf-head h2{margin:0;font-size:var(--pl-font-lg)}
.pl-wf-head p{margin:3px 0 0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm)}
.pl-gcard.dashed{border-style:dashed;background:transparent;box-shadow:none;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:150px;color:var(--dsw-alias-label-secondary)}
.pl-gcard.dashed:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.pl-gcard.dashed .plus{font-size:var(--pl-font-2xl);line-height:1;margin-bottom:6px}
.pl-gcard .foot{margin-top:auto;display:flex;align-items:center;gap:6px;padding-top:10px}
.pl-editor-head{display:flex;align-items:center;gap:7px;padding:var(--pl-space-2) var(--pl-space-3);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);margin-bottom:10px;flex-wrap:wrap}
.pl-editor-title{font-weight:650;font-size:var(--pl-font-lg);display:flex;align-items:center;gap:7px;min-width:0}
.pl-editor-title .ver{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-sm);font-weight:400;color:var(--dsw-alias-label-secondary)}
.pl-check{display:grid;gap:5px;margin-top:10px;font-size:var(--pl-font-sm)}
.pl-check .ok{color:var(--dsw-alias-state-success-primary)}
.pl-check .bad{color:var(--dsw-alias-state-error-primary)}
`;
  const CSS3 = `
/* 模态走宿主 shell.overlay 插槽渲染（.pl-overlay-host 位于滚动容器之外、列之上；
   插槽容器点击穿透，occupant 自行 opt-in 指针事件）。任务详情抽屉已改为插件页面内
   抽屉（§6.6，见下方 .pl-drawer），不再占用宿主浮层。
   D4-B：.pl-ov-scope 把遮罩与浮层圈在所属面板矩形内（--pl-ov-l/t/w/h 由
   OverlaySlot 实测写入）——对话区不压暗、不拦截；模态居中于面板。 */
.pl-overlay-host{position:fixed;inset:0;z-index:80;pointer-events:none;font:var(--pl-font-sm)/var(--pl-line-height) -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB",sans-serif;color:var(--dsw-alias-label-primary)}
.pl-overlay-host *{box-sizing:border-box}
.pl-overlay-host > *{pointer-events:auto}
.pl-ov-scope{position:fixed;left:var(--pl-ov-l,0);top:var(--pl-ov-t,0);width:var(--pl-ov-w,100vw);height:var(--pl-ov-h,100vh);z-index:81;pointer-events:none}
.pl-ov-scope > *{pointer-events:auto}
/* 任务详情抽屉（§6.6）：插件页面内固定定位浮层——打开时实测 .pl-root 可见矩形，用
   inline left/top/width/height 落到面板矩形上（与 .pl-modal-scope 同一套作用域技术），
   遮罩只盖插件面板；宽 min(100%,520px)，面板 <620 时铺满。头部/主体/底部三段，
   主体独立滚动（SSE 更新时滚动位置不动）。 */
.pl-drawer{position:fixed;inset:auto;background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);display:flex;justify-content:flex-end;z-index:60}
.pl-drawer-panel{height:100%;flex:none;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-layer-1);border-left:1px solid var(--dsw-alias-border-l1);box-shadow:-12px 0 40px rgba(0,0,0,.12);position:relative;pointer-events:auto;animation:plslide var(--pl-dur-2) ease-out}
.pl-drawer-fresh{padding:6px var(--pl-space-4);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l1));font-size:var(--pl-font-xs)}
.pl-drawer-head{position:relative;padding:14px 18px 10px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-drawer-kicker{display:flex;align-items:center;gap:6px;min-width:0;margin:0 0 3px;padding-right:34px;color:var(--dsw-alias-label-secondary)}
.pl-drawer-kicker .gk{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-drawer-badges{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pl-drawer-body{flex:1 1 auto;min-height:0;overflow:auto;padding:12px 18px 18px}
.pl-drawer-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px;padding:11px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
.pl-drawer-meta .item{display:flex;flex-direction:column;gap:2px;min-width:0}
.pl-drawer-meta .k{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-drawer-meta .v{display:flex;align-items:center;gap:5px;min-width:0;font-size:var(--pl-font-sm);overflow:hidden}
.pl-drawer-meta .wide{grid-column:1/-1}
.pl-ws{display:flex;flex-direction:column;gap:8px;height:100%;min-height:0}
.pl-ws-pathrow{display:flex;align-items:center;gap:8px;min-width:0}
.pl-ws-path{flex:1 1 auto;min-width:0;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);white-space:normal;word-break:break-all;line-height:1.45;max-height:2.9em;overflow:hidden;margin:0}
.pl-ws-tree{flex:1 1 auto;min-height:0;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);overflow:auto;font-size:var(--pl-font-sm)}
.pl-ws-row{display:flex;align-items:center;gap:6px;height:26px;padding-right:10px;cursor:default;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* U4：大小/修改时间固定列宽、右对齐、列间 ≥10px；时间列右缘与表头严格对齐
   （表头与行共用同一 padding-right）。 */
.pl-ws-size{flex:none;width:58px;text-align:right;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);margin-left:10px}
.pl-ws-time{flex:none;width:66px;text-align:right;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);margin-left:10px}
/* U4：列表上方独立排序行，带列头 名称/大小/修改时间。 */
.pl-ws-head{display:flex;align-items:center;gap:6px;height:24px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-ws-head button{appearance:none;border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0;text-align:left}
/* 名称列头弹性占位，把大小/时间两列推到与数据行相同右缘。 */
.pl-ws-head > button:first-child{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;text-align:left}
.pl-ws-head button.on{color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-ws-head .pl-ws-hsize,.pl-ws-head .pl-ws-htime{text-align:right;flex:none;margin-left:10px}
.pl-ws-hsize{width:58px}.pl-ws-htime{width:66px}
.pl-ws-row.dir{cursor:pointer}
.pl-ws-row:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2))}
.pl-ws-row.sel{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-2))}
/* 文件类型图标：文件用彩色图标集（material-icon-theme），文件夹用黑白灰单色字形。 */
.pl-ws-ico{flex:none;width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;line-height:0}
.pl-ws-ico svg{width:16px;height:16px;display:block}
.pl-ws-ico.folder{color:var(--dsw-alias-label-secondary);opacity:.85}
.pl-ws-row.dir .pl-ws-name{font-weight:600}
/* U6：文件夹展开图标——明确 chevron（展开旋转 90°）+ 单色文件夹，
   热区 ≥24×24。 */
.pl-ws-chev{flex:none;width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary)}
.pl-ws-chev svg{width:14px;height:14px;display:block;transition:transform var(--pl-dur-1) ease}
.pl-ws-chev-ico{width:14px;height:14px;display:block;transition:transform var(--pl-dur-1) ease}
.pl-ws-chev-ico.open{transform:rotate(90deg)}
.pl-ws-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}
.pl-ws-meta{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-ws-state{padding:10px 12px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm)}
.pl-ws-banner{margin:6px 8px;padding:5px 8px;border-radius:6px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-drawer-primary{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0 2px}
/* 主体只读实例流程画布（环节已上移到任务表子行） */
.pl-drawer-flow{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px;margin:0;padding:10px 12px 8px}
.pl-drawer-flow .pl-canvas-wrap{flex:1 1 auto;min-height:0;overflow:hidden;display:flex;align-items:flex-start;justify-content:center}
.pl-derived{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-tl-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-secondary);flex:none}
.pl-drawer-foot{display:flex;align-items:center;gap:8px;padding:10px 18px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.pl-drawer-grip{position:absolute;left:0;top:0;bottom:0;width:7px;cursor:col-resize;z-index:8}
.pl-drawer-grip:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.pl-drawer-a{position:sticky;top:0;z-index:7;flex:none;background:var(--dsw-alias-bg-layer-1);border-bottom:1px solid var(--dsw-alias-border-l1);padding:12px 18px 10px}
/* U3：三行结构（标识行/标题行/元信息行）；标题块固定两行高度，
   T001/T006 头部高度差 ≤4px；标识行与标题 ≥8px、标题与元信息 ≥6px。
   标识行高度统一预留两行（382px 下长工作流名 + 状态 + 三按钮必然换行，
   预留两行使长短标题任务的头部高度一致）；工作流名超长省略。 */
.pl-a-kicker{display:flex;align-items:center;gap:6px;flex-wrap:wrap;align-content:flex-start;padding-right:30px;margin-bottom:8px;min-height:62px}
.pl-a-kicker .gk{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-a-kicker .pl-button{padding:4px 9px}
/* U3：三行结构（标识行/标题行/元信息行）；标题块固定两行高度，
   T001/T006 头部高度差 ≤4px；标识行与标题 ≥8px、标题与元信息 ≥6px。 */
.pl-a-title{margin:0 0 6px;font-size:var(--pl-font-lg);font-weight:700;line-height:1.32;min-height:calc(2.64em);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pl-a-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}
.pl-a-owner{display:inline-flex;align-items:center;gap:6px;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)}
.pl-a-sep{opacity:.5}
.pl-a-node{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:300px}
.pl-a-link{cursor:pointer;display:inline-flex;align-items:center;min-width:0}
.pl-a-link:hover{filter:brightness(.97)}
.pl-drawer-more{position:relative;margin-left:2px;display:inline-flex}
.pl-drawer-menu{position:absolute;right:0;top:30px;z-index:30;min-width:150px}
.pl-drawer-menu .pl-mi{display:flex;align-items:center;width:100%;border:0;background:none;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);padding:7px 10px;border-radius:6px;cursor:pointer;text-align:left}
.pl-drawer-menu .pl-mi:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent)}
.pl-drawer-menu .pl-mi.danger{color:var(--dsw-alias-state-error-primary)}
.pl-drawer-menu .pl-mi:disabled{opacity:.5;cursor:not-allowed}
.pl-drawer-tabs{position:sticky;top:0;z-index:6;flex:none;display:flex;gap:4px;padding:6px 14px;background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-tab{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);font-weight:600;padding:6px 12px;border-radius:7px;cursor:pointer}
.pl-tab:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);color:var(--dsw-alias-label-primary)}
.pl-tab.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px rgba(0,0,0,.08)}
.pl-drawer-panes{flex:1 1 auto;min-height:0;position:relative}
.pl-pane{position:absolute;inset:0;overflow:auto;padding:14px 18px 18px}
.pl-pane-fill{padding:10px 14px 12px;display:flex;flex-direction:column;overflow:hidden}
/* 基本信息：label 在上、value 在下，横向排列、窄时换行（Geeson 第 21 轮第 9 条）。 */
.pl-attrs{display:flex;flex-wrap:wrap;gap:14px 18px;margin:0 0 4px}
/* U1：属性单元最小宽收到 80px，弹性铺满——382px 下不留右侧空带，右缘贴容器。 */
.pl-attr{display:flex;flex-direction:column;gap:3px;flex:1 1 80px;min-width:80px;max-width:100%}
.pl-attr .k{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);letter-spacing:.02em}
.pl-attr .v{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);display:flex;align-items:center;gap:5px;min-width:0}
/* 扩展字段：key 像段标题、value 在下（第 10 条）。 */
/* U2：任务笔记段取代扩展字段。KV 行内：键小字、值正文、长值折行；行内编辑。 */
.pl-note{display:flex;flex-direction:column;gap:10px;margin:0 0 4px}
.pl-note-item{min-width:0;display:flex;flex-direction:column;gap:3px}
.pl-note-head{display:flex;align-items:center;gap:6px;min-width:0}
.pl-note-key{flex:1 1 auto}
.pl-note-acts{display:inline-flex;gap:4px;margin-left:auto;flex:none;opacity:0;pointer-events:none;transition:opacity .12s}
.pl-note-item:hover .pl-note-acts,
.pl-note-item:focus-within .pl-note-acts{opacity:1;pointer-events:auto}
.pl-note-key{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;min-width:0;overflow:hidden;text-overflow:ellipsis}
.pl-note-val{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);white-space:pre-wrap;word-break:break-word;line-height:1.5}
.pl-note-act{appearance:none;border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-xs);padding:2px 6px;border-radius:6px;flex:none}
.pl-note-act:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}
.pl-note-edit{display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2)}
.pl-note-edit input,.pl-note-edit textarea{width:100%;box-sizing:border-box;font-family:inherit;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;padding:6px 9px;resize:vertical}
/* U8：四个段标题统一字体、字号加大、更显眼；标题与正文之间浅分割线；
   「动态」段与上方「任务笔记」之间额外加大间距。 */
.pl-gsec{font-size:var(--pl-font-sec);font-weight:700;color:var(--dsw-alias-label-primary);margin:16px 0 10px;padding-bottom:6px;border-bottom:1px solid var(--dsw-alias-border-l1);letter-spacing:.02em}
.pl-gsec.dyn{margin-top:28px}
/* 画布自适应：按可用宽高等比缩放，图例固定在底部（第 6 条）。 */
/* U7：画布自适应容器——left/top 50% 必须配 translate(-50%,-50%)，scale 由
   shared/canvas-fit 的 fitCenter 计算（下限 0.35），内容水平+垂直居中，
   左右留白差恒 ≤1px（修复 left:50% 无平移导致的整体右移）。 */
.pl-fit{flex:1 1 auto;min-height:0;width:100%;overflow:hidden;position:relative}
.pl-fit-inner{position:absolute;left:50%;top:50%;transform-origin:center center}
.pl-fit.pl-fit-scroll{overflow-y:auto;overflow-x:hidden}
.pl-fit-natural{position:static;width:max-content;margin:0 auto;transform-origin:top center}
.pl-ctxmenu{position:fixed;z-index:60;min-width:170px;padding:5px;border-radius:9px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);box-shadow:0 10px 28px rgba(0,0,0,.18)}
.pl-ctxmenu button{display:flex;width:100%;align-items:center;gap:6px;border:0;background:none;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);padding:7px 9px;border-radius:6px;cursor:pointer;text-align:left}
.pl-ctxmenu button:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent)}
.pl-ws-sort{display:inline-flex;align-items:center;gap:2px}
.pl-ws-sortbtn{border:1px solid transparent;background:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);padding:2px 7px;border-radius:6px;cursor:pointer}
.pl-ws-sortbtn.on{border-color:var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pl-pane[hidden]{display:none}
.pl-desc{white-space:pre-wrap;word-break:break-word;margin:0 0 12px;font-size:var(--pl-font-sm);line-height:1.65;color:var(--dsw-alias-label-primary)}
.pl-desc.clamp{display:-webkit-box;-webkit-line-clamp:8;-webkit-box-orient:vertical;overflow:hidden}
.pl-desc-toggle{margin:-6px 0 10px;background:none;border:0;padding:0;color:var(--dsw-alias-brand-primary);cursor:pointer;font-size:var(--pl-font-xs)}
.pl-dyn{display:flex;flex-direction:column;gap:2px}
.pl-dyn-row{display:flex;align-items:center;gap:8px;min-width:0;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-dyn-ev{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* U5：动态行末尾时间不被长事件文本挤压：固定占位、右对齐、不换行。 */
.pl-dyn-row .pl-time{flex:0 0 auto;min-width:56px;text-align:right;white-space:nowrap}
/* D6：未知事件码降级为等宽小字。 */
.pl-dyn-code{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
@media (prefers-reduced-motion: reduce){.pl-drawer-panel{animation:none}}
.pl-drawer-close{position:absolute;top:10px;right:12px;width:28px;height:28px;border-radius:var(--pl-radius-2);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);cursor:pointer;display:grid;place-items:center;font-size:var(--pl-font-lg)}
.pl-drawer-close:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.pl-drawer-panel h2{margin:0 0 2px;font-size:var(--pl-font-xl);padding-right:34px}
.pl-dsec{margin:14px 0 var(--pl-space-2);font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);font-weight:650;letter-spacing:.03em}
.pl-chip-row{display:flex;flex-wrap:wrap;gap:5px}
.pl-chip-node{display:inline-flex;align-items:center;gap:var(--pl-space-1);height:22px;padding:0 7px;border-radius:var(--pl-radius-1);border:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-chip-node .no{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700}
.pl-chip-node.done{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,transparent)}
.pl-chip-node.blocked{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent)}
.pl-tl{display:flex;flex-direction:column}
.pl-tl-row{display:flex;align-items:center;gap:var(--pl-space-2);padding:6px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);font-size:var(--pl-font-sm)}
.pl-tl-row:last-child{border-bottom:0}
.pl-tl-row .ev{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.pl-tl-row.done .ev{color:var(--dsw-alias-state-success-primary)}
.pl-tl-row.running .ev{color:var(--dsw-alias-brand-primary)}
.pl-tl-row.blocked .ev{color:var(--dsw-alias-state-warn-primary)}
.pl-tl-row .ev{color:var(--dsw-alias-label-secondary)}
.pl-snap-note{margin-top:var(--pl-space-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-modal{position:absolute;inset:0;background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);display:grid;place-items:center;z-index:40}
.pl-modal-panel{width:min(440px,calc(var(--pl-ov-w,100vw) - 40px));background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:18px;box-shadow:0 18px 48px rgba(0,0,0,.18)}
.pl-modal-panel h2{margin:0 0 var(--pl-space-3);font-size:var(--pl-font-lg)}
/* 插件页面内弹框变体（Agent 选择，spec §8.2.4）：absolute 覆盖最近的已定位祖先
   （.pl-root 与 .pl-wf-editor 都声明了 position:relative），遮罩与面板只盖插件页面，
   不压暗/不拦截 DSH 其它区域；编辑器全屏态 .pl-wf-editor.fs 自身是 position:fixed，
   弹框挂在它里面自然覆盖视口。 */
.pl-modal.pl-modal-scope{position:fixed;inset:auto;z-index:60}
.pl-modal.pl-modal-scope .pl-modal-panel{width:min(440px,calc(100% - 32px));max-height:min(78%,560px);display:flex;flex-direction:column;overflow:hidden}
.pl-modal.pl-modal-scope .pl-wf-agentsel-list{max-height:none;flex:1 1 auto;min-height:0}
/* 配置技能弹框（Agent 编辑页与工作流节点属性共用）：两栏 ＋ 宽面板。 */
.pl-modal.pl-modal-scope .pl-modal-panel.pl-modal-wide{width:min(920px,calc(100% - 24px));max-height:min(88%,760px)}
.pl-modal-panel.pl-modal-wide{display:flex;flex-direction:column;overflow:hidden}
.pl-field-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.pl-field-head label{margin:0}
.pl-skill-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:var(--pl-space-3);flex:1 1 auto;min-height:0;overflow:auto;margin-bottom:var(--pl-space-3)}
.pl-skill-col{display:flex;flex-direction:column;gap:var(--pl-space-2);min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:10px;background:var(--dsw-alias-bg-layer-2)}
.pl-skill-col-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.pl-skill-col-head h3{margin:0;font-size:var(--pl-font-sm)}
.pl-skill-col > .pl-muted{font-size:var(--pl-font-xs);line-height:1.5}
.pl-skill-list{display:flex;flex-direction:column;gap:6px;overflow:auto;min-height:0}
.pl-skill-row{display:flex;align-items:flex-start;gap:8px;padding:6px 8px;border-radius:8px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1)}
.pl-skill-row.own{align-items:center}
.pl-skill-row-main{min-width:0;flex:1 1 auto}
.pl-skill-name{display:flex;align-items:center;gap:6px;font-size:var(--pl-font-sm);font-weight:600;word-break:break-all}
.pl-skill-desc{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.45;margin-top:2px}
.pl-skill-tag{font-size:var(--pl-font-micro);font-weight:600;border-radius:999px;padding:0 6px;line-height:16px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);flex:none}
.pl-skill-tag.own{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.pl-skill-row-acts{display:flex;gap:4px;flex:none}
.pl-skill-editor{display:flex;flex-direction:column;gap:8px;min-height:0}
.pl-skill-editor-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.pl-skill-editor-head h3{margin:0;font-size:var(--pl-font-sm)}
.pl-skill-meta{display:grid;gap:2px;font-size:var(--pl-font-xs)}
.pl-skill-kv{display:flex;gap:8px}
.pl-skill-kv span{color:var(--dsw-alias-label-secondary);flex:none}
.pl-skill-files{display:flex;flex-direction:column;gap:8px;max-height:220px;overflow:auto}
.pl-skill-file{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);padding:6px}
.pl-skill-file-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px}
.pl-skill-file-head code{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);word-break:break-all}
.pl-skill-file-body{width:100%;min-height:96px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);resize:vertical}
.pl-skill-addfile{display:flex;gap:6px;align-items:center}
.pl-skill-addfile .pl-input{flex:1 1 auto}
/* ---------- Markdown 渲染面（.pl-md）：全部走令牌，禁止硬编码色值 ---------- */
.pl-md{font-size:var(--pl-font-sm);line-height:1.6;color:var(--dsw-alias-label-primary);white-space:normal;word-break:break-word;min-width:0}
.pl-md > :first-child{margin-top:0}
.pl-md > :last-child{margin-bottom:0}
.pl-md p{margin:0 0 8px}
.pl-md ul,.pl-md ol{margin:0 0 8px;padding-left:20px}
.pl-md li{margin:0 0 4px}
.pl-md h1{margin:14px 0 8px;font-size:var(--pl-font-lg);font-weight:600;line-height:1.3}
.pl-md h2{margin:12px 0 8px;font-size:var(--pl-font-md);font-weight:600;line-height:1.3}
.pl-md h3{margin:10px 0 6px;font-size:var(--pl-font-sm);font-weight:600;line-height:1.3}
.pl-md h4{margin:8px 0 6px;font-size:var(--pl-font-sm);font-weight:600}
.pl-md blockquote{margin:0 0 8px;padding:4px 12px;border-left:3px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}
.pl-md pre{margin:0 0 8px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);overflow:auto;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.5}
.pl-md code{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);background:var(--dsw-alias-bg-layer-2);border-radius:4px;padding:1px 5px}
.pl-md pre code{background:transparent;padding:0}
.pl-md table{border-collapse:collapse;margin:0 0 8px;font-size:var(--pl-font-xs);max-width:100%;display:block;overflow:auto}
.pl-md th,.pl-md td{border:1px solid var(--dsw-alias-border-l1);padding:4px 8px;text-align:left}
.pl-md th{background:var(--dsw-alias-bg-layer-2);font-weight:600}
.pl-md hr{border:0;border-top:1px solid var(--dsw-alias-border-l1);margin:12px 0}
.pl-md a{color:var(--dsw-alias-brand-primary)}
.pl-md strong{font-weight:600}
/* ---------- 提示词内联字段（.pl-pf）与编辑弹框（.pl-pe-*） ---------- */
.pl-pf{display:flex;flex-direction:column;gap:0}
.pl-pf-preview{overflow:auto;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2)}
.pl-pf-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px}
.pl-pe-mask{position:fixed;z-index:92;background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);display:grid;place-items:center}
.pl-pe-panel{width:75%;height:75%;min-width:320px;min-height:240px;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;box-shadow:0 18px 48px rgba(0,0,0,.18)}
.pl-pe-head{display:flex;align-items:center;gap:10px;justify-content:space-between;padding:12px 16px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-pe-head h2{margin:0;font-size:var(--pl-font-md)}
.pl-pe-head-acts{display:flex;align-items:center;gap:8px}
.pl-pe-body{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:1fr 1fr}
.pl-pe-pane{display:flex;flex-direction:column;min-width:0;min-height:0}
.pl-pe-pane + .pl-pe-pane{border-left:1px solid var(--dsw-alias-border-l1)}
.pl-pe-pane-head{padding:8px 14px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-pe-raw,.pl-pe-input{flex:1 1 auto;min-height:0;overflow:auto;margin:0;padding:12px 14px;border:0;outline:none;background:transparent;color:var(--dsw-alias-label-primary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.55;white-space:pre;word-break:normal;resize:none}
.pl-pe-empty{padding:12px 14px}
/* ---------- 行级 diff 对照（2026-12-10 Geeson）：左原值红删、右编辑绿增，整行着色 ----------
   右侧要能继续编辑，所以用「透明背景 textarea + 背后行底色层」：两层字体、字号、
   行高与内边距完全一致，且都禁用软换行（wrap=off / white-space:pre），一行文本
   精确对应一行底色，纵向滚动时靠 onScroll 平移底色层。 */
.pl-pe-rawlane{flex:1 1 auto;min-height:0;overflow:auto;padding:12px 14px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.55}
.pl-pe-edit{position:relative;flex:1 1 auto;min-height:0;overflow:hidden;display:flex}
.pl-pe-lines{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.pl-pe-lines-inner{padding:12px 14px;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.55;will-change:transform}
.pl-diff-row{height:1.55em;white-space:pre;overflow:hidden;color:transparent}
.pl-pe-rawlane .pl-diff-row{color:var(--dsw-alias-label-primary);width:max-content;min-width:100%;padding-right:2px}
.pl-diff-row.add{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 20%,transparent);border-radius:3px}
.pl-diff-row.del{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 20%,transparent);border-radius:3px}
.pl-pe-input{position:relative;z-index:1}
/* 行高必须逐像素一致：宿主浮层有 .pl-overlay-host textarea{font:inherit;font-size:var(--pl-font-sm)}
   （特异性 0,1,1），会盖掉单类的 .pl-pe-input，让 textarea 行高与底色行高差一截，
   几十行后整片红绿块错位。这里用 0,2,0 选择器把三层（左原文、右底色、右输入）钉死。 */
.pl-root .pl-pe-rawlane,.pl-overlay-host .pl-pe-rawlane,
.pl-root .pl-pe-lines-inner,.pl-overlay-host .pl-pe-lines-inner,
.pl-root .pl-pe-input,.pl-overlay-host .pl-pe-input{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);line-height:1.55;letter-spacing:0;word-spacing:0}
/* WS 三段拼装预览：Markdown 化后沿用原 .pl-ws-pre 的外框与滚动上限 */
.pl-ws-preview-md{white-space:normal;margin:0;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-base);max-height:320px;overflow:auto;min-width:0}
.pl-field{display:flex;flex-direction:column;gap:5px;margin-bottom:10px}
.pl-field > label{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}
.pl-field .pl-input,.pl-field .pl-select{height:30px;font-size:var(--pl-font-sm);width:100%}
.pl-field .pl-textarea{margin-top:0;min-height:60px}
.pl-input{height:28px;padding:0 var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);min-width:0;outline:none}
.pl-input:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-input.grow{flex:1}
.pl-select{height:25px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);padding:0 var(--pl-space-1);max-width:220px}
.pl-textarea{width:100%;min-height:44px;margin-top:6px;padding:6px var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);line-height:var(--pl-line-height);resize:vertical;outline:none}
.pl-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-edit-actions{display:flex;align-items:center;gap:6px;margin-top:var(--pl-space-3)}
.pl-error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,var(--dsw-alias-bg-layer-1));border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 30%,var(--dsw-alias-border-l1));color:var(--dsw-alias-state-error-primary);border-radius:10px;padding:var(--pl-space-3) 14px;font-size:var(--pl-font-md)}
.pl-fresh{display:flex;align-items:center;gap:var(--pl-space-2);flex:none;padding:var(--pl-space-2) var(--pl-space-3);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);border-radius:10px;font-size:var(--pl-font-sm);margin-bottom:10px}
.pl-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:120;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);border-radius:9px;padding:9px 14px;font-size:var(--pl-font-sm);box-shadow:0 8px 24px rgba(0,0,0,.15);max-width:min(520px,80vw);text-align:center}
.pl-toast.error{background:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-bg-base)}
.pl-theme-btn{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);white-space:nowrap;flex:none;cursor:pointer}
.pl-theme-btn:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
/* 第 10 轮：顶栏只显示图标；窄屏 ⋯ 菜单项需要可读文字，复用同一图标 + 文字。 */
.pl-theme-btn .t{display:none;overflow:hidden;text-overflow:ellipsis}
.pl-menu .pl-theme-btn .t{display:inline}
.pl-theme-btn svg{flex:none}
/* 显式选过亮/暗（非 auto）时用主色描边标出「插件主题已被手动接管」。 */
.pl-theme-btn.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary);font-weight:650}
/* 2026-12-10：闸门卡样式重做——只用 --dsw-* / --pl-* 令牌，不写死颜色；
   按钮沿用 pl-button 类名体系；窄容器（侧栏 ≈320px）不溢出、不挤压：
   max-width 100% + flex-wrap + 目标列表/文案可换行。 */
.pl-gate-card{box-sizing:border-box;width:100%;max-width:560px;padding:var(--pl-space-4) 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);min-width:0}
.pl-gate-card h3{margin:0 0 6px;font-size:var(--pl-font-lg);color:var(--dsw-alias-label-primary);word-break:break-word}
.pl-gate-card p{margin:0 0 var(--pl-space-3);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height);word-break:break-word}
.pl-gate-card .pl-gate-summary{margin:0 0 var(--pl-space-3);min-width:0}
.pl-gate-card .pl-gate-actions{display:flex;gap:var(--pl-space-2);flex-wrap:wrap}
.pl-gate-card .pl-gate-actions .pl-button{min-width:0}
.pl-gate-targets{display:flex;flex-direction:column;align-items:stretch;gap:var(--pl-space-2);margin-top:var(--pl-space-2);min-width:0}
.pl-gate-targets .pl-button{justify-content:flex-start;text-align:left;overflow-wrap:anywhere}
.pl-gate-hint{margin-top:var(--pl-space-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:var(--pl-line-height)}
.pl-gate-result{margin-top:var(--pl-space-2);color:var(--dsw-alias-state-success-primary);font-size:var(--pl-font-xs);word-break:break-word}
.pl-gate-result.error{color:var(--dsw-alias-state-error-primary)}
.pl-gate-decision{margin-top:10px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-avatar{width:18px;height:18px;min-width:18px;border-radius:50%;overflow:hidden;display:inline-grid;place-items:center;color:var(--dsw-alias-bg-base);font-family:-apple-system,sans-serif;font-size:var(--pl-font-micro);font-weight:700;flex:none;background:var(--dsw-alias-label-secondary)}
.pl-avatar img{width:100%;height:100%;display:block}
.pl-avatar-fallback{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary)}
.pl-avatar.big{width:38px;height:38px;font-size:var(--pl-font-lg);border-radius:9px}
.pl-agent{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);padding:14px}
.pl-agent .top{display:flex;align-items:center;gap:10px}
.pl-agent .top .meta{min-width:0}
.pl-agent h3{margin:0;font-size:var(--pl-font-lg);display:flex;align-items:center;gap:6px}
.pl-agent .role{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);margin-top:1px}
.pl-agent p{margin:10px 0 0;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}
.pl-agent .skills{display:flex;flex-wrap:wrap;gap:var(--pl-space-1);margin-top:9px}
.pl-agent .skills span{font-size:var(--pl-font-micro);border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 5px;color:var(--dsw-alias-label-secondary)}
.pl-agent .acts{display:flex;gap:6px;margin-top:10px;justify-content:flex-end;flex-wrap:wrap}
.pl-tree{border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);padding:10px var(--pl-space-3);margin-bottom:14px;font-size:var(--pl-font-sm)}
.pl-tree h4{margin:0 0 var(--pl-space-2);font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);font-weight:600;letter-spacing:.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.4}
.pl-tree-row{display:flex;align-items:center;gap:var(--pl-space-2);padding:var(--pl-space-1) 0 var(--pl-space-1) 0;min-width:0}
.pl-tree-row.child{padding-left:var(--pl-space-5)}
.pl-guide{display:flex;flex-direction:column;gap:6px;padding:6px 0 2px}
.pl-guide-card{display:flex;align-items:center;gap:10px;max-width:560px;padding:8px 10px 8px 12px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent);border-left:3px solid var(--dsw-alias-state-warn-primary);border-radius:12px;background:var(--dsw-alias-bg-layer-1);box-shadow:0 1px 3px rgba(0,0,0,.06);min-width:0}
.pl-guide-card .pl-button{flex:none;white-space:nowrap}
.pl-guide-card .pl-badge{white-space:nowrap}
.pl-guide-tx{flex:1 1 auto;min-width:0;overflow:hidden}
.pl-guide-tx .l{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-guide-tx .s{color:var(--dsw-alias-state-warn-primary);font-size:var(--pl-font-xs);font-weight:600}
.pl-modal.pl-modal-dp{position:fixed;inset:0;z-index:90;display:grid;place-items:center}
.pl-dp-panel,.pl-dp-panel *{box-sizing:border-box}
.pl-dp-panel{width:min(560px,calc(100vw - 32px));max-height:calc(100vh - 48px);overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:16px 18px;box-shadow:0 18px 48px rgba(0,0,0,.22)}
.pl-dp-panel.wide{width:min(820px,calc(100vw - 32px))}
.pl-dp-head{display:flex;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap}
.pl-dp-title{font-weight:650;font-size:var(--pl-font-lg)}
.pl-dp-sub{color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:46%}
.pl-dp-body{display:flex;flex-direction:column;gap:10px;min-width:0}
.pl-dp-flow{display:flex;align-items:center;flex-wrap:wrap;gap:2px 0;margin-bottom:4px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-dp-flow .st{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.pl-dp-flow .st i{width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-border-l2);font-style:normal}
.pl-dp-flow .st.done i,.pl-dp-flow .st.cur i{background:var(--dsw-alias-brand-primary)}
.pl-dp-flow .st.cur{color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-dp-flow .ln{flex:1;min-width:12px;height:2px;background:var(--dsw-alias-border-l2);margin:0 6px}
.pl-dp-flow .ln.done{background:var(--dsw-alias-brand-primary)}
.pl-dp-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:18px}
.pl-dp-panel:not(.wide) .pl-dp-grid{grid-template-columns:1fr}
@media (max-width:640px){.pl-dp-grid{grid-template-columns:1fr}}
.pl-dp-sec{font-size:var(--pl-font-xs);font-weight:700;color:var(--dsw-alias-label-secondary);margin-top:4px}
.pl-dp-verdict,.pl-dp-check{background:var(--dsw-alias-bg-layer-2);border-radius:10px;padding:8px 12px;margin-top:6px;overflow-wrap:anywhere}
.pl-dp-links{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.pl-dp-opt{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:8px 12px;margin-top:6px;cursor:pointer}
.pl-dp-opt:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-dp-opt.on{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pl-dp-opt .dot{width:14px;height:14px;border-radius:50%;border:1.5px solid var(--dsw-alias-border-l2);margin-top:4px;flex:none}
.pl-dp-opt.on .dot{border:4px solid var(--dsw-alias-brand-primary)}
.pl-dp-opt .tx{display:flex;flex-direction:column;min-width:0}
.pl-dp-opt .d{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-dp-dest{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px;font-size:var(--pl-font-sm)}
.pl-dp-dest.one{color:var(--dsw-alias-state-warn-primary);font-weight:600}
.pl-dp-text{width:100%;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:8px 12px;font:inherit;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);resize:vertical;margin-top:8px}
.pl-dp-bar{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
.pl-dp-bar .pl-button.warn{background:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-bg-base)}
.pl-dp-error{color:var(--dsw-alias-state-error-primary);font-size:var(--pl-font-sm)}
.pl-dp-done{color:var(--dsw-alias-state-success-primary);font-weight:600;font-size:var(--pl-font-sm)}
.pl-dp-history{margin-top:12px;border-top:1px solid var(--dsw-alias-border-l1);padding-top:8px}
.pl-dp-history .h{display:flex;gap:8px;align-items:center;padding:3px 0;font-size:var(--pl-font-sm)}
.pl-dp-meta{display:flex;gap:8px;align-items:center;flex-wrap:wrap;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm)}
.pl-dp-bg{background:var(--dsw-alias-bg-layer-2);border-radius:10px;padding:10px 12px;white-space:pre-wrap;overflow-wrap:anywhere}
.pl-inbox-q.as-btn{border:0;background:transparent;padding:0;text-align:left;cursor:pointer;font:inherit;width:100%}
.pl-inbox-q.as-btn:hover{color:var(--dsw-alias-brand-primary);text-decoration:underline}

.pl-tree-row .pl-badge{flex:none;min-width:24px;justify-content:center}
.pl-tree-node{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-tree-row .pl-chip.mono{font-family:var(--pl-font-mono,monospace);font-size:var(--pl-font-xs)}
.pl-tree-row .pl-tree-pi{flex:none;width:16px;height:16px;border-radius:5px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);display:grid;place-items:center;font-size:var(--pl-font-xs);font-weight:800}
.pl-tree-row .pl-tree-fold{flex:none;margin-left:-6px;display:grid;place-items:center;width:16px;height:16px;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;border-radius:4px}
.pl-tree-row .pl-tree-fold:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-tree-fold.ph{visibility:hidden}
.pl-tree-group > button{max-width:100%;min-width:0}
.pl-tree-group > button .pl-tree-group-t{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
.pl-tree-row .pl-sbadge{margin-left:2px}
.pl-tree-row .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-tree-row .s{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);flex:none}
.pl-global-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:var(--pl-space-3)}
.pl-global-card{padding:14px}
.pl-global-card h3{margin:0 0 10px;font-size:var(--pl-font-md)}
/* WS 设置页布局（§6.30 重构）：一级菜单（.pl-ws-menu）＋ 右侧单栏正文（.pl-ws-stage）；
   宽面板左右分栏（168px 竖向菜单 ＋ 正文），窄面板顶部吸顶横向菜单栏 ＋ 正文；
   卡片间距统一 --pl-space-3，严格分离输入项与只读信息展示。 */
.pl-page-settings{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;min-height:0;overflow:auto}
.pl-page-settings .pl-card{min-width:0}
.pl-ws-shell{display:grid;grid-template-columns:168px minmax(0,1fr);gap:var(--pl-space-4);align-items:start;min-width:0}
.pl-ws-menu{display:flex;flex-direction:column;gap:4px;padding:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);min-width:0}
.pl-ws-menu button{display:flex;align-items:center;gap:8px;width:100%;border:0;border-left:3px solid transparent;border-radius:var(--pl-radius-2);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:var(--pl-font-sm);padding:8px 10px;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-ws-menu button:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pl-ws-menu button.on{border-left-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-root.narrow .pl-ws-shell{display:flex;flex-direction:column;gap:var(--pl-space-3)}
.pl-root.narrow .pl-ws-menu{position:sticky;top:0;z-index:6;flex-direction:row;width:100%;overflow-x:auto;scrollbar-width:none;padding:4px;background:var(--dsw-alias-bg-base);border-radius:var(--pl-radius-2)}
.pl-root.narrow .pl-ws-menu::-webkit-scrollbar{display:none}
.pl-root.narrow .pl-ws-menu button{width:auto;flex:none;border-left:0;padding:5px 10px;font-size:var(--pl-font-xs)}
.pl-ws-stage{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;width:100%}
.pl-ws-panel{padding:16px 18px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);box-shadow:var(--pl-shadow-1);min-width:0}
.pl-ws-panel h3{margin:0 0 4px;font-size:var(--pl-font-lg);font-weight:650;color:var(--dsw-alias-label-primary)}
.pl-ws-desc{margin:0 0 12px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.5}
.pl-ws-subhead{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:0 0 8px;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-primary)}
.pl-ws-hint-banner{padding:8px 11px;margin:0 0 10px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:1.5}
.pl-ws-actions{display:flex;justify-content:flex-end;align-items:center;gap:var(--pl-space-2);margin-top:10px;flex-wrap:wrap;min-width:0}
.pl-ws-meta-row{display:flex;justify-content:space-between;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;margin-top:10px;min-width:0}
.pl-ws-preview-bar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:var(--pl-space-2);align-items:end;min-width:0}
.pl-root.narrow .pl-ws-preview-bar{grid-template-columns:1fr}
.pl-ws-preview-bar .pl-field{margin-bottom:0;min-width:0}
.pl-ws-pre-wrap{margin-top:12px;min-width:0}
.pl-ws-pre-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-ws-pre{white-space:pre-wrap;margin:0;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-base);max-height:320px;overflow:auto;min-width:0}
.pl-ws-pre-empty{margin:12px 0 0;padding:18px 12px;border:1px dashed var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);text-align:center}
.pl-ws-setting-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid var(--dsw-alias-border-l1);min-width:0;flex-wrap:wrap}
.pl-ws-setting-row:first-of-type{padding-top:4px}
.pl-ws-setting-row:last-child{border-bottom:0;padding-bottom:0}
.pl-ws-setting-meta{flex:1 1 200px;min-width:0}
.pl-ws-setting-meta .lbl{font-size:var(--pl-font-sm);font-weight:600;color:var(--dsw-alias-label-primary)}
.pl-ws-setting-meta .sub{margin-top:2px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);line-height:1.45}
.pl-ws-setting-ctl{display:flex;align-items:center;gap:8px;flex:none;min-width:0;max-width:100%}
.pl-ws-owner-bar{display:flex;align-items:center;gap:var(--pl-space-2);min-width:0;flex-wrap:wrap}
.pl-ws-owner-bar .pl-select{flex:1 1 200px;min-width:0;max-width:320px;height:30px}
.pl-ws-colwrap{position:relative;max-width:100%;min-width:0}
.pl-ws-collist{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;min-width:0}
.pl-ws-colitem{display:flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);font-size:var(--pl-font-sm);min-width:0}
.pl-ws-colitem.over{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-2))}
.pl-ws-colitem.dragging{opacity:.5}
.pl-ws-colitem input{flex:none;accent-color:var(--dsw-alias-brand-primary)}
.pl-ws-colitem label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.pl-ws-colitem input:disabled + label{cursor:default;color:var(--dsw-alias-label-secondary)}
.pl-ws-colitem .req{flex:none;font-size:var(--pl-font-micro);padding:0 5px;height:16px;display:inline-flex;align-items:center;border-radius:4px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}
.pl-ws-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--pl-space-2);min-width:0}
.pl-root.narrow .pl-ws-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
.pl-ws-stat{padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);display:flex;flex-direction:column;gap:2px;min-width:0}
.pl-ws-stat .v{font-size:var(--pl-font-xl);font-weight:750;font-family:ui-monospace,Menlo,monospace;color:var(--dsw-alias-label-primary);line-height:1.2}
.pl-ws-stat .k{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-page-settings .pl-field{min-width:0}
.pl-page-settings .pl-select{max-width:100%;width:100%}
.pl-page-settings .pl-kv{min-width:0}
.pl-page-settings .pl-kv code{min-width:0;flex:1;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* 任务目录行（§6.30.5 R1）：编号胶囊｜标题（省略）｜状态（胶囊，不折行），路径按钮独占下一行撑满省略。 */
.pl-taskdirs-list{display:flex;flex-direction:column;min-width:0;max-height:260px;overflow-y:auto;margin-top:6px}
.pl-taskdirs-row{display:flex;align-items:center;flex-wrap:wrap;gap:var(--pl-space-2);min-width:0;padding:7px 0;border-top:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-xs)}
.pl-taskdirs-row:first-child{border-top:0}
.pl-taskdirs-title{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:550;color:var(--dsw-alias-label-primary)}
.pl-taskdirs-status{flex:none;display:inline-flex;align-items:center;height:18px;padding:0 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro);white-space:nowrap}
.pl-taskdirs-row .pl-taskdirs-path{flex-basis:100%;width:100%;min-width:0;display:block;text-align:left;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
.pl-taskdirs-row .pl-taskdirs-path:hover{color:var(--dsw-alias-brand-primary)}
.pl-taskdirs-row .pl-taskdirs-path.pl-taskdirs-missing{cursor:default}
.pl-kv{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-sm)}
.pl-kv:last-child{border-bottom:0}
.pl-kv span{color:var(--dsw-alias-label-secondary)}
.pl-kv strong,.pl-kv code{font-size:var(--pl-font-xs);font-weight:550;max-width:65%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-kv code{font-family:ui-monospace,Menlo,monospace}
.pl-ws-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-sm)}
.pl-ws-row:last-child{border-bottom:0}
.pl-ws-row strong{font-size:var(--pl-font-sm)}
.pl-mono{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs)}
.pl-global-note{margin-top:14px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:1.6}
.pl-section-head{display:flex;align-items:center;gap:10px;margin:18px 0 10px;flex-wrap:wrap}
.pl-section-head h2{margin:0;font-size:var(--pl-font-lg)}
.pl-section-head .pl-muted{font-size:var(--pl-font-sm)}
.pl-instances{margin-top:18px}
.pl-instances-head{display:flex;align-items:baseline;gap:var(--pl-space-2);margin-bottom:var(--pl-space-2);font-size:var(--pl-font-md)}
.pl-instances-head .pl-muted{font-size:var(--pl-font-xs)}
.pl-instance-row{display:grid;grid-template-columns:46px minmax(140px,1fr) minmax(100px,180px) 80px 120px;gap:var(--pl-space-2);align-items:center;padding:var(--pl-space-2) var(--pl-space-3);border-bottom:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-sm);white-space:nowrap;overflow:hidden}
.pl-instance-row:last-child{border-bottom:0}
.pl-head-btn{height:26px;padding:0 var(--pl-space-2);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}
.pl-head-btn:hover{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.pl-rt-title{display:inline-flex;align-items:center;gap:5px;font-size:var(--pl-font-sm);font-weight:650}
.pl-rt-title svg{flex:none;color:var(--dsw-alias-brand-primary)}
.pl-root.compact{padding:14px var(--pl-space-3) 28px}
.pl-root.compact .pl-head{gap:var(--pl-space-2);margin-bottom:10px}
.pl-root.compact .pl-brand p{display:none}
/* G3：narrow 档页头只留图标；wide 档「图标 + PiLine」。 */
.pl-root.compact .pl-brand h1{display:none}
.pl-root.compact .pl-workspace{display:none}
.pl-root.compact .pl-toolbar{gap:5px}
.pl-root.compact .pl-toolbar .pl-button{padding:0 7px}
.pl-root.compact .pl-button.primary{padding:0 var(--pl-space-2)}
.pl-root.compact .pl-table th,.pl-root.compact .pl-table td{padding-left:7px;padding-right:7px}
.pl-root.compact .pl-task td{padding-left:var(--pl-space-4)}
.pl-root.compact .pl-node td{padding-left:30px}
.pl-root.compact .pl-workflow-link{display:none}
.pl-workflow-link{flex:none;margin-left:auto;height:22px;padding:0 7px;border-radius:var(--pl-radius-1);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);background:transparent;color:var(--dsw-alias-brand-primary);font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}
.pl-workflow-link:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pl-root.compact .pl-instance-row{grid-template-columns:40px minmax(120px,1fr) 70px}
/* WT 左右两栏（§6.2）：左任务区弹性、右 Agent 树列。宽屏展开 500px、
   折叠 32px 竖条；窄屏竖条点击后以 fixed 覆盖层滑入（不挤压任务表）。
   两栏各自滚动：高度由 TaskWorkspace 按 .pl-root 可见矩形实测后内联写入。 */
.pl-task-layout{display:flex;gap:var(--pl-space-4);align-items:stretch;min-height:0}
.pl-task-main{flex:1;min-width:0;display:flex;flex-direction:column;min-height:0;overflow:auto}
.pl-task-main .pl-tv{display:flex;flex-direction:column;flex:1;min-height:0}
/* T1（硬故障修复）：组与工具条等不再被 flex 压缩（flex-shrink:1 曾把超 803px 的组压扁并裁卡）；
   内容自然堆叠撑开 scrollHeight，滚动交给 .pl-task-main。 */
.pl-task-main .pl-tv > *{flex:0 0 auto}
.pl-tree-row[role=button]{cursor:pointer;border-radius:7px;padding:5px 6px}
.pl-tree-row[role=button]:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-root.narrow .pl-canvas-split{flex-direction:column;min-height:0}
/* 窄屏编辑器重排（与任务页同标准）：画布优先且限高 46vh，Inspector 紧随其后
   （点选节点后属性面板一眼可达，不必翻过整幅画布）， */
.pl-root.narrow .pl-canvas-main{order:1;flex:none;max-height:46vh}
.pl-root.narrow .pl-canvas-main .pl-canvas-wrap{min-height:0}
.pl-root.narrow .pl-inspector{order:2;width:100%;max-height:40vh;border-left:0;border-top:1px solid var(--dsw-alias-border-l1);border-radius:0}
/* agent groups + in-page detail (spec §6), human-gate bell (spec §8) */
.pl-section-label{margin:var(--pl-space-4) 0 var(--pl-space-2);font-size:var(--pl-font-sm);font-weight:650;letter-spacing:.03em;color:var(--dsw-alias-label-secondary)}
.pl-section-label .pl-muted{font-weight:400;letter-spacing:0;margin-left:6px}
.pl-agent.click{cursor:pointer}
.pl-agent.click:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.pl-agent.readonly{background:var(--dsw-alias-bg-layer-2);opacity:.92}
.pl-skill-chip{display:inline-flex;align-items:center;gap:var(--pl-space-1);font-size:var(--pl-font-xs);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);padding:2px 6px;color:var(--dsw-alias-label-secondary)}
.pl-skill-chip button{border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-xs);padding:0;line-height:1}
.pl-skill-chip button:hover{color:var(--dsw-alias-state-error-primary)}
@media(max-width:800px){.pl-root{padding:var(--pl-space-4) 14px 36px}.pl-table th,.pl-table td{padding-left:var(--pl-space-2);padding-right:var(--pl-space-2)}.pl-task td{padding-left:var(--pl-space-4)}.pl-node td{padding-left:32px}.pl-canvas-split{flex-direction:column}.pl-inspector{width:100%;border-left:0;border-top:1px solid var(--dsw-alias-border-l1)}}
/* ---------- B：panel entry chips + ＋ menu ---------- */
.pl-tools{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap}
.pl-vdiv{width:1px;height:16px;background:var(--dsw-alias-border-l1);flex:none;margin:0 3px}
.pl-tools .pl-button.ghost{border-color:var(--dsw-alias-border-l1)}
/* 窄头 ⋯ 菜单里主题按钮变成一整行菜单项（.pl-menu button 的排版接管），
   只补上下留白，保持与其它菜单项同宽。 */
.pl-menu .pl-theme-btn{align-self:stretch;margin:2px 0 6px;justify-content:flex-start}
.pl-owner-name{min-width:44px}
.pl-n td .pl-badge{display:none}
.pl-owner-avatar,.pl-owner-mark-avatar{display:inline-flex;flex:none}
.pl-owner-mark{display:inline-flex;align-items:center;gap:5px;flex:none;min-width:18px}
.pl-m td .pl-owner-avatar,.pl-n td .pl-owner-avatar{display:none}
/* D2/D5：相对短格式已废除，列表时间一律绝对时间（.pl-time）。 */
/* D1：树空态与同高撑满 */
.pl-tree-empty{padding:var(--pl-space-4) var(--pl-space-2);text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}
.pl-tree-empty strong{display:block;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-md);margin-bottom:var(--pl-space-1)}
.pl-task-main .pl-card{flex:none}
/* D2：行内操作按钮不被压缩省略；节点名可收缩省略 */
.pl-flex > button{flex:none}
.pl-node-name{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* D3：画布节点内容收进卡片，不越界 */
.pl-gnode{overflow:hidden}
.pl-gnode .gname{flex-wrap:wrap;white-space:normal;padding-right:20px}
.pl-gnode .gagent{flex-wrap:wrap;row-gap:2px}
.pl-addwrap{position:relative;display:inline-flex}
.pl-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:35;min-width:170px;max-width:min(320px,calc(100vw - 24px));max-height:280px;overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.14);padding:var(--pl-space-1);display:flex;flex-direction:column}
.pl-menu button{border:0;background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);text-align:left;padding:7px 10px;border-radius:7px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-menu button:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}
.pl-menu-meta{padding:var(--pl-space-1) 10px 6px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);border-bottom:1px dashed var(--dsw-alias-border-l1);margin-bottom:var(--pl-space-1);white-space:nowrap}
.pl-menu-fixed{position:fixed;z-index:60}
.pl-menu button.danger{color:var(--dsw-alias-state-error-primary)}
.pl-menu button.danger:hover{color:var(--dsw-alias-state-error-primary)}
.pl-entries{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.pl-entry{display:inline-flex;align-items:center;height:26px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.pl-entry.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1))}
.pl-entry-tab{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-sm);padding:0 var(--pl-space-1) 0 9px;cursor:pointer;white-space:nowrap;max-width:200px;overflow:hidden;text-overflow:ellipsis}
.pl-entry.on .pl-entry-tab{color:var(--dsw-alias-brand-primary);font-weight:650}
.pl-entry-x{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-md);padding:0 7px;cursor:pointer;line-height:1}
.pl-entry-x:hover{color:var(--dsw-alias-state-error-primary)}
/* ---------- WT（§6.3–§6.5/§6.9）：工具条 / 6 列表 + 节点子行 / 窄屏卡片 / Zen ---------- */
.pl-task-toolbar{position:sticky;top:0;z-index:7;display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;margin-bottom:8px;padding:4px 0 8px;background:var(--dsw-alias-bg-base)}
.pl-seg button:disabled{opacity:.45;cursor:not-allowed}
.pl-task-search{flex:1 1 auto;min-width:0;width:100%}
.pl-task-search:disabled{opacity:.45}
.pl-task-searchrow{display:flex;margin-bottom:8px}
.pl-notice{display:flex;align-items:center;gap:var(--pl-space-2);width:100%;margin-bottom:8px;padding:8px 12px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1));border-radius:var(--pl-radius-2);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);font-family:inherit;text-align:left;cursor:pointer}
.pl-inbox{margin-bottom:10px;max-width:100%;min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.pl-inbox-head{display:flex;align-items:center;gap:var(--pl-space-2);padding:7px var(--pl-space-3);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-weight:650;font-size:var(--pl-font-sm)}
.pl-inbox-badge{display:inline-grid;place-items:center;flex:none;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-bg-base);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700}
.pl-tab-badge{display:inline-grid;place-items:center;flex:none;min-width:16px;height:16px;margin-left:6px;padding:0 4px;border-radius:8px;background:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-bg-base);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);font-weight:700}
.pl-inbox-row{display:flex;flex-direction:column;align-items:stretch;gap:6px;min-width:0;padding:8px var(--pl-space-3);border-bottom:1px solid var(--dsw-alias-border-l1);font-family:inherit}
.pl-inbox-row:last-child{border-bottom:0}
button.pl-inbox-row{width:100%;border-left:0;border-right:0;border-top:0;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer}
button.pl-inbox-row:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 4%,var(--dsw-alias-bg-layer-1))}
.pl-inbox-title{display:flex;align-items:center;gap:var(--pl-space-2);min-width:0;max-width:100%}
.pl-inbox-title .pl-inbox-q{flex:1 1 auto}
.pl-inbox-node{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-inbox-meta{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;min-width:0;max-width:100%;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-inbox-q{display:block;min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:var(--pl-font-md);color:var(--dsw-alias-label-primary)}
.pl-inbox-row > .pl-inbox-q{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:break-word}
.pl-inbox-expired{display:inline-flex;align-items:center;flex:none;height:16px;padding:0 5px;border-radius:4px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent);color:var(--dsw-alias-state-warn-primary);font-size:var(--pl-font-micro);font-weight:650}
.pl-inbox-opts{display:flex;gap:6px;flex-wrap:wrap;align-items:center;min-width:0;max-width:100%}
.pl-inbox-actions{display:flex;gap:6px;align-items:center;width:100%;min-width:0}
.pl-inbox-actions .pl-button{flex:none}
.pl-inbox-text{flex:1 1 120px;min-width:0;height:26px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm)}
.pl-notice:hover{border-color:var(--dsw-alias-state-warn-primary)}
.pl-notice .dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-warn-primary);flex:none}
.pl-notice .sep{color:var(--dsw-alias-label-secondary)}
.pl-notice-part{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;padding:0;color:inherit;font-family:inherit;font-size:var(--pl-font-sm);cursor:pointer}
.pl-notice-part:hover{color:var(--dsw-alias-state-warn-primary)}
/* 9 列任务表（§6.10）：列由 state.taskColumns 决定；行首折叠图标列固定、不参与列配置。 */
.pl-ttable{width:100%;min-width:0;border-collapse:separate;border-spacing:0;table-layout:fixed}
.pl-ttable th{height:32px;text-align:left;padding:0 var(--pl-space-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-weight:600;font-size:var(--pl-font-xs);letter-spacing:.02em;border-bottom:1px solid var(--dsw-alias-border-l1);white-space:nowrap}
.pl-ttable td{height:44px;padding:0 var(--pl-space-2);border-bottom:1px solid var(--dsw-alias-border-l1);vertical-align:middle;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:var(--pl-font-sm)}
.pl-ttable tbody tr:last-child td{border-bottom:0}
.pl-ttable col.pl-ttc-exp{width:48px}
.pl-ttable col.pl-ttc-id{width:47px}
/* §6.13 T2 修订（Geeson 2026-12-08 第 17 轮补）：编号列保持 78px 宽（4 位编号也放得下，
   实测不截断），改成右对齐并把右侧内边距收到 6px，让编号贴近任务名（间距约 14px）；
   编号增长时向左扩展，不挤压标题。 */
.pl-ttable th.pl-ttc-id,.pl-ttable td.pl-ttc-id{text-align:right;padding-right:6px}
.pl-ttable col.pl-ttc-title{width:auto}
.pl-ttable col.pl-ttc-priority{width:46px}
.pl-ttable col.pl-ttc-module{width:70px}
.pl-ttable col.pl-ttc-stage{width:88px}
.pl-ttable col.pl-ttc-owner{width:88px}
.pl-ttable col.pl-ttc-progress{width:68px}
.pl-ttable col.pl-ttc-updated{width:88px}
.pl-ttable col.pl-ttc-status{width:100px}
/* 层级缩进（§6.11 第三条）：分组行 0 级、任务行 +1 级、环节子行 +2 级；级差固定走 --pl-indent-step。 */
.pl-ttable th.pl-ttc-exp,.pl-ttable td.pl-ttc-exp{padding-left:calc(var(--pl-space-2) + var(--pl-indent-step));padding-right:0}
.pl-tt-title{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:0;background:none;padding:0;font-family:inherit;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer}
.pl-tt-title:hover{color:var(--dsw-alias-brand-primary);text-decoration:underline;text-underline-offset:2px}
/* 折叠图标（§6.11）：视觉 24px、热区 24×24、hover 有底色；键盘 Enter/Space 由 button 原生支持。 */
.pl-tt-exp{flex:none;width:24px;height:24px;padding:0;display:grid;place-items:center;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;line-height:1;font-size:var(--pl-font-md)}
.pl-tt-exp:hover{color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1)}
.pl-tt-exp:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pl-tt-exp:disabled{opacity:.35;cursor:default;background:transparent;color:var(--dsw-alias-label-secondary)}
.pl-tt-status{display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:100%;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-tt-status .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-tt-status.running{color:var(--dsw-alias-brand-primary)}
.pl-tt-status.done{color:var(--dsw-alias-state-success-primary)}
.pl-tt-status.blocked{color:var(--dsw-alias-state-warn-primary)}
/* 编号可点复制（§6.12 S8）：沿用编号徽章观感，去掉按钮默认样式。 */
.pl-id-copy{border:0;cursor:pointer;font-family:ui-monospace,Menlo,monospace}
.pl-id-copy:hover{filter:brightness(1.12)}
.pl-id-copy:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
/* 环节子行：与任务行共用同一套列，每个节点一行、每列一个 <td>（不再自排版、不用 float）。 */
.pl-ttable tr.pl-tsub-row > td.pl-ttc-id{padding-left:calc(var(--pl-space-2) + var(--pl-indent-step))}
.pl-ttable tr.pl-tsub-row > td{height:34px;background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-ttable tr.pl-tsub-row.on > td{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2))}
.pl-ttable tr.pl-tsub-row.dim > td{opacity:.62}
.pl-tsub-no{display:inline-block;min-width:16px;font-family:ui-monospace,Menlo,monospace;font-weight:700;text-align:center}
.pl-tsub-name{display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);font-weight:600}
.pl-tsub-agent{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:100%;padding:0;border:0;border-radius:4px;background:transparent;color:inherit;font-family:inherit;font-size:var(--pl-font-xs);cursor:pointer}
.pl-tsub-agent:hover:not(:disabled){color:var(--dsw-alias-brand-primary)}
.pl-tsub-agent:disabled{cursor:default;color:var(--dsw-alias-label-secondary);opacity:.8}
.pl-tsub-agent .nm2{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-tsub-agent:hover:not(:disabled) .nm2{text-decoration:underline;text-underline-offset:2px}
/* 分组行左缘：3px 品牌色条 + 5px 内边距 = 正文 8px，与任务行折叠图标相差一个缩进级差。 */
.pl-ttable tr.pl-wf > td{padding-left:5px}
/* 卡片的环节行：一行六栏网格（2026-12-10 D1=A），列配置不作用于卡片（§6.10 R15）。 */
.pl-subrow{display:flex;align-items:center;gap:var(--pl-space-2);height:34px;min-width:0;padding:0 var(--pl-space-2) 0 52px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-subrow.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,transparent)}
.pl-subrow.dim{opacity:.62}
.pl-subrow .no{width:16px;flex:none;text-align:center;font-family:ui-monospace,Menlo,monospace;font-weight:700;color:var(--dsw-alias-label-secondary)}
.pl-subrow .nm{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm);font-weight:600}
.pl-subrow .who{flex:none;display:inline-flex;align-items:center;gap:4px;max-width:120px;min-width:0}
.pl-subrow .who .nm2{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-xs)}
.pl-subrow .stt{flex:none;display:inline-flex;align-items:center;gap:4px;font-size:var(--pl-font-xs)}
.pl-subrow .stt.running{color:var(--dsw-alias-brand-primary)}
.pl-subrow .stt.blocked{color:var(--dsw-alias-state-warn-primary)}
.pl-subrow .pl-time{flex:none}
.pl-tc-subs{grid-column:1 / -1;grid-row:3;border-top:1px dashed var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);margin:0 -12px -10px;padding:4px 12px 6px 26px;display:flex;flex-direction:column}
.pl-subrow.compact{display:grid;grid-template-columns:16px minmax(0,1fr) 16px minmax(0,96px) 14px minmax(56px,auto);column-gap:6px;align-items:center;height:28px;padding:0;border-bottom:1px dashed var(--dsw-alias-border-l1)}
.pl-subrow.compact:last-child{border-bottom:0}
.pl-subrow.compact .no{width:auto}
.pl-subrow.compact .kind{display:inline-flex;justify-content:center;min-width:0}
.pl-subrow.compact .who{min-width:0;flex-wrap:nowrap}
.pl-subrow.compact .who .pl-avatar{flex:none}
.pl-subrow.compact .stt{justify-self:center}
.pl-subrow.compact .pl-time{justify-self:end;text-align:right;white-space:nowrap}
.pl-kind-badge.icon-only{width:16px;height:16px;padding:0;border:0;gap:0;justify-content:center;background:transparent}
.pl-kind-badge.icon-only svg{width:12px;height:12px}
/* G1（2026-12-08 拍板）narrow 档专属布局（<520，shared/ui-format#taskBreakpoint）：
   列表左右 padding 12→8px、组头与卡片左边缘差 0（组头 3px 色条 + 5px 内边距 = 8px 对齐卡片 8px）、
   工具栏压成一行（D6 图标按钮 + Zen 收成纯图标，title 说明）。 */
.pl-tv.narrow .pl-task-toolbar{flex-wrap:nowrap;gap:5px}
.pl-tv.narrow .pl-task-toolbar .pl-button{padding:0 7px;flex:none}
.pl-tv.narrow .pl-seg{gap:0}
.pl-tv.narrow .pl-seg button{padding:0 7px}
.pl-tv.narrow .pl-zen{padding:0 9px}
.pl-tv.narrow .pl-group-head{padding-left:5px;padding-right:8px}
.pl-tv.narrow .pl-task-card{padding-left:8px;padding-right:8px}
.pl-tv.narrow .pl-tc-subs{margin:0 -8px -7px;padding:4px 8px 6px 22px}
.pl-tv.narrow .pl-notice{padding-left:8px;padding-right:8px}
.pl-tv.narrow .pl-zen-note{padding-left:8px;padding-right:8px}
.pl-tv.narrow .pl-empty{padding-left:8px;padding-right:8px}
/* 列配置浮层（§6.10 R5/R8）：挂在工具条按钮的 .pl-addwrap 内，天然限定 .pl-root。 */
.pl-colpop{position:absolute;top:calc(100% + 6px);z-index:36;width:252px;max-height:min(420px,60vh);overflow:auto;padding:var(--pl-space-2);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.14);display:flex;flex-direction:column;gap:2px}
.pl-colpop-head{display:flex;align-items:center;gap:6px;padding:2px 4px 6px;margin-bottom:4px;border-bottom:1px dashed var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-colpop-row{display:flex;align-items:center;gap:8px;padding:3px 4px;border-radius:6px;color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)}
.pl-colpop-row.over{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pl-colpop-row.dragging{opacity:.5}
.pl-colpop-row input{flex:none;accent-color:var(--dsw-alias-brand-primary)}
.pl-colpop-row label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.pl-colpop-row input:disabled + label{cursor:default;color:var(--dsw-alias-label-secondary)}
.pl-colpop-grip{flex:none;width:22px;height:22px;display:grid;place-items:center;padding:0;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);cursor:grab}
.pl-colpop-grip:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pl-colpop-err{padding:4px;color:var(--dsw-alias-state-error-primary);font-size:var(--pl-font-xs)}
.pl-tt-cur{color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis}
.pl-tt-cur.running{color:var(--dsw-alias-brand-primary)}
.pl-tt-cur.blocked{color:var(--dsw-alias-state-warn-primary)}
.pl-mini.primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:650}
.pl-mini.primary:hover{color:var(--dsw-alias-bg-base);filter:brightness(.96)}
/* 进度：6px 四态彩条（done 绿 / running 主色 / blocked 琥珀 / todo 灰），
   分段宽度按各态占比；6px 是「一眼看出占比且不压行高」的最小可读厚度。 */
.pl-task-progress{display:flex;flex-direction:column;gap:3px;min-width:0}
.pl-task-progress-bar{display:flex;width:100%;height:6px;border-radius:3px;overflow:hidden;background:var(--dsw-alias-border-l1)}
.pl-task-progress-bar i{display:block;height:100%;flex:none}
.pl-task-progress-bar i.done{background:var(--dsw-alias-state-success-primary)}
.pl-task-progress-bar i.running{background:var(--dsw-alias-brand-primary)}
.pl-task-progress-bar i.blocked{background:var(--dsw-alias-state-warn-primary)}
.pl-task-progress-bar i.todo{background:var(--dsw-alias-border-l2)}
.pl-task-progress-txt{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
/* 状态徽标：行内只出现一次（任务列只放状态图标，不复述文字状态） */
.pl-sbadge{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:5px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);white-space:nowrap}
.pl-sbadge.running{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.pl-sbadge.blocked{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,transparent)}
.pl-sbadge.done{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent)}
.pl-sbadge.todo{color:var(--dsw-alias-label-secondary)}
.pl-sbadge.terminated{color:var(--dsw-alias-label-secondary)}
/* 组头聚合状态 */
.pl-wf .pl-agg{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);font-weight:400;flex:none;white-space:nowrap}
.pl-group-head .pl-wf-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
/* 窄屏三行卡片（<720，实测宽度切换） */
.pl-task-group{margin-bottom:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.pl-group-head{display:flex;align-items:center;gap:7px;width:100%;padding:8px 12px;border:0;border-bottom:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-md);font-weight:650;text-align:left;cursor:pointer}
.pl-group-head:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-2))}
.pl-group-head .pl-agg{margin-left:auto;font-size:var(--pl-font-xs);font-weight:400;color:var(--dsw-alias-label-secondary)}
.pl-task-card{display:grid;grid-template-columns:24px minmax(0,1fr) auto minmax(56px,auto);column-gap:6px;row-gap:3px;align-items:center;padding:5px 12px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.pl-task-card:first-of-type{border-top:0}
.pl-task-card:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-tc-exp{grid-column:1;grid-row:1}
.pl-tc-top{display:contents}
.pl-tc-top>*{grid-column:3;grid-row:1}
.pl-tc-top .pl-time{grid-column:4;justify-self:end;text-align:right;white-space:nowrap}
.pl-tc-title{grid-column:2;grid-row:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:0;background:none;padding:0;font-family:inherit;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer}
.pl-tc-title:hover{color:var(--dsw-alias-brand-primary)}
.pl-tc-meta{grid-column:2 / span 2;grid-row:2;display:flex;align-items:center;gap:6px;min-width:0;overflow:hidden;padding-left:2px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-tc-meta .cur{flex:0 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.pl-tc-prog{grid-column:4;grid-row:2;justify-self:end;white-space:nowrap;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-tc-meta .sep{opacity:.5;flex:none}
.pl-tc-meta .pl-id{flex:none}
/* 右树列（§6.2：展开默认 320、可拖到 240–600；折叠 32） */
.pl-tree-col{width:320px;flex:none;min-height:0;display:flex;position:relative}
/* 拖拽把手：5px 命中带、cursor:col-resize；宽屏落在两栏间隙，覆盖层贴抽屉左缘。
   touch-action:none 让 pointer 拖动在触控板上不被滚动/选中抢走。 */
.pl-tree-grip{position:absolute;top:0;bottom:0;left:-9px;width:5px;z-index:3;cursor:col-resize;touch-action:none;background:transparent}
.pl-tree-grip::after{content:"";position:absolute;left:2px;top:0;bottom:0;width:1px;background:var(--dsw-alias-border-l1);transition:background var(--pl-dur-1)}
.pl-tree-grip:hover::after,.pl-tree-grip.on::after{left:1px;width:3px;border-radius:2px;background:var(--dsw-alias-brand-primary)}
.pl-tree-col .pl-tree{flex:1;min-height:0;overflow:auto;margin:0;padding-bottom:var(--pl-space-5)}
.pl-tree-col .pl-tree h4{padding-right:72px}
.pl-tree-col-body{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column}
.pl-tree-col-head{display:flex;align-items:center;gap:var(--pl-space-2);padding:var(--pl-space-2) var(--pl-space-3);border-bottom:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-sm)}
.pl-tree-collapse{width:24px;min-width:24px;height:22px;padding:0;justify-content:center;font-size:var(--pl-font-md);line-height:1}
.pl-tree-row{position:relative}
/* 悬停浮层：行下方的小矩形卡（两行两列），不覆盖所指向的行本身。 */
.pl-tree-pop{position:absolute;left:20px;top:calc(100% + 2px);z-index:6;display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 8px;padding:5px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);box-shadow:var(--pl-shadow-2);font-size:var(--pl-font-xs);line-height:var(--pl-line-height);pointer-events:none;max-width:calc(100% - 24px)}
.pl-tree-pop .k{color:var(--dsw-alias-label-secondary);white-space:nowrap}
.pl-tree-pop .v{min-width:0;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-tree-seg button{padding:2px 3px;font-size:var(--pl-font-xs);gap:1px}
.pl-tree-cnt{margin-left:1px;font-size:var(--pl-font-micro);opacity:.65;font-variant-numeric:tabular-nums}
.pl-tree-rail{width:32px;flex:none;display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px 0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;cursor:pointer}
.pl-tree-rail:hover{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l1))}
.pl-tree-rail .ic{font-size:var(--pl-font-md);line-height:1}
.pl-tree-rail .lbl{writing-mode:vertical-rl;text-orientation:mixed;letter-spacing:.16em;font-size:var(--pl-font-xs)}
@keyframes plslide{from{transform:translateX(24px);opacity:.6}to{transform:none;opacity:1}}
/* Zen（§6.9）：按任务聚合，只挂 blocked/running 节点 */
.pl-zen-note{padding:8px 12px;margin-bottom:8px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l1));border-radius:var(--pl-radius-2);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);font-size:var(--pl-font-sm)}
.pl-zen-task{border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);margin-bottom:8px;overflow:hidden}
.pl-zen-task-head{display:flex;align-items:center;gap:7px;width:100%;min-width:0;padding:9px 12px;border:0;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary);font-family:inherit;text-align:left;cursor:pointer}
.pl-zen-task-head:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-2))}
.pl-zen-task-head .t{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-md);font-weight:650}
.pl-zen-task-head .wf{flex:none;max-width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-zen-node{display:flex;align-items:center;gap:8px;padding:7px 12px 7px 20px;border-top:1px dashed var(--dsw-alias-border-l1);font-size:var(--pl-font-sm)}
.pl-zen-node .nm{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-zen-node .st{flex:none;font-size:var(--pl-font-xs)}
.pl-zen-node .st.running{color:var(--dsw-alias-brand-primary)}
.pl-zen-node .st.blocked{color:var(--dsw-alias-state-warn-primary)}
.pl-zen-node .pl-time{flex:none}
/* 新建任务对话框（§6.7）：必填标记与分组工作流下拉 */
.pl-newtask-note{padding:10px 12px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:var(--pl-line-height)}
.pl-newtask-actions{display:flex;align-items:center;gap:8px;justify-content:flex-end;margin-top:14px}
.pl-ttable tbody tr.pl-task-row:hover td{background:var(--dsw-alias-bg-layer-2)}
/* F：Agent 树过滤与任务分组 */
/* 筛选条：状态分段＋任务下拉靠左，展开/收起两个图标贴右，单行不换行（2026-12-10 Geeson）。 */
.pl-tree-filters{display:flex;align-items:center;gap:6px;margin-bottom:var(--pl-space-2);font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);flex-wrap:nowrap;min-width:0}
.pl-tree-seg{flex:none;min-width:0;gap:0}
.pl-tree-filters-r{display:flex;align-items:center;gap:2px;flex:none;margin-left:auto}
.pl-root .pl-tree-filters .pl-icon-btn{width:22px;height:22px;min-width:22px}
.pl-tree-task{flex:1 1 48px;min-width:44px;max-width:110px;font-size:var(--pl-font-micro);padding-left:2px;padding-right:0}
.pl-tree-group{margin-top:var(--pl-space-2)}
.pl-tree-group > button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);font-weight:650;padding:2px 0;cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.pl-tree-group > button:hover{color:var(--dsw-alias-brand-primary)}
.pl-tree-row.child{padding-left:var(--pl-space-5);border-left:1px solid var(--dsw-alias-border-l1);margin-left:11px}
/* E：抽屉起止 marker 行（淡化）与动作分级 */
.pl-chip-node.marker{opacity:.7;font-size:var(--pl-font-xs)}
.pl-chip-node.marker .no{color:var(--dsw-alias-brand-primary)}
/* ---------- 微交互与状态矩阵（克制） ---------- */
/* 统一过渡：所有按钮/可点行 120ms；focus ring 用 brand 35% 2px */
.pl-root button,.pl-root [role=button]{transition:background var(--pl-dur-1),border-color var(--pl-dur-1),color var(--pl-dur-1),box-shadow var(--pl-dur-1),filter var(--pl-dur-1)}
.pl-root button:focus-visible,.pl-root [role=button]:focus-visible,.pl-root input:focus-visible,.pl-root select:focus-visible,.pl-root textarea:focus-visible,.pl-overlay-host button:focus-visible,.pl-overlay-host [role=button]:focus-visible,.pl-overlay-host input:focus-visible,.pl-overlay-host select:focus-visible,.pl-overlay-host textarea:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);outline-offset:1px}
.pl-root button:active:not(:disabled){filter:brightness(.94)}
/* 表格行 hover 统一走 bg-layer-2；选中/展开行保持现有规则 */
.pl-table tbody tr.pl-task:hover td{background:var(--dsw-alias-bg-layer-2)}
.pl-table tbody tr.pl-node:hover td{background:var(--dsw-alias-bg-layer-2)}
/* 按钮三态之 icon：方形 28px，6px 圆角 */
.pl-iconbtn{width:28px;height:28px;padding:0;justify-content:center;border-radius:var(--pl-radius-1)}
/* 骨架加载态：首次进入 3 行灰块，不再空白 */
.pl-skel{display:grid;gap:var(--pl-space-3);padding:var(--pl-space-2) 0}
.pl-skel-row{height:38px;border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);position:relative;overflow:hidden}
.pl-skel-row::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent),transparent);animation:plshimmer 1.4s ease-in-out infinite}
@keyframes plshimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
@media (prefers-reduced-motion: reduce){.pl-skel-row::after{animation:none}}
`;
  const CSS4 = `
/* R22 B3 A1/D11A：Agent 页自身滚动（不再整页顶出面板） */
.pl-agent-page{display:flex;flex-direction:column;gap:12px;min-width:0;flex:1 1 auto;min-height:0}
.pl-agent-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:none}
.pl-agent-body{display:flex;flex-direction:column;gap:12px;flex:1 1 auto;min-height:0;overflow:auto}
.pl-agent-search{width:200px;height:28px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm)!important;outline:none}
.pl-agent-search::placeholder{font-size:var(--pl-font-sm)!important}
.pl-agent-search:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-agent-filters{display:inline-flex;gap:2px;padding:2px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2)}
.pl-agent-filters button{height:24px;padding:0 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:var(--pl-font-sm);cursor:pointer}
.pl-agent-filters button:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1)}
.pl-agent-filters button.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-brand-primary);font-weight:650;box-shadow:0 1px 2px rgba(0,0,0,.06)}
.pl-agent-count{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}
.pl-agent-section{display:flex;flex-direction:column;gap:8px;margin-top:4px}
.pl-agent-section-head{display:flex;align-items:baseline;gap:8px;min-width:0}
.pl-agent-section-head h3{margin:0;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.02em}
.pl-agent-section-head .count{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);opacity:.8}
.pl-agent-section-head .note{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);font-weight:400;letter-spacing:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* ---------- skills stats pages（阶段 3，只读）：SS 系统技能 / WS 工作区技能 ---------- */
.pl-skills-note{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:8px 12px;margin:10px 0 0;word-break:break-all;flex:none}
.pl-skills-note.warn{color:var(--dsw-alias-state-warn-primary)}
/* 技能统计页（SS/WS）左清单 ＋ 右预览侧栏：行样式与密度沿用工作流页左列表（.pl-wf-node 系），
   预览沿用 .pl-wf-preview-card；颜色间距全走既有令牌。 */
.pl-skill-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px;align-items:stretch;min-width:0}
.pl-skill-card{display:flex;flex-direction:column;gap:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:10px 12px;min-width:0;cursor:pointer;transition:border-color .12s,background .12s,box-shadow .12s}
.pl-skill-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-2)}
.pl-skill-card:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pl-skill-card.on{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary) inset}
.pl-skill-card .head{display:flex;align-items:flex-start;gap:8px;flex-wrap:wrap}
.pl-skill-card .name{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-md);font-weight:650;word-break:break-all;min-width:0;flex:1 1 auto}
.pl-skill-card .badges{display:inline-flex;flex-wrap:wrap;gap:4px;flex:none}
.pl-skill-card .desc{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pl-skill-card .foot{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:auto}
.pl-skill-from{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-seg .cnt{opacity:.7;font-size:var(--pl-font-micro);margin-left:4px}
.pl-sk-preview{gap:10px;flex:1 1 auto;min-height:0}
.pl-sk-preview-body{flex:1 1 auto;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px}
.pl-sk-subject{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;font-size:var(--pl-font-lg);font-weight:700}
.pl-sk-subject .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,Menlo,monospace}
.pl-sk-subject .badges{display:inline-flex;flex-wrap:wrap;gap:4px;flex:none}
.pl-sk-preview .badges{display:inline-flex;flex-wrap:wrap;gap:4px;flex:none}
.pl-sk-desc{margin:0;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-primary);line-height:1.55;word-break:break-word}
.pl-sk-sec{display:flex;flex-direction:column;gap:4px;min-width:0}
.pl-sk-sec-label{font-size:var(--pl-font-micro);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.04em}
.pl-sk-refs{margin:0;padding-left:18px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:1.5}
.pl-sk-from-list{margin:0;padding-left:18px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:1.5}
.pl-sk-files{margin:0;padding-left:18px;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);line-height:1.5;max-height:160px;overflow:auto}
/* R22 B3 A1/D11A：Agent 卡单行压缩（≤56px）：头像(24) + 名称 + 短 id + 右侧弱化胶囊（模型 / 技能数 / 被引用数）。
   Own/Global 降级为卡 title 与行尾微标签；同名 Agent 以 id 后 6 位等宽短 id 区分（A2）。 */
.pl-agent-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,320px));justify-content:start;gap:8px;min-width:0;align-items:stretch}
.pl-agent-card{display:grid;grid-template-columns:40px minmax(0,1fr);align-items:start;gap:8px 10px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);min-width:0;cursor:pointer;transition:border-color .12s,background .12s}
.pl-agent-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-2)}
.pl-agent-card.shared{background:var(--dsw-alias-bg-layer-2)}
.pl-agent-card .av{grid-column:1;grid-row:1;align-self:start;display:flex}
.pl-agent-card .idn{grid-column:2;grid-row:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.pl-agent-card .role{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-agent-card .identity{display:flex;align-items:center;gap:6px;min-width:0;flex:0 1 auto}
.pl-agent-card .name{display:flex;align-items:center;gap:6px;font-size:var(--pl-font-lg);font-weight:700;letter-spacing:-.01em;min-width:0}
.pl-agent-card .name .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-agent-card .badge{flex:none}
.pl-agent-card .facts{grid-column:1 / -1;grid-row:2;display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-width:0}
.pl-agent-card .pill{display:inline-flex;align-items:center;height:18px;padding:0 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:5px;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);max-width:120px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:transparent}
.pl-agent-card .pill.model{font-family:ui-monospace,Menlo,monospace}
.pl-agent-card .nomodel{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);opacity:.75;white-space:nowrap;flex:none}
/* 2026-12-08 Lead：382px 下行内胶囊会横向溢出（实测 356→347 被裁），窄档收掉复制按钮；
   悬停 title 仍能看全来源与完整 id。 */
.pl-root.narrow .pl-agent-card .copy{display:none}
.pl-agent-card .copy{flex:none}
.pl-agent-empty{padding:28px 14px;border:1px dashed var(--dsw-alias-border-l1);border-radius:12px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-md);display:flex;flex-direction:column;gap:8px;align-items:center}
.pl-agent-empty strong{color:var(--dsw-alias-label-primary);font-size:var(--pl-font-md)}
/* 第 9 轮（spec v2 §4）：Agent 编辑页与工作流编辑器同构——一块整体面板：
   外框一条、顶条下一条横线、两栏间一条竖线；head / block 不再各自画整圈边框。 */
.pl-agent-detail{display:flex;flex-direction:column;gap:0;min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);overflow:visible}
/* 面板不能裁溢出：AgentCombo 的下拉是 absolute 定位，overflow:hidden 会把「技能/模型」候选列表切掉一半。
   圆角裁剪由各段自己的背景承担（head/body 背景都是透明的），所以不需要 overflow。 */
.pl-agent-detail-head{display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;padding:9px 12px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.pl-agent-detail-head .title{display:flex;align-items:center;gap:8px;min-width:0;font-size:var(--pl-font-lg);font-weight:700}
.pl-agent-detail-head .title .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-agent-detail-grid{display:grid;grid-template-columns:minmax(0,3fr) minmax(240px,1fr);gap:0;min-width:0}
.pl-agent-block{padding:14px;min-width:0}
.pl-agent-detail-grid > .pl-agent-block:last-child{border-left:1px solid var(--dsw-alias-border-l1)}
.pl-agent-block h4{margin:0 0 10px;font-size:var(--pl-font-md);font-weight:650;color:var(--dsw-alias-label-secondary)}
.pl-agent-hint{margin:-4px 0 10px;font-size:var(--pl-font-xs);line-height:1.5;color:var(--dsw-alias-label-secondary)}
.pl-agent-identity{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.pl-agent-identity .who{min-width:0;flex:1}
.pl-agent-identity .who .n{font-size:var(--pl-font-lg);font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-agent-identity .who .s{font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary);margin-top:1px}
.pl-agent-form{display:grid;gap:10px}
.pl-agent-form .field{display:flex;flex-direction:column;gap:4px;min-width:0}
.pl-agent-form .field > label{font-size:var(--pl-font-xs);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.02em}
.pl-agent-form .field input,.pl-agent-form .field select,.pl-agent-form .field textarea{width:100%;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);padding:6px 8px;outline:none}
.pl-agent-form .field input:focus,.pl-agent-form .field select:focus,.pl-agent-form .field textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-agent-form .field textarea{min-height:70px;resize:vertical;line-height:1.5}
.pl-agent-form .field input:disabled,.pl-agent-form .field select:disabled,.pl-agent-form .field textarea:disabled{opacity:.65;cursor:not-allowed}
.pl-model-chips{display:flex;flex-wrap:wrap;gap:5px;min-height:24px;align-items:center}
.pl-model-chip{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-2);font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-primary);max-width:100%}
.pl-model-chip .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-model-chip .def{font-family:inherit;font-size:var(--pl-font-micro);color:var(--dsw-alias-brand-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);border-radius:4px;padding:0 3px}
.pl-model-chip button{border:0;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:var(--pl-font-xs);padding:0;line-height:1}
.pl-model-chip button:hover{color:var(--dsw-alias-state-error-primary)}
.pl-model-add{display:flex;gap:6px;margin-top:6px}
.pl-model-add input{flex:1;min-width:0;height:28px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);padding:0 8px;outline:none}
.pl-model-add input:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-agent-advanced{border-top:1px dashed var(--dsw-alias-border-l1);padding-top:10px;margin-top:2px}
.pl-agent-advanced summary{cursor:pointer;font-size:var(--pl-font-sm);font-weight:650;color:var(--dsw-alias-label-secondary);list-style:none;display:flex;align-items:center;gap:6px}
.pl-agent-advanced summary::-webkit-details-marker{display:none}
.pl-agent-advanced summary::before{content:'▸';font-size:var(--pl-font-micro);transition:transform .12s}
.pl-agent-advanced[open] summary::before{transform:rotate(90deg)}
.pl-agent-advanced .body{display:grid;gap:10px;margin-top:10px}
.pl-agent-usage-row{display:flex;align-items:center;gap:6px;padding:6px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);font-size:var(--pl-font-sm);min-width:0}
.pl-agent-usage-row:last-child{border-bottom:0}
.pl-agent-usage-row .u{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-agent-note{font-size:var(--pl-font-xs);line-height:1.6;color:var(--dsw-alias-label-secondary)}
.pl-agent-leave{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,var(--dsw-alias-bg-layer-1));font-size:var(--pl-font-sm);color:var(--dsw-alias-state-warn-primary);flex-wrap:wrap}
.pl-agent-leave .spacer{flex:1}
/* 白底头像：SA/WA 以及列表内的小头像统一坐在白色圆/圆角底上 */
.pl-avatar{background:#fff;border:1px solid rgba(15,23,42,.08);color:#0f172a}
.pl-avatar-fallback{background:#fff;color:#0f172a}
.pl-agent-identity .pl-avatar.big{width:52px;height:52px;border-radius:14px}
.pl-root.compact .pl-head{gap:6px}
/* 第 10 轮：宽窄只认容器实测宽度。宽屏 3:1、右栏 ≥240；容器 <620 时上下堆叠，右栏拿满宽
   （3:1 且右栏 ≥240 在 380 面板里会把左表单压到约 113px，不可用）。 */
.pl-root.narrow .pl-agent-detail-grid{grid-template-columns:1fr;gap:0}
.pl-root.narrow .pl-agent-detail-grid > .pl-agent-block:last-child{border-left:0;border-top:1px solid var(--dsw-alias-border-l1)}
.pl-root.compact .pl-agent-detail .pl-agent-block{min-width:0;padding:14px}
.pl-root.compact .pl-agent-detail .pl-agent-block:last-child{padding:12px;word-break:break-word;overflow-wrap:anywhere}
.pl-root.compact .pl-agent-detail .pl-agent-usage-row{white-space:normal;flex-wrap:wrap}
.pl-root.compact .pl-agent-detail .pl-agent-usage-row .u{white-space:normal;overflow:visible;text-overflow:clip;word-break:break-word}
/* 组内真人后置：两段之间用一条虚线分隔（不新增「真人」分组标题）。 */
.pl-agent-human-sep{margin:20px 0 14px;border-top:1px dashed var(--dsw-alias-border-l1)}
.pl-agent-empty-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
.pl-agent-toolbar .pl-button{flex:none}
.pl-root.compact .pl-agent-toolbar{gap:6px}
/* Agent page controls use the global control heights (28 / 22) — no page-level
   size override, so 新建/编辑/保存 与其它页严格同高同字号。 */
/* Combobox for live model / skill catalogs */
.pl-combo{position:relative;margin-top:6px}
.pl-combo-input{width:100%;box-sizing:border-box;height:28px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);outline:none}
.pl-combo-input:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-combo-menu{position:absolute;left:0;right:0;top:calc(100% + 4px);max-height:220px;overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.14);z-index:30;padding:4px}
.pl-combo-option{display:flex;flex-direction:column;align-items:flex-start;gap:1px;width:100%;text-align:left;border:0;background:none;padding:5px 7px;border-radius:6px;cursor:pointer;font:inherit;color:var(--dsw-alias-label-primary)}
.pl-combo-option .t{font-size:var(--pl-font-sm);line-height:1.3}
.pl-combo-option .s{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-combo-option.on,.pl-combo-option:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-combo-group{font-size:var(--pl-font-micro);font-weight:700;color:var(--dsw-alias-label-secondary);letter-spacing:.05em;padding:6px 7px 2px;line-height:1.2;cursor:default}
.pl-combo-group:not(:first-child){margin-top:3px;border-top:1px dashed var(--dsw-alias-border-l1);padding-top:5px}
.pl-combo-empty{padding:6px 8px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-root.narrow .pl-agent-grid{grid-template-columns:minmax(0,1fr)}
.pl-root.narrow .pl-agent-card{max-width:none}
`;
  const CSS5 = `
/* ---------- workflow page: toolbar → grouped cards → preview → in-tab editor ---------- */
.pl-wfws-bar{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;flex:none}
.pl-wf-search{height:28px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);min-width:140px;flex:0 1 220px;outline:none}
.pl-wf-search:focus{border-color:var(--dsw-alias-brand-primary)}
/* 第 10 轮（spec v2 §1）：左弹性卡片区 + 右固定 320 预览列；宽窄只认容器实测宽度。
   第 14 轮（spec §8.3.2）：WW 主体撑满到页面底部，两列各自内部滚动、底部对齐；
   预览列与左列分组共用同一标题行形态（.pl-agent-section-head）。 */
.pl-wfws{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;flex:1;min-height:0}
.pl-wfws-body{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:12px;align-items:stretch;min-width:0;flex:1;min-height:0;overflow:hidden}
.pl-wf-libcol{display:flex;flex-direction:column;gap:var(--pl-space-3);min-width:0;min-height:0;overflow:auto}
.pl-wf-maincol{display:flex;flex-direction:column;gap:var(--pl-space-3);width:320px;min-width:320px;min-height:0}
.pl-wf-maincol-scroll{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column}
/* 卡片区：与 SA 同一网格写法，一行能放几张放几张；卡片自身最大宽度 320，不随页面横向拉伸 */
.pl-wf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));justify-content:start;gap:10px;min-width:0}
.pl-root.narrow .pl-wfws-body{grid-template-columns:1fr}
/* R22 B3 W1：页面自身滚动（narrow 不再放开高度；预览随页内滚动永远可达） */
.pl-root.narrow .pl-wfws-body{flex:none}
.pl-root.narrow .pl-wf-libcol,.pl-root.narrow .pl-wf-maincol-scroll{overflow:visible;flex:none}
.pl-root.narrow .pl-wf-maincol{width:auto;min-width:0;position:static}
.pl-root.narrow .pl-wf-grid{grid-template-columns:minmax(0,1fr)}
.pl-root.narrow .pl-wf-card{max-width:none}
/* 工作流卡片：整卡可点、只更新预览；左侧 3px 色条只表达作用域，hover/选中不改其宽色 */
.pl-wf-card{display:flex;flex-direction:column;gap:6px;min-width:0;max-width:320px;width:100%;max-width:320px;padding:12px 12px 11px 13px;border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--pl-scope-own);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer;transition:border-color var(--pl-dur-1),background var(--pl-dur-1)}
.pl-wf-card:hover{border-top-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));border-right-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l1));border-bottom-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));background:var(--dsw-alias-bg-layer-2)}
.pl-wf-card.on{border-top-color:var(--dsw-alias-brand-primary);border-right-color:var(--dsw-alias-brand-primary);border-bottom-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-1))}
.pl-wf-card.shared{background:var(--dsw-alias-bg-layer-2);border-left-color:var(--pl-scope-global)}
.pl-wf-card.shared.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,var(--dsw-alias-bg-layer-2))}
.pl-wf-card:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pl-wf-card .row{display:flex;align-items:center;gap:6px;min-width:0}
.pl-wf-card .name{flex:1;min-width:0;font-size:var(--pl-font-md);font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-card .desc{font-size:var(--pl-font-xs);line-height:1.45;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pl-wf-card .meta{font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-badges{display:flex;align-items:center;gap:4px;flex:none}
.pl-wf-src{font-size:var(--pl-font-micro);padding:0 5px;height:16px;display:inline-flex;align-items:center;border:1px dashed var(--dsw-alias-border-l2);border-radius:4px;color:var(--dsw-alias-label-secondary)}
.pl-wf-src.own{border-style:solid;color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent)}
.pl-wf-group-empty{padding:2px 1px;font-size:var(--pl-font-sm);color:var(--dsw-alias-label-secondary)}
/* 空态：沿用 Agent 空态外观（.pl-agent-empty*） */
.pl-wf-empty{padding:46px 18px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-sm);border:1px dashed var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);display:flex;flex-direction:column;gap:var(--pl-space-2);align-items:center}
.pl-wf-empty strong{color:var(--dsw-alias-label-primary);font-size:var(--pl-font-lg)}
/* 右列预览空态：给足高度，不塌成一条细线 */
.pl-wf-preview-empty{min-height:220px;display:grid;place-content:center;justify-items:center;gap:var(--pl-space-2)}
.pl-wf-libcol .pl-wf-empty{padding:16px 10px;gap:6px}
.pl-wf-libcol .pl-wf-empty strong{font-size:var(--pl-font-sm)}
/* 预览模块：卡片列表下方横向铺满；不画布、不连线 */
.pl-wf-preview-card{display:flex;flex-direction:column;gap:10px;min-width:0;padding:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1)}
.pl-wf-preview-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
/* 动作行平铺：编辑 / 导出 / 复制到工作区，窄屏换行不出横向滚动 */
.pl-wf-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.pl-wf-preview-title{display:flex;align-items:center;gap:6px;min-width:0;font-size:var(--pl-font-lg);font-weight:700}
.pl-wf-preview-title .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-ver{font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-xs);font-weight:400;color:var(--dsw-alias-label-secondary)}
.pl-wf-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-wf-meta .pill{border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 6px;background:var(--dsw-alias-bg-layer-1)}
.pl-wf-notice{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:7px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-wf-valid{display:flex;flex-direction:column;gap:4px;padding:9px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1);font-size:var(--pl-font-xs)}
.pl-wf-valid .row{display:flex;align-items:flex-start;gap:6px;line-height:1.45}
.pl-wf-valid .ok{color:var(--dsw-alias-state-success-primary)}
.pl-wf-valid .bad{color:var(--dsw-alias-state-error-primary)}
/* 节点摘要（预览专用，spec §8.2.2）：三行式——左色点、中三行（名称 / 描述最多两行）、
   右列头像（垂直占第 1–2 行）+ Agent 名（第 3 行，右对齐）；Start/End 不显示右列。
   行尾不再有「出边 N」。 */
/* 节点摘要（预览专用，R22 B3 W3）：单行式——序号 + 名称 + 角色(AI/人工) + 一行状态；
   不铺完整 prompt 描述（描述进编辑器）。 */
.pl-wf-nodes{display:flex;flex-direction:column;max-height:260px;overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1)}
.pl-wf-node{display:flex;align-items:center;column-gap:8px;min-width:0;padding:6px 10px;border-bottom:1px dashed var(--dsw-alias-border-l1)}
.pl-wf-node:last-child{border-bottom:0}
.pl-wf-node .idx{flex:none;min-width:16px;text-align:right;font-family:ui-monospace,Menlo,monospace;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
.pl-wf-node .n{flex:0 1 auto;min-width:0;font-size:var(--pl-font-sm);font-weight:650;line-height:1.35;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-node .pl-kind-badge{flex:none}
.pl-wf-node .st{flex:1 1 auto;min-width:0;text-align:right;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-node:last-child{border-bottom:0}
.pl-wf-dot{width:9px;height:9px;border-radius:50%;flex:none;background:var(--dsw-alias-label-secondary)}
.pl-wf-dot.start{background:transparent;border:1.5px solid var(--pl-scope-own)}
.pl-wf-dot.end{background:transparent;border:1.5px solid var(--dsw-alias-label-secondary)}
.pl-wf-dot.agent{background:var(--dsw-alias-brand-primary)}
.pl-wf-dot.human{background:var(--dsw-alias-state-warn-primary)}
.pl-wf-dot.collab{background:var(--pl-node-collab)}
/* 节点类型标识徽章（spec §8.3.4）：内联单色 SVG + 文案，颜色只走 --pl-node-* 令牌。 */
.pl-kind-badge{display:inline-flex;align-items:center;gap:4px;height:18px;padding:0 6px;border-radius:5px;border:1px solid color-mix(in srgb,var(--pl-node-color,var(--pl-node-agent)) 45%,transparent);color:var(--pl-node-color,var(--pl-node-agent));font-size:var(--pl-font-micro);line-height:1;white-space:nowrap;background:transparent}
.pl-kind-badge svg{display:block;flex:none;width:10px;height:10px}
.pl-kind-badge.agent{--pl-node-color:var(--pl-node-agent)}
.pl-kind-badge.human{--pl-node-color:var(--pl-node-human)}
.pl-kind-badge.collab{--pl-node-color:var(--pl-node-collab)}
.pl-kind-legend{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
/* canvas */
.pl-wfc-wrap{position:relative;flex:1;min-height:240px;max-width:100%;overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background-color:var(--dsw-alias-bg-layer-1);background-image:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--dsw-alias-border-l1) 82%,transparent) 1px,transparent 0);background-size:22px 22px}
.pl-wfc-wrap.readonly{min-height:260px}
.pl-wfc-inner{position:relative;transform-origin:top center;margin:0 auto}
.pl-wfc{position:relative}
.pl-wfc-frame > svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.pl-wfc path.wire{fill:none;stroke:var(--dsw-alias-label-secondary);stroke-width:1.4;opacity:.75}
.pl-wfc path.wire.rework{stroke:var(--dsw-alias-state-warn-primary);stroke-dasharray:6 4;opacity:1;stroke-width:1.5}
.pl-wfc path.hit{fill:none;stroke:transparent;stroke-width:16;pointer-events:stroke;cursor:pointer}
.pl-wfc path.wire.sel{stroke:var(--dsw-alias-brand-primary);stroke-width:2.2;opacity:1}
.pl-wfc path.wire.rework.sel{stroke:var(--dsw-alias-state-warn-primary);stroke-width:2.4}
.pl-wfc text.elabel{fill:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);paint-order:stroke;stroke:var(--dsw-alias-bg-layer-1);stroke-width:3px;stroke-linejoin:round}
.pl-wfc text.elabel.rework{fill:var(--dsw-alias-state-warn-primary)}
.pl-wfc-node{position:absolute;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--pl-radius-2);cursor:grab;overflow:visible;user-select:none;box-shadow:0 1px 2px rgba(16,24,40,.06)}
.pl-wfc-node:active{cursor:grabbing}
.pl-wfc-node.sel{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 24%,transparent)}
/* 节点卡片 240×108（与 wfSizeOf('normal') 同步）：14px 标题左上，32px 头像+名字右上角 */
.pl-wfc-card{position:relative;width:240px;height:108px;display:flex;flex-direction:column;gap:4px;padding:9px 11px 10px;overflow:hidden;border-left:3px solid var(--dsw-alias-brand-primary)}
.pl-wfc-card.human{border-left-color:var(--dsw-alias-state-warn-primary)}
.pl-wfc-card .wfc-who{position:absolute;top:8px;right:8px;width:88px;display:flex;flex-direction:column;align-items:flex-end;gap:3px;min-width:0}
.pl-wfc-card .wfc-who .w{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary)}
/* 双击头像打开 Agent 选择弹框（spec §8.2.3）：头像可点，覆盖层加一层 pointer 光标。 */
.pl-wfc-card .wfc-who .pl-wfc-ava{display:inline-flex;cursor:pointer;border-radius:9px}
.pl-wfc-card .n{padding-right:88px;font-size:var(--pl-font-lg);font-weight:650;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.pl-wfc-card .badges{display:flex;align-items:center;gap:5px;min-width:0}
/* 「L1 总负责人」徽标：l1_owner 节点解析到图默认 L1 时与真实头像/名字一起出现。 */
.pl-wfc-card .badges .l1{font-size:var(--pl-font-micro);padding:0 5px;height:15px;display:inline-flex;align-items:center;border-radius:4px;flex:none;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);color:var(--dsw-alias-brand-primary)}
.pl-wfc-card .type{font-size:var(--pl-font-micro);padding:0 5px;height:15px;display:inline-flex;align-items:center;border-radius:4px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);flex:none}
.pl-wfc-card.human .type{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,transparent)}
.pl-wfc-card .p{margin-top:auto;font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:1.4;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;min-height:13px}
.pl-wfc-card .miss{color:var(--dsw-alias-state-error-primary)}
.pl-wfc-marker{width:46px;height:46px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1));border:1.5px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.pl-wfc-marker.end{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.pl-wfc-marker .ic{font-size:var(--pl-font-sm);line-height:1}
.pl-wfc-marker .lb{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);line-height:1;max-width:40px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.pl-wfc-anchor{position:absolute;left:50%;bottom:-8px;width:15px;height:15px;margin-left:-8px;border-radius:50%;border:2px solid var(--dsw-alias-bg-layer-1);background:var(--dsw-alias-brand-primary);cursor:crosshair;box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);z-index:2}
.pl-wfc-anchor:hover{transform:scale(1.15)}
.pl-wf-foot-hint{font-size:var(--pl-font-micro);color:var(--dsw-alias-label-secondary);opacity:.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wfc-foot{position:sticky;bottom:0;z-index:3;display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;padding:4px 8px;background:var(--dsw-alias-bg-layer-1);border-top:1px solid var(--dsw-alias-border-l1);font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
/* editor：标签页内临时页面（普通块级卡片，不是浮层、不是模态） */
.pl-wf-editor{position:relative;display:flex;flex-direction:column;flex:1 1 auto;min-height:0;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)}
/* 编辑器全屏：宿主 openRightbar 在部分容器里不生效，这里再保证一层视口覆盖（按钮是开关，非常态）。 */
.pl-wf-editor.fs{position:fixed;inset:0;z-index:96;border:0;border-radius:0;min-height:0;background:var(--dsw-alias-bg-base)}
.pl-wf-editor:not(.fs){min-height:340px}
.pl-wf-editor *{box-sizing:border-box}
.pl-wf-editor-head{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;padding:9px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.pl-wf-editor-title{display:flex;align-items:center;gap:7px;min-width:0;max-width:46vw}
.pl-wf-editor-title .t{font-weight:700;font-size:var(--pl-font-lg);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-dirty{font-size:var(--pl-font-xs);color:var(--dsw-alias-state-warn-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent);border-radius:4px;padding:1px 5px}
.pl-wf-confirm{display:flex;align-items:center;gap:var(--pl-space-2);flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,var(--dsw-alias-bg-layer-1));font-size:var(--pl-font-sm)}
.pl-wf-editor-body{position:relative;flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 318px}
.pl-wf-canvas-main{display:flex;flex-direction:column;gap:6px;min-width:0;min-height:0;padding:10px 12px}
.pl-wf-canvas-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-wf-check-pill{height:22px;padding:0 8px;border-radius:11px;font-family:inherit;font-size:var(--pl-font-xs);font-weight:650;cursor:pointer;white-space:nowrap}
.pl-wf-check-pill.ok{color:var(--dsw-alias-state-success-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 9%,transparent)}
.pl-wf-check-pill.bad{color:var(--dsw-alias-state-error-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent)}
.pl-wf-inline{display:flex;align-items:center;gap:5px;min-width:0}
.pl-wf-inline select{flex:1 1 auto;min-width:0;width:auto;max-width:none}
.pl-wf-inline button{flex:none;white-space:nowrap}
.pl-wf-inspector{display:flex;flex-direction:column;gap:9px;min-width:0;padding:12px;border-left:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);overflow:auto}
.pl-wf-inspector h3{margin:0;font-size:var(--pl-font-lg);font-weight:700;display:flex;align-items:center;gap:6px}
.pl-wf-inspector .hint{color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs);line-height:1.5}
.pl-wf-inspector .field{display:flex;flex-direction:column;gap:3px}
.pl-wf-inspector .field > label{font-size:var(--pl-font-xs);font-weight:650;color:var(--dsw-alias-label-secondary);letter-spacing:.02em}
.pl-wf-inspector .field input,.pl-wf-inspector .field select,.pl-wf-inspector .field textarea{width:100%;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);padding:5px 7px;outline:none}
.pl-wf-inspector .field input:focus,.pl-wf-inspector .field select:focus,.pl-wf-inspector .field textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-wf-inspector .field textarea{min-height:64px;resize:vertical;line-height:1.5}
.pl-wf-inspector .field .ro{opacity:.75}
.pl-wf-inspector .sec{font-size:var(--pl-font-xs);font-weight:700;letter-spacing:.05em;color:var(--dsw-alias-label-secondary);margin-top:4px}
.pl-wf-inspector .acts{display:flex;gap:6px;flex-wrap:wrap}
.pl-wf-inspector .check{display:flex;flex-direction:column;gap:3px;font-size:var(--pl-font-xs);line-height:1.45}
.pl-wf-inspector .check .ok{color:var(--dsw-alias-state-success-primary)}
.pl-wf-inspector .check .bad{color:var(--dsw-alias-state-error-primary)}
.pl-wf-inspector .stat{display:flex;gap:6px;flex-wrap:wrap}
.pl-wf-inspector .stat .pill{border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 6px;font-size:var(--pl-font-xs);color:var(--dsw-alias-label-secondary)}
.pl-wf-inspector .edge-row{display:flex;align-items:center;gap:6px;width:100%;padding:5px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);text-align:left;cursor:pointer}
.pl-wf-inspector .edge-row:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
/* 节点指派 / 任务负责人：控件显示「头像 18 + 名称 + 描述一行省略」，点击开宿主弹框 */
.pl-wf-agentctl{display:flex;align-items:center;gap:6px;width:100%;min-height:30px;padding:3px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);text-align:left;cursor:pointer}
.pl-wf-agentctl:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1))}
.pl-wf-agentctl:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pl-wf-agentctl .n{flex:none;max-width:46%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-agentctl .d{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-wf-agentctl .ph{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary)}
.pl-wf-agentctl .caret{flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-micro)}
.pl-wf-agentctl .pl-avatar-fallback{width:18px;height:18px;min-width:18px;border-radius:5px;font-size:var(--pl-font-micro);display:inline-flex;align-items:center;justify-content:center}
/* Agent 选择弹框（宿主居中）：搜索 + 行（头像 32 + 名称 + 角色 + 来源 tag） */
.pl-wf-agentsel{display:flex;flex-direction:column;gap:var(--pl-space-2);min-width:0;min-height:0;flex:1 1 auto}
.pl-wf-agentsel h2{margin:0;font-size:var(--pl-font-lg)}
.pl-wf-agentsel-search{width:100%;box-sizing:border-box;height:30px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--pl-font-sm);outline:none}
.pl-wf-agentsel-search:focus{border-color:var(--dsw-alias-brand-primary)}
.pl-wf-agentsel-list{display:flex;flex-direction:column;gap:2px;max-height:min(52vh,380px);overflow:auto;padding:4px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-1)}
.pl-wf-agentsel-row{display:flex;align-items:center;gap:8px;width:100%;padding:5px 7px;border:0;border-radius:var(--pl-radius-1);background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:var(--pl-font-sm);text-align:left;cursor:pointer}
.pl-wf-agentsel-row:hover{background:var(--dsw-alias-bg-layer-2)}
.pl-wf-agentsel-row.on{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-brand-primary)}
.pl-wf-agentsel-row .who{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.pl-wf-agentsel-row .who .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-wf-agentsel-row .who .r{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:var(--pl-font-xs)}
.pl-wf-agentsel-row .tag{flex:none;font-size:var(--pl-font-micro);border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:0 4px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.pl-wf-agentsel .pl-avatar-fallback{width:32px;height:32px;min-width:32px;border-radius:9px;font-size:var(--pl-font-sm);display:inline-flex;align-items:center;justify-content:center}
.pl-wf-agentsel .empty{display:flex;flex-direction:column;gap:2px;padding:10px;font-size:var(--pl-font-xs);line-height:1.5;color:var(--dsw-alias-label-secondary)}
.pl-wf-agentsel .empty strong{color:var(--dsw-alias-label-primary);font-size:var(--pl-font-sm)}
/* 420：编辑器画布在上、Inspector 在下；画布优先 46vh，保底 300px */
.pl-wf-editor.compact{min-height:0}
.pl-wf-editor.compact .pl-wf-editor-body{display:flex;flex-direction:column}
.pl-wf-editor.compact .pl-wf-canvas-main{order:1;flex:1 1 auto;min-height:max(300px,46vh);padding:8px 10px}
.pl-wf-editor.compact .pl-wf-inspector{order:2;width:100%;max-height:42vh;border-left:0;border-top:1px solid var(--dsw-alias-border-l1)}

/* ---------- B3：语言单按钮（与主题按钮同组、同高、零横向溢出） ---------- */
.pl-lang-btn{display:inline-flex;align-items:center;gap:3px;height:26px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--pl-radius-2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:var(--pl-font-xs);white-space:nowrap;flex:none;cursor:pointer}
.pl-lang-btn:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
/* 顶栏纯图标；文字形态只在窄屏 ⋯ 菜单里出现。 */
.pl-lang-btn .seg,.pl-lang-btn .sep{display:none}
.pl-lang-btn svg{flex:none;display:block}
.pl-menu .pl-lang-btn .seg,.pl-menu .pl-lang-btn .sep{display:inline}
.pl-lang-btn .seg{padding:0 2px;border-radius:4px;line-height:1.2;opacity:.62}
.pl-lang-btn .seg.on{opacity:1;color:var(--dsw-alias-brand-primary);font-weight:700;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}
.pl-lang-btn .sep{opacity:.4}
.pl-menu .pl-lang-btn{align-self:stretch;margin:2px 0 6px;justify-content:flex-start;gap:6px}
/* 控制字号统一后，工具类按语义收回 xs/micro；页面级 font-size 覆盖已删除。 */
.pl-root .pl-mini,.pl-overlay-host .pl-mini,
.pl-root .pl-live,.pl-overlay-host .pl-live,
.pl-root .pl-theme-btn,.pl-overlay-host .pl-theme-btn,
.pl-root .pl-lang-btn,.pl-overlay-host .pl-lang-btn,
.pl-root .pl-head-btn,.pl-overlay-host .pl-head-btn,
.pl-root .pl-rail-toggle,.pl-overlay-host .pl-rail-toggle,
.pl-root .pl-workflow-link,.pl-overlay-host .pl-workflow-link,
.pl-root .pl-wf-check-pill,.pl-overlay-host .pl-wf-check-pill{font-size:var(--pl-font-xs)}
.pl-root .pl-chev-btn,.pl-overlay-host .pl-chev-btn{font-size:var(--pl-font-md)}
.pl-root .pl-drawer-close,.pl-overlay-host .pl-drawer-close{font-size:var(--pl-font-lg)}
/* 方形图标按钮（顶部条返回）：28×28，居中，hover 底色 */
.pl-root .pl-icon-btn,.pl-overlay-host .pl-icon-btn{width:28px;height:28px;min-width:28px;padding:0;justify-content:center;flex:none;border-radius:var(--pl-radius-1)}
.pl-root .pl-icon-btn:hover,.pl-overlay-host .pl-icon-btn:hover{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2)}
.pl-root .pl-icon-btn svg,.pl-overlay-host .pl-icon-btn svg{display:block}
/* Agent 卡左侧作用域色条（3px 实心，与工作流节点卡同形）：hover/选中只换外框色，不动色条颜色与宽度。 */
.pl-agent-card{border-left:3px solid var(--pl-scope-own)}
.pl-agent-card:hover{border-left-color:var(--pl-scope-own)}
.pl-agent-card.shared{border-left-color:var(--pl-scope-global)}
.pl-agent-card.shared:hover{border-left-color:var(--pl-scope-global)}
`;
  const I18N_SOURCE = `{
  "meta": {
    "name": "piline-i18n-dictionary",
    "version": "v1",
    "structure": "{ meta, zh: {key}, en: {key} }；zh/en 键集合必须一致；占位符形如 {n}，切换时由 t(key, vars) 替换",
    "placeholder": "{n} {t} {age} {name} {id} {field} {first} {reason} {message} {error} {v} {m} {s} {d} {pri} {mode} {label} {decision} {done} {total} {target} {kind} {agents} {skills} {skipped}",
    "source": "src/client/index.ts inventory snapshot @ 2026-12-07 20:29 + docs/workflow-spec-v1.md (confirmed) + docs/interaction-spec-v1.md",
    "extraction": "脚本提取全部含 CJK 的字符串字面量（过滤注释行），人工归并到命名空间；排除注释、内部变量、Host 原始错误码、动态数据示例",
    "inventoryStatus": "inventory snapshot / 待 workflow 合并：workflow-build 正在改 src/client/index.ts（工作流页），合并后须复核 workflows.* 与 toast.* 键与最终实现一致",
    "excluded": "品牌名 PiLine、DSH、Start/End/flow/rework 等协议词保留原文不设键；动态数据（Agent 名、任务标题、工作流名、模型名、Skill 名、工作区名、Cycle 名）不翻译",
    "combos": "组合行由键以 “ · ” 拼接，不单设键：工作流元信息「{n} 节点 · {n} 返工边 · {n} 个任务 · 更新 {age}」= workflows.nodeCount + workflows.reworkCount + workflows.taskCount + common.updatedAge；出边行「{target} · {kind}」= workflows.inspector.outEdgeItem；共享后缀 = common.sharedSuffix",
    "totals": {
      "zh": 843,
      "en": 843
    }
  },
  "zh": {
    "prompt.diffSummary": "＋{added} 行　−{removed} 行",
    "prompt.original": "原值（打开时）",
    "prompt.editing": "编辑中",
    "prompt.apply": "应用",
    "prompt.chars": "{used} 字符",
    "nav.globalBadge": "全局共享",
    "nav.tabTasks": "任务",
    "nav.tabWorkflows": "工作流",
    "nav.tabAgents": "Agent",
    "nav.tabSettings": "设置",
    "ws.projectPromptTitle": "项目提示词",
    "ws.projectPromptEmptyHint": "当前项目目录的 AGENTS.md 仍由 DSH 自行注入；配置后项目提示词会作为系统提示词注入本项目 PiLine 派生的 L1/L2。",
    "ws.projectPromptChars": "{used} / {max} 字符",
    "ws.toastSaved": "项目提示词已保存",
    "ws.infoTitle": "工作区信息",
    "ws.infoWorkspacePath": "工作区路径",
    "ws.infoDbPath": "数据库文件",
    "ws.infoSchemaVersion": "数据版本",
    "ws.infoTaskCount": "任务数（未归档）",
    "ws.infoGraphCount": "工作流数（未归档）",
    "ws.infoAgentCount": "Agent 数",
    "ws.infoHumanCount": "真人数",
    "ws.previewTitle": "提示词预览",
    "ws.previewAgentLabel": "Agent",
    "ws.previewNodeLabel": "环节提示词来源",
    "ws.previewNodeNone": "不选（仅看 L1 启动提示词）",
    "ws.previewGenerate": "生成预览",
    "ws.previewCopy": "复制",
    "ws.previewNote": "按运行时同顺序生成的示意（项目提示词 → Agent 提示词 → 环节提示词）；实际运行还会注入任务说明与工作协议。",
    "ws.previewEmpty": "选择 Agent 后点「生成预览」。",
    "ws.previewFailed": "预览失败",
    "nav.backSession": "返回会话",
    "nav.backTasks": "任务",
    "nav.backWorkflows": "工作流",
    "nav.backAgents": "返回 Agent",
    "nav.pageTasks": "DSH · 任务与工作流",
    "nav.pageGlobal": "DSH · 全局共享",
    "nav.viewPiLine": "PiLine 视图",
    "nav.viewGlobal": "PiLine 全局视图",
    "nav.workspaceGuide": "PiLine 工作区",
    "nav.workspaceGuideDesc": "任务 / 工作流 / Agent",
    "nav.slotGlobal": "全局配置",
    "nav.slotWorkspace": "工作区侧栏",
    "common.cancel": "取消",
    "common.confirm": "确定",
    "common.confirmAction": "确认",
    "common.save": "保存",
    "common.saveLeave": "保存并离开",
    "common.delete": "删除",
    "common.close": "关闭",
    "common.retry": "重试",
    "common.refresh": "刷新",
    "common.viewLatest": "查看最新",
    "common.dataMoved": "数据在其他来源有更新",
    "common.dataMovedGuard": "数据在其他来源有更新（当前编辑内容未受影响）",
    "common.all": "全部",
    "common.expandAll": "全部展开",
    "common.collapseAll": "全部折叠",
    "common.expand": "展开",
    "common.collapse": "折叠",
    "common.collapseShort": "« 收起",
    "common.edit": "编辑",
    "common.detail": "详情",
    "common.start": "启动",
    "common.create": "创建",
    "common.add": "添加",
    "common.import": "导入",
    "common.export": "导出",
    "common.new": "新建",
    "common.search": "搜索",
    "common.unset": "未设置",
    "common.unassigned": "未指派",
    "common.unnamed": "未命名",
    "common.loading": "正在加载",
    "common.loadingWorkflow": "正在加载工作流",
    "common.shuffle": "换一个",
    "common.updatedAge": "更新 {age}",
    "common.sharedSuffix": " · 共享",
    "common.closeCanvas": "收起画布",
    "common.publish": "发布",
    "lang.switchAria": "切换界面语言",
    "lang.button": "中文 / EN",
    "theme.label": "主题",
    "theme.auto": "自动",
    "theme.light": "亮色",
    "theme.dark": "暗色",
    "theme.ariaCycle": "主题：{mode}，点击切换",
    "live.badge.live": "实时 · 最后同步 {age}",
    "live.badge.reconnect": "重连中 · 最后同步 {age}",
    "live.badge.offline": "离线 · 最后同步 {age}",
    "live.plain.live": "实时",
    "live.plain.offline": "离线",
    "live.tooltip.live": "已连接：任何写入自动同步；时间为最后一次同步时间，点击立即刷新",
    "live.tooltip.reconnect": "连接中断：正在自动重连，恢复后自动补拉数据",
    "live.tooltip.offline": "未连接：数据暂停自动同步，点击尝试刷新",
    "time.now": "刚刚",
    "time.secondsAgo": "{n} 秒前",
    "time.minutesAgo": "{n} 分钟前",
    "time.hoursAgo": "{n} 小时前",
    "time.yesterday": "昨天 {t}",
    "time.twoDaysAgo": "前天 {t}",
    "time.threeDaysAgo": "三天前 {t}",
    "time.weekFormat": "周{d}",
    "time.weekday.0": "日",
    "time.weekday.1": "一",
    "time.weekday.2": "二",
    "time.weekday.3": "三",
    "time.weekday.4": "四",
    "time.weekday.5": "五",
    "time.weekday.6": "六",
    "canvas.human": "人工",
    "canvas.startLabel": "开始",
    "canvas.endLabel": "完成",
    "canvas.unassigned": "未指定",
    "canvas.l1Owner": "L1 负责人",
    "canvas.l1Badge": "L1 总负责人",
    "canvas.noAgent": "未指定 Agent",
    "canvas.noPrompt": "未写提示词",
    "canvas.reworkTag": "返工 ≤{n}",
    "canvas.edgeFrom": "起点",
    "canvas.edgeTo": "终点",
    "canvas.instanceTitle": "任务实例流程画布",
    "canvas.defTitle": "工作流定义画布",
    "canvas.instanceHint": "点击节点查看状态；返工边为琥珀色虚线。",
    "canvas.instanceSnapshot": "实例快照 · 不随模板变化",
    "canvas.flowLegend": "flow 依赖",
    "canvas.reworkLegend": "rework 返工",
    "canvas.nodeStatus.todo": "未开始",
    "canvas.nodeStatus.running": "进行中",
    "canvas.nodeStatus.blocked": "被阻塞",
    "canvas.nodeStatus.done": "已完成",
    "canvas.nodeStatus.terminated": "已终止",
    "canvas.filterUnlinked": "未关联任务",
    "canvas.filterThisTask": "仅本任务",
    "canvas.filterActive": "仅活跃",
    "pri.p0": "P0 紧急",
    "pri.p1": "P1 高",
    "pri.p2": "P2 中",
    "pri.p3": "P3 低",
    "pri.p4": "P4 不急",
    "pri.rowLabel": "优先级 {pri}",
    "guard.error": "PiLine「{label}」渲染出错：{error}",
    "tasks.newTask": "新建任务",
    "tasks.noWorkflowHint": "先发布一个工作流版本，再创建任务",
    "tasks.workflowField": "工作流（已发布版本）",
    "tasks.titleField": "任务标题",
    "tasks.titlePlaceholder": "例如：完成登录页验收",
    "tasks.priorityField": "优先级",
    "tasks.cycleField": "Cycle / 版本卡",
    "tasks.cyclePlaceholder": "例如 v0.4",
    "tasks.descField": "描述（必填）",
    "tasks.descPlaceholder": "这张任务要解决什么",
    "tasks.notSet": "不设置",
    "tasks.descLabel": "描述",
    "tasks.editTitle": "编辑任务 {id}",
    "tasks.moreTools": "更多工具",
    "tasks.openWorkflowView": "工作流视图（整页实例画布）",
    "tasks.openWorkflowAria": "打开 {id} 工作流视图",
    "tasks.editTask": "编辑任务",
    "tasks.viewDetail": "查看详情",
    "tasks.startTask": "启动任务",
    "tasks.groupCount": "{n} 个任务",
    "tasks.expandGroup": "展开 {name}",
    "tasks.collapseGroup": "折叠 {name}",
    "tasks.headTask": "任务",
    "tasks.headOwner": "负责人",
    "tasks.headUpdated": "更新时间",
    "tasks.headStatus": "状态",
    "tasks.rowExpandAria": "展开 {id}",
    "tasks.rowCollapseAria": "折叠 {id}",
    "tasks.rowDetailAria": "查看任务详情",
    "tasks.progress": "{done}/{total} 环节",
    "tasks.detail.title": "任务 {id}",
    "tasks.detail.noWorkflow": "未关联工作流",
    "tasks.detail.noNodes": "无业务环节",
    "tasks.detail.dynamicLabel": "动态",
    "tasks.detail.openSession": "打开会话",
    "tasks.detail.humanConfirm": "确认 {name}",
    "tasks.detail.abortHint": "再次点击确认终止",
    "tasks.detail.abortDanger": "终止任务（危险操作）",
    "tasks.detail.abortTitle": "确认终止？",
    "tasks.detail.terminateUnsupported": "此版本 Host 不支持终止任务",
    "tasks.detail.abort": "终止任务",
    "tasks.detail.cycleLabel": "版本",
    "tasks.detail.fresh": "数据已更新",
    "tasks.detail.eventDerived": "由节点状态推导",
    "tasks.detail.actorHuman": "由用户操作",
    "tasks.detail.noEvents": "暂无事件记录",
    "inbox.title": "待决策",
    "inbox.humanNode": "待人工确认",
    "inbox.expired": "已超时",
    "inbox.askBy": "{name} 提问",
    "inbox.textPlaceholder": "或输入文字回答",
    "inbox.submit": "提交回答",
    "inbox.answered": "已回答",
    "tasks.detail.terminateAgents": "该任务有 {n} 个运行中的 Agent，将通知它们收尾",
    "tasks.detail.noticeLabel": "告知",
    "consult.askLine": "{from} 问 {to}：{q}",
    "consult.pending": "（等待回复）",
    "consult.replied": "（已回复）",
    "consult.unroutable": "（需续派实例）",
    "consult.replyPrefix": "回复：",
    "tasks.detail.summaryDone": "已完成全部 {done}/{total} 环节",
    "tasks.detail.summaryTerminated": "任务已终止（{done}/{total} 环节完成）",
    "tasks.detail.summaryNode": "{status}：{name}",
    "tasks.detail.badgeAgent": "Agent",
    "agents.tree.title": "Agent 运行树",
    "agents.tree.mainSession": "主会话",
    "agents.tree.unbound": "未绑定",
    "agents.tree.collapse": "收起",
    "agents.tree.expand": "展开",
    "agents.tree.resize": "拖拽调整 Agent 树宽度",
    "agents.openChat": "打开 {name}",
    "agents.kindHuman": "真人",
    "agents.noRole": "未填写角色",
    "agents.noModel": "未配置模型",
    "agents.skillCount": "{n} 个 Skills",
    "agents.usageCount": "{n} 个节点使用",
    "agents.addToken": "添加 “{v}”",
    "agents.maxModels": "最多 12 个模型",
    "agents.nameEmpty": "Agent 名称不能为空",
    "agents.newHuman": "新建真人",
    "agents.newAgent": "新建 Agent",
    "agents.newShared": "新建共享 Agent",
    "agents.unsavedBadge": "有未保存改动",
    "agents.nameField": "名称",
    "agents.namePlaceholder": "例如 验收负责人",
    "agents.roleField": "角色",
    "agents.rolePlaceholder": "例如 验收 / 开发",
    "agents.modelField": "模型",
    "agents.modelDefault": "默认",
    "agents.removeModel": "移除 {m}",
    "agents.modelSearchLabel": "搜索或添加模型",
    "agents.modelPlaceholder": "搜索 Provider / 模型，回车添加",
    "agents.removeSkill": "移除 {s}",
    "agents.skillSearchLabel": "搜索或添加 Skill",
    "agents.skillPlaceholder": "搜索 Skill，回车添加",
    "agents.promptField": "基础提示词",
    "agents.promptPlaceholder": "这个 Agent 的职责与边界",
    "agents.usedByTitle": "被这些节点使用",
    "agents.usedByHint": "引用这个 Agent 的工作流节点",
    "agents.semanticsTitle": "运行语义",
    "agents.humanSemantics": "真人节点是人工闸门：流程在此暂停，等待确认后继续。",
    "agents.agentSemantics": "这是角色配置，不是常驻会话。任何 Agent 都可以承担 L1 或 L2 的职责；同一个 Agent 可以被多个节点引用。",
    "agents.deleteBlocked": "被 {n} 个节点使用，不能删除",
    "agents.softDeleteHint": "软删除该 Agent",
    "agents.deleteConfirm": "确认删除？",
    "agents.count": "{n} 个",
    "agents.humanGateBadge": "真人 · 人工闸门",
    "validation.requiredField": "{field}不能为空",
    "validation.startEnd.rule": "恰好 1 个 Start、1 个 End",
    "validation.startEnd.fail": "Start/End 必须各恰好 1 个",
    "validation.seEdges.rule": "Start 无入边、End 无出边",
    "validation.seEdges.fail": "Start 不能有入边，End 不能有出边",
    "validation.reach.rule": "所有节点从 Start 可达（沿流程边或打回边），且能到 End",
    "validation.reach.failUnreachable": "节点 {node} 从 Start 不可达",
    "validation.reach.failNoExit": "节点 {node} 到不了 End",
    "validation.reach.failMissing": "Start 或 End 缺失，无法判断连通",
    "validation.acyclic.rule": "flow 图无环",
    "validation.acyclic.fail": "flow 边形成了环",
    "validation.nodeKind.rule": "普通节点类型是机器、人类或人机",
    "validation.nodeKind.fail": "节点 {node} 类型不合法",
    "validation.assign.rule": "Agent 节点有指派且写了提示词",
    "validation.assign.fail": "Agent 节点 {node} 缺指派或提示词",
    "validation.humanAssign.rule": "人工节点指派了真人",
    "validation.humanAssign.fail": "人工节点 {node} 需要选真人",
    "validation.defaultL1.rule": "默认 L1 是 Agent",
    "validation.defaultL1.fail": "默认 L1 必须是 Agent",
    "validation.rework.rule": "返工边有打回条件、最大次数且目标是普通节点",
    "validation.rework.fail": "返工边需要打回条件、最大次数 ≥1，且目标为普通节点",
    "validation.nodup.rule": "没有重复边与自环",
    "validation.nodup.fail": "存在重复边、自环或端点缺失的边",
    "workflows.srcGlobal": "全局",
    "workflows.srcOwn": "独有",
    "workflows.groupOwn": "工作区独有",
    "workflows.newShared": "新建共享工作流",
    "workflows.new": "新建工作流",
    "workflows.nameField": "工作流名称",
    "workflows.namePlaceholder": "例如：迭代流水线",
    "workflows.descField": "描述（可选）",
    "workflows.taskCountSwTitle": "任务使用数跨工作区不统计",
    "workflows.taskCountWwTitle": "本工作区引用该模板的任务数",
    "workflows.nodeCount": "{n} 节点",
    "workflows.reworkCount": "{n} 返工边",
    "workflows.noTaskCount": "跨工作区不统计",
    "workflows.taskCount": "{n} 个任务",
    "workflows.defaultL1Line": "默认 L1 {name}",
    "workflows.readonlyBanner": "全局定义只读；复制到工作区后可编辑。",
    "workflows.publishable": "✓ 可发布",
    "workflows.fixCount": "{n} 项待修复：{first}",
    "workflows.fixInEditor": "进编辑器修复",
    "workflows.searchPlaceholder": "搜索工作流",
    "workflows.filterAria": "状态筛选",
    "workflows.filterPublished": "已发布",
    "workflows.filterDraft": "草稿",
    "workflows.libraryTitle": "工作流库",
    "workflows.libraryHint": "搜索与筛选只影响列表；选中项被筛掉时预览回到空态。",
    "workflows.badgePublished": "已发布 v{n}",
    "workflows.badgeDraft": "草稿",
    "workflows.badgeDraftBased": "草稿 · 基于 v{n}",
    "workflows.copyToWorkspace": "复制到工作区",
    "workflows.editNewDraft": "编辑（开新草稿）",
    "workflows.clearSearch": "清除搜索",
    "workflows.globalReadonlyHint": "全局模板只读；复制到工作区后可编辑。",
    "workflows.globalReadonlyAction": "全局模板只读，请先复制到本工作区",
    "workflows.importing": "导入中…",
    "workflows.editor.back": "工作流",
    "workflows.editor.title": "编辑 {name}",
    "workflows.editor.unsaved": "未保存",
    "workflows.editor.undo": "撤销",
    "workflows.editor.redo": "重做",
    "workflows.editor.saveDraft": "保存草稿",
    "workflows.editor.publishAria": "发布当前草稿",
    "workflows.editor.publishBlockedAria": "还不能发布：{reason}",
    "workflows.editor.publishBlockedToast": "发布前还需修复：{first}",
    "workflows.editor.exitConfirm": "有未保存的修改，离开前怎么处理？",
    "workflows.editor.saveExit": "保存并退出",
    "workflows.editor.discard": "放弃",
    "workflows.editor.autoLayout": "自动布局",
    "workflows.editor.autoLayoutAria": "按 flow 拓扑纵向重排（覆盖手动位置）",
    "workflows.editor.editHint": "拖动节点改位置；从节点底部圆点拉到目标节点建 flow 边；点空白清除选中",
    "workflows.editor.dragShortHint": "拖动节点改位置；连线从节点底部圆点拉出",
    "workflows.editor.fitWindow": "适应窗口",
    "workflows.editor.fitAria": "把整张图缩放到可见范围",
    "workflows.editor.canvasTitle": "工作流编辑画布",
    "workflows.editor.previewCanvasTitle": "工作流定义预览",
    "workflows.editor.previewHint": "只读预览：连线是定义关系，不是任务运行状态",
    "workflows.editor.emptyNodes": "这个工作流还没有节点",
    "workflows.editor.dragToConnect": "拖到目标节点创建 flow 边",
    "workflows.editor.humanNodeLabel": "人工环节",
    "workflows.editor.newNodeLabel": "新环节",
    "workflows.editor.unnamedNode": "未命名环节",
    "workflows.editor.humanGate": "人工闸门",
    "workflows.editor.noHumans": "还没有真人，请先在 Agent 页新建真人",
    "workflows.editor.noAgents": "还没有 Agent，请先在 Agent 页新建",
    "workflows.editor.edgeNeedTwo": "连线必须连接两个不同节点",
    "workflows.editor.endNoOut": "End 不能有出边",
    "workflows.editor.flowNoEnterStart": "flow 不能进入 Start",
    "workflows.editor.edgeExists": "这条连线已存在",
    "workflows.editor.newDraftMissing": "开新草稿后找不到版本",
    "workflows.editor.selectAgentFirst": "先在画布上选中一个 Agent 节点",
    "workflows.editor.humanViaInspector": "人工节点请在右侧检查器里选真人",
    "workflows.editor.currentL1": "当前任务 L1",
    "workflows.editor.fullscreen": "全屏",
    "workflows.editor.exitFullscreen": "退出全屏",
    "workflows.palette.title": "Agent 池",
    "workflows.palette.tag": "AGENT 池",
    "workflows.palette.hint": "先选中 Agent 节点，再点这里填入指派。",
    "workflows.palette.searchPlaceholder": "搜索 Agent",
    "workflows.inspector.title": "检查器",
    "workflows.inspector.nameLabel": "名称",
    "workflows.inspector.namePlaceholder": "这个模板做什么",
    "workflows.inspector.ownerLabel": "任务负责人",
    "workflows.inspector.assignedShared": "已指派（共享副本）",
    "workflows.inspector.validationTitle": "校验",
    "workflows.inspector.addNode": "添加节点",
    "workflows.inspector.addAgentNode": "+ Agent 节点",
    "workflows.inspector.addHumanNode": "+ 人工节点",
    "workflows.inspector.startEndFixed": "Start / End 固定各一个，不能添加或删除。",
    "workflows.inspector.startNode": "Start 节点",
    "workflows.inspector.endNode": "End 节点",
    "workflows.inspector.nodeProps": "节点属性",
    "workflows.inspector.edgeProps": "连线属性",
    "workflows.inspector.startDesc": "唯一入口；没有入边，不配 Agent。就绪后由任务负责人执行启动动作。",
    "workflows.inspector.endDesc": "唯一出口；没有出边，所有 flow 入边完成后置为就绪，由任务负责人执行收尾。",
    "workflows.inspector.typeLocked": "类型（创建后不可改）",
    "workflows.inspector.typeAgent": "Agent 执行",
    "workflows.inspector.typeHuman": "人工闸门",
    "workflows.inspector.outcomeField": "完成结果",
    "workflows.inspector.assignField": "指派",
    "workflows.inspector.assignSpecific": "具体 Agent",
    "workflows.inspector.pickAgent": "选择 Agent…",
    "workflows.inspector.noRole": "未设置角色",
    "workflows.inspector.promptField": "提示词（必填）",
    "workflows.inspector.modelPlaceholder": "搜索模型",
    "workflows.inspector.emptyModels": "未配置模型（沿用 Agent 的）",
    "workflows.inspector.skillsLabel": "Skill",
    "workflows.inspector.skillPlaceholder": "添加 Skill",
    "workflows.inspector.emptySkills": "未配置 Skills",
    "workflows.inspector.promptPlaceholder": "这个节点要完成什么",
    "workflows.inspector.assignHumanLabel": "指派真人",
    "workflows.inspector.humanPlaceholder": "选择真人…",
    "workflows.inspector.noteField": "说明（可选）",
    "workflows.inspector.notePlaceholder": "人工闸门要确认什么",
    "workflows.inspector.outEdges": "出边",
    "workflows.inspector.outEdgeItem": "{target} · {kind}",
    "workflows.inspector.noOutEdges": "还没有出边",
    "workflows.inspector.addOutEdge": "添加出边（拖拽的备用入口）",
    "workflows.inspector.targetPlaceholder": "目标节点…",
    "workflows.inspector.clearSelection": "取消选中",
    "workflows.inspector.deleteNode": "删除节点",
    "workflows.inspector.typeLabel": "类型",
    "workflows.inspector.kindFlow": "flow · 依赖下一步",
    "workflows.inspector.kindRework": "rework · 返工打回",
    "workflows.inspector.guardField": "打回条件（必填）",
    "workflows.inspector.guardPlaceholder": "例如：验收不通过",
    "workflows.inspector.maxIterField": "最大次数（≥1）",
    "workflows.inspector.reworkHint": "满足条件时打回终点节点；返工不参与 flow 环判定。",
    "workflows.inspector.labelField": "标签（可选）",
    "workflows.inspector.deleteEdge": "删除连线",
    "settings.sectionWorkflows": "共享工作流",
    "settings.sectionWorkflowsDesc": "全局共享；工作区只读引用，复制后才可编辑",
    "settings.instanceSection": "实例",
    "settings.pluginVersion": "插件版本",
    "settings.globalSchema": "全局 schema",
    "settings.instanceId": "实例 ID",
    "settings.globalLibrary": "全局库",
    "settings.globalSettingsTitle": "全局设置",
    "settings.workspacesTitle": "工作区",
    "settings.sessionCount": "{n} 个会话",
    "settings.workspaceHint": "工作区任务不在这里。进入具体对话后，在右侧 Sidebar 的 PiLine 面板打开当前工作区视图。",
    "gate.title": "PiLine 人工闸门",
    "gate.brief": "请选择通过、打回或终止；选择后写回 PiLine。",
    "gate.approve": "通过",
    "gate.rework": "打回",
    "gate.abort": "终止",
    "gate.dismiss": "暂不",
    "gate.decided": "已记录：{decision}",
    "gate.working": "执行中…",
    "gate.reworked": "已打回",
    "gate.done": "已执行",
    "gate.noReworkTarget": "本环节无返工目标，只能通过或终止",
    "gate.lostReply": "没有收到宿主回执，请刷新后重试",
    "empty.noData": "暂无数据",
    "empty.tree": "暂无运行中的 Agent",
    "empty.treeHint": "任务启动后 L1/L2 会挂在这里",
    "empty.tasksRunning": "没有进行中的任务",
    "empty.tasksRunningHint": "切换到「全部」查看其余任务。",
    "empty.tasksAll": "还没有任务",
    "empty.tasksAllHint": "在工作流页发布一个版本后新建任务。",
    "empty.workflows": "还没有工作流",
    "empty.workflowsOwn": "还没有工作区独有的工作流",
    "empty.workflowsSwHint": "先建一个全局模板，工作区复制后才可编辑。",
    "empty.workflowsWwHint": "定义节点、指派与返工规则；发布版本后即可建任务。",
    "empty.workflowsGlobal": "全局还没有工作流",
    "empty.workflowsGlobalHint": "在全局设置页创建工作流后，可复制到本工作区编辑。",
    "empty.workflowSearch": "没有匹配的工作流",
    "empty.workflowSearchHint": "换个关键词或清除筛选。",
    "empty.preview": "选择上方工作流查看预览",
    "empty.previewHint": "点卡片更新预览；再点「编辑」进入编辑器。",
    "empty.agentsOwn": "还没有独有 Agent",
    "empty.agentsOwnHint": "新建一个 Agent，或从全局 Agent 复制。",
    "empty.agentsShared": "还没有共享 Agent",
    "empty.agentsSharedHint": "共享 Agent 对所有工作区可见；工作区复制后才可改。",
    "empty.agentsGlobal": "全局还没有 Agent",
    "empty.agentsGlobalHint": "左侧 PiLine 的全局 Agent 页可以创建。",
    "empty.noMatchAgents": "没有匹配的 Agent",
    "empty.noMatchItems": "没有匹配项；输入后回车直接添加",
    "empty.models": "还没有模型",
    "empty.skills": "还没有 Skill",
    "empty.usedBy": "还未被任何节点使用",
    "empty.globalSettings": "还没有全局设置。",
    "empty.workspaces": "还没有工作区。",
    "toast.updated": "已更新",
    "toast.taskStarted": "任务已启动",
    "toast.taskStartedFallback": "Host 未提供 task.run，已用 task.start 启动",
    "toast.taskCreated": "任务已创建",
    "toast.taskUpdated": "任务已更新",
    "toast.updateUnsupported": "Host 尚未提供 task.update；标题/描述暂不能改",
    "toast.workflowCreated": "工作流已创建",
    "toast.workflowImported": "工作流已导入",
    "toast.workflowImportedShared": "共享工作流已导入",
    "toast.draftSaved": "草稿已保存",
    "toast.published": "已发布，任务可以钉住这个版本了",
    "toast.newDraftOpened": "已发布版本不可改；正在为你开新草稿",
    "toast.draftCreated": "已创建草稿 v{n}",
    "toast.copiedWorkspace": "已复制到本工作区",
    "toast.copiedEditable": "已复制到本工作区，可编辑",
    "toast.copiedWorkspacePanel": "已复制到工作区，可在对话的 PiLine 面板里编辑",
    "toast.agentCreated": "Agent 已创建",
    "toast.agentSaved": "Agent 已保存",
    "toast.agentDeleted": "Agent 已删除",
    "toast.loadErrorTasks": "PiLine 加载失败：{error}",
    "toast.loadErrorGlobal": "PiLine 全局状态加载失败：{error}",
    "error.notFound": "目标不存在，可能已被删除",
    "error.versionPublished": "已发布版本不可改；已为你开新草稿",
    "error.notPublished": "该工作流还没有已发布版本",
    "error.graphInvalid": "工作流定义不合法：{message}",
    "error.assignment": "指派不合法：{message}",
    "error.stateConflict": "当前状态不允许此操作",
    "error.actionUnsupported": "当前 Host 版本不支持该操作",
    "error.session": "会话绑定失败，请重试",
    "tasks.filterPending": "待我确认",
    "tasks.zen": "ZEN",
    "tasks.zenHint": "Zen 只显示阻塞与运行中的环节，便于聚焦待处理的工作",
    "tasks.zenEmpty": "没有阻塞或运行中的环节",
    "tasks.searchPlaceholder": "搜索任务标题、编号或工作流",
    "tasks.emptyFilter": "没有匹配的任务",
    "tasks.emptyFilterHint": "换个关键词或清除筛选。",
    "tasks.noticePending": "{n} 个待你确认",
    "tasks.noticePendingOne": "1 个待你确认",
    "tasks.noticeBlocked": "{n} 个任务被阻塞",
    "tasks.noticeBlockedOne": "1 个任务被阻塞",
    "tasks.groupCountOne": "1 个任务",
    "tasks.aggPending": "{n} 待确认",
    "tasks.aggBlocked": "{n} 阻塞",
    "tasks.aggRunning": "{n} 进行中",
    "tasks.aggTodo": "{n} 未开始",
    "tasks.colCurrent": "当前环节",
    "tasks.colProgress": "进度",
    "tasks.colUpdated": "更新",
    "tasks.actionStart": "开始",
    "tasks.actionComplete": "完成当前环节",
    "tasks.titleRequired": "任务标题（必填）",
    "tasks.newTaskBlocked": "还没有可用的已发布工作流：到全局面板把模板复制到工作区，或新建并发布一条工作流。",
    "tasks.goWorkflows": "去工作流页",
    "tasks.clearFilter": "清除筛选",
    "workflows.previewTitle": "预览",
    "workflows.archive": "归档",
    "workflows.archiveHint": "归档（软删除）该工作流",
    "workflows.archiveConfirm": "确认归档？",
    "workflows.archiveBlocked": "被 {n} 个 Task 引用；只能归档（软删除），不能彻底删除",
    "toast.workflowArchived": "工作流已归档",
    "validation.collab.rule": "人机节点必须指派一个 Agent",
    "validation.collab.fail": "人机节点 {node} 缺少 Agent 指派",
    "workflows.kind.agent": "机器",
    "workflows.kind.human": "人类",
    "workflows.kind.collab": "人机",
    "workflows.kindLegend": "节点类型",
    "tasks.colButton": "显示",
    "tasks.colDialogTitle": "显示列",
    "tasks.colDragHint": "拖动手柄排序",
    "tasks.colGripAria": "拖动 {name} 列（方向键排序）",
    "tasks.colRequired": "必显列，不可隐藏",
    "tasks.colSaveFailed": "保存列设置失败，已恢复原顺序",
    "tasks.colId": "编号",
    "tasks.colName": "任务名",
    "tasks.colPriority": "优先级",
    "tasks.colModule": "模块",
    "tasks.nodeNoSession": "该节点尚无执行会话",
    "tasks.openNodeSession": "打开 {name} 的会话",
    "tasks.copyIdTitle": "点击复制编号；双击插入当前会话输入框",
    "tasks.copyIdAria": "复制任务编号 {id}",
    "tasks.collapseToTasks": "折叠到任务（保留流水线与任务行）",
    "toast.taskIdCopied": "已复制编号 {id}",
    "toast.taskIdCopyFailed": "复制失败，请手动选择编号",
    "toast.taskIdInserted": "已把 {id} 插入输入框",
    "tasks.insertNoSession": "先打开一个会话，再双击编号插入",
    "toast.taskIdInsertFailed": "无法写入输入框（输入框当前不可编辑）",
    "tasks.detail.moduleLabel": "模块",
    "tasks.detail.createdAtLabel": "创建",
    "tasks.detail.workspaceLabel": "工作空间",
    "toast.taskPathCopied": "已复制路径",
    "toast.taskPathCopyFailed": "复制路径失败",
    "tasks.detail.filesEmpty": "这个任务还没有文件",
    "tasks.detail.filesTruncated": "内容较多，仅显示前 500 项",
    "tasks.detail.filesLoading": "正在读取…",
    "tasks.detail.filesRefresh": "刷新",
    "tasks.detail.dirCount": "{n} 项",
    "tasks.detail.dirCountOne": "1 项",
    "workflows.editor.autoLayoutHint": "保存时会按流程自动排版，手动拖动的位置不会保留。",
    "common.more": "更多",
    "tasks.detail.tabBasic": "基本信息",
    "tasks.detail.tabWorkspace": "工作空间",
    "tasks.detail.tabFlow": "节点流程",
    "tasks.detail.tabsLabel": "详情页签",
    "tasks.detail.descEmpty": "暂无任务描述",
    "tasks.detail.descMore": "展开全文",
    "tasks.detail.descLess": "收起",
    "tasks.detail.logsMore": "查看更多",
    "tasks.detail.logsLess": "收起",
    "tasks.detail.resizeHint": "拖动调整宽度",
    "tasks.detail.groupBasic": "基础属性",
    "tasks.detail.copyRelPath": "复制相对路径",
    "tasks.detail.copyAbsPath": "复制绝对路径",
    "tasks.detail.addToInput": "加入输入框",
    "tasks.detail.sortName": "名称",
    "tasks.detail.sortByName": "按名称排序",
    "tasks.detail.sortByTime": "按修改时间排序",
    "tasks.detail.dynMore": "查看更多",
    "toast.pathAddedToInput": "已加入输入框",
    "toast.pathAddFailed": "无法加入输入框",
    "toast.pathNoSession": "先打开一个会话再试",
    "tasks.detail.groupNote": "任务笔记",
    "tasks.note.empty": "还没有笔记，可记录目标、验收条件或 Spec。",
    "tasks.note.add": "新增字段",
    "tasks.note.hint": "键名 1–64 位，仅字母/数字/._-",
    "tasks.note.keyInvalid": "键名不合法：长度 1–64，仅字母、数字、点、下划线、连字符。",
    "tasks.note.keyPlaceholder": "键名（如 goal / spec）",
    "tasks.note.valuePlaceholder": "内容（支持多行）",
    "tasks.file.openDsh": "在 DSH 中打开",
    "tasks.file.openFinder": "在访达中显示",
    "tasks.file.openFailed": "打开失败",
    "tasks.file.sizeCol": "大小",
    "tasks.file.timeCol": "修改时间",
    "events.nodeReady": "环节就绪",
    "events.nodeComplete": "环节完成",
    "events.nodeBlock": "环节阻塞",
    "events.nodeBlocked": "环节已阻塞",
    "events.nodeClaim": "环节认领",
    "events.nodeProgress": "环节进展",
    "events.nodeReject": "环节驳回",
    "events.nodeRework": "环节返工",
    "events.taskCreate": "任务创建",
    "events.taskStart": "任务开始",
    "events.taskComplete": "任务完成",
    "events.taskTerminate": "任务终止",
    "events.taskTerminated": "任务已终止",
    "events.taskUpdate": "任务更新",
    "events.taskPause": "任务暂停",
    "events.taskResume": "任务恢复",
    "events.taskResumed": "任务已恢复",
    "events.taskRework": "任务返工",
    "events.taskArchive": "任务归档",
    "tasks.detail.groupExt": "扩展字段",
    "tasks.detail.extEmpty": "没有扩展字段",
    "tasks.detail.sortTime": "时间",
    "tasks.detail.copyPath": "复制路径",
    "toast.updateFailed": "更新失败，请重试",
    "tasks.zenShowAll": "显示全部任务",
    "tasks.zenExit": "退出 Zen",
    "common.none": "无",
    "tasks.currentNode": "当前环节",
    "plural.nodeOne": "1 个节点",
    "plural.node": "{n} 个节点",
    "plural.reworkEdgeOne": "1 条返工边",
    "plural.reworkEdge": "{n} 条返工边",
    "plural.usedByOne": "被 1 个节点使用",
    "plural.usedBy": "被 {n} 个节点使用",
    "workflows.scopeOwn": "独有",
    "workflows.scopeGlobal": "全局",
    "workflows.statusDraft": "草稿",
    "workflows.statusPublished": "已发布",
    "workflows.readyToPublish": "可发布",
    "time.just_now": "刚刚",
    "time.minutes_ago": "{n} 分钟前",
    "time.hours_ago": "{n} 小时前",
    "time.yesterday_at": "昨天 {clock}",
    "time.days_ago": "{n} 天前",
    "time.absolute": "{t}",
    "time.minutes_ago_one": "1 分钟前",
    "time.hours_ago_one": "1 小时前",
    "time.days_ago_one": "1 天前",
    "tasks.zenHintTitle": "只显示需要处理的节点",
    "plural.taskOne": "1 个任务",
    "plural.task": "{n} 个任务",
    "plural.skillOne": "1 个 Skill",
    "plural.skill": "{n} 个 Skills",
    "workflows.preview.startRow": "开始节点",
    "workflows.preview.endRow": "结束节点",
    "tasks.emptyValue": "-",
    "tasks.startInstruction": "启动 PiLine 任务 {label}（taskId={id}）：请调用 piline_run 并把 taskId 传给 {id}，由你派生 L1 执行。",
    "toast.taskStartFilled": "启动指令已填入输入框，回车即启动",
    "workflows.inspector.startPromptPlaceholder": "开始时要做什么？例如：建 work/ 与 spec/ 目录，把目标写进 Task Note 的 goal",
    "workflows.inspector.endPromptPlaceholder": "收尾时要做什么？例如：把结论写进 Task Note 的 outcome，清理临时文件",
    "workflows.inspector.markerRunsByL1": "这个节点由任务负责人（L1）执行：就绪后会派给它，它完成后流程才继续。Skill 与模型和普通节点一致。",
    "ws.toastCopied": "已复制到剪贴板",
    "ws.previewAgentPlaceholder": "选择 Agent…",
    "ws.columnsTitle": "任务表列配置",
    "ws.defaultOwnerTitle": "默认任务负责人",
    "ws.defaultOwnerHint": "新建工作流草稿且未显式指定默认负责人时使用此设置；已有工作流与任务不受影响。",
    "ws.defaultOwnerUnset": "不设置",
    "ws.defaultOwnerAgentPlaceholder": "选择 Agent…",
    "ws.taskDirsTitle": "任务目录",
    "ws.taskDirsRootLabel": "目录根",
    "ws.taskDirsNaming": "命名规则：<YYMMDD>-T<三位编号>，日期取任务创建日（北京时间）。",
    "ws.taskDirsEmpty": "暂无未归档任务",
    "ws.taskDirsMissing": "目录不存在",
    "ws.taskDirsOpen": "在侧栏打开",
    "ws.taskDirsCopyFailed": "复制失败",
    "ws.taskDirsLoadFailed": "任务目录读取失败",
    "ws.configTitle": "配置文件",
    "ws.configDesc": "工作区的 Agent 与工作流定义随项目保存在 config/ 目录（一物一文件），保存时自动写入，可随仓库进 Git；导入默认只新增、不覆盖已有定义。",
    "ws.configDirLabel": "配置目录",
    "ws.configAgentFiles": "Agent 文件",
    "ws.configWorkflowFiles": "工作流文件",
    "ws.configLastExport": "上次导出",
    "ws.configLastImport": "上次导入",
    "ws.configNever": "尚未",
    "ws.configExportBtn": "导出到文件",
    "ws.configImportBtn": "从文件导入",
    "ws.configImportConfirmBtn": "确认导入",
    "ws.configImportConfirm": "将从 config/ 目录导入；默认只新增、不覆盖已有定义。确认继续？",
    "ws.configExportError": "上次导出失败",
    "toast.configExported": "已导出到配置文件",
    "toast.configImported": "已从配置文件导入",
    "ws.appearanceTitle": "外观",
    "ws.appearanceThemeLabel": "主题",
    "ws.appearanceLangLabel": "语言",
    "ws.projectPromptDesc": "保存后作为本项目 PiLine 派生 Agent 的系统提示词层；清空并保存即清除。",
    "ws.infoDesc": "只读概览：路径、数据版本与对象计数。",
    "ws.columnsDesc": "改动即时生效，与任务表列配置浮层共用同一份真值。",
    "ws.taskDirsDesc": "最近 10 个未归档任务的本地目录一览；点击路径可在侧栏打开。",
    "ws.appearanceDesc": "浏览器本地设置，改动即时生效。",
    "ws.taskDirsStatusUnknown": "未知状态",
    "ws.sectionNavAria": "设置页区块导航",
    "ws.nav.prompt": "项目提示词",
    "ws.nav.preferences": "默认与表格",
    "ws.nav.appearance": "外观与语言",
    "ws.nav.overview": "工作区概览",
    "ws.preferencesTitle": "默认与表格",
    "ws.preferencesDesc": "设置新建工作流的默认任务负责人，以及任务表的列显隐与排列顺序。",
    "ws.overviewTitle": "工作区概览",
    "ws.overviewDesc": "只读展示当前工作区的统计计数、数据存储路径与最近任务目录。",
    "ws.statTasks": "未归档任务",
    "ws.statWorkflows": "未归档工作流",
    "ws.statAgents": "Agent",
    "ws.statHumans": "真人",
    "ws.envPathsTitle": "环境与路径",
    "ws.colRequiredTag": "必显",
    "dp.gateTitle": "等你裁决",
    "dp.askTitle": "回答提问",
    "dp.close": "关闭",
    "dp.gone": "这条待办已经处理或不存在了。",
    "dp.verdict": "验收结论",
    "dp.check": "请你核对",
    "dp.report": "验收报告",
    "dp.requirements": "需求文档",
    "dp.spec": "验收契约",
    "dp.branch": "工作分支",
    "dp.yourDecision": "你的裁决",
    "dp.approveDesc": "通过，进入下一环节。",
    "dp.reworkDesc": "带上你的意见退回该环节（最多 {max} 次）。",
    "dp.noTarget": "本环节没有返工目的地。",
    "dp.pickTarget": "退回到哪个环节：",
    "dp.reworkCount": "（已打回 {n} / {max} 次）",
    "dp.abortDesc": "通知全部 Agent 收尾，不可恢复。",
    "dp.reworkComment": "打回意见（必填）",
    "dp.reworkPlaceholder": "说说哪里不对、期望改成什么",
    "dp.commentNeed": "请填写打回意见。",
    "dp.decided": "已记录",
    "dp.later": "稍后",
    "dp.working": "提交中…",
    "dp.submitDecision": "提交裁决",
    "dp.submitRework": "确认打回",
    "dp.history": "决策记录",
    "dp.askedBy": "{name} 提问",
    "dp.pick": "选择答案",
    "dp.freeText": "补充说明（可选）",
    "dp.answerNeed": "请选择或输入答案。",
    "dp.submitAnswer": "提交回答",
    "guide.waiting": "{node} 在等你裁决",
    "guide.go": "去裁决",
    "agents.tree.lastActive": "最后活跃：{t}",
    "agents.tree.tier": "第 {t} 层",
    "agents.tree.st.running": "进行中",
    "agents.tree.st.idle": "空闲",
    "agents.tree.st.completed": "已完成",
    "agents.tree.st.blocked": "等待中",
    "agents.tree.st.terminated": "已终止",
    "agents.tree.st.unbound": "未绑定",
    "agents.tree.noActivity": "暂无活跃记录",
    "agents.tree.popLastActive": "最后活跃",
    "agents.tree.f.status": "状态",
    "agents.tree.f.all": "全部",
    "agents.tree.f.task": "全部任务",
    "agents.tree.f.empty": "当前筛选下没有 Agent",
    "agents.tree.f.emptyHint": "换一个状态或任务试试",
    "agents.tree.expandAll": "展开全部",
    "agents.tree.collapseAll": "收起全部",
    "agents.tree.popRole": "角色",
    "agents.tree.popInstance": "实例号",
    "agents.tree.popTask": "任务",
    "agents.tree.popNode": "环节",
    "agents.tree.st.planned": "未开始",
    "agents.tree.noAgents": "本工作区还没有派生的 Agent；启动任务后 L1/L2 会挂在这里",
    "skills.configTitle": "配置 Skill",
    "skills.refTitle": "引用底座 Skill",
    "skills.refHint": "系统 Skill 目录里的 Skill，勾选即引用。",
    "skills.ownTitle": "本主人的 Skill",
    "skills.ownHintGlobal": "Skill 内容随模板保存；复制到工作区后随工作区保存。",
    "skills.ownHintWorkspace": "Skill 内容保存在本工作区，供这里的 Agent 与节点使用。",
    "skills.tagRef": "引用",
    "skills.tagOwn": "自己的",
    "skills.emptyRef": "系统里还没有可引用的 Skill",
    "skills.emptyOwn": "还没有自己的 Skill",
    "skills.upload": "上传 Skill",
    "skills.uploadAria": "选择一个 Skill 目录（需含 SKILL.md）",
    "skills.editingNew": "上传 Skill",
    "skills.editingExisting": "编辑 Skill",
    "skills.nameLabel": "Skill 名",
    "skills.descLabel": "简介",
    "skills.fileAdd": "新增文件",
    "skills.fileAddPlaceholder": "相对路径，如 references/x.md",
    "skills.fileRemove": "删除文件",
    "skills.fileExists": "这个文件已经存在",
    "skills.save": "保存 Skill",
    "skills.back": "返回列表",
    "skills.confirmDelete": "确认删除",
    "skills.ownNames": "自己的：{names}",
    "skills.unavailable": "当前页面不能修改 Skill，请在工作区里操作。",
    "agents.skillField": "Skill",
    "nav.tabSkills": "Skills",
    "skills.wsRootHint": "没有找到含 .git 的项目根，以下路径按当前工作区解析：{path}",
    "skills.workspaceUnavailable": "当前没有绑定的工作区会话，只显示全局引用。",
    "skills.loadError": "Skill 统计读取失败：{error}",
    "skills.count": "{n} 项",
    "skills.refsCount": "{n} 处引用",
    "skills.scopeGlobal": "全局",
    "skills.scopeWorkspace": "工作区",
    "skills.refNode": "{graph} · {node}",
    "skills.statusMissing": "目录不在",
    "skills.missingPath": "目录不在：{path}",
    "skills.emptySystem": "系统 Skill 目录里还没有 Skill",
    "skills.emptyWorkspace": "本工作区还没有归属 Skill",
    "skills.sortLabel": "排序",
    "skills.typeAll": "全部",
    "skills.typeAgent": "Pi Agent Skills",
    "skills.typeNode": "Pi 节点 Skills",
    "skills.sortName": "按名字",
    "skills.sortRefs": "按引用数",
    "skills.emptySearch": "没有匹配「{q}」的 Skill",
    "skills.emptyFiltered": "没有符合当前筛选条件的 Skill",
    "skills.searchPlaceholder": "搜索 Skill",
    "workflows.templateGroup": "模板",
    "workflows.templateTag": "模板",
    "workflows.templateNote": "全局定义都是模板：不能直接建任务或指派，先复制到工作区再使用。",
    "workflows.templateNeedWorkspace": "先在一个项目工作区里打开 PiLine，再复制模板。",
    "instantiate.titleWorkflow": "已复制工作流模板到工作区",
    "instantiate.titleAgent": "已复制 Agent 模板到工作区",
    "instantiate.workflowCreated": "新工作流",
    "instantiate.agentCreated": "新建 Agent",
    "instantiate.agentReused": "复用已有 Agent",
    "instantiate.skills": "写入 Skill",
    "instantiate.skipped": "跳过（同名已存在）",
    "instantiate.warnings": "警告",
    "instantiate.open": "打开工作区",
    "toast.instantiateDone": "已复制到工作区：工作流 1 · Agent {agents} · Skill {skills}（跳过 {skipped}）",
    "skills.disown": "取消归属",
    "skills.confirmDeleteOwn": "确认删除（同时从本主人移除）",
    "skills.workspaceRefsFallback": "工作区引用暂不可用，仅显示全局引用。",
    "skills.typeSystem": "系统 Skills",
    "skills.typeWorkspace": "工作区 Skills",
    "skills.sourceFilterLabel": "按来源筛选",
    "skills.shadowedTag": "同名覆盖",
    "skills.shadowedByWorkspace": "被同名的工作区 Skill 覆盖",
    "skills.shadowedBySystem": "覆盖同名的系统 Skill",
    "skills.previewEmpty": "选择一个 Skill 查看预览",
    "skills.previewError": "预览读取失败",
    "skills.previewTitle": "预览",
    "skills.filesTitle": "文件",
    "skills.binariesNote": "二进制文件只按文件名列出：{names}",
    "skills.refsTitle": "引用",
    "skills.pageTitle": "Skills",
    "skills.fromTitle": "来自",
    "skills.fromSystemPath": "系统目录 {path}",
    "skills.fromProjectPath": "项目目录 {path}",
    "skills.fromSystem": "来自 系统 Skill 目录",
    "skills.fromProject": "来自 项目 .agents/skills",
    "skills.fromOwner": "来自 {who}",
    "skills.fromMore": "来自 {who} 等 {n} 处",
    "skills.refsOnlyNone": "没有其它引用",
    "skills.noneValue": "无"
  },
  "en": {
    "prompt.diffSummary": "+{added} / -{removed} lines",
    "prompt.original": "Original (as opened)",
    "prompt.editing": "Editing",
    "prompt.apply": "Apply",
    "prompt.chars": "{used} characters",
    "nav.globalBadge": "Global",
    "nav.tabTasks": "Tasks",
    "nav.tabWorkflows": "Workflows",
    "nav.tabAgents": "Agents",
    "nav.tabSettings": "Settings",
    "ws.projectPromptTitle": "Project Prompt",
    "ws.projectPromptEmptyHint": "The AGENTS.md in the project directory is still injected by DSH itself; once configured, the project prompt is injected as part of the system prompt into PiLine-derived L1/L2 of this project.",
    "ws.projectPromptChars": "{used} / {max} characters",
    "ws.toastSaved": "Project prompt saved",
    "ws.infoTitle": "Workspace Info",
    "ws.infoWorkspacePath": "Workspace Path",
    "ws.infoDbPath": "Database File",
    "ws.infoSchemaVersion": "Data Version",
    "ws.infoTaskCount": "Tasks (not archived)",
    "ws.infoGraphCount": "Workflows (not archived)",
    "ws.infoAgentCount": "Agents",
    "ws.infoHumanCount": "Humans",
    "ws.previewTitle": "Prompt Preview",
    "ws.previewAgentLabel": "Agent",
    "ws.previewNodeLabel": "Node prompt source",
    "ws.previewNodeNone": "None (L1 startup only)",
    "ws.previewGenerate": "Generate preview",
    "ws.previewCopy": "Copy",
    "ws.previewNote": "A preview assembled in the same order as runtime (project prompt → agent prompt → node prompt); the task mission and working protocol are also injected at runtime.",
    "ws.previewEmpty": "Pick an agent, then generate the preview.",
    "ws.previewFailed": "Preview failed",
    "nav.backSession": "Back to session",
    "nav.backTasks": "Tasks",
    "nav.backWorkflows": "Workflows",
    "nav.backAgents": "Back to Agent",
    "nav.pageTasks": "DSH · Tasks & workflows",
    "nav.pageGlobal": "DSH · Global",
    "nav.viewPiLine": "PiLine view",
    "nav.viewGlobal": "PiLine global view",
    "nav.workspaceGuide": "PiLine workspace",
    "nav.workspaceGuideDesc": "Tasks / Workflows / Agents",
    "nav.slotGlobal": "Global config",
    "nav.slotWorkspace": "Workspace sidebar",
    "common.cancel": "Cancel",
    "common.confirm": "OK",
    "common.confirmAction": "Confirm",
    "common.save": "Save",
    "common.saveLeave": "Save and leave",
    "common.delete": "Delete",
    "common.close": "Close",
    "common.retry": "Retry",
    "common.refresh": "Refresh",
    "common.viewLatest": "View latest",
    "common.dataMoved": "Data updated elsewhere",
    "common.dataMovedGuard": "Data updated elsewhere (your edits are unaffected)",
    "common.all": "All",
    "common.expandAll": "Expand all",
    "common.collapseAll": "Collapse all",
    "common.expand": "Expand",
    "common.collapse": "Collapse",
    "common.collapseShort": "« Collapse",
    "common.edit": "Edit",
    "common.detail": "Details",
    "common.start": "Start",
    "common.create": "Create",
    "common.add": "Add",
    "common.import": "Import",
    "common.export": "Export",
    "common.new": "New",
    "common.search": "Search",
    "common.unset": "Not set",
    "common.unassigned": "Unassigned",
    "common.unnamed": "Unnamed",
    "common.loading": "Loading",
    "common.loadingWorkflow": "Loading workflow",
    "common.shuffle": "Shuffle",
    "common.updatedAge": "Updated {age}",
    "common.sharedSuffix": " · shared",
    "common.closeCanvas": "Collapse canvas",
    "common.publish": "Publish",
    "lang.switchAria": "Switch UI language",
    "lang.button": "中文 / EN",
    "theme.label": "Theme",
    "theme.auto": "Auto",
    "theme.light": "Light",
    "theme.dark": "Dark",
    "theme.ariaCycle": "Theme: {mode}, click to switch",
    "live.badge.live": "Live · synced {age}",
    "live.badge.reconnect": "Reconnecting · synced {age}",
    "live.badge.offline": "Offline · synced {age}",
    "live.plain.live": "Live",
    "live.plain.offline": "Offline",
    "live.tooltip.live": "Connected: every write syncs automatically. The time is the last sync; click to refresh now.",
    "live.tooltip.reconnect": "Connection lost: reconnecting; missed data is backfilled automatically.",
    "live.tooltip.offline": "Disconnected: automatic sync paused; click to try refreshing.",
    "time.now": "just now",
    "time.secondsAgo": "{n}s ago",
    "time.minutesAgo": "{n}m ago",
    "time.hoursAgo": "{n}h ago",
    "time.yesterday": "Yesterday {t}",
    "time.twoDaysAgo": "{t} · 2 days ago",
    "time.threeDaysAgo": "{t} · 3 days ago",
    "time.weekFormat": "{d}",
    "time.weekday.0": "Sun",
    "time.weekday.1": "Mon",
    "time.weekday.2": "Tue",
    "time.weekday.3": "Wed",
    "time.weekday.4": "Thu",
    "time.weekday.5": "Fri",
    "time.weekday.6": "Sat",
    "canvas.human": "Human",
    "canvas.startLabel": "Start",
    "canvas.endLabel": "Done",
    "canvas.unassigned": "Unset",
    "canvas.l1Owner": "L1 owner",
    "canvas.l1Badge": "L1 owner",
    "canvas.noAgent": "No agent",
    "canvas.noPrompt": "No prompt",
    "canvas.reworkTag": "Rework ≤{n}",
    "canvas.edgeFrom": "From",
    "canvas.edgeTo": "To",
    "canvas.instanceTitle": "Task instance canvas",
    "canvas.defTitle": "Workflow definition canvas",
    "canvas.instanceHint": "Click a node to see its status; rework edges are dashed amber.",
    "canvas.instanceSnapshot": "Instance snapshot · independent of template changes",
    "canvas.flowLegend": "flow · dependency",
    "canvas.reworkLegend": "rework · rework",
    "canvas.nodeStatus.todo": "Not started",
    "canvas.nodeStatus.running": "Running",
    "canvas.nodeStatus.blocked": "Blocked",
    "canvas.nodeStatus.done": "Done",
    "canvas.nodeStatus.terminated": "Terminated",
    "canvas.filterUnlinked": "Unlinked tasks",
    "canvas.filterThisTask": "This task only",
    "canvas.filterActive": "Active only",
    "pri.p0": "P0 Urgent",
    "pri.p1": "P1 High",
    "pri.p2": "P2 Medium",
    "pri.p3": "P3 Low",
    "pri.p4": "P4 Later",
    "pri.rowLabel": "Priority {pri}",
    "guard.error": "PiLine “{label}” failed to render: {error}",
    "tasks.newTask": "New task",
    "tasks.noWorkflowHint": "Publish a workflow version first, then create tasks",
    "tasks.workflowField": "Workflow (published version)",
    "tasks.titleField": "Task title",
    "tasks.titlePlaceholder": "e.g. Verify the login page",
    "tasks.priorityField": "Priority",
    "tasks.cycleField": "Cycle / version card",
    "tasks.cyclePlaceholder": "e.g. v0.4",
    "tasks.descField": "Description (required)",
    "tasks.descPlaceholder": "What should this task solve",
    "tasks.notSet": "Not set",
    "tasks.descLabel": "Description",
    "tasks.editTitle": "Edit task {id}",
    "tasks.moreTools": "More tools",
    "tasks.openWorkflowView": "Workflow view (full-page instance canvas)",
    "tasks.openWorkflowAria": "Open workflow view of {id}",
    "tasks.editTask": "Edit task",
    "tasks.viewDetail": "Details",
    "tasks.startTask": "Start task",
    "tasks.groupCount": "{n} tasks",
    "tasks.expandGroup": "Expand {name}",
    "tasks.collapseGroup": "Collapse {name}",
    "tasks.headTask": "Task",
    "tasks.headOwner": "Owner",
    "tasks.headUpdated": "Updated",
    "tasks.headStatus": "Status",
    "tasks.rowExpandAria": "Expand {id}",
    "tasks.rowCollapseAria": "Collapse {id}",
    "tasks.rowDetailAria": "View task details",
    "tasks.progress": "{done}/{total} nodes",
    "tasks.detail.title": "Task {id}",
    "tasks.detail.noWorkflow": "No workflow",
    "tasks.detail.noNodes": "No business nodes",
    "tasks.detail.dynamicLabel": "Dynamics",
    "tasks.detail.openSession": "Open session",
    "tasks.detail.humanConfirm": "Confirm {name}",
    "tasks.detail.abortHint": "Click again to confirm abort",
    "tasks.detail.abortDanger": "Abort task (dangerous)",
    "tasks.detail.abortTitle": "Abort this task?",
    "tasks.detail.terminateUnsupported": "Termination is not supported by this host",
    "tasks.detail.abort": "Abort task",
    "tasks.detail.cycleLabel": "Cycle",
    "tasks.detail.fresh": "Data updated",
    "tasks.detail.eventDerived": "Derived from node status",
    "tasks.detail.actorHuman": "By user action",
    "tasks.detail.noEvents": "No events yet",
    "inbox.title": "Decisions",
    "inbox.humanNode": "Awaiting human decision",
    "inbox.expired": "Timed out",
    "inbox.askBy": "Asked by {name}",
    "inbox.textPlaceholder": "Or type a text answer",
    "inbox.submit": "Submit answer",
    "inbox.answered": "Answered",
    "tasks.detail.terminateAgents": "This task has {n} running agents; they will be notified to wrap up",
    "tasks.detail.noticeLabel": "Notice",
    "consult.askLine": "{from} asked {to}: {q}",
    "consult.pending": "(awaiting reply)",
    "consult.replied": "(replied)",
    "consult.unroutable": "(needs a new instance)",
    "consult.replyPrefix": "Reply: ",
    "tasks.detail.summaryDone": "All {done}/{total} nodes done",
    "tasks.detail.summaryTerminated": "Task terminated ({done}/{total} nodes done)",
    "tasks.detail.summaryNode": "{status}: {name}",
    "tasks.detail.badgeAgent": "Agent",
    "agents.tree.title": "Agent run tree",
    "agents.tree.mainSession": "Main session",
    "agents.tree.unbound": "Unbound",
    "agents.tree.collapse": "Collapse",
    "agents.tree.expand": "Expand",
    "agents.tree.resize": "Drag to resize agent tree",
    "agents.openChat": "Open {name}",
    "agents.kindHuman": "Human",
    "agents.noRole": "No role set",
    "agents.noModel": "No model configured",
    "agents.skillCount": "{n} skills",
    "agents.usageCount": "used by {n} nodes",
    "agents.addToken": "Add “{v}”",
    "agents.maxModels": "Up to 12 models",
    "agents.nameEmpty": "Agent name is required",
    "agents.newHuman": "New human",
    "agents.newAgent": "New agent",
    "agents.newShared": "New shared agent",
    "agents.unsavedBadge": "Unsaved changes",
    "agents.nameField": "Name",
    "agents.namePlaceholder": "e.g. Acceptance owner",
    "agents.roleField": "Role",
    "agents.rolePlaceholder": "e.g. QA / Dev",
    "agents.modelField": "Model",
    "agents.modelDefault": "Default",
    "agents.removeModel": "Remove {m}",
    "agents.modelSearchLabel": "Search or add model",
    "agents.modelPlaceholder": "Search provider / model, Enter to add",
    "agents.removeSkill": "Remove {s}",
    "agents.skillSearchLabel": "Search or add skill",
    "agents.skillPlaceholder": "Search skill, Enter to add",
    "agents.promptField": "Base prompt",
    "agents.promptPlaceholder": "This agent's role and boundaries",
    "agents.usedByTitle": "Used by these nodes",
    "agents.usedByHint": "Workflow nodes that reference this agent",
    "agents.semanticsTitle": "Run semantics",
    "agents.humanSemantics": "A human node is a manual gate: the flow pauses here until it is confirmed.",
    "agents.agentSemantics": "This is a role profile, not a standing session. Any agent can act as L1 or L2; the same agent may be referenced by multiple nodes.",
    "agents.deleteBlocked": "Used by {n} nodes; cannot delete",
    "agents.softDeleteHint": "Soft-delete this agent",
    "agents.deleteConfirm": "Delete?",
    "agents.count": "{n} items",
    "agents.humanGateBadge": "Human · gate",
    "validation.requiredField": "{field} is required",
    "validation.startEnd.rule": "Exactly one Start and one End",
    "validation.startEnd.fail": "Must have exactly one Start and one End",
    "validation.seEdges.rule": "Start has no incoming edges; End has no outgoing edges",
    "validation.seEdges.fail": "Start cannot have incoming edges; End cannot have outgoing edges",
    "validation.reach.rule": "Every node is reachable from Start (via flow or rework edges) and can reach End",
    "validation.reach.failUnreachable": "Node {node} is unreachable from Start",
    "validation.reach.failNoExit": "Node {node} cannot reach End",
    "validation.reach.failMissing": "Start or End is missing; connectivity cannot be checked",
    "validation.acyclic.rule": "The flow graph has no cycles",
    "validation.acyclic.fail": "flow edges form a cycle",
    "validation.nodeKind.rule": "Normal nodes are AI, Human or Co-work",
    "validation.nodeKind.fail": "Node {node} has an invalid type",
    "validation.assign.rule": "Agent nodes have an assignee and a prompt",
    "validation.assign.fail": "Agent node {node} is missing an assignee or a prompt",
    "validation.humanAssign.rule": "Human nodes are assigned to a real person",
    "validation.humanAssign.fail": "Human node {node} needs a real person",
    "validation.defaultL1.rule": "The default L1 is an Agent",
    "validation.defaultL1.fail": "The default L1 must be an Agent",
    "validation.rework.rule": "Rework edges have a guard, a max count, and target normal nodes",
    "validation.rework.fail": "Rework edges need a guard, max count ≥ 1, and a normal-node target",
    "validation.nodup.rule": "No duplicate edges or self-loops",
    "validation.nodup.fail": "Duplicate edges, self-loops, or broken endpoints found",
    "workflows.srcGlobal": "Global",
    "workflows.srcOwn": "Own",
    "workflows.groupOwn": "Workspace-only",
    "workflows.newShared": "New shared workflow",
    "workflows.new": "New workflow",
    "workflows.nameField": "Workflow name",
    "workflows.namePlaceholder": "e.g. Sprint pipeline",
    "workflows.descField": "Description (optional)",
    "workflows.taskCountSwTitle": "Task usage is not counted across workspaces",
    "workflows.taskCountWwTitle": "Tasks in this workspace referencing the template",
    "workflows.nodeCount": "{n} nodes",
    "workflows.reworkCount": "{n} rework edges",
    "workflows.noTaskCount": "not counted across workspaces",
    "workflows.taskCount": "{n} tasks",
    "workflows.defaultL1Line": "Default L1 {name}",
    "workflows.readonlyBanner": "This global definition is read-only; copy it into a workspace to edit.",
    "workflows.publishable": "✓ Ready to publish",
    "workflows.fixCount": "{n} issues to fix: {first}",
    "workflows.fixInEditor": "Fix in editor",
    "workflows.searchPlaceholder": "Search workflows",
    "workflows.filterAria": "Filter by status",
    "workflows.filterPublished": "Published",
    "workflows.filterDraft": "Draft",
    "workflows.libraryTitle": "Workflow library",
    "workflows.libraryHint": "Search and filters affect the list only; the preview resets if the selection is filtered out.",
    "workflows.badgePublished": "Published v{n}",
    "workflows.badgeDraft": "Draft",
    "workflows.badgeDraftBased": "Draft · based on v{n}",
    "workflows.copyToWorkspace": "Copy to workspace",
    "workflows.editNewDraft": "Edit (new draft)",
    "workflows.clearSearch": "Clear search",
    "workflows.globalReadonlyHint": "Global templates are read-only; copy one into a workspace to edit.",
    "workflows.globalReadonlyAction": "Global template is read-only; copy it to this workspace first",
    "workflows.importing": "Importing…",
    "workflows.editor.back": "Workflows",
    "workflows.editor.title": "Edit {name}",
    "workflows.editor.unsaved": "Unsaved",
    "workflows.editor.undo": "Undo",
    "workflows.editor.redo": "Redo",
    "workflows.editor.saveDraft": "Save draft",
    "workflows.editor.publishAria": "Publish current draft",
    "workflows.editor.publishBlockedAria": "Cannot publish yet: {reason}",
    "workflows.editor.publishBlockedToast": "Fix before publishing: {first}",
    "workflows.editor.exitConfirm": "Unsaved changes — what should happen before leaving?",
    "workflows.editor.saveExit": "Save and exit",
    "workflows.editor.discard": "Discard",
    "workflows.editor.autoLayout": "Auto layout",
    "workflows.editor.autoLayoutAria": "Re-stack by flow topology (overrides manual positions)",
    "workflows.editor.editHint": "Drag nodes to move; drag from a node's bottom dot to another node to create a flow edge; click blank space to deselect",
    "workflows.editor.dragShortHint": "Drag nodes to move; connect from a node's bottom dot",
    "workflows.editor.fitWindow": "Fit window",
    "workflows.editor.fitAria": "Zoom the whole graph into view",
    "workflows.editor.canvasTitle": "Workflow editing canvas",
    "workflows.editor.previewCanvasTitle": "Workflow definition preview",
    "workflows.editor.previewHint": "Read-only preview: edges are definition relations, not task run status",
    "workflows.editor.emptyNodes": "This workflow has no nodes yet.",
    "workflows.editor.dragToConnect": "Drag to a target node to create a flow edge",
    "workflows.editor.humanNodeLabel": "Human node",
    "workflows.editor.newNodeLabel": "New node",
    "workflows.editor.unnamedNode": "Unnamed node",
    "workflows.editor.humanGate": "Human gate",
    "workflows.editor.noHumans": "No humans yet; create one on the Agents page first",
    "workflows.editor.noAgents": "No agents yet; create one on the Agents page first",
    "workflows.editor.edgeNeedTwo": "An edge must connect two different nodes",
    "workflows.editor.endNoOut": "End cannot have outgoing edges",
    "workflows.editor.flowNoEnterStart": "flow edges cannot enter Start",
    "workflows.editor.edgeExists": "This edge already exists",
    "workflows.editor.newDraftMissing": "Version not found after opening a new draft",
    "workflows.editor.selectAgentFirst": "Select an Agent node on the canvas first",
    "workflows.editor.humanViaInspector": "Assign a real person to human nodes in the inspector",
    "workflows.editor.currentL1": "Current task L1",
    "workflows.editor.fullscreen": "Fullscreen",
    "workflows.editor.exitFullscreen": "Exit fullscreen",
    "workflows.palette.title": "Agent pool",
    "workflows.palette.tag": "AGENTS",
    "workflows.palette.hint": "Select an Agent node first, then click here to assign it.",
    "workflows.palette.searchPlaceholder": "Search agents",
    "workflows.inspector.title": "Inspector",
    "workflows.inspector.nameLabel": "Name",
    "workflows.inspector.namePlaceholder": "What does this template do",
    "workflows.inspector.ownerLabel": "Task owner",
    "workflows.inspector.assignedShared": "Assigned (shared copy)",
    "workflows.inspector.validationTitle": "Validation",
    "workflows.inspector.addNode": "Add node",
    "workflows.inspector.addAgentNode": "+ Agent node",
    "workflows.inspector.addHumanNode": "+ Human node",
    "workflows.inspector.startEndFixed": "Start and End are fixed — one each; they cannot be added or removed.",
    "workflows.inspector.startNode": "Start node",
    "workflows.inspector.endNode": "End node",
    "workflows.inspector.nodeProps": "Node properties",
    "workflows.inspector.edgeProps": "Edge properties",
    "workflows.inspector.startDesc": "The only entry: no incoming edges and no agent assignment. Once ready, the task owner runs the start step.",
    "workflows.inspector.endDesc": "The only exit: no outgoing edges; once every incoming flow is done it becomes ready and the task owner runs the closing step.",
    "workflows.inspector.typeLocked": "Type (locked after creation)",
    "workflows.inspector.typeAgent": "Agent run",
    "workflows.inspector.typeHuman": "Human gate",
    "workflows.inspector.outcomeField": "Outcome",
    "workflows.inspector.assignField": "Assignee",
    "workflows.inspector.assignSpecific": "Specific agent",
    "workflows.inspector.pickAgent": "Choose an agent…",
    "workflows.inspector.noRole": "No role set",
    "workflows.inspector.promptField": "Prompt (required)",
    "workflows.inspector.modelPlaceholder": "Search models",
    "workflows.inspector.emptyModels": "No models configured (uses the agent's)",
    "workflows.inspector.skillsLabel": "Skills",
    "workflows.inspector.skillPlaceholder": "Add a skill",
    "workflows.inspector.emptySkills": "No skills configured",
    "workflows.inspector.promptPlaceholder": "What this node should do",
    "workflows.inspector.assignHumanLabel": "Assign a person",
    "workflows.inspector.humanPlaceholder": "Choose a person…",
    "workflows.inspector.noteField": "Note (optional)",
    "workflows.inspector.notePlaceholder": "What this gate should confirm",
    "workflows.inspector.outEdges": "Outgoing edges",
    "workflows.inspector.outEdgeItem": "{target} · {kind}",
    "workflows.inspector.noOutEdges": "No outgoing edges",
    "workflows.inspector.addOutEdge": "Add outgoing edge (drag fallback)",
    "workflows.inspector.targetPlaceholder": "Target node…",
    "workflows.inspector.clearSelection": "Deselect",
    "workflows.inspector.deleteNode": "Delete node",
    "workflows.inspector.typeLabel": "Type",
    "workflows.inspector.kindFlow": "flow · next step",
    "workflows.inspector.kindRework": "rework · send back",
    "workflows.inspector.guardField": "Guard (required)",
    "workflows.inspector.guardPlaceholder": "e.g. Acceptance failed",
    "workflows.inspector.maxIterField": "Max runs (≥ 1)",
    "workflows.inspector.reworkHint": "When the guard holds, the target node is sent back; rework edges are excluded from flow cycle checks.",
    "workflows.inspector.labelField": "Label (optional)",
    "workflows.inspector.deleteEdge": "Delete edge",
    "settings.sectionWorkflows": "Shared workflows",
    "settings.sectionWorkflowsDesc": "Global and shared; workspaces reference them read-only until they copy one",
    "settings.instanceSection": "Instance",
    "settings.pluginVersion": "Plugin version",
    "settings.globalSchema": "Global schema",
    "settings.instanceId": "Instance ID",
    "settings.globalLibrary": "Global library",
    "settings.globalSettingsTitle": "Global settings",
    "settings.workspacesTitle": "Workspaces",
    "settings.sessionCount": "{n} sessions",
    "settings.workspaceHint": "Workspace tasks live elsewhere. Open a conversation and use the PiLine panel in the right sidebar.",
    "gate.title": "PiLine human gate",
    "gate.brief": "Choose approve, rework, or abort; the decision is written back to PiLine.",
    "gate.approve": "Approve",
    "gate.rework": "Rework",
    "gate.abort": "Abort",
    "gate.dismiss": "Not now",
    "gate.decided": "Recorded: {decision}",
    "gate.working": "Working…",
    "gate.reworked": "Reworked",
    "gate.done": "Applied",
    "gate.noReworkTarget": "No rework target on this node; approve or abort only",
    "gate.lostReply": "No reply from the host; refresh and retry",
    "empty.noData": "No data",
    "empty.tree": "No agents running",
    "empty.treeHint": "L1/L2 agents appear here once the task starts",
    "empty.tasksRunning": "No running tasks",
    "empty.tasksRunningHint": "Switch to “All” to see the rest.",
    "empty.tasksAll": "No tasks yet",
    "empty.tasksAllHint": "Publish a workflow version, then create a task.",
    "empty.workflows": "No workflows yet",
    "empty.workflowsOwn": "No workspace-only workflows yet",
    "empty.workflowsSwHint": "Create a global template first; copy it into a workspace to edit.",
    "empty.workflowsWwHint": "Define nodes, assignments, and rework rules; publish a version to create tasks.",
    "empty.workflowsGlobal": "No shared workflows yet",
    "empty.workflowsGlobalHint": "Create a workflow on the global settings page, then copy it here to edit.",
    "empty.workflowSearch": "No matching workflows",
    "empty.workflowSearchHint": "Try another keyword or clear the filter.",
    "empty.preview": "Select a workflow above to preview",
    "empty.previewHint": "Click a card to update the preview, then choose Edit to open the editor.",
    "empty.agentsOwn": "No workspace-specific agents",
    "empty.agentsOwnHint": "Create one, or copy from global agents.",
    "empty.agentsShared": "No shared agents",
    "empty.agentsSharedHint": "Shared agents are visible to all workspaces; copy one into a workspace to edit.",
    "empty.agentsGlobal": "No global agents",
    "empty.agentsGlobalHint": "Create them on PiLine's global Agents page (left sidebar).",
    "empty.noMatchAgents": "No matching agents",
    "empty.noMatchItems": "No match; type and press Enter to add",
    "empty.models": "No models yet",
    "empty.skills": "No skills yet",
    "empty.usedBy": "Not used by any node yet",
    "empty.globalSettings": "No global settings yet.",
    "empty.workspaces": "No workspaces yet.",
    "toast.updated": "Updated",
    "toast.taskStarted": "Task started",
    "toast.taskStartedFallback": "task.run unavailable; started via task.start",
    "toast.taskCreated": "Task created",
    "toast.taskUpdated": "Task updated",
    "toast.updateUnsupported": "task.update unavailable; title and description are read-only for now",
    "toast.workflowCreated": "Workflow created",
    "toast.workflowImported": "Workflow imported",
    "toast.workflowImportedShared": "Shared workflow imported",
    "toast.draftSaved": "Draft saved",
    "toast.published": "Published; tasks can now pin this version",
    "toast.newDraftOpened": "Published versions are immutable; opening a new draft for you",
    "toast.draftCreated": "Draft v{n} created",
    "toast.copiedWorkspace": "Copied to this workspace",
    "toast.copiedEditable": "Copied to this workspace; editable now",
    "toast.copiedWorkspacePanel": "Copied to the workspace; edit it in the conversation's PiLine panel",
    "toast.agentCreated": "Agent created",
    "toast.agentSaved": "Agent saved",
    "toast.agentDeleted": "Agent deleted",
    "toast.loadErrorTasks": "Failed to load PiLine: {error}",
    "toast.loadErrorGlobal": "Failed to load PiLine global state: {error}",
    "error.notFound": "Not found; it may have been deleted",
    "error.versionPublished": "Published versions are immutable; a new draft was opened for you",
    "error.notPublished": "This workflow has no published version yet",
    "error.graphInvalid": "Invalid workflow definition: {message}",
    "error.assignment": "Invalid assignment: {message}",
    "error.stateConflict": "This action is not allowed in the current state",
    "error.actionUnsupported": "This action is not supported by the current Host version",
    "error.session": "Session binding failed; please retry",
    "tasks.filterPending": "Needs me",
    "tasks.zen": "ZEN",
    "tasks.zenHint": "Zen shows only blocked and running nodes so you can focus on active work",
    "tasks.zenEmpty": "No blocked or running nodes",
    "tasks.searchPlaceholder": "Search title, ID, or workflow",
    "tasks.emptyFilter": "No matching tasks",
    "tasks.emptyFilterHint": "Try another keyword or clear the filters.",
    "tasks.noticePending": "{n} pending your confirmation",
    "tasks.noticePendingOne": "1 pending your confirmation",
    "tasks.noticeBlocked": "{n} tasks blocked",
    "tasks.noticeBlockedOne": "1 task blocked",
    "tasks.groupCountOne": "1 task",
    "tasks.aggPending": "{n} pending",
    "tasks.aggBlocked": "{n} blocked",
    "tasks.aggRunning": "{n} running",
    "tasks.aggTodo": "{n} not started",
    "tasks.colCurrent": "Current node",
    "tasks.colProgress": "Progress",
    "tasks.colUpdated": "Updated",
    "tasks.actionStart": "Start",
    "tasks.actionComplete": "Complete current node",
    "tasks.titleRequired": "Task title (required)",
    "tasks.newTaskBlocked": "No published workflow available: copy a template from the global panel into this workspace, or create and publish one.",
    "tasks.goWorkflows": "Go to workflows",
    "tasks.clearFilter": "Clear filters",
    "workflows.previewTitle": "Preview",
    "workflows.archive": "Archive",
    "workflows.archiveHint": "Archive (soft-delete) this workflow",
    "workflows.archiveConfirm": "Archive?",
    "workflows.archiveBlocked": "Referenced by {n} tasks; archive-only, cannot be removed",
    "toast.workflowArchived": "Workflow archived",
    "validation.collab.rule": "Collab nodes need an Agent assignee",
    "validation.collab.fail": "Collab node {node} is missing an Agent assignee",
    "workflows.kind.agent": "AI",
    "workflows.kind.human": "Human",
    "workflows.kind.collab": "Co-work",
    "workflows.kindLegend": "Node types",
    "tasks.colButton": "Display",
    "tasks.colDialogTitle": "Visible columns",
    "tasks.colDragHint": "Drag the handle to reorder",
    "tasks.colGripAria": "Reorder the {name} column (arrow keys)",
    "tasks.colRequired": "Required column, cannot be hidden",
    "tasks.colSaveFailed": "Could not save column settings; order restored",
    "tasks.colId": "ID",
    "tasks.colName": "Task name",
    "tasks.colPriority": "Priority",
    "tasks.colModule": "Module",
    "tasks.nodeNoSession": "This node has no session yet",
    "tasks.openNodeSession": "Open {name}'s session",
    "tasks.copyIdTitle": "Click to copy; double-click to insert into the current chat input",
    "tasks.copyIdAria": "Copy task ID {id}",
    "tasks.collapseToTasks": "Collapse to tasks (keep workflows and task rows)",
    "toast.taskIdCopied": "Copied {id}",
    "toast.taskIdCopyFailed": "Copy failed — select the ID manually",
    "toast.taskIdInserted": "Inserted {id} into the input",
    "tasks.insertNoSession": "Open a session first, then double-click the ID to insert",
    "toast.taskIdInsertFailed": "Could not write to the input (the composer is not editable right now)",
    "tasks.detail.moduleLabel": "Module",
    "tasks.detail.createdAtLabel": "Created",
    "tasks.detail.workspaceLabel": "Workspace",
    "toast.taskPathCopied": "Path copied",
    "toast.taskPathCopyFailed": "Could not copy the path",
    "tasks.detail.filesEmpty": "No files in this task yet",
    "tasks.detail.filesTruncated": "Too much content — showing the first 500 entries",
    "tasks.detail.filesLoading": "Loading…",
    "tasks.detail.filesRefresh": "Refresh",
    "tasks.detail.dirCount": "{n} items",
    "tasks.detail.dirCountOne": "1 item",
    "workflows.editor.autoLayoutHint": "Saving re-layouts the whole flow; manual drag positions are not kept.",
    "common.more": "More",
    "tasks.detail.tabBasic": "Overview",
    "tasks.detail.tabWorkspace": "Workspace",
    "tasks.detail.tabFlow": "Flow",
    "tasks.detail.tabsLabel": "Detail tabs",
    "tasks.detail.descEmpty": "No description yet",
    "tasks.detail.descMore": "Show more",
    "tasks.detail.descLess": "Show less",
    "tasks.detail.logsMore": "Show more",
    "tasks.detail.logsLess": "Show less",
    "tasks.detail.resizeHint": "Drag to resize",
    "tasks.detail.groupBasic": "Basics",
    "tasks.detail.copyRelPath": "Copy relative path",
    "tasks.detail.copyAbsPath": "Copy absolute path",
    "tasks.detail.addToInput": "Add to input",
    "tasks.detail.sortName": "Name",
    "tasks.detail.sortByName": "Sort by name",
    "tasks.detail.sortByTime": "Sort by modified time",
    "tasks.detail.dynMore": "Show more",
    "toast.pathAddedToInput": "Added to the input",
    "toast.pathAddFailed": "Could not add to the input",
    "toast.pathNoSession": "Open a conversation first",
    "tasks.detail.groupNote": "Task Note",
    "tasks.note.empty": "No notes yet — record goals, acceptance criteria or specs here.",
    "tasks.note.add": "Add field",
    "tasks.note.hint": "Key: 1–64 chars, letters/digits/._- only",
    "tasks.note.keyInvalid": "Invalid key: 1–64 chars, letters, digits, dot, underscore, hyphen only.",
    "tasks.note.keyPlaceholder": "Key (e.g. goal / spec)",
    "tasks.note.valuePlaceholder": "Content (multi-line supported)",
    "tasks.file.openDsh": "Open in DSH",
    "tasks.file.openFinder": "Reveal in Finder",
    "tasks.file.openFailed": "Could not open the file",
    "tasks.file.sizeCol": "Size",
    "tasks.file.timeCol": "Modified",
    "events.nodeReady": "Node ready",
    "events.nodeComplete": "Node completed",
    "events.nodeBlock": "Node blocked",
    "events.nodeBlocked": "Node blocked",
    "events.nodeClaim": "Node claimed",
    "events.nodeProgress": "Node progress",
    "events.nodeReject": "Node rejected",
    "events.nodeRework": "Node rework",
    "events.taskCreate": "Task created",
    "events.taskStart": "Task started",
    "events.taskComplete": "Task completed",
    "events.taskTerminate": "Task terminating",
    "events.taskTerminated": "Task terminated",
    "events.taskUpdate": "Task updated",
    "events.taskPause": "Task paused",
    "events.taskResume": "Task resuming",
    "events.taskResumed": "Task resumed",
    "events.taskRework": "Task rework",
    "events.taskArchive": "Task archived",
    "tasks.detail.groupExt": "Extended fields",
    "tasks.detail.extEmpty": "No extended fields",
    "tasks.detail.sortTime": "Time",
    "tasks.detail.copyPath": "Copy path",
    "toast.updateFailed": "Could not save, please retry",
    "tasks.zenShowAll": "Show all tasks",
    "tasks.zenExit": "Exit Zen",
    "common.none": "None",
    "tasks.currentNode": "Current node",
    "plural.nodeOne": "1 node",
    "plural.node": "{n} nodes",
    "plural.reworkEdgeOne": "1 rework edge",
    "plural.reworkEdge": "{n} rework edges",
    "plural.usedByOne": "used by 1 node",
    "plural.usedBy": "used by {n} nodes",
    "workflows.scopeOwn": "Own",
    "workflows.scopeGlobal": "Global",
    "workflows.statusDraft": "Draft",
    "workflows.statusPublished": "Published",
    "workflows.readyToPublish": "Ready to publish",
    "time.just_now": "just now",
    "time.minutes_ago": "{n} minutes ago",
    "time.hours_ago": "{n} hours ago",
    "time.yesterday_at": "yesterday {clock}",
    "time.days_ago": "{n} days ago",
    "time.absolute": "{t}",
    "time.minutes_ago_one": "1 minute ago",
    "time.hours_ago_one": "1 hour ago",
    "time.days_ago_one": "1 day ago",
    "tasks.zenHintTitle": "Show only nodes that need attention",
    "plural.taskOne": "1 task",
    "plural.task": "{n} tasks",
    "plural.skillOne": "1 skill",
    "plural.skill": "{n} skills",
    "workflows.preview.startRow": "Start node",
    "workflows.preview.endRow": "End node",
    "tasks.emptyValue": "-",
    "tasks.startInstruction": "Start PiLine task {label} (taskId={id}): call piline_run with taskId {id} so you can spawn its L1.",
    "toast.taskStartFilled": "Start instruction added to the input — press Enter to run",
    "workflows.inspector.startPromptPlaceholder": "What happens at the start? e.g. create work/ and spec/, write the goal into the task note",
    "workflows.inspector.endPromptPlaceholder": "What happens at the end? e.g. write the outcome into the task note and clean up temp files",
    "workflows.inspector.markerRunsByL1": "The task owner (L1) runs this node: it is dispatched when ready, and the flow continues after it reports completion. Skills and models work the same as any other node.",
    "ws.toastCopied": "Copied to clipboard",
    "ws.previewAgentPlaceholder": "Select an agent…",
    "ws.columnsTitle": "Task table columns",
    "ws.defaultOwnerTitle": "Default task owner",
    "ws.defaultOwnerHint": "Used when creating a workflow draft without an explicitly specified default owner; existing workflows and tasks are unaffected.",
    "ws.defaultOwnerUnset": "Not set",
    "ws.defaultOwnerAgentPlaceholder": "Select an agent…",
    "ws.taskDirsTitle": "Task directories",
    "ws.taskDirsRootLabel": "Root",
    "ws.taskDirsNaming": "Naming: <YYMMDD>-T<serial>, dated by the task creation day (Beijing time).",
    "ws.taskDirsEmpty": "No unarchived tasks",
    "ws.taskDirsMissing": "Directory missing",
    "ws.taskDirsOpen": "Open in sidebar",
    "ws.taskDirsCopyFailed": "Copy failed",
    "ws.taskDirsLoadFailed": "Failed to load task directories",
    "ws.configTitle": "Config files",
    "ws.configDesc": "Workspace agent and workflow definitions are saved under config/ (one file each) and written automatically on save; they can live in Git with the repo. Import only adds by default and never overwrites existing definitions.",
    "ws.configDirLabel": "Directory",
    "ws.configAgentFiles": "Agent files",
    "ws.configWorkflowFiles": "Workflow files",
    "ws.configLastExport": "Last export",
    "ws.configLastImport": "Last import",
    "ws.configNever": "Never",
    "ws.configExportBtn": "Export to files",
    "ws.configImportBtn": "Import from files",
    "ws.configImportConfirmBtn": "Confirm import",
    "ws.configImportConfirm": "Import from config/? Existing definitions are not overwritten by default. Continue?",
    "ws.configExportError": "Last export failed",
    "toast.configExported": "Exported to config files",
    "toast.configImported": "Imported from config files",
    "ws.appearanceTitle": "Appearance",
    "ws.appearanceThemeLabel": "Theme",
    "ws.appearanceLangLabel": "Language",
    "ws.projectPromptDesc": "Saved as the system-prompt layer for PiLine-derived agents of this project; save empty to clear.",
    "ws.infoDesc": "Read-only overview: paths, data version and object counts.",
    "ws.columnsDesc": "Changes apply immediately and share the same source of truth as the task table overlay.",
    "ws.taskDirsDesc": "Local directories of the 10 most recent unarchived tasks; click a path to open it in the sidebar.",
    "ws.appearanceDesc": "Browser-local settings; changes apply immediately.",
    "ws.taskDirsStatusUnknown": "Unknown status",
    "ws.sectionNavAria": "Settings section navigation",
    "ws.nav.prompt": "Project Prompt",
    "ws.nav.preferences": "Defaults & Table",
    "ws.nav.appearance": "Appearance",
    "ws.nav.overview": "Overview",
    "ws.preferencesTitle": "Defaults & Table",
    "ws.preferencesDesc": "Configure the default task owner for new workflows and customize task table columns.",
    "ws.overviewTitle": "Workspace Overview",
    "ws.overviewDesc": "Read-only summary of object counts, storage paths, and recent task directories.",
    "ws.statTasks": "Active tasks",
    "ws.statWorkflows": "Active workflows",
    "ws.statAgents": "Agents",
    "ws.statHumans": "Humans",
    "ws.envPathsTitle": "Environment & Paths",
    "ws.colRequiredTag": "Required",
    "dp.gateTitle": "Awaiting your decision",
    "dp.askTitle": "Answer the question",
    "dp.close": "Close",
    "dp.gone": "This item is already handled or no longer exists.",
    "dp.verdict": "Verifier's conclusion",
    "dp.check": "Please check",
    "dp.report": "Report",
    "dp.requirements": "Requirements",
    "dp.spec": "Acceptance contract",
    "dp.branch": "Branch",
    "dp.yourDecision": "Your decision",
    "dp.approveDesc": "Approve and move to the next step.",
    "dp.reworkDesc": "Send back to that step with your note (up to {max} times).",
    "dp.noTarget": "This step has no rework destination.",
    "dp.pickTarget": "Which step to send back to:",
    "dp.reworkCount": "(reworked {n} / {max} times)",
    "dp.abortDesc": "Stop every agent. This cannot be undone.",
    "dp.reworkComment": "Rework note (required)",
    "dp.reworkPlaceholder": "What is wrong and what you expect instead",
    "dp.commentNeed": "Please write a rework note.",
    "dp.decided": "Recorded",
    "dp.later": "Later",
    "dp.working": "Submitting…",
    "dp.submitDecision": "Submit decision",
    "dp.submitRework": "Confirm rework",
    "dp.history": "Decision history",
    "dp.askedBy": "Asked by {name}",
    "dp.pick": "Choose an answer",
    "dp.freeText": "Additional note (optional)",
    "dp.answerNeed": "Choose or type an answer.",
    "dp.submitAnswer": "Submit answer",
    "guide.waiting": "{node} is waiting for your decision",
    "guide.go": "Decide",
    "agents.tree.lastActive": "Last active {t}",
    "agents.tree.tier": "Tier {t}",
    "agents.tree.st.running": "Running",
    "agents.tree.st.idle": "Idle",
    "agents.tree.st.completed": "Done",
    "agents.tree.st.blocked": "Waiting",
    "agents.tree.st.terminated": "Terminated",
    "agents.tree.st.unbound": "Unbound",
    "agents.tree.noActivity": "No activity yet",
    "agents.tree.popLastActive": "Last active",
    "agents.tree.f.status": "Status",
    "agents.tree.f.all": "All",
    "agents.tree.f.task": "All tasks",
    "agents.tree.f.empty": "No agents match the filters",
    "agents.tree.f.emptyHint": "Try another status or task",
    "agents.tree.expandAll": "Expand all",
    "agents.tree.collapseAll": "Collapse all",
    "agents.tree.popRole": "Role",
    "agents.tree.popInstance": "Instance",
    "agents.tree.popTask": "Task",
    "agents.tree.popNode": "Node",
    "agents.tree.st.planned": "Not started",
    "agents.tree.noAgents": "No agents in this workspace yet; L1/L2 appear here once a task starts",
    "skills.configTitle": "Configure skills",
    "skills.refTitle": "Referenced base skills",
    "skills.refHint": "Skills from the system catalog; check to reference.",
    "skills.ownTitle": "This owner's skills",
    "skills.ownHintGlobal": "Skill content is saved with the template, then with the workspace after copying.",
    "skills.ownHintWorkspace": "Skill content is saved in this workspace for its agents and nodes.",
    "skills.tagRef": "Referenced",
    "skills.tagOwn": "Owned",
    "skills.emptyRef": "No base skills available yet",
    "skills.emptyOwn": "No owned skills yet",
    "skills.upload": "Upload skill",
    "skills.uploadAria": "Choose a skill folder (must contain SKILL.md)",
    "skills.editingNew": "Upload skill",
    "skills.editingExisting": "Edit skill",
    "skills.nameLabel": "Name",
    "skills.descLabel": "Description",
    "skills.fileAdd": "Add file",
    "skills.fileAddPlaceholder": "Relative path, e.g. references/x.md",
    "skills.fileRemove": "Remove file",
    "skills.fileExists": "This file already exists",
    "skills.save": "Save skill",
    "skills.back": "Back to list",
    "skills.confirmDelete": "Confirm delete",
    "skills.ownNames": "Owned: {names}",
    "skills.unavailable": "Skills can only be changed in a workspace.",
    "agents.skillField": "Skills",
    "nav.tabSkills": "Skills",
    "skills.wsRootHint": "No project root containing .git was found; paths below resolve against the workspace: {path}",
    "skills.workspaceUnavailable": "No workspace session is bound; only global references are shown.",
    "skills.loadError": "Failed to load skill stats: {error}",
    "skills.count": "{n} items",
    "skills.refsCount": "{n} references",
    "skills.scopeGlobal": "Global",
    "skills.scopeWorkspace": "Workspace",
    "skills.refNode": "{graph} · {node}",
    "skills.statusMissing": "Missing on disk",
    "skills.missingPath": "Directory missing: {path}",
    "skills.emptySystem": "No skills in the system skill directories yet",
    "skills.emptyWorkspace": "No workspace skills yet",
    "skills.sortLabel": "Sort",
    "skills.typeAll": "All",
    "skills.typeAgent": "Pi Agent Skills",
    "skills.typeNode": "Pi Node Skills",
    "skills.sortName": "By name",
    "skills.sortRefs": "By references",
    "skills.emptySearch": "No skills matching “{q}”",
    "skills.emptyFiltered": "No skills match the current filters",
    "skills.searchPlaceholder": "Search Skills",
    "workflows.templateGroup": "Templates",
    "workflows.templateTag": "Template",
    "workflows.templateNote": "Global definitions are templates: copy one to a workspace before creating tasks or assigning.",
    "workflows.templateNeedWorkspace": "Open PiLine in a project workspace first, then copy the template.",
    "instantiate.titleWorkflow": "Workflow template copied to workspace",
    "instantiate.titleAgent": "Agent template copied to workspace",
    "instantiate.workflowCreated": "New workflow",
    "instantiate.agentCreated": "New agent",
    "instantiate.agentReused": "Reused agent",
    "instantiate.skills": "Skills written",
    "instantiate.skipped": "Skipped (same name already exists)",
    "instantiate.warnings": "Warnings",
    "instantiate.open": "Open workspace",
    "toast.instantiateDone": "Copied to workspace: 1 workflow · {agents} agents · {skills} skills ({skipped} skipped)",
    "skills.disown": "Disown",
    "skills.confirmDeleteOwn": "Confirm delete (also removed from this owner)",
    "skills.workspaceRefsFallback": "Workspace references are temporarily unavailable; showing global references only.",
    "skills.typeSystem": "System Skills",
    "skills.typeWorkspace": "WorkSpace Skills",
    "skills.sourceFilterLabel": "Filter by source",
    "skills.shadowedTag": "Shadow",
    "skills.shadowedByWorkspace": "Shadowed by a workspace skill with the same name",
    "skills.shadowedBySystem": "Shadows a system skill with the same name",
    "skills.previewEmpty": "Select a skill to preview",
    "skills.previewError": "Failed to load the preview",
    "skills.previewTitle": "Preview",
    "skills.filesTitle": "Files",
    "skills.binariesNote": "Binary files are listed by name only: {names}",
    "skills.refsTitle": "References",
    "skills.pageTitle": "Skills",
    "skills.fromTitle": "From",
    "skills.fromSystemPath": "System directory {path}",
    "skills.fromProjectPath": "Project directory {path}",
    "skills.fromSystem": "From the system skill catalog",
    "skills.fromProject": "From project .agents/skills",
    "skills.fromOwner": "From {who}",
    "skills.fromMore": "From {who} and {n} more places",
    "skills.refsOnlyNone": "No other references",
    "skills.noneValue": "None"
  }
}`;
  const I18N = JSON.parse(I18N_SOURCE);
  const I18N_ZH_KEY = {};
  for (const i18nKey of Object.keys(I18N.zh)) {
    const zhValue = I18N.zh[i18nKey];
    if (!Object.prototype.hasOwnProperty.call(I18N_ZH_KEY, zhValue)) I18N_ZH_KEY[zhValue] = i18nKey;
  }
  const PL_LANG_KEY = "piline.lang";
  const PL_WT_PREFS_PREFIX = "piline.wt.";
  function readWtPrefs(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return {};
      const value = JSON.parse(raw);
      return value && typeof value === "object" ? value : {};
    } catch {
      return {};
    }
  }
  function writeWtPrefs(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
    }
  }
  const PL_DRAWER_W_KEY = "piline.drawerWidth";
  const PL_DRAWER_TAB_KEY = "piline.drawerTab";
  const DYN_PAGE = 20;
  const EVENT_LABEL_KEYS = {
    "node.ready": "events.nodeReady",
    "node.complete": "events.nodeComplete",
    "node.block": "events.nodeBlock",
    "node.blocked": "events.nodeBlocked",
    "node.claim": "events.nodeClaim",
    "node.progress": "events.nodeProgress",
    "node.reject": "events.nodeReject",
    "node.rework": "events.nodeRework",
    "task.create": "events.taskCreate",
    "task.start": "events.taskStart",
    "task.complete": "events.taskComplete",
    "task.terminate": "events.taskTerminate",
    "task.terminated": "events.taskTerminated",
    "task.update": "events.taskUpdate",
    "task.pause": "events.taskPause",
    "task.resume": "events.taskResume",
    "task.resumed": "events.taskResumed",
    "task.rework": "events.taskRework",
    "task.archive": "events.taskArchive"
  };
  function eventCodeLabel(type) {
    const key = EVENT_LABEL_KEYS[String(type || "")];
    if (key) return { known: true, label: tr(key) };
    return { known: false, label: String(type || "") };
  }
  const PL_DRAWER_W = { min: 560, max: 960, def: 720 };
  function readDrawerWidth() {
    try {
      const v = Number(localStorage.getItem(PL_DRAWER_W_KEY));
      if (!Number.isFinite(v) || v <= 0) return PL_DRAWER_W.def;
      return Math.min(PL_DRAWER_W.max, Math.max(PL_DRAWER_W.min, v));
    } catch {
      return PL_DRAWER_W.def;
    }
  }
  function readDrawerTab() {
    try {
      const v = String(localStorage.getItem(PL_DRAWER_TAB_KEY) || "");
      return ["b", "c", "d"].includes(v) ? v : "b";
    } catch {
      return "b";
    }
  }
  const PL_LANGS = ["zh", "en"];
  function readLang() {
    try {
      const v = String(localStorage.getItem(PL_LANG_KEY) || "");
      return PL_LANGS.includes(v) ? v : "zh";
    } catch {
      return "zh";
    }
  }
  const ERROR_CODE_KEY = {
    "graph/name": "validation.requiredField",
    "agent/name": "validation.requiredField",
    "graph/not-found": "error.notFound",
    "version/not-found": "error.notFound",
    "task/not-found": "error.notFound",
    "node/not-found": "error.notFound",
    "agent/not-found": "error.notFound",
    "version/published": "error.versionPublished",
    "graph/unpublished": "error.notPublished",
    "graph/edge": "error.graphInvalid",
    "import/edge": "error.graphInvalid",
    "import/endpoints": "error.graphInvalid",
    "import/key": "error.graphInvalid",
    "import/nodes": "error.graphInvalid",
    "import/format": "error.graphInvalid",
    "graph/assignment": "error.assignment",
    "actor/role": "error.assignment",
    "task/closed": "error.stateConflict",
    "plugin/closed": "error.stateConflict",
    "node/done": "error.stateConflict",
    "node/human-gate": "error.stateConflict",
    "task/invalid": "error.actionUnsupported",
    "action/missing": "error.actionUnsupported",
    "action/unknown": "error.actionUnsupported",
    "workspace/session": "error.session",
    "bind/unknown-child": "error.session"
  };
  const I18N_PROCESS = globalThis.process;
  const I18N_WARN = !I18N_PROCESS || !I18N_PROCESS.env || I18N_PROCESS.env.NODE_ENV !== "production";
  const i18nWarned = /* @__PURE__ */ new Set();
  function i18nWarn(what, detail) {
    if (!I18N_WARN || i18nWarned.has(what + ":" + detail)) return;
    i18nWarned.add(what + ":" + detail);
    try {
      console.warn("[piline:i18n] " + what, detail);
    } catch {
    }
  }
  const langStore = { lang: readLang(), listeners: /* @__PURE__ */ new Set() };
  function tr(keyOrZh, vars) {
    const src = typeof keyOrZh === "string" ? keyOrZh : String(keyOrZh == null ? "" : keyOrZh);
    const key = Object.prototype.hasOwnProperty.call(I18N.zh, src) ? src : I18N_ZH_KEY[src];
    let template;
    if (key) template = I18N[langStore.lang] && I18N[langStore.lang][key] || I18N.zh[key] || key;
    else {
      i18nWarn("missing key", src);
      template = src;
    }
    if (!vars) return template;
    return String(template).replace(/\{([a-zA-Z]+)\}/g, (m, name) => {
      if (Object.prototype.hasOwnProperty.call(vars, name)) return String(vars[name]);
      i18nWarn("missing placeholder", name + " @ " + (key || src));
      return m;
    });
  }
  function errText(message, code) {
    const key = code ? ERROR_CODE_KEY[String(code)] : "";
    if (!key) return message == null ? "" : String(message);
    if (key === "validation.requiredField") {
      return tr(key, { field: String(code) === "graph/name" ? tr("workflows.nameField") : tr("agents.nameField") });
    }
    if (key === "error.graphInvalid" || key === "error.assignment") return tr(key, { message: message == null ? "" : String(message) });
    return tr(key);
  }
  function notifyLang() {
    for (const fn2 of Array.from(langStore.listeners)) {
      try {
        fn2();
      } catch {
      }
    }
  }
  function paintPluginLangRoots() {
    const v = langStore.lang === "en" ? "en" : "zh-CN";
    try {
      for (const el of Array.from(document.querySelectorAll(".pl-root, .pl-overlay-host"))) el.setAttribute("lang", v);
    } catch {
    }
  }
  function setLang(next) {
    const v = PL_LANGS.includes(next) ? next : "zh";
    if (v !== langStore.lang) {
      langStore.lang = v;
      try {
        localStorage.setItem(PL_LANG_KEY, v);
      } catch {
      }
    }
    paintPluginLangRoots();
    notifyLang();
    return v;
  }
  function toggleLang() {
    return setLang(langStore.lang === "zh" ? "en" : "zh");
  }
  function useLang() {
    const [, force] = useState(0);
    useEffect(() => {
      const fn2 = () => force((x2) => x2 + 1);
      langStore.listeners.add(fn2);
      return () => {
        langStore.listeners.delete(fn2);
      };
    }, []);
    return langStore.lang;
  }
  const langAttr = () => langStore.lang === "en" ? "en" : "zh-CN";
  const LANG_BUTTON_PARTS = String(I18N.zh["lang.button"] || "").split(" / ");
  function LangIcon() {
    return h2(
      "svg",
      { width: 14, height: 14, viewBox: "0 0 14 14", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, focusable: "false" },
      h2("circle", { cx: 7, cy: 7, r: 5.5 }),
      h2("ellipse", { cx: 7, cy: 7, rx: 2.5, ry: 5.5 }),
      h2("path", { d: "M1.5 7h11M2.7 4.1h8.6M2.7 9.9h8.6" })
    );
  }
  function LangButton() {
    const lang = useLang();
    return h2(
      "button",
      {
        type: "button",
        className: "pl-lang-btn",
        "data-lang": lang,
        title: tr("lang.switchAria"),
        "aria-label": tr("lang.switchAria"),
        onClick: () => toggleLang()
      },
      h2(LangIcon),
      h2("span", { className: "seg zh" + (lang === "zh" ? " on" : ""), "aria-hidden": true }, LANG_BUTTON_PARTS[0] || ""),
      h2("span", { className: "sep", "aria-hidden": true }, "/"),
      h2("span", { className: "seg en" + (lang === "en" ? " on" : ""), "aria-hidden": true }, LANG_BUTTON_PARTS[1] || "")
    );
  }
  const HUMAN_ROLE_ZH = "真人";
  const STATUS_LABEL = { todo: "canvas.nodeStatus.todo", running: "canvas.nodeStatus.running", blocked: "canvas.nodeStatus.blocked", done: "canvas.nodeStatus.done", terminated: "canvas.nodeStatus.terminated" };
  const formatClock = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const friendlyLabel = (f) => {
    switch (f.kind) {
      case "just_now":
        return tr("time.just_now");
      case "minutes":
        return pluralText(f.amount, tr("time.minutes_ago_one"), tr("time.minutes_ago"));
      case "hours":
        return pluralText(f.amount, tr("time.hours_ago_one"), tr("time.hours_ago"));
      case "yesterday":
        return tr("time.yesterday_at", { clock: f.clock });
      case "days":
        return pluralText(f.amount, tr("time.days_ago_one"), tr("time.days_ago"));
      default:
        return tr("time.absolute", { t: f.absolute });
    }
  };
  const friendlyTimeOf = (iso) => {
    if (!iso) return null;
    const ms = new Date(iso).getTime();
    return Number.isFinite(ms) ? friendlyTime(ms) : null;
  };
  const timeLabel = (iso) => {
    const f = friendlyTimeOf(iso);
    return f ? friendlyLabel(f) : "";
  };
  const relativeTime = (iso) => timeLabel(iso);
  const timeTitle = (value) => {
    if (!value) return "";
    const ms = new Date(value).getTime();
    return Number.isFinite(ms) ? absoluteTime(ms) : "";
  };
  const statusText = (s) => s && STATUS_LABEL[s] ? tr(STATUS_LABEL[s]) : s || "";
  const TASK_STATUS_LABEL = { not_started: "canvas.nodeStatus.todo", running: "canvas.nodeStatus.running", blocked: "canvas.nodeStatus.blocked", completed: "canvas.nodeStatus.done", terminated: "canvas.nodeStatus.terminated" };
  const taskStatusText = (s) => s && TASK_STATUS_LABEL[s] ? tr(TASK_STATUS_LABEL[s]) : tr("ws.taskDirsStatusUnknown");
  function timeCell(value) {
    return h2("span", { className: "pl-time", title: timeTitle(value) }, relativeTime(value) || "—");
  }
  const TIME_KIND_KEYS = {
    just_now: "time.just_now",
    minutes: "time.minutes_ago",
    hours: "time.hours_ago",
    yesterday: "time.yesterday_at",
    days: "time.days_ago",
    absolute: "time.absolute"
  };
  function friendlyTimeText(value) {
    const ms = typeof value === "number" ? value : value ? Date.parse(value) : NaN;
    const f = friendlyTime(ms);
    const key = TIME_KIND_KEYS[f.kind];
    return tr(key, { n: f.amount ?? "", clock: f.clock || "", absolute: f.absolute });
  }
  function friendlyTimeCell(value) {
    const ms = typeof value === "number" ? value : value ? Date.parse(value) : NaN;
    const f = friendlyTime(ms);
    return h2("span", { className: "pl-time", title: f.absolute }, friendlyTimeText(value));
  }
  const PRIORITY_LABEL = ["pri.p0", "pri.p1", "pri.p2", "pri.p3", "pri.p4"];
  const priorityLabel = (p) => p === 0 || p === 1 || p === 2 || p === 3 || p === 4 ? tr(PRIORITY_LABEL[p]) : "";
  const priorityBadge = (p) => p === 0 || p === 1 || p === 2 || p === 3 || p === 4 ? `P${p}` : null;
  function StatusIcon({ status, size }) {
    const s = size || 16;
    const ring = h2("circle", { className: "ring", cx: 12, cy: 12, r: 8.4 });
    let cls = "todo";
    let children = [ring];
    if (status === "done") {
      cls = "done";
      children = [ring, h2("path", { className: "check", d: "M7.6 12.4l3.1 3.2 6.1-7.1" })];
    } else if (status === "running") {
      cls = "run";
      children = [
        h2("circle", { className: "track", cx: 12, cy: 12, r: 8.4 }),
        h2("circle", { className: "arc", cx: 12, cy: 12, r: 8.4 }),
        h2("circle", { className: "dot", cx: 12, cy: 12, r: 2.6 })
      ];
    } else if (status === "blocked") {
      cls = "block";
      children = [
        ring,
        h2("rect", { className: "bar", x: 9.1, y: 7.8, width: 2.3, height: 8.4, rx: 1.15 }),
        h2("rect", { className: "bar", x: 12.6, y: 7.8, width: 2.3, height: 8.4, rx: 1.15 })
      ];
    } else if (status === "terminated") {
      cls = "term";
      children = [ring, h2("rect", { className: "bar", x: 8, y: 10.9, width: 8, height: 2.2, rx: 1.1 })];
    }
    return h2(
      "span",
      { className: "pl-st " + cls, title: statusText(status), "aria-label": statusText(status) },
      h2("svg", { viewBox: "0 0 24 24", width: s, height: s, style: { width: s + "px", height: s + "px" }, "aria-hidden": true, focusable: "false" }, children)
    );
  }
  function statusCell(s) {
    return h2("span", { className: "pl-pstatus " + (s || "") }, h2(StatusIcon, { status: s, size: 16 }), statusText(s));
  }
  function FoldIcon({ open, size }) {
    const s = size || 14;
    return h2("svg", {
      className: "pl-fold-ico" + (open ? " open" : ""),
      viewBox: "0 0 12 12",
      width: s,
      height: s,
      style: { width: s + "px", height: s + "px" },
      "aria-hidden": true,
      focusable: "false"
    }, h2("path", { d: "M3.9 2.2 9.4 6l-5.5 3.8z", fill: "currentColor", stroke: "none" }));
  }
  const MACARON_COLORS = ["#FCA5A5", "#FDBA74", "#FDE68A", "#BEF264", "#86EFAC", "#5EEAD4", "#7DD3FC", "#93C5FD", "#A5B4FC", "#C4B5FD", "#F0ABFC", "#F9A8D4"];
  function macaronFor(seed) {
    let x2 = 0;
    const s = String(seed || "?");
    for (let i = 0; i < s.length; i++) x2 = x2 * 31 + s.charCodeAt(i) >>> 0;
    return MACARON_COLORS[x2 % MACARON_COLORS.length];
  }
  function avatarBg(agent) {
    const c = String(agent?.avatarColor || "").toUpperCase();
    return MACARON_COLORS.includes(c) ? c : macaronFor(agent?.avatarSeed || agent?.name || "?");
  }
  function NodeKindIcon({ kind, size, iconOnly }) {
    const k = kind === "human" ? "human" : kind === "collab" ? "collab" : "agent";
    const label = tr("workflows.kind." + k);
    const px = size || 11;
    const shape = {
      agent: h2("path", { d: "M4.5 4.5h7v7h-7zM2.5 6.5h2M11.5 6.5h2M2.5 9.5h2M11.5 9.5h2M6.5 2.5v2M9.5 2.5v2M6.5 11.5v2M9.5 11.5v2" }),
      human: h2("path", { d: "M8 3a2.4 2.4 0 1 1 0 4.8A2.4 2.4 0 0 1 8 3zM3.5 13c.6-2.6 2.4-4 4.5-4 .6 0 1.2.1 1.7.3" }),
      collab: h2("path", { d: "M5 3.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM1.8 13c.5-2.3 1.8-3.5 3.2-3.5.8 0 1.6.3 2.2.8M9.5 4h4.5v4.5H9.5zM11.75 5.5v1.5M11 6.25h1.5" })
    }[k];
    return h2(
      "span",
      { className: "pl-kind-badge " + k + (iconOnly ? " icon-only" : ""), title: label, "aria-label": label, role: "img" },
      h2("svg", { viewBox: "0 0 16 16", width: px, height: px, fill: "none", stroke: "currentColor", "stroke-width": 1.4, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": true }, shape),
      iconOnly ? null : h2("span", null, label)
    );
  }
  function Avatar({ agent, size }) {
    const big = size === "big";
    const px = typeof size === "number" ? size : null;
    const name = agent?.displayName || agent?.name || "?";
    const seed = agent?.avatarSeed || agent?.name || name;
    const bg = avatarBg(agent);
    const [broken, setBroken] = useState(false);
    useEffect(() => {
      setBroken(false);
    }, [seed]);
    const dims = px || (big ? 38 : 18);
    const box = px ? { width: px, height: px, minWidth: px, borderRadius: Math.round(px * 0.28) } : null;
    if (broken) {
      return h2("span", { className: "pl-avatar pl-avatar-fallback" + (big ? " big" : ""), title: name, style: { background: bg, color: "#0f172a", ...box } }, name.slice(0, 1).toUpperCase());
    }
    return h2(
      "span",
      { className: "pl-avatar" + (big ? " big" : ""), title: name, style: { background: bg, ...box } },
      h2("img", { src: `https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${bg.replace("#", "")}&backgroundType=solid`, alt: name, width: dims, height: dims, loading: "lazy", onError: () => setBroken(true) })
    );
  }
  function owner(agent, tier, avatarSize = 18) {
    return h2(
      "span",
      { className: "pl-flex", style: { display: "inline-flex", alignItems: "center", gap: 5, maxWidth: "100%", overflow: "hidden" } },
      h2("span", { className: "pl-owner-avatar" }, h2(Avatar, { agent, size: avatarSize })),
      h2("span", { className: "pl-owner-name", style: { overflow: "hidden", textOverflow: "ellipsis", flex: "0 1 auto" } }, agent?.displayName || agent?.name || "—"),
      tier ? h2("span", { className: "pl-badge " + String(tier).toLowerCase(), style: { flex: "none" } }, tier) : null
    );
  }
  function progress(nodes) {
    const normal = nodes.filter((n) => n.nodeRole === "normal");
    const bar = { display: "block", width: 9, height: 4, borderRadius: 3 };
    const barColor = (n) => n.status === "done" ? "var(--dsw-alias-state-success-primary)" : n.status === "running" ? "var(--dsw-alias-brand-primary)" : n.status === "blocked" ? "var(--dsw-alias-state-warn-primary)" : "var(--dsw-alias-border-l1)";
    return h2(
      "span",
      { className: "pl-prog", style: { display: "inline-flex", gap: 3, alignItems: "center", marginLeft: 2, flex: "none" } },
      normal.map((n) => h2("i", { key: n.id, style: { ...bar, background: barColor(n) } })),
      h2("span", { style: { color: "var(--dsw-alias-label-secondary)", fontFamily: "ui-monospace,Menlo,monospace", fontSize: "var(--pl-font-micro)", marginLeft: 3 } }, `${normal.filter((n) => n.status === "done").length}/${normal.length}`)
    );
  }
  function agentById(agents) {
    const m = new Map((Array.isArray(agents) ? agents : []).map((a) => [a.id, a]));
    for (const a of m.values()) {
      if (String(a.id).startsWith("shared:agent:") && a.sourceId) m.set(`clone:agent:${a.sourceId}`, a);
    }
    return m;
  }
  const isShared = (id) => String(id || "").startsWith("shared:");
  const instantiateSummary = (result, tr2) => tr2("toast.instantiateDone", {
    agents: (result?.agents || []).length,
    skills: (result?.skills || []).length,
    skipped: (result?.skipped || []).length
  });
  const randomSeed = () => Array.from({ length: 8 }, () => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 62)]).join("");
  const pressable = (onClick, extra = {}) => ({
    role: "button",
    tabIndex: 0,
    onClick,
    onKeyDown: (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick(e);
      }
    },
    ...extra
  });
  const sizeOf = (role) => role === "start" || role === "end" ? { w: 44, h: 44 } : { w: 120, h: 68 };
  function layoutNodes(nodes) {
    let cursor = 20;
    return nodes.map((n) => {
      const key = n.id || n.key;
      const role = n.nodeRole || n.role || "normal";
      const nx = Number(n.x), ny = Number(n.y);
      const hasXY = Number.isFinite(nx) && Number.isFinite(ny) && !(nx === 0 && ny === 0);
      if (hasXY) return { key, x: nx, y: ny, role };
      const p = { key, x: 40, y: cursor, role };
      cursor += sizeOf(role).h + 26;
      return p;
    });
  }
  function edgePath(a, b, kind, vertical, bulge) {
    const sa = sizeOf(a.role), sb = sizeOf(b.role);
    if (vertical) {
      if (kind === "rework") {
        const x1 = a.x + sa.w, y1 = a.y + sa.h / 2, x2 = b.x + sb.w, y2 = b.y + sb.h / 2;
        const mid = Math.max(x1, x2) + (bulge || 46);
        return { d: `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`, labelX: mid + 2, labelY: (y1 + y2) / 2 };
      }
      return { d: `M${a.x + sa.w / 2},${a.y + sa.h} L${b.x + sb.w / 2},${b.y}`, labelX: 0, labelY: 0 };
    }
    if (kind === "rework") {
      const x1 = a.x + sa.w / 2, y1 = a.y + sa.h, x2 = b.x + sb.w / 2, y2 = b.y + sb.h;
      const mid = y1 + 52;
      return { d: `M${x1},${y1} C${x1},${mid} ${x2},${mid} ${x2},${y2}`, labelX: (x1 + x2) / 2, labelY: mid };
    }
    return { d: `M${a.x + sa.w},${a.y + sa.h / 2} L${b.x},${b.y + sb.h / 2}`, labelX: 0, labelY: 0 };
  }
  function canvasSize(nodes, layout) {
    let w = 320, h3 = 220;
    for (const p of layout) {
      const s = sizeOf(p.role);
      w = Math.max(w, p.x + s.w + 40);
      h3 = Math.max(h3, p.y + s.h + 30);
    }
    return { w, h: h3 };
  }
  function scopeRectOf(el) {
    const fs = el && el.closest ? el.closest(".pl-wf-editor.fs") : null;
    if (fs) return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    const root = el && el.closest ? el.closest(".pl-root") : null;
    const r = root ? root.getBoundingClientRect() : null;
    return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  }
  function Modal({ onClose, children, label, scope, wide }) {
    const panelRef = useRef(null);
    const modalRef = useRef(null);
    const [rect, setRect] = useState(null);
    useDialogFocus(panelRef, onClose);
    useEffect(() => {
      if (!scope) return;
      const apply3 = () => setRect(scopeRectOf(modalRef.current));
      apply3();
      window.addEventListener("resize", apply3);
      let ro = null;
      const root = modalRef.current && modalRef.current.closest ? modalRef.current.closest(".pl-root") : null;
      if (typeof ResizeObserver !== "undefined" && root) {
        ro = new ResizeObserver(apply3);
        ro.observe(root);
      }
      return () => {
        window.removeEventListener("resize", apply3);
        if (ro) ro.disconnect();
      };
    }, [scope]);
    useEffect(() => {
      if (!scope || !rect) return;
      const panel = panelRef.current;
      if (!panel) return;
      const first = panel.querySelector(FOCUSABLE);
      try {
        (first || panel).focus();
      } catch {
      }
    }, [scope, rect]);
    const style = scope ? { left: (rect ? rect.left : 0) + "px", top: (rect ? rect.top : 0) + "px", width: (rect ? rect.width : 0) + "px", height: (rect ? rect.height : 0) + "px", visibility: rect ? "visible" : "hidden" } : null;
    return h2(
      "div",
      { ref: modalRef, className: "pl-modal" + (scope ? " pl-modal-scope" : ""), style, onClick: onClose, role: "presentation" },
      h2("div", { className: "pl-modal-panel" + (wide ? " pl-modal-wide" : ""), ref: panelRef, onClick: (e) => e.stopPropagation(), role: "dialog", "aria-modal": true, "aria-label": label }, children)
    );
  }
  function promptScopeRect(el) {
    const fs = el && el.closest ? el.closest(".pl-wf-editor.fs") : null;
    if (fs) return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    const host = el && el.closest ? el.closest(".pl-root, .pl-ov-scope, .pl-modal-scope") : null;
    const r = host ? host.getBoundingClientRect() : null;
    if (r && r.width > 0 && r.height > 0) return { left: r.left, top: r.top, width: r.width, height: r.height };
    return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  }
  function PromptEditorDialog({ title, original, value, onApply, onClose }) {
    const panelRef = useRef(null);
    const inputRef = useRef(null);
    const maskRef = useRef(null);
    const backdropRef = useRef(null);
    const [rect, setRect] = useState(null);
    const [draft, setDraft] = useState(value);
    useDialogFocus(panelRef, onClose);
    useEffect(() => {
      const apply3 = () => setRect(promptScopeRect(maskRef.current));
      apply3();
      window.addEventListener("resize", apply3);
      let ro = null;
      const host = maskRef.current && maskRef.current.closest ? maskRef.current.closest(".pl-root, .pl-ov-scope, .pl-modal-scope, .pl-wf-editor.fs") : null;
      if (typeof ResizeObserver !== "undefined" && host) {
        ro = new ResizeObserver(apply3);
        ro.observe(host);
      }
      return () => {
        window.removeEventListener("resize", apply3);
        if (ro) ro.disconnect();
      };
    }, []);
    useEffect(() => {
      if (!rect) return;
      const input = inputRef.current;
      try {
        (input || panelRef.current).focus();
      } catch {
      }
    }, [rect]);
    const applyNow = () => {
      onApply(draft);
      onClose();
    };
    const diff = useMemo(() => diffLines(original, draft), [original, draft]);
    const syncBackdrop = (e) => {
      const inner = backdropRef.current;
      if (inner) inner.style.transform = "translateY(" + -e.currentTarget.scrollTop + "px)";
    };
    return h2(
      "div",
      {
        ref: maskRef,
        className: "pl-pe-mask",
        style: { left: (rect ? rect.left : 0) + "px", top: (rect ? rect.top : 0) + "px", width: (rect ? rect.width : 0) + "px", height: (rect ? rect.height : 0) + "px", visibility: rect ? "visible" : "hidden" },
        onClick: onClose,
        role: "presentation"
      },
      h2(
        "div",
        { className: "pl-pe-panel", ref: panelRef, onClick: (e) => e.stopPropagation(), role: "dialog", "aria-modal": true, "aria-label": title },
        h2(
          "div",
          { className: "pl-pe-head" },
          h2("h2", null, title),
          h2(
            "div",
            { className: "pl-pe-head-acts" },
            h2("span", { className: "pl-muted pl-mono pl-pe-diffstat" }, tr("prompt.diffSummary", { added: diff.added, removed: diff.removed })),
            h2("span", { className: "pl-muted pl-mono" }, tr("prompt.chars", { used: [...draft].length })),
            h2("button", { className: "pl-button", onClick: onClose }, tr("common.cancel")),
            h2("button", { className: "pl-button primary", onClick: applyNow }, tr("prompt.apply"))
          )
        ),
        h2(
          "div",
          { className: "pl-pe-body" },
          h2(
            "div",
            { className: "pl-pe-pane" },
            h2("div", { className: "pl-pe-pane-head" }, tr("prompt.original")),
            String(original ?? "").trim() === "" ? h2("div", { className: "pl-pe-empty pl-muted" }, tr("canvas.noPrompt")) : h2(
              "div",
              { className: "pl-pe-rawlane" },
              diff.left.map((line, i) => h2("div", { key: i, className: "pl-diff-row" + (line.kind === "del" ? " del" : "") }, line.text))
            )
          ),
          h2(
            "div",
            { className: "pl-pe-pane" },
            h2("div", { className: "pl-pe-pane-head" }, tr("prompt.editing")),
            h2(
              "div",
              { className: "pl-pe-edit" },
              h2(
                "div",
                { className: "pl-pe-lines", "aria-hidden": "true" },
                h2(
                  "div",
                  { className: "pl-pe-lines-inner", ref: backdropRef },
                  diff.right.map((line, i) => h2("div", { key: i, className: "pl-diff-row" + (line.kind === "add" ? " add" : "") }))
                )
              ),
              h2("textarea", {
                ref: inputRef,
                className: "pl-pe-input",
                value: draft,
                spellCheck: false,
                wrap: "off",
                onChange: (e) => setDraft(e.target.value),
                onScroll: syncBackdrop,
                onKeyDown: (e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    applyNow();
                  }
                }
              })
            )
          )
        )
      )
    );
  }
  function PromptField({ value, onChange, disabled, height, ariaLabel }) {
    const [snapshot, setSnapshot] = useState(null);
    const slotId = useRef(null);
    if (slotId.current == null) slotId.current = nextOverlayKey();
    const editLabel = ariaLabel || tr("common.edit");
    return h2(
      "div",
      { className: "pl-pf" },
      h2(
        "div",
        { className: "pl-pf-preview", style: { height: height || 140 } },
        String(value ?? "").trim() === "" ? h2("span", { className: "pl-muted" }, tr("canvas.noPrompt")) : h2("div", { className: "pl-md", dangerouslySetInnerHTML: { __html: renderMarkdown(value) } })
      ),
      h2(
        "div",
        { className: "pl-pf-bar" },
        h2("span", { className: "pl-muted pl-mono" }, tr("prompt.chars", { used: [...value ?? ""].length })),
        h2("button", {
          className: "pl-button",
          disabled,
          "aria-label": editLabel,
          onClick: () => setSnapshot(value ?? "")
        }, tr("common.edit"))
      ),
      h2(
        OverlaySlot,
        { id: slotId.current },
        snapshot != null ? h2(PromptEditorDialog, {
          title: editLabel,
          original: snapshot,
          value: snapshot,
          onApply: (next) => onChange(next),
          onClose: () => setSnapshot(null)
        }) : null
      )
    );
  }
  function Field({ id, label, children }) {
    return h2("div", { className: "pl-field" }, h2("label", { htmlFor: id }, label), children);
  }
  function Prompt({ heading, fields, confirmText, busy, onClose, onSubmit }) {
    const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.key, f.value ?? (f.type === "select" ? f.options?.[0]?.value ?? "" : "")])));
    const [error, setError] = useState(null);
    const set = (key, v) => setValues((prev) => ({ ...prev, [key]: v }));
    const submit = async () => {
      for (const f of fields) if (f.required && !String(values[f.key] ?? "").trim()) {
        setError(tr("validation.requiredField", { field: f.label }));
        return;
      }
      const result = await onSubmit(values);
      if (result && result.ok === false) setError(errText(result.error, result.code));
    };
    return h2(
      Modal,
      { onClose, label: heading },
      h2("h2", null, heading),
      fields.map((f, i) => {
        const id = `pl-f-${f.key}-${i}`;
        return h2(
          Field,
          { id, label: f.label, key: f.key },
          f.type === "select" ? h2(
            "select",
            { id, className: "pl-select", value: values[f.key], onChange: (e) => set(f.key, e.target.value) },
            (f.options || []).map((o) => h2("option", { key: o.value, value: o.value }, o.label))
          ) : f.type === "textarea" ? h2("textarea", { id, className: "pl-textarea", value: values[f.key], placeholder: f.placeholder || "", onChange: (e) => set(f.key, e.target.value) }) : h2("input", { id, className: "pl-input", value: values[f.key], placeholder: f.placeholder || "", onChange: (e) => set(f.key, e.target.value) })
        );
      }),
      error ? h2("div", { className: "pl-error", style: { marginBottom: 10 } }, error) : null,
      h2(
        "div",
        { className: "pl-edit-actions" },
        h2("span", { className: "pl-spacer" }),
        h2("button", { className: "pl-button", onClick: onClose }, tr("common.cancel")),
        h2("button", { className: "pl-button primary", disabled: busy, onClick: submit }, confirmText || tr("common.confirm"))
      )
    );
  }
  function Toast({ text: text2, kind }) {
    return h2("div", { className: "pl-toast" + (kind === "error" ? " error" : ""), role: kind === "error" ? "alert" : "status" }, text2);
  }
  const SKILL_BASE_SOURCES = RESERVED_SKILL_SOURCES.filter((source) => source !== "runtime");
  function skillBaseList(catalog) {
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const item of catalog && catalog.skills || []) {
      const name = String(item && item.name || "").trim();
      const source = String(item && item.source || "");
      if (!name || seen.has(name) || !SKILL_BASE_SOURCES.includes(source)) continue;
      seen.add(name);
      out.push({ name, description: String(item.description || "").trim(), source });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }
  function skillReservedNames(catalog) {
    const names = [];
    for (const item of catalog && catalog.skills || []) {
      const name = String(item && item.name || "").trim();
      const source = String(item && item.source || "");
      if (name && RESERVED_SKILL_SOURCES.includes(source)) names.push(name);
    }
    return [...new Set(names)];
  }
  function SkillConfigDialog({ scope, skills, ownedSkills, catalog, ownerRef, getWorkspaceSkill, saveWorkspaceSkill, deleteWorkspaceSkill, onApply, onClose }) {
    const baseSkills = useMemo(() => skillBaseList(catalog), [catalog]);
    const baseNames = useMemo(() => baseSkills.map((item) => item.name), [baseSkills]);
    const reservedNames = useMemo(() => skillReservedNames(catalog), [catalog]);
    const [refs, setRefs] = useState(() => new Set((skills || []).filter((name) => baseNames.includes(name))));
    const [workspaceIndex, setWorkspaceIndex] = useState(() => (catalog && catalog.ownedSkills || []).map((item) => ({ name: String(item.name || ""), description: String(item.description || "") })));
    const [owned, setOwned] = useState(() => parseOwnedSkills(ownedSkills).map((skill) => scope === "global" ? { name: skill.name, files: { ...skill.files } } : { name: skill.name }).sort((a, b) => a.name.localeCompare(b.name)));
    const [editing, setEditing] = useState(null);
    const [filePath, setFilePath] = useState("");
    const [confirmName, setConfirmName] = useState("");
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const dirRef = useRef(null);
    const workspace = scope !== "global";
    const descriptionOf = (name, files) => {
      if (files && files["SKILL.md"]) return skillDescriptionOf(files);
      const hit = workspaceIndex.find((item) => item.name === name);
      return hit ? hit.description : "";
    };
    const toggleRef = (name, on2) => setRefs((prev) => {
      const next = new Set(prev);
      if (on2) next.add(name);
      else next.delete(name);
      return next;
    });
    const openEditor = async (name) => {
      setError(null);
      const current = owned.find((skill2) => skill2.name === name);
      if (!current) return;
      if (scope === "global") {
        setEditing({ originalName: name, name, files: { ...current.files || {} } });
        return;
      }
      if (!getWorkspaceSkill) {
        setError(tr("skills.unavailable"));
        return;
      }
      setBusy(true);
      const result = await getWorkspaceSkill(name);
      setBusy(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const skill = result.data && result.data.skill || {};
      setEditing({ originalName: name, name: String(skill.name || name), files: { ...skill.files || {} } });
    };
    const onDirPick = async (event) => {
      const input = event.target;
      const files = Array.from(input && input.files || []);
      if (input) input.value = "";
      if (!files.length) return;
      setBusy(true);
      try {
        const entries2 = await Promise.all(files.map(async (file) => ({ path: file.webkitRelativePath || file.name, content: await file.text() })));
        const built = skillFromUpload(entries2);
        if (!built.ok) {
          setError(built.errors.join("；"));
          return;
        }
        setEditing({ originalName: "", name: built.name, files: built.files });
        setError(null);
      } catch (e) {
        setError(String(e && e.message || e));
      } finally {
        setBusy(false);
      }
    };
    const setFileContent = (path, value) => setEditing((prev) => prev ? { ...prev, files: { ...prev.files, [path]: value } } : prev);
    const removeFile = (path) => setEditing((prev) => {
      if (!prev || path === "SKILL.md") return prev;
      const files = { ...prev.files };
      delete files[path];
      return { ...prev, files };
    });
    const addFile = () => {
      const path = filePath.trim();
      if (!path) return;
      const pathError = skillFilePathError(path);
      if (pathError) {
        setError(pathError);
        return;
      }
      if (editing && Object.prototype.hasOwnProperty.call(editing.files, path)) {
        setError(tr("skills.fileExists"));
        return;
      }
      setEditing((prev) => prev ? { ...prev, files: { ...prev.files, [path]: "" } } : prev);
      setFilePath("");
      setError(null);
    };
    const saveEditing = async () => {
      if (!editing) return;
      const reserved = reservedNames.filter((name) => name !== editing.originalName);
      const checked = validateOwnedSkills([{ name: editing.name || "skill", files: editing.files }], { reservedNames: reserved });
      if (!checked.ok) {
        setError(checked.errors.join("；"));
        return;
      }
      const skill = checked.skills[0];
      if (workspace) {
        if (!saveWorkspaceSkill) {
          setError(tr("skills.unavailable"));
          return;
        }
        setBusy(true);
        if (editing.originalName && editing.originalName !== skill.name && deleteWorkspaceSkill) {
          const removed = await deleteWorkspaceSkill(editing.originalName);
          if (!removed.ok) {
            setBusy(false);
            setError(removed.error);
            return;
          }
        }
        const saved = await saveWorkspaceSkill({ name: skill.name, files: skill.files });
        setBusy(false);
        if (!saved.ok) {
          setError(saved.error);
          return;
        }
        const list = saved.data && saved.data.skills || [];
        setWorkspaceIndex(list.map((item) => ({ name: String(item.name || ""), description: String(item.description || "") })));
        setOwned((prev) => [...prev.filter((item) => item.name !== editing.originalName && item.name !== skill.name), { name: skill.name }].sort((a, b) => a.name.localeCompare(b.name)));
      } else {
        setOwned((prev) => [...prev.filter((item) => item.name !== editing.originalName && item.name !== skill.name), { name: skill.name, files: skill.files }].sort((a, b) => a.name.localeCompare(b.name)));
      }
      setEditing(null);
      setFilePath("");
      setError(null);
    };
    const disownOwned = (name) => {
      setOwned((prev) => prev.filter((item) => item.name !== name));
      setConfirmName("");
      setError(null);
    };
    const removeOwned = async (name) => {
      if (confirmName !== name) {
        setConfirmName(name);
        return;
      }
      setConfirmName("");
      if (workspace) {
        if (!deleteWorkspaceSkill) {
          setError(tr("skills.unavailable"));
          return;
        }
        setBusy(true);
        const removed = await deleteWorkspaceSkill(name);
        setBusy(false);
        if (!removed.ok) {
          setError(removed.error);
          return;
        }
        const list = removed.data && removed.data.skills || [];
        setWorkspaceIndex(list.map((item) => ({ name: String(item.name || ""), description: String(item.description || "") })));
      }
      setOwned((prev) => prev.filter((item) => item.name !== name));
      setError(null);
    };
    const apply3 = () => {
      onApply({
        skills: mergeSkillSelection({
          skills,
          selectedBase: [...refs],
          ownedNames: owned.map((item) => item.name),
          baseNames,
          previousOwnedNames: parseOwnedSkills(ownedSkills).map((item) => item.name)
        }),
        ownedSkills: workspace ? owned.map((item) => ({ name: item.name })) : owned
      });
      onClose();
    };
    const editorView = editing ? h2(
      "div",
      { className: "pl-skill-editor" },
      h2(
        "div",
        { className: "pl-skill-editor-head" },
        h2("h3", null, editing.originalName ? tr("skills.editingExisting") : tr("skills.editingNew")),
        h2("button", { className: "pl-mini", onClick: () => {
          setEditing(null);
          setFilePath("");
          setError(null);
        } }, tr("skills.back"))
      ),
      h2(
        "div",
        { className: "pl-skill-meta" },
        h2("div", { className: "pl-skill-kv" }, h2("span", null, tr("skills.nameLabel")), h2("strong", null, editing.name || "—")),
        h2("div", { className: "pl-skill-kv" }, h2("span", null, tr("skills.descLabel")), h2("span", null, descriptionOf(editing.name, editing.files) || "—"))
      ),
      h2("div", { className: "pl-skill-files" }, Object.keys(editing.files).sort().map((path) => h2(
        "div",
        { className: "pl-skill-file", key: path },
        h2(
          "div",
          { className: "pl-skill-file-head" },
          h2("code", null, path),
          path === "SKILL.md" ? null : h2("button", { className: "pl-mini", onClick: () => removeFile(path) }, tr("skills.fileRemove"))
        ),
        h2("textarea", { className: "pl-textarea pl-skill-file-body", value: editing.files[path], spellCheck: false, "aria-label": path, onChange: (e) => setFileContent(path, e.target.value) })
      ))),
      h2(
        "div",
        { className: "pl-skill-addfile" },
        h2("input", { className: "pl-input", value: filePath, placeholder: tr("skills.fileAddPlaceholder"), "aria-label": tr("skills.fileAddPlaceholder"), onChange: (e) => setFilePath(e.target.value) }),
        h2("button", { className: "pl-mini", disabled: !filePath.trim(), onClick: addFile }, tr("skills.fileAdd"))
      ),
      h2(
        "div",
        { className: "pl-edit-actions" },
        h2("span", { className: "pl-spacer" }),
        h2("button", { className: "pl-button", onClick: () => {
          setEditing(null);
          setFilePath("");
          setError(null);
        } }, tr("common.cancel")),
        h2("button", { className: "pl-button primary", disabled: busy, onClick: saveEditing }, tr("skills.save"))
      )
    ) : null;
    const ownedListView = h2(
      "div",
      { className: "pl-skill-list" },
      owned.length ? owned.map((item) => h2(
        "div",
        { className: "pl-skill-row own", key: item.name },
        h2(
          "div",
          { className: "pl-skill-row-main" },
          h2("div", { className: "pl-skill-name" }, item.name, h2("span", { className: "pl-skill-tag own" }, tr("skills.tagOwn"))),
          descriptionOf(item.name, item.files) ? h2("div", { className: "pl-skill-desc" }, descriptionOf(item.name, item.files)) : null
        ),
        h2(
          "div",
          { className: "pl-skill-row-acts" },
          h2("button", { className: "pl-mini", disabled: busy, onClick: () => openEditor(item.name) }, tr("common.edit")),
          h2("button", { className: "pl-mini", disabled: busy, onClick: () => disownOwned(item.name) }, tr("skills.disown")),
          h2(
            "button",
            { className: "pl-mini", disabled: busy, onClick: () => removeOwned(item.name) },
            confirmName === item.name ? workspace ? tr("skills.confirmDeleteOwn") : tr("skills.confirmDelete") : tr("common.delete")
          )
        )
      )) : h2("div", { className: "pl-agent-note" }, tr("skills.emptyOwn"))
    );
    return h2(
      Modal,
      { onClose, label: tr("skills.configTitle"), scope: true, wide: true },
      h2("h2", null, tr("skills.configTitle")),
      error ? h2("div", { className: "pl-error", style: { marginBottom: 8 } }, error) : null,
      editing ? editorView : h2(
        "div",
        { className: "pl-skill-cols" },
        h2(
          "section",
          { className: "pl-skill-col" },
          h2("div", { className: "pl-skill-col-head" }, h2("h3", null, tr("skills.refTitle"))),
          h2("span", { className: "pl-muted" }, tr("skills.refHint")),
          h2(
            "div",
            { className: "pl-skill-list" },
            baseSkills.length ? baseSkills.map((item) => h2(
              "label",
              { className: "pl-skill-row", key: item.name },
              h2("input", { type: "checkbox", checked: refs.has(item.name), onChange: (e) => toggleRef(item.name, e.target.checked), "aria-label": item.name }),
              h2(
                "div",
                { className: "pl-skill-row-main" },
                h2("div", { className: "pl-skill-name" }, item.name, h2("span", { className: "pl-skill-tag" }, tr("skills.tagRef"))),
                item.description ? h2("div", { className: "pl-skill-desc" }, item.description) : null
              )
            )) : h2("div", { className: "pl-agent-note" }, tr("skills.emptyRef"))
          )
        ),
        h2(
          "section",
          { className: "pl-skill-col" },
          h2(
            "div",
            { className: "pl-skill-col-head" },
            h2("h3", null, tr("skills.ownTitle")),
            h2("button", { className: "pl-mini", disabled: busy, onClick: () => dirRef.current && dirRef.current.click() }, tr("skills.upload"))
          ),
          h2("span", { className: "pl-muted" }, workspace ? tr("skills.ownHintWorkspace") : tr("skills.ownHintGlobal")),
          ownedListView,
          h2("input", { type: "file", ref: dirRef, multiple: true, webkitdirectory: "", style: { display: "none" }, "aria-label": tr("skills.uploadAria"), onChange: onDirPick })
        )
      ),
      h2(
        "div",
        { className: "pl-edit-actions" },
        h2("span", { className: "pl-spacer" }),
        h2("button", { className: "pl-button", onClick: onClose }, tr("common.cancel")),
        editing ? null : h2("button", { className: "pl-button primary", onClick: apply3 }, tr("common.confirm"))
      )
    );
  }
  class SlotGuard extends React.Component {
    constructor(...a) {
      super(...a);
      this.state = {};
    }
    static getDerivedStateFromError(error) {
      return { error };
    }
    componentDidMount() {
      this._plLangOff = () => this.forceUpdate();
      langStore.listeners.add(this._plLangOff);
    }
    componentWillUnmount() {
      langStore.listeners.delete(this._plLangOff);
    }
    componentDidCatch(error, info) {
      const key = "plCrash_" + (this.props.label || "slot");
      try {
        window[key] = String(error && error.stack || error).replace(/https?:\/\/[^\s)]+/g, "URL").slice(0, 1600);
      } catch {
      }
      try {
        window[key + "_tree"] = String(info && info.componentStack || "").slice(0, 1600);
      } catch {
      }
    }
    render() {
      if (this.state.error) {
        return h2(PlRoot, null, h2(
          "div",
          { className: "pl-error" },
          tr("guard.error", { label: this.props.label ? tr(this.props.label) : tr("nav.viewPiLine"), error: String(this.state.error && this.state.error.message || this.state.error) }),
          h2("div", { style: { marginTop: 8 } }, h2("button", { className: "pl-button", onClick: () => this.setState({ error: null }) }, tr("common.retry")))
        ));
      }
      return this.props.children;
    }
  }
  const guarded = (label, component) => (props) => h2(SlotGuard, { label }, h2(component, props));
  function GateCardBody(p) {
    useLang();
    const decision = p?.decision;
    const act = p?.act || (() => {
    });
    const proposal = p?.proposal || {};
    const detailsRaw = proposal.details && typeof proposal.details === "object" ? proposal.details : {};
    const targets = Array.isArray(detailsRaw.reworkTargets) ? detailsRaw.reworkTargets.filter((t) => t && t.nodeId && t.name).slice(0, 5) : [];
    const [busy, setBusy] = useState(null);
    const [pickOpen, setPickOpen] = useState(false);
    const [result, setResult] = useState(null);
    const done = !!decision;
    const run = async (verb, payload = void 0) => {
      if (busy || done) return;
      setBusy(verb);
      setResult(null);
      try {
        const r = await act(verb, payload);
        if (r === void 0) setResult({ ok: false, verb, error: tr("gate.lostReply") });
        else if (r.status === "refused" || r.status === "unconfirmed") setResult({ ok: false, verb, error: String(r.reason || r.status) });
        else setResult({ ok: true, verb });
      } catch (e) {
        setResult({ ok: false, verb, error: String(e?.message || e) });
      } finally {
        setBusy(null);
        setPickOpen(false);
      }
    };
    const busyLabel = (verb) => busy === verb ? tr("gate.working") : null;
    const single = targets.length === 1 ? targets[0] : null;
    const reworkLabel = single ? `${tr("gate.rework")} → ${single.name}` : tr("gate.rework");
    return h2(
      "div",
      { className: "pl-gate-card" },
      /* 宿主把标题＋折叠后的说明作为 `summary` 交给正文自行摆放。 */
      p?.summary != null ? h2("div", { className: "pl-gate-summary" }, p.summary) : h2(
        "div",
        null,
        h2("h3", null, proposal.title || tr("gate.title")),
        h2("p", null, proposal.brief || tr("gate.brief"))
      ),
      h2(
        "div",
        { className: "pl-gate-actions" },
        h2("button", { className: "pl-button primary", disabled: done || !!busy, onClick: () => run("approve") }, busyLabel("approve") || tr("gate.approve")),
        h2("button", {
          className: "pl-button",
          disabled: done || !!busy || targets.length === 0,
          title: targets.length === 0 ? tr("gate.noReworkTarget") : single ? single.name : void 0,
          onClick: () => {
            if (single) run("rework", { targetNodeId: single.nodeId });
            else setPickOpen((v) => !v);
          }
        }, busyLabel("rework") || reworkLabel),
        h2("button", { className: "pl-button", disabled: done || !!busy, onClick: () => run("abort") }, busyLabel("abort") || tr("gate.abort")),
        h2("button", { className: "pl-button", disabled: done || !!busy, onClick: () => run("dismiss") }, tr("gate.dismiss"))
      ),
      pickOpen && targets.length > 1 ? h2(
        "div",
        { className: "pl-gate-targets" },
        targets.map((t) => h2(
          "button",
          { key: t.nodeId, className: "pl-button", disabled: done || !!busy, onClick: () => run("rework", { targetNodeId: t.nodeId }) },
          `${tr("gate.rework")} → ${t.name}`
        ))
      ) : null,
      targets.length === 0 && !done ? h2("div", { className: "pl-gate-hint" }, tr("gate.noReworkTarget")) : null,
      result ? h2(
        "div",
        { className: "pl-gate-result" + (result.ok ? "" : " error") },
        result.ok ? result.verb === "rework" ? tr("gate.reworked") : tr("gate.done") : result.error
      ) : null,
      done ? h2("div", { className: "pl-gate-decision" }, tr("gate.decided", { decision: decision.phase || decision.action || "decided" })) : null
    );
  }
  const decisionBus = {
    listeners: /* @__PURE__ */ new Set(),
    open(target) {
      const first = [...this.listeners][0];
      if (first) first(target);
    },
    subscribe(fn2) {
      this.listeners.add(fn2);
      return () => this.listeners.delete(fn2);
    }
  };
  const EVENT_LABEL = { "node.complete": "gate.approve", "node.rework": "gate.reworked", "task.rework": "gate.reworked", "task.terminate": "gate.abort", "task.terminated": "gate.abort" };
  const clockOf = (ms) => {
    const d = new Date(Number(ms));
    return isNaN(d.getTime()) ? "" : d.toTimeString().slice(0, 5);
  };
  function DecisionPanel({ state, sessionId }) {
    useLang();
    const panelRef = useRef(null);
    const [target, setTarget] = useState(null);
    const [choice, setChoice] = useState("approve");
    const [dest, setDest] = useState(null);
    const [comment, setComment] = useState("");
    const [picked, setPicked] = useState([]);
    const [text2, setText] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [done, setDone] = useState(null);
    useEffect(() => decisionBus.subscribe((t) => {
      setTarget(t);
      setChoice(t.kind === "gate" ? "approve" : "");
      setDest(null);
      setComment("");
      setPicked([]);
      setText("");
      setError(null);
      setDone(null);
    }), []);
    useDialogFocus(panelRef, () => {
      if (!busy) setTarget(null);
    }, !!target);
    if (!target) return null;
    const tasks = state?.tasks || [];
    const asks = state?.asks || [];
    const isGate = target.kind === "gate";
    const task = isGate ? tasks.find((t) => t.id === target.taskId) || null : tasks.find((t) => t.id === target.taskId) || null;
    const node = isGate && task ? (task.nodes || []).find((n) => n.id === target.nodeId) : null;
    const msg = !isGate ? asks.find((m) => m.id === target.messageId) || target.msg || null : null;
    const targets = isGate && task ? (task.edges || []).filter((e) => e.kind === "rework" && e.fromId === target.nodeId).map((e) => {
      const to = (task.nodes || []).find((n) => n.id === e.toId);
      return { nodeId: e.toId, name: to?.name || e.toId, used: e.currentIterations || 0, max: e.maxIterations || 0 };
    }) : [];
    const steps = isGate && task ? (task.nodes || []).filter((n) => n.nodeRole !== "start" && n.nodeRole !== "end") : [];
    const history = isGate && task ? [...task.decisions || []].reverse() : [];
    const close = () => {
      if (!busy) setTarget(null);
    };
    const toggle = (label) => setPicked((p) => msg?.multi ? p.includes(label) ? p.filter((x2) => x2 !== label) : [...p, label] : [label]);
    const answer = picked.length ? msg?.multi ? JSON.stringify(picked) : picked.join("；") : text2.trim();
    const submit = async () => {
      if (busy) return;
      if (isGate && choice === "rework") {
        if (!targets.length) return setError(tr("dp.noTarget"));
        if (!comment.trim()) return setError(tr("dp.commentNeed"));
      }
      if (!isGate && !answer) return setError(tr("dp.answerNeed"));
      setBusy(true);
      setError(null);
      const payload = isGate ? { taskId: target.taskId, nodeId: target.nodeId, verdict: choice, ...choice === "rework" ? { targetNodeId: dest || targets[0]?.nodeId } : {}, ...comment.trim() ? { note: comment.trim() } : {} } : { messageId: target.messageId, answer };
      const r = await postAction("workspace", isGate ? "task.gate" : "ask.answer", payload, sessionId);
      setBusy(false);
      if (!r.ok) return setError(errText(r.error, r.code));
      setDone(isGate ? choice : "answered");
    };
    const Option = (label, desc, on2, onClick, key) => h2(
      "div",
      {
        key,
        className: "pl-dp-opt" + (on2 ? " on" : ""),
        role: "radio",
        "aria-checked": on2,
        tabIndex: 0,
        onClick,
        onKeyDown: (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        }
      },
      h2("span", { className: "dot" }),
      h2("span", { className: "tx" }, h2("span", { className: "l" }, label), desc ? h2("span", { className: "d" }, desc) : null)
    );
    return h2(
      "div",
      { className: "pl-modal pl-modal-dp", onClick: close, role: "presentation" },
      (() => {
        const head = h2(
          "div",
          { className: "pl-dp-head" },
          h2("span", { className: "pl-dp-title" }, isGate ? tr("dp.gateTitle") : tr("dp.askTitle")),
          task ? h2("span", { className: "pl-id" }, task.displayId) : null,
          task ? h2("span", { className: "pl-dp-sub" }, task.title) : null,
          h2("span", { className: "pl-spacer" }),
          h2("button", { className: "pl-button ghost", onClick: close, "aria-label": tr("dp.close") }, "✕")
        );
        const sec = (t) => h2("div", { className: "pl-dp-sec" }, t);
        const isStepDone = (st2) => st2 === "done" || st2 === "completed";
        const flow = h2("div", { className: "pl-dp-flow" }, steps.map((s, i) => [
          i ? h2("span", { key: "l" + s.id, className: "ln" + (isStepDone(s.status) ? " done" : "") }) : null,
          h2("span", { key: s.id, className: "st" + (isStepDone(s.status) ? " done" : "") + (s.id === node?.id ? " cur" : "") }, h2("i"), s.name)
        ]));
        const verdict = String(task?.note?.verdict || node?.prompt || "");
        const left = h2(
          "div",
          null,
          sec(tr("dp.verdict")),
          verdict ? h2("div", { className: "pl-dp-verdict" }, task?.note?.verdict ? verdict : String(node?.prompt || "")) : null,
          node?.prompt && task?.note?.verdict ? h2("div", { className: "pl-dp-check" }, tr("dp.check"), "：", String(node.prompt).replace(/^人看真实效果[:：]?/, "")) : null,
          h2(
            "div",
            { className: "pl-dp-links" },
            task?.note?.report ? h2("span", { className: "pl-chip" }, tr("dp.report"), " · ", String(task.note.report)) : null,
            task?.note?.requirements ? h2("span", { className: "pl-chip" }, tr("dp.requirements")) : null,
            task?.note?.spec ? h2("span", { className: "pl-chip" }, tr("dp.spec")) : null,
            task?.note?.worktree ? h2("span", { className: "pl-chip" }, tr("dp.branch")) : null
          )
        );
        const pickRework = () => {
          setChoice("rework");
          setDest(targets[0]?.nodeId || null);
        };
        const right = h2(
          "div",
          null,
          sec(tr("dp.yourDecision")),
          Option(tr("gate.approve"), tr("dp.approveDesc"), choice === "approve", () => setChoice("approve"), "a"),
          Option(tr("gate.rework"), targets.length ? tr("dp.reworkDesc", { max: targets[0].max }) : tr("dp.noTarget"), choice === "rework", pickRework, "r"),
          choice === "rework" && targets.length > 1 ? h2(
            "div",
            { className: "pl-dp-dest" },
            tr("dp.pickTarget"),
            targets.map((t) => h2("button", { key: t.nodeId, className: "pl-button sm" + (dest === t.nodeId ? " primary" : ""), onClick: () => setDest(t.nodeId) }, t.name))
          ) : null,
          choice === "rework" && targets.length === 1 ? h2("div", { className: "pl-dp-dest one" }, "→ ", targets[0].name, " ", tr("dp.reworkCount", { n: targets[0].used, max: targets[0].max })) : null,
          Option(tr("gate.abort"), tr("dp.abortDesc"), choice === "abort", () => setChoice("abort"), "b"),
          choice === "rework" ? sec(tr("dp.reworkComment")) : null,
          h2("textarea", { className: "pl-dp-text", rows: 3, value: comment, placeholder: tr("dp.reworkPlaceholder"), disabled: busy, onChange: (e) => setComment(e.target.value) }),
          error ? h2("div", { className: "pl-dp-error", role: "alert" }, error) : null,
          done ? h2("div", { className: "pl-dp-done" }, tr("dp.decided")) : null,
          h2(
            "div",
            { className: "pl-dp-bar" },
            h2("button", { className: "pl-button ghost", onClick: close, disabled: busy }, tr("dp.later")),
            h2(
              "button",
              { className: "pl-button primary" + (choice === "rework" ? " warn" : ""), onClick: submit, disabled: busy || !!done },
              busy ? tr("dp.working") : done ? tr("dp.decided") : choice === "approve" ? tr("dp.submitDecision") : choice === "rework" ? tr("dp.submitRework") : tr("gate.abort")
            )
          ),
          history.length ? h2(
            "div",
            { className: "pl-dp-history" },
            sec(tr("dp.history")),
            history.map((e, i) => h2("div", { key: i, className: "h" }, h2("span", { className: "pl-chip" }, clockOf(e.createdAt)), h2("span", null, tr(EVENT_LABEL[e.type])), e.note ? h2("span", { className: "note" }, String(e.note).slice(0, 80)) : null))
          ) : null
        );
        const gateBody = h2("div", { className: "pl-dp-body" }, flow, h2("div", { className: "pl-dp-grid" }, left, right));
        const askBody = h2(
          "div",
          { className: "pl-dp-body" },
          h2(
            "div",
            { className: "pl-dp-meta" },
            tr("dp.askedBy", { name: msg?.fromName || "Agent" }),
            msg?.nodeName ? h2("span", { className: "pl-chip" }, msg.nodeName) : null,
            msg?.status === "expired" ? h2("span", { className: "pl-chip" }, tr("inbox.expired")) : null
          ),
          h2("div", { className: "pl-dp-bg" }, String(msg?.question || "")),
          (msg?.options || []).length ? sec(tr("dp.pick")) : null,
          (msg?.options || []).map((o, i) => Option(o, null, picked.includes(o), () => toggle(o), "o" + i)),
          h2("textarea", { className: "pl-dp-text", rows: 2, value: text2, placeholder: tr("dp.freeText"), disabled: busy || !!done, onChange: (e) => setText(e.target.value) }),
          error ? h2("div", { className: "pl-dp-error", role: "alert" }, error) : null,
          done ? h2("div", { className: "pl-dp-done" }, tr("inbox.answered")) : null,
          h2(
            "div",
            { className: "pl-dp-bar" },
            h2("button", { className: "pl-button ghost", onClick: close, disabled: busy }, tr("dp.later")),
            h2("button", { className: "pl-button primary", onClick: submit, disabled: busy || !!done }, busy ? tr("dp.working") : tr("dp.submitAnswer"))
          )
        );
        const gone = h2(
          "div",
          { className: "pl-dp-body" },
          tr("dp.gone"),
          h2("div", { className: "pl-dp-bar" }, h2("button", { className: "pl-button", onClick: close }, tr("dp.close")))
        );
        const body = !task || (isGate ? !node : !msg) ? gone : isGate ? gateBody : askBody;
        return h2("div", {
          className: "pl-dp-panel" + (isGate ? " wide" : ""),
          ref: panelRef,
          onClick: (e) => e.stopPropagation(),
          role: "dialog",
          "aria-modal": true,
          "aria-label": isGate ? tr("dp.gateTitle") : tr("dp.askTitle")
        }, head, body);
      })()
    );
  }
  function GateGuide({ sessionId, ctx }) {
    useLang();
    const [hidden, setHidden] = useState(() => /* @__PURE__ */ new Set());
    const sid = sessionId || latestWorkspaceSessionId();
    const { state } = usePiline("workspace", sid);
    const states = sid && state ? [state] : [...cache.values()].filter((c) => c.scope === "workspace" && c.state).map((c) => c.state);
    const pending = [];
    states.forEach((st2) => (st2?.tasks || []).forEach((t) => taskHumanBlocked(t).forEach((n) => pending.push({ t, n }))));
    const shown = pending.filter((p) => !hidden.has(p.n.id));
    if (!shown.length) return null;
    const go = (t, n) => {
      const target = { kind: "gate", taskId: t.id, nodeId: n.id };
      decisionBus.open(target);
      try {
        ctx?.sidebarRight?.openTab?.(TAB_ID, {});
      } catch {
      }
      setTimeout(() => decisionBus.open(target), 800);
    };
    return h2(
      "div",
      { className: "pl-guide", role: "region", "aria-label": tr("dp.gateTitle") },
      shown.map(({ t, n }) => h2(
        "div",
        { className: "pl-guide-card", key: n.id },
        h2("span", { className: "pl-badge l1" }, "PiLine"),
        h2(
          "div",
          { className: "pl-guide-tx" },
          h2("div", { className: "l" }, `${t.displayId || ""} ${t.title || ""}`.trim()),
          h2("div", { className: "s" }, tr("guide.waiting", { node: n.name }))
        ),
        h2("button", { className: "pl-button primary sm", onClick: () => go(t, n) }, tr("guide.go")),
        h2("button", { className: "pl-button ghost sm", onClick: () => setHidden((prev) => new Set(prev).add(n.id)), "aria-label": tr("dp.later") }, tr("dp.later"))
      ))
    );
  }
  const SCOPES = ["workspace", "global", "globalDesign"];
  const cache = /* @__PURE__ */ new Map();
  const listeners = Object.fromEntries(SCOPES.map((s) => [s, /* @__PURE__ */ new Set()]));
  function cacheKeyOf(scope, sessionId = void 0) {
    return `${scope}::${scope === "workspace" ? sessionId || "" : ""}`;
  }
  function cacheFor(scope, sessionId = void 0) {
    const key = cacheKeyOf(scope, sessionId);
    let c = cache.get(key);
    if (!c) {
      c = { key, scope, sessionId: scope === "workspace" ? sessionId : void 0, state: null, error: null, loading: false, failed: false, reqToken: 0, updatedAt: null };
      cache.set(key, c);
    }
    return c;
  }
  function latestWorkspaceSessionId() {
    let best = null;
    for (const c of Array.from(cache.values())) {
      if (c.scope !== "workspace" || !c.sessionId) continue;
      if (!best || (c.updatedAt || "") > (best.updatedAt || "")) best = c;
    }
    return best ? best.sessionId : void 0;
  }
  function latestStateOf(scope) {
    let best = null;
    for (const c of Array.from(cache.values())) {
      if (c.scope !== scope || !c.state) continue;
      if (!best || (c.updatedAt || "") > (best.updatedAt || "")) best = c;
    }
    return best ? best.state : null;
  }
  let channel = null;
  function notify(scope, sessionId = void 0) {
    cacheFor(scope, sessionId).updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    for (const fn2 of Array.from(listeners[scope])) {
      try {
        fn2();
      } catch {
      }
    }
  }
  function ensureChannel() {
    if (channel || typeof BroadcastChannel === "undefined") return;
    try {
      channel = new BroadcastChannel("piline:changed");
      channel.onmessage = () => refreshLoadedScopes();
    } catch {
      channel = null;
    }
  }
  function subscribe(scope, fn2) {
    listeners[scope].add(fn2);
    ensureChannel();
    return () => listeners[scope].delete(fn2);
  }
  async function call(path, options = {}) {
    const response = await fetch(path, { credentials: "same-origin", headers: { accept: "application/json", ...options?.body ? { "content-type": "application/json" } : {} }, ...options });
    let body = null;
    try {
      body = await response.json();
    } catch {
      throw new Error(`HTTP ${response.status}`);
    }
    if (!body.ok) {
      const err = new Error(body.error?.message || `HTTP ${response.status}`);
      err.code = body.error?.code;
      throw err;
    }
    return body;
  }
  function pathFor(scope, sessionId) {
    if (scope === "workspace") return "/api/piline/state" + (sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : "");
    if (scope === "global") return "/api/piline/global";
    return "/api/piline/global/state";
  }
  const STATE_ARRAY_KEYS = ["tasks", "agents", "graphs", "instances", "workflows", "taskColumns", "skills", "members"];
  function normalizeState(prev, incoming, scope) {
    const next = incoming && typeof incoming === "object" ? incoming : {};
    const base = prev && typeof prev === "object" ? prev : {};
    const merged = { ...base, ...next };
    const missing = [];
    for (const key of STATE_ARRAY_KEYS) {
      if (Array.isArray(merged[key])) continue;
      merged[key] = Array.isArray(base[key]) ? base[key] : [];
      missing.push(key);
    }
    if (missing.length) {
      try {
        console.warn("[piline] state payload missing arrays:", scope, missing.join(","));
      } catch {
      }
    }
    return merged;
  }
  async function load(scope, sessionId = void 0, opts = {}) {
    const c = cacheFor(scope, sessionId);
    const token = (c.reqToken || 0) + 1;
    c.reqToken = token;
    if (!opts.silent) {
      c.loading = true;
      c.failed = false;
      notify(scope, sessionId);
    }
    try {
      const res = await call(pathFor(scope, sessionId));
      if (c.reqToken !== token) return;
      c.state = normalizeState(c.state, res.data, scope);
      c.error = null;
      c.failed = false;
    } catch (e) {
      if (c.reqToken !== token) return;
      c.error = e.message || String(e);
      c.failed = true;
    }
    if (c.reqToken !== token) return;
    c.loading = false;
    notify(scope, sessionId);
  }
  function refreshLoadedScopes() {
    for (const c of Array.from(cache.values())) if (c.state) load(c.scope, c.sessionId, { silent: true });
  }
  function announceChange() {
    ensureChannel();
    try {
      channel?.postMessage({ t: Date.now() });
    } catch {
    }
  }
  const SSE_STALE_MS = 45e3;
  const SSE_WATCHDOG_TICK_MS = 5e3;
  const SSE_REBUILD_MIN_GAP_MS = 15e3;
  const sseState = {
    opens: 0,
    errors: 0,
    lastRev: null,
    phase: "idle",
    lastEventAt: null,
    /* 最后一帧（含心跳）到达时间：存活判据 */
    reconnects: 0,
    /* 看门狗主动重建次数 */
    lastRebuildAt: 0
  };
  let stream = null;
  let rebuildNeedsRefetch = false;
  function adoptRevision(rev) {
    if (typeof rev !== "number") return;
    if (sseState.lastRev === null || rev > sseState.lastRev) sseState.lastRev = rev;
  }
  function ensureStream() {
    if (stream || typeof EventSource === "undefined") return;
    try {
      stream = new EventSource("/api/piline/events/v2");
      stream.onopen = () => {
        sseState.opens += 1;
        sseState.phase = "open";
        sseState.lastEventAt = Date.now();
        if (rebuildNeedsRefetch) {
          rebuildNeedsRefetch = false;
          refreshLoadedScopes();
        }
      };
      stream.onerror = () => {
        sseState.errors += 1;
        sseState.phase = "reconnecting";
      };
      stream.onmessage = (e) => {
        sseState.lastEventAt = Date.now();
        try {
          const frame = JSON.parse(e.data);
          if (!frame || frame.t === "heartbeat") return;
          if (typeof frame.rev !== "number") return;
          if (sseState.lastRev !== null && frame.rev <= sseState.lastRev) return;
          sseState.lastRev = frame.rev;
          refreshLoadedScopes();
        } catch {
        }
      };
    } catch {
      stream = null;
    }
  }
  function watchdogStream() {
    const last = sseState.lastEventAt;
    if (typeof last !== "number") return;
    const now = Date.now();
    if (now - last <= SSE_STALE_MS) return;
    if (now - sseState.lastRebuildAt < SSE_REBUILD_MIN_GAP_MS) return;
    sseState.lastRebuildAt = now;
    sseState.reconnects += 1;
    sseState.phase = "reconnecting";
    sseState.lastEventAt = now;
    rebuildNeedsRefetch = true;
    try {
      stream?.close();
    } catch {
    }
    stream = null;
    ensureStream();
  }
  async function postAction(scope, type, payload, sessionId = void 0) {
    const path = scope === "workspace" ? "/api/piline/action" : "/api/piline/global/action";
    const target = scope === "global" ? "globalDesign" : scope;
    const readonly = isReadonlyAction(scope === "global" ? "global" : "workspace", type, payload);
    try {
      const res = await call(path, { method: "POST", body: JSON.stringify({ type, payload, sessionId }) });
      if (readonly) return { ok: true, data: res.data };
      const sid = target === "workspace" ? sessionId : void 0;
      const c = cacheFor(target, sid);
      c.state = normalizeState(c.state, res.data, target);
      c.error = null;
      adoptRevision(res.rev);
      notify(target, sid);
      announceChange();
      return { ok: true, data: res.data };
    } catch (e) {
      return { ok: false, error: e.message || String(e), code: e?.code };
    }
  }
  async function skillAction(type, payload, sessionId = void 0) {
    try {
      const res = await call("/api/piline/action", { method: "POST", body: JSON.stringify({ type, payload, sessionId }) });
      adoptRevision(res.rev);
      return { ok: true, data: res.data };
    } catch (e) {
      return { ok: false, error: e && e.message || String(e), code: e && e.code || void 0 };
    }
  }
  async function adoptState(scope, envelope, sessionId = void 0) {
    const c = cacheFor(scope, sessionId);
    c.state = envelope.data;
    c.error = null;
    c.failed = false;
    adoptRevision(envelope.rev);
    notify(scope, sessionId);
    announceChange();
  }
  function usePiline(scope, sessionId = void 0) {
    const [, force] = useState(0);
    useEffect(() => {
      ensureChannel();
      const un2 = subscribe(scope, () => force((x2) => x2 + 1));
      const c2 = cacheFor(scope, sessionId);
      if (!c2.state) load(scope, sessionId);
      return un2;
    }, [scope, sessionId]);
    const c = cacheFor(scope, sessionId);
    const failed = !c.state && (c.failed || c.error);
    return { state: c.state, error: failed ? c.error : null, loading: c.loading, updatedAt: c.updatedAt, reload: () => load(scope, sessionId) };
  }
  let storeTick = 0;
  function useStoreTick() {
    const [tick, setTick] = useState(storeTick);
    useEffect(() => {
      const un2 = subscribe("workspace", () => {
        storeTick += 1;
        setTick(storeTick);
      });
      const un22 = subscribe("global", () => {
        storeTick += 1;
        setTick(storeTick);
      });
      const un3 = subscribe("globalDesign", () => {
        storeTick += 1;
        setTick(storeTick);
      });
      return () => {
        un2();
        un22();
        un3();
      };
    }, []);
    return tick;
  }
  let overlayLive = false;
  const overlayStore = { items: /* @__PURE__ */ new Map(), listeners: /* @__PURE__ */ new Set() };
  function setOverlay(key, node) {
    if (node) overlayStore.items.set(key, node);
    else overlayStore.items.delete(key);
    for (const fn2 of Array.from(overlayStore.listeners)) {
      try {
        fn2();
      } catch {
      }
    }
  }
  function useOverlay() {
    const [, force] = useState(0);
    useEffect(() => {
      const fn2 = () => force((x2) => x2 + 1);
      overlayStore.listeners.add(fn2);
      return () => overlayStore.listeners.delete(fn2);
    }, []);
    return Array.from(overlayStore.items.values());
  }
  function OverlayMount() {
    const items = useOverlay();
    const theme = usePluginTheme();
    useLang();
    if (!items.length) return null;
    return h2("div", { className: "pl-overlay-host", "data-pl-theme": theme.resolved, lang: langAttr() }, items);
  }
  function overlayScopeVars(anchorRef) {
    const el = anchorRef && anchorRef.current;
    const root = el && el.closest ? el.closest(".pl-root") : null;
    const rect = root ? root.getBoundingClientRect() : null;
    return rect ? {
      "--pl-ov-l": rect.left + "px",
      "--pl-ov-t": rect.top + "px",
      "--pl-ov-w": rect.width + "px",
      "--pl-ov-h": rect.height + "px"
    } : {};
  }
  function OverlaySlot({ id, children }) {
    const anchorRef = useRef(null);
    const [scope, bump] = useState(0);
    useEffect(() => {
      const onResize = () => bump((x2) => x2 + 1);
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }, []);
    const sentinel = h2("span", { ref: anchorRef, "aria-hidden": true, style: { display: "none" } });
    useEffect(() => {
      if (!overlayLive) return;
      const scoped = children ? h2("div", { className: "pl-ov-scope", style: overlayScopeVars(anchorRef) }, children) : null;
      setOverlay(id, scoped);
    }, [id, children, scope]);
    useEffect(() => () => {
      if (overlayLive) setOverlay(id, null);
    }, [id]);
    if (overlayLive) return sentinel;
    return children ? h2("div", { className: "pl-ov-scope", style: overlayScopeVars(anchorRef) }, sentinel, children) : null;
  }
  let overlayKeySeq = 0;
  function nextOverlayKey() {
    overlayKeySeq += 1;
    return "pl-overlay-" + overlayKeySeq;
  }
  const FOCUSABLE = 'input,textarea,select,button,[href],[tabindex]:not([tabindex="-1"])';
  function useDialogFocus(panelRef, onClose, active = true) {
    useEffect(() => {
      if (!active) return;
      const panel = panelRef.current;
      const prev = document.activeElement;
      const first = panel ? panel.querySelector(FOCUSABLE) : null;
      if (first) first.focus();
      const onKey = (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
          return;
        }
        if (e.key !== "Tab" || !panel) return;
        const items = Array.from(panel.querySelectorAll(FOCUSABLE)).filter((x2) => !x2.disabled);
        if (!items.length) return;
        const firstItem = items[0], lastItem = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstItem) {
          e.preventDefault();
          lastItem.focus();
        } else if (!e.shiftKey && document.activeElement === lastItem) {
          e.preventDefault();
          firstItem.focus();
        }
      };
      window.addEventListener("keydown", onKey);
      return () => {
        window.removeEventListener("keydown", onKey);
        if (prev && prev.focus) {
          try {
            prev.focus();
          } catch {
          }
        }
      };
    }, [onClose, active]);
  }
  const PL_THEME_MODES = ["auto", "light", "dark"];
  const themeLabel = (mode) => tr("theme." + (PL_THEME_MODES.includes(mode) ? mode : "auto"));
  const PL_THEME_KEY = "piline.theme";
  function readThemeMode() {
    try {
      const v = String(localStorage.getItem(PL_THEME_KEY) || "");
      return PL_THEME_MODES.includes(v) ? v : "auto";
    } catch {
      return "auto";
    }
  }
  function systemPrefersDark() {
    try {
      return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
    } catch {
      return false;
    }
  }
  function resolveThemeMode(mode) {
    return mode === "light" || mode === "dark" ? mode : systemPrefersDark() ? "dark" : "light";
  }
  const themeStore = { mode: readThemeMode(), resolved: "light", listeners: /* @__PURE__ */ new Set() };
  themeStore.resolved = resolveThemeMode(themeStore.mode);
  function notifyTheme() {
    for (const fn2 of Array.from(themeStore.listeners)) {
      try {
        fn2();
      } catch {
      }
    }
  }
  function paintPluginRoots() {
    try {
      for (const el of Array.from(document.querySelectorAll("[data-pl-theme]"))) el.setAttribute("data-pl-theme", themeStore.resolved);
    } catch {
    }
  }
  function setPluginTheme(mode) {
    const next = PL_THEME_MODES.includes(mode) ? mode : "auto";
    themeStore.mode = next;
    themeStore.resolved = resolveThemeMode(next);
    try {
      localStorage.setItem(PL_THEME_KEY, next);
    } catch {
    }
    paintPluginRoots();
    notifyTheme();
    return next;
  }
  function cyclePluginTheme() {
    const i = PL_THEME_MODES.indexOf(themeStore.mode);
    return setPluginTheme(PL_THEME_MODES[(i + 1) % PL_THEME_MODES.length]);
  }
  function usePluginTheme() {
    const [, force] = useState(0);
    useEffect(() => {
      const fn2 = () => force((x2) => x2 + 1);
      themeStore.listeners.add(fn2);
      return () => themeStore.listeners.delete(fn2);
    }, []);
    return themeStore;
  }
  function PlRoot({ className, domRef, children }) {
    const theme = usePluginTheme();
    useLang();
    const localRef = useRef(null);
    const hostRef = domRef || localRef;
    const [narrow, setNarrow] = useState(false);
    useEffect(() => {
      const el = hostRef.current;
      if (!el) return;
      const apply3 = () => setNarrow(el.clientWidth < 620);
      apply3();
      if (typeof ResizeObserver === "undefined") {
        window.addEventListener("resize", apply3);
        return () => window.removeEventListener("resize", apply3);
      }
      const ro = new ResizeObserver(apply3);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);
    return h2("div", { ref: hostRef, className: (className || "pl-root") + (narrow ? " narrow" : ""), "data-pl-theme": theme.resolved, lang: langAttr() }, children);
  }
  const kindRows = (nodes, edges) => wfRows(nodes.map((n) => ({ ...n, key: n.id || n.key })), (edges || []).map((e) => ({ fromKey: e.fromId || e.fromKey, toKey: e.toId || e.toKey, kind: e.kind || "flow" })));
  function Canvas({ nodes, edges, agents, instance, editable, selectedKey, onSelect, layoutOverride }) {
    const layout = useMemo(() => layoutOverride || layoutNodes(nodes), [nodes, layoutOverride]);
    const size = useMemo(() => canvasSize(nodes, layout), [nodes, layout]);
    const pos = useMemo(() => new Map(layout.map((p) => [p.key, p])), [layout]);
    const agentMap = useMemo(() => agents instanceof Map ? agents : agentById(agents || []), [agents]);
    const keyOf = (n) => n.id || n.key;
    const fromKey = (e) => e.fromId || e.fromKey;
    const toKey = (e) => e.toId || e.toKey;
    const paths = [];
    const labels = [];
    const rows = useMemo(() => kindRows(nodes, edges), [nodes, edges]);
    (edges || []).forEach((e, i) => {
      const a = pos.get(fromKey(e)), b = pos.get(toKey(e));
      if (!a || !b) return;
      const kind = e.kind || "flow";
      const p = edgePath(a, b, kind, true, kind === "rework" ? wfReworkBulge(rows, edges, fromKey(e), toKey(e)) : 0);
      paths.push(h2("path", {
        key: "e" + i,
        className: "pl-gedge" + (kind === "rework" ? " loop" : ""),
        markerEnd: kind === "rework" ? "url(#pl-arrow-loop)" : "url(#pl-arrow)",
        d: p.d
      }));
      const label = e.label || (kind === "rework" && e.maxIterations ? tr("canvas.reworkTag", { n: e.maxIterations }) : "");
      if (label) labels.push(h2("text", { key: "l" + i, className: "pl-glabel", x: p.labelX, y: p.labelY + 12, textAnchor: "middle" }, label));
    });
    const cards = (nodes || []).map((n, i) => {
      const key = keyOf(n);
      const p = pos.get(key) || { x: 40 + i * 150, y: 80, role: n.nodeRole || "normal" };
      const marker = n.nodeRole === "start" || n.nodeRole === "end" || n.kind === "marker";
      if (marker) {
        const done = instance && n.status === "done";
        return h2(
          "div",
          {
            key,
            className: "pl-gnode marker " + (n.nodeRole === "start" ? "start" : "end") + (done ? " is-done" : "") + (selectedKey === key ? " sel" : ""),
            style: { left: p.x, top: p.y },
            ...pressable((e) => {
              e.stopPropagation();
              onSelect && onSelect(key);
            })
          },
          h2("div", { className: "marker-icon" }, n.nodeRole === "start" ? "▶" : "■"),
          h2("div", { className: "marker-label" }, n.name || (n.nodeRole === "start" ? tr("canvas.startLabel") : tr("canvas.endLabel"))),
          instance ? h2("span", { className: "gstatus" }, h2(StatusIcon, { status: n.status, size: 13 })) : null
        );
      }
      const statusCls = instance ? n.status === "done" ? "is-done" : n.status === "running" ? "is-run" : n.status === "blocked" ? "is-block" : "" : "";
      const agent = agentMap ? agentMap.get(n.assigneeAgentId || n.agentId) : null;
      return h2(
        "div",
        {
          key,
          className: "pl-gnode " + statusCls + (selectedKey === key ? " sel" : ""),
          style: { left: p.x, top: p.y },
          ...pressable((e) => {
            e.stopPropagation();
            onSelect && onSelect(key);
          })
        },
        instance ? h2("span", { className: "gstatus" }, h2(StatusIcon, { status: n.status, size: 16 })) : null,
        h2("div", { className: "gname" }, n.displayId ? `${n.displayId} ` : "", n.name, n.nodeRole === "normal" ? h2(NodeKindIcon, { kind: n.kind, size: 10 }) : null),
        h2(
          "div",
          { className: "gagent" },
          agent ? [h2(Avatar, { agent, key: "a" }), h2("span", { key: "n" }, agent.displayName || agent.name)] : h2("span", null, instance ? tr("canvas.unassigned") : n.assigneeKind === "l1_owner" ? tr("canvas.l1Owner") : tr("canvas.noAgent"))
        ),
        editable ? h2("div", { className: "gprompt", title: n.prompt || void 0 }, n.prompt || tr("canvas.noPrompt")) : null,
        editable ? h2("div", { className: "gxy" }, `x ${Math.round(p.x)} · y ${Math.round(p.y)}`) : null
      );
    });
    return h2(
      "div",
      {
        className: "pl-canvas-wrap",
        onClick: () => onSelect && onSelect(null),
        role: "application",
        "aria-label": instance ? tr("canvas.instanceTitle") : tr("canvas.defTitle")
      },
      h2(
        "div",
        { className: "pl-canvas", style: { width: size.w, height: size.h } },
        h2(
          "svg",
          { className: "pl-edges", viewBox: `0 0 ${size.w} ${size.h}`, preserveAspectRatio: "none", "aria-hidden": true },
          h2(
            "defs",
            null,
            h2(
              "marker",
              { id: "pl-arrow", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" },
              h2("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "var(--dsw-alias-label-secondary)" })
            ),
            h2(
              "marker",
              { id: "pl-arrow-loop", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" },
              h2("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "var(--dsw-alias-state-warn-primary)" })
            )
          ),
          paths,
          labels
        ),
        cards
      )
    );
  }
  function CanvasLegend() {
    return h2(
      "div",
      { style: { display: "flex", gap: 12, alignItems: "center", color: "var(--dsw-alias-label-secondary)", fontSize: "var(--pl-font-xs)", flexWrap: "wrap" } },
      ["todo", "running", "done", "blocked", "terminated"].map((s) => h2("span", { key: s, style: { display: "inline-flex", gap: 4, alignItems: "center" } }, h2(StatusIcon, { status: s, size: 14 }), statusText(s)))
    );
  }
  function FitToBox({ children, mode = "contain" }) {
    const boxRef = useRef(null);
    const [fit, setFit] = useState({ scale: 1, dx: 0, dy: 0 });
    useEffect(() => {
      const box = boxRef.current;
      if (!box) return;
      const measure = () => {
        const inner2 = box.firstElementChild;
        if (!inner2) return;
        const cw = inner2.scrollWidth || inner2.offsetWidth || 1;
        const ch = inner2.scrollHeight || inner2.offsetHeight || 1;
        const aw = box.clientWidth, ah = box.clientHeight;
        if (!aw || !ah) return;
        if (mode === "width") {
          setFit({ scale: Math.min(1, aw / Math.max(1, cw)), dx: 0, dy: 0 });
          return;
        }
        setFit(fitCenter(aw, ah, cw, ch));
      };
      measure();
      if (typeof ResizeObserver === "undefined") return;
      const ro = new ResizeObserver(measure);
      ro.observe(box);
      const inner = box.firstElementChild;
      if (inner) ro.observe(inner);
      return () => ro.disconnect();
    }, [children, mode]);
    if (mode === "width") {
      return h2(
        "div",
        { className: "pl-fit pl-fit-scroll", ref: boxRef },
        h2("div", { className: "pl-fit-natural", style: { transform: `scale(${fit.scale})` } }, children)
      );
    }
    return h2(
      "div",
      { className: "pl-fit", ref: boxRef },
      h2("div", { className: "pl-fit-inner", style: { transform: `translate(-50%, -50%) scale(${fit.scale})` } }, children)
    );
  }
  function TaskCanvas({ task, agents, onClose, backLabel }) {
    return h2(
      React.Fragment,
      null,
      h2(
        "div",
        { className: "pl-instance-band" },
        h2("span", { className: "pl-id" }, task.displayId),
        h2("strong", null, task.title),
        statusCell(task.status),
        progress(task.nodes),
        task.priority != null && priorityBadge(task.priority) ? h2("span", { className: "pl-pri p" + task.priority }, "P" + task.priority) : null,
        task.cycle ? h2("span", { className: "pl-cycle" }, task.cycle) : null,
        h2("span", { className: "pl-time", title: timeTitle(task.updatedAt) }, tr("common.updatedAge", { age: relativeTime(task.updatedAt) || "—" })),
        h2("span", { className: "pl-spacer" }),
        h2("button", { className: "pl-mini", onClick: onClose }, backLabel || tr("common.closeCanvas"))
      ),
      h2(
        "div",
        { className: "pl-canvas-wrap", style: { marginBottom: 12 } },
        h2(Canvas, { nodes: task.nodes || [], edges: task.edges || [], agents, instance: true }),
        h2(
          "div",
          { className: "pl-canvas-foot" },
          h2(CanvasLegend, null),
          h2("span", null, tr("canvas.instanceHint"))
        )
      ),
      h2("div", { className: "pl-snap-note" }, tr("canvas.instanceSnapshot"))
    );
  }
  function ageText(updatedAt, now = Date.now()) {
    if (!updatedAt) return "";
    const ts = updatedAt instanceof Date ? updatedAt.getTime() : new Date(updatedAt).getTime();
    if (!Number.isFinite(ts)) return "";
    return friendlyLabel(friendlyTime(ts, now));
  }
  function EscapeCatch({ onEscape }) {
    useEffect(() => {
      const f = (e) => {
        if (e.key === "Escape") onEscape();
      };
      window.addEventListener("keydown", f);
      return () => window.removeEventListener("keydown", f);
    }, [onEscape]);
    return null;
  }
  function useTick(ms) {
    const [, set] = useState(0);
    useEffect(() => {
      const t = setInterval(() => set((x2) => x2 + 1), ms);
      return () => clearInterval(t);
    }, [ms]);
  }
  function LiveBadge({ updatedAt }) {
    useTick(1e3);
    const phase = sseState.phase;
    const live = phase === "open";
    const waiting = phase === "reconnecting";
    const age = updatedAt ? ageText(updatedAt) : null;
    const text2 = live ? age ? tr("live.badge.live", { age }) : tr("live.plain.live") : waiting ? age ? tr("live.badge.reconnect", { age }) : tr("live.badge.reconnect", { age: "—" }) : age ? tr("live.badge.offline", { age }) : tr("live.plain.offline");
    const title = live ? tr("live.tooltip.live") : waiting ? tr("live.tooltip.reconnect") : tr("live.tooltip.offline");
    return h2("button", {
      type: "button",
      className: "pl-live" + (live ? " on" : "") + (waiting ? " wait" : ""),
      title,
      "aria-label": title,
      onClick: () => refreshLoadedScopes()
    }, h2("span", { className: "dot", "aria-hidden": true }), h2("span", null, text2));
  }
  function ThemeIcon({ mode }) {
    const box = { width: 14, height: 14, viewBox: "0 0 14 14", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, focusable: "false" };
    if (mode === "light") {
      return h2(
        "svg",
        box,
        h2("circle", { cx: 7, cy: 7, r: 3 }),
        h2("path", { d: "M7 1.2v1.5M7 11.3v1.5M1.2 7h1.5M11.3 7h1.5M2.9 2.9l1.1 1.1M10 10l1.1 1.1M11.1 2.9L10 4M4 10l-1.1 1.1" })
      );
    }
    if (mode === "dark") {
      return h2("svg", box, h2("path", { d: "M11 2.6A6 6 0 1 0 13.4 11A5 5 0 0 1 11 2.6" }));
    }
    return h2(
      "svg",
      box,
      h2("circle", { cx: 7, cy: 7, r: 5.5 }),
      h2("path", { d: "M7 1.5a5.5 5.5 0 0 1 0 11z", fill: "currentColor", stroke: "none" })
    );
  }
  function ThemeButton() {
    const theme = usePluginTheme();
    const mode = theme.mode || "auto";
    const label = themeLabel(mode);
    return h2(
      "button",
      {
        type: "button",
        className: "pl-theme-btn" + (mode === "auto" ? "" : " on"),
        title: tr("theme.ariaCycle", { mode: tr("theme." + mode) }),
        "aria-label": tr("theme.ariaCycle", { mode: tr("theme." + mode) }),
        onClick: () => cyclePluginTheme()
      },
      h2(ThemeIcon, { mode }),
      h2("span", { className: "t" }, label)
    );
  }
  async function runTask(act, taskId, setToast, ctx = null, sessionId = null, task = null) {
    const label = task ? `${task.displayId || ""} ${task.title || ""}`.trim() : "";
    const instruction = tr("tasks.startInstruction", { id: taskId, label: label || taskId });
    if (ctx && sessionId) {
      const put = appendToComposer(ctx, sessionId, instruction);
      if (put && put.ok) {
        if (setToast) setToast({ text: tr("toast.taskStartFilled") });
        return { ok: true, filled: true };
      }
    }
    let r = await act("task.run", { taskId }, null);
    if (!r.ok && /Unknown action/i.test(r.error || "")) {
      r = await act("task.start", { taskId }, tr("toast.taskStartedFallback"));
      return r;
    }
    if (r.ok) {
      if (setToast) setToast({ text: tr("toast.taskStarted") });
    }
    return r;
  }
  function WorkspacePanel({ sessionId, compact = false, ctx }) {
    const theme = usePluginTheme();
    useLang();
    const { state, error, reload, updatedAt } = usePiline("workspace", sessionId);
    const [tab, setTab] = useState("tasks");
    const [busy, setBusy] = useState(false);
    const [toast, setToast] = useState(null);
    const [selectedGraph, setSelectedGraph] = useState(null);
    const [detail, setDetail] = useState(null);
    const [editTask, setEditTask] = useState(null);
    const [dialog, setDialog] = useState(null);
    const [newTaskOpen, setNewTaskOpen] = useState(false);
    const [canvasTaskId, setCanvasTaskId] = useState(null);
    const [moreOpen, setMoreOpen] = useState(false);
    const [treeW, setTreeW] = useState(320);
    const rootRef = useRef(null);
    const overlayKeyRef = useRef(null);
    if (!overlayKeyRef.current) overlayKeyRef.current = nextOverlayKey();
    const [headNarrow, setHeadNarrow] = useState(false);
    useEffect(() => {
      const el = rootRef.current;
      if (!el) return;
      const apply3 = () => setHeadNarrow(el.clientWidth < 620);
      apply3();
      if (typeof ResizeObserver === "undefined") {
        window.addEventListener("resize", apply3);
        return () => window.removeEventListener("resize", apply3);
      }
      const ro = new ResizeObserver(apply3);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);
    const tick = useStoreTick();
    const tickAtEdit = useRef(null);
    useEffect(() => {
      if (!toast || toast.sticky) return;
      const t = setTimeout(() => setToast(null), toast.kind === "error" ? 6e3 : 2600);
      return () => clearTimeout(t);
    }, [toast]);
    const draftOpen = !!dialog || !!editTask || newTaskOpen;
    useEffect(() => {
      if (draftOpen) {
        if (tickAtEdit.current === null) tickAtEdit.current = tick;
      } else tickAtEdit.current = null;
    }, [draftOpen, tick]);
    const dataMoved = draftOpen && tickAtEdit.current !== null && tick > tickAtEdit.current;
    const act = useCallback(async (type, payload, doneMessage, errorKind) => {
      setBusy(true);
      const result = await postAction("workspace", type, payload, sessionId);
      setBusy(false);
      if (result.ok) {
        if (doneMessage !== false) setToast({ text: doneMessage || tr("toast.updated") });
        return { ok: true, data: result.data };
      }
      setToast({ text: errText(result.error, result.code), kind: "error" });
      return result;
    }, [sessionId]);
    const agents = state ? agentById(state.agents) : /* @__PURE__ */ new Map();
    const openTask = (task) => setDetail(task);
    const startTask = (id) => runTask(act, id, setToast, ctx, sessionId, (state?.tasks || []).find((t) => t.id === id) || null);
    const publishedGraphs = (state?.graphs || []).filter((g) => g.versionStatus === "published");
    const createTask = () => {
      setNewTaskOpen(true);
    };
    const submitNewTask = async (values) => {
      const before = new Set((state?.tasks || []).map((t) => t.id));
      const payload = { graphId: values.graphId, title: values.title, description: values.description, priority: values.priority === "" ? 2 : Number(values.priority) };
      if (values.cycle) payload.cycle = values.cycle;
      const r = await act("task.create", payload, tr("toast.taskCreated"));
      if (r.ok) {
        setNewTaskOpen(false);
        const created = (r.data && r.data.tasks || []).find((t) => !before.has(t.id));
        if (created) setDetail(created);
      }
      return r;
    };
    const saveTaskEdit = async (values) => {
      const payload = { taskId: editTask.id, title: values.title, description: values.description };
      if (values.priority !== "") payload.priority = Number(values.priority);
      else payload.priority = null;
      payload.cycle = values.cycle || null;
      const r = await act("task.update", payload, tr("toast.taskUpdated"));
      if (!r.ok && /Unknown action/i.test(r.error || "")) {
        setToast({ text: tr("toast.updateUnsupported"), kind: "error" });
        return { ok: false };
      }
      if (r.ok) setEditTask(null);
      return r;
    };
    if (error && !state) return h2(PlRoot, { className: "pl-root" + (compact ? " compact" : "") }, h2("div", { className: "pl-error" }, tr("toast.loadErrorTasks", { error }), h2("div", { style: { marginTop: 8 } }, h2("button", { className: "pl-button primary", onClick: reload }, tr("common.retry")))));
    if (!state) return h2(PlRoot, { className: "pl-root" + (compact ? " compact" : "") }, h2("div", { className: "pl-skel", "aria-label": tr("common.loading") }, [0, 1, 2].map((i) => h2("div", { key: i, className: "pl-skel-row" }))));
    const overlayKey = overlayKeyRef.current;
    const decisionCount = (Array.isArray(state.asks) ? state.asks.length : 0) + (state.tasks || []).reduce((acc, t) => acc + taskHumanBlocked(t).length, 0);
    const detailTask = detail ? state.tasks.find((t) => t.id === detail.id) || detail : null;
    const canvasTask = canvasTaskId ? state.tasks.find((t) => t.id === canvasTaskId) : null;
    const treeData = Array.isArray(state.agentTree) ? state.agentTree : state.agentTree?.roots || state.agentTree?.flat || null;
    return h2(
      PlRoot,
      { domRef: rootRef, className: "pl-root" + (compact ? " compact" : "") },
      h2(DecisionPanel, { state, sessionId }),
      h2(
        "div",
        { className: "pl-head" },
        h2("div", { className: "pl-brand" }, h2(Icon, { size: 16 }), h2("div", null, h2("h1", null, "PiLine"), h2("p", null, tr("nav.pageTasks")))),
        h2(
          "div",
          { className: "pl-tabs", role: "tablist", "aria-label": tr("nav.viewPiLine") },
          ["tasks", "workflows", "agents", "skills", "settings"].map((key) => h2("button", { key, role: "tab", "aria-selected": tab === key, className: tab === key ? "on" : "", onClick: () => {
            setTab(key);
            setDetail(null);
            setCanvasTaskId(null);
            setEditTask(null);
            setDialog(null);
            setNewTaskOpen(false);
            if (key === "workflows" && !selectedGraph) setSelectedGraph(state.graphs[0]?.id || null);
          } }, key === "tasks" ? h2(React.Fragment, null, tr("nav.tabTasks"), decisionCount ? h2("span", { className: "pl-tab-badge" }, decisionCount > 99 ? "99+" : decisionCount) : null) : key === "workflows" ? tr("nav.tabWorkflows") : key === "agents" ? tr("nav.tabAgents") : key === "skills" ? tr("nav.tabSkills") : tr("nav.tabSettings")))
        ),
        h2("div", { className: "pl-spacer" }),
        /* §6.3：任务页一级页头右侧只放三件——实时徽标 / 主题 / 语言；新建任务只在工具条。
           窄头部（<620px）把主题与语言收进同一个 ⋯ 菜单，宽屏并排，全程只有一个按钮。 */
        h2(
          "div",
          { className: "pl-tools" },
          h2(LiveBadge, { updatedAt }),
          h2("span", { className: "pl-vdiv", "aria-hidden": true }),
          headNarrow ? h2(
            "div",
            { className: "pl-addwrap" },
            h2("button", { className: "pl-button", "aria-haspopup": "menu", "aria-expanded": moreOpen, onClick: () => setMoreOpen((v) => !v), "aria-label": tr("tasks.moreTools"), title: tr("tasks.moreTools") }, "⋯"),
            moreOpen ? h2(
              "div",
              { className: "pl-menu", role: "menu", "aria-label": tr("tasks.moreTools") },
              h2(ThemeButton),
              h2(LangButton)
            ) : null
          ) : null,
          !headNarrow ? h2(ThemeButton) : null,
          !headNarrow ? h2(LangButton) : null
        )
      ),
      /* Esc closes the more-tools menu when open. */
      moreOpen ? h2(EscapeCatch, { onEscape: () => setMoreOpen(false) }) : null,
      dataMoved ? h2(
        "div",
        { className: "pl-fresh" },
        h2("span", null, tr("common.dataMovedGuard")),
        h2("button", { className: "pl-mini", onClick: reload }, tr("common.viewLatest"))
      ) : null,
      tab === "tasks" ? h2("div", { className: "pl-page pl-page-tasks" }, h2(TaskWorkspace, { state, agents, act, busy, openTask, setToast, sessionId, openWorkflow: (id) => {
        setSelectedGraph(id);
        setTab("workflows");
      }, createTask, runTask: startTask, canvasTaskId, setCanvasTaskId, canvasTask, ctx, treeW, setTreeW })) : null,
      tab === "workflows" ? h2("div", { className: "pl-page pl-page-workflows" }, state ? h2(WorkflowWorkspace, {
        scope: "workspace",
        graphs: state.graphs || [],
        agents: state.agents || [],
        sessionId,
        act,
        busy,
        setToast,
        setDialog,
        selectedId: selectedGraph,
        onSelect: setSelectedGraph,
        ctx,
        surface: "sidebar"
      }) : h2("div", { className: "pl-skel", "aria-label": tr("common.loadingWorkflow") }, [0, 1, 2].map((i) => h2("div", { key: i, className: "pl-skel-row" })))) : null,
      tab === "agents" ? h2("div", { className: "pl-page pl-page-agents" }, h2(AgentPage, {
        scope: "workspace",
        agents: state.agents || [],
        graphs: state.graphs || [],
        act,
        busy,
        sessionId,
        copyAgent: (a) => act("agent.instantiate", { agentId: a.sourceId || String(a.id).slice("shared:agent:".length) }, tr("toast.copiedWorkspace"))
      })) : null,
      tab === "skills" ? h2("div", { className: "pl-page pl-page-skills" }, h2(SkillsPage, { scope: "workspace", sessionId })) : null,
      tab === "settings" ? h2("div", { className: "pl-page pl-page-settings" }, h2(WorkspaceSettingsPage, { state, act, busy, setToast, ctx })) : null,
      /* 任务详情抽屉＝插件页面内浮层（§6.6）：直接挂在 .pl-root 内，自身按 .pl-root
         可见矩形 fixed 定位，不经宿主 shell.overlay。 */
      detailTask ? h2(TaskDetail, {
        task: detailTask,
        agents,
        act,
        busy,
        tick,
        setToast,
        sessionId,
        workspacePath: state && state.workspace ? state.workspace.path : "",
        close: () => setDetail(null),
        /* §6.6：编辑走现有任务编辑对话框；抽屉不关，保存成功后由 store 刷新抽屉内容。 */
        onEdit: (t) => setEditTask(t),
        editOpen: !!editTask && !!detailTask && editTask.id === detailTask.id,
        runTask: startTask,
        ctx,
        leaderSessionId: (state.instances || []).find((i) => i.taskId === detailTask.id && i.isTaskOwner)?.sessionId || null
      }) : null,
      /* 其余模态走宿主 shell.overlay 插槽（OverlaySlot 发布，OverlayMount 消费）；
         注入失败时 OverlaySlot 回落为面板内原位渲染。 */
      h2(
        OverlaySlot,
        { id: overlayKey },
        editTask ? h2(Prompt, {
          heading: tr("tasks.editTitle", { id: editTask.displayId }),
          confirmText: tr("common.save"),
          busy,
          onClose: () => setEditTask(null),
          onSubmit: saveTaskEdit,
          fields: [
            { key: "title", label: tr("tasks.titleField"), type: "text", required: true, value: editTask.title },
            { key: "priority", label: tr("tasks.priorityField"), type: "select", options: [{ value: "", label: tr("tasks.notSet") }, ...[0, 1, 2, 3, 4].map((p) => ({ value: String(p), label: priorityLabel(p) }))], value: priorityBadge(editTask.priority) ? String(editTask.priority) : "" },
            { key: "cycle", label: tr("tasks.cycleField"), type: "text", value: editTask.cycle || "" },
            { key: "description", label: tr("tasks.descLabel"), type: "textarea", value: editTask.description || "" }
          ]
        }) : null,
        newTaskOpen ? h2(NewTaskDialog, {
          published: publishedGraphs,
          busy,
          onClose: () => setNewTaskOpen(false),
          onCreate: submitNewTask,
          onGoWorkflows: () => {
            setNewTaskOpen(false);
            setSelectedGraph(state.graphs[0]?.id || null);
            setTab("workflows");
          }
        }) : null,
        dialog ? h2(Prompt, { ...dialog, busy, onClose: () => setDialog(null) }) : null
      ),
      toast ? h2(Toast, { text: toast.text ?? toast, kind: toast.kind }) : null
    );
  }
  const taskNormalNodes = (t) => (t?.nodes || []).filter((n) => n.nodeRole === "normal");
  const taskHumanBlocked = (t) => (t?.nodes || []).filter((n) => n.status === "blocked" && n.blockedReason === "human");
  const taskAnyBlocked = (t) => (t?.nodes || []).some((n) => n.status === "blocked");
  function taskCurrentNode(t) {
    const normal = taskNormalNodes(t);
    return normal.find((n) => n.status === "running") || normal.find((n) => n.status === "blocked") || normal.find((n) => n.status !== "done" && n.status !== "terminated" && n.isReady) || null;
  }
  function taskSegments(t) {
    const normal = taskNormalNodes(t);
    const count = (st2) => normal.filter((n) => n.status === st2).length;
    const done = count("done"), running = count("running"), blocked = count("blocked");
    return { total: normal.length, done, running, blocked, todo: Math.max(0, normal.length - done - running - blocked) };
  }
  function TaskProgress({ task }) {
    const st2 = taskSegments(task);
    const pct = (c) => st2.total ? c / st2.total * 100 : 0;
    const seg = (cls, n) => n > 0 ? h2("i", { key: cls, className: cls, style: { width: pct(n) + "%" } }) : null;
    return h2(
      "div",
      { className: "pl-task-progress" },
      h2(
        "div",
        { className: "pl-task-progress-bar", "aria-hidden": true },
        st2.total ? [seg("done", st2.done), seg("running", st2.running), seg("blocked", st2.blocked), seg("todo", st2.todo)] : h2("i", { className: "todo", style: { width: "100%" } })
      ),
      h2("span", { className: "pl-task-progress-txt" }, `${st2.done}/${st2.total}`)
    );
  }
  function DecisionInbox({ state, act, busy, openTask }) {
    const [picked, setPicked] = useState({});
    const [textAnswer, setTextAnswer] = useState({});
    const asks = Array.isArray(state.asks) ? state.asks : [];
    const humanPending = [];
    (state.tasks || []).forEach((t) => taskHumanBlocked(t).forEach((n) => humanPending.push({ t, n })));
    if (!asks.length && !humanPending.length) return null;
    const toggle = (id, label, multi) => setPicked((pp) => {
      const cur = pp[id] || [];
      if (!multi) return { ...pp, [id]: [label] };
      return { ...pp, [id]: cur.includes(label) ? cur.filter((x2) => x2 !== label) : [...cur, label] };
    });
    const submit = async (m) => {
      const sel = picked[m.id] || [];
      const text2 = String(textAnswer[m.id] || "").trim();
      const answer = sel.length ? m.multi ? JSON.stringify(sel) : sel.join("；") : text2;
      if (!answer) return;
      await act("ask.answer", { messageId: m.id, answer }, tr("inbox.answered"));
    };
    return h2(
      "div",
      { className: "pl-inbox", role: "region", "aria-label": tr("inbox.title") },
      h2(
        "div",
        { className: "pl-inbox-head" },
        h2("span", { className: "pl-inbox-badge" }, asks.length + humanPending.length),
        tr("inbox.title")
      ),
      /* Block layout: title-line / meta-line / question / options / input row.
         Human-gate rows and ask rows share the same structure. */
      humanPending.map(({ t, n }) => h2(
        "button",
        { key: "h" + n.id, className: "pl-inbox-row", onClick: () => decisionBus.open({ kind: "gate", taskId: t.id, nodeId: n.id }) },
        h2(
          "span",
          { className: "pl-inbox-title" },
          h2("span", { className: "pl-id" }, t.displayId),
          h2("span", { className: "pl-inbox-q" }, t.title),
          n.name ? h2("span", { className: "pl-inbox-node" }, n.name) : null,
          h2("span", { className: "pl-inbox-expired" }, tr("inbox.humanNode"))
        ),
        h2("span", { className: "pl-inbox-meta" }, h2("span", null, relativeTime(t.updatedAt) || ""))
      )),
      asks.map((m) => h2(
        "div",
        { className: "pl-inbox-row", key: m.id },
        h2(
          "span",
          { className: "pl-inbox-title" },
          h2("span", { className: "pl-id" }, m.taskTitle || "—"),
          h2("span", { className: "pl-inbox-q" }, m.nodeName || ""),
          m.status === "expired" ? h2("span", { className: "pl-inbox-expired" }, tr("inbox.expired")) : null
        ),
        h2(
          "span",
          { className: "pl-inbox-meta" },
          h2("span", null, tr("inbox.askBy", { name: m.fromName || "Agent" })),
          h2("span", null, relativeTime(m.createdAt) || "")
        ),
        h2("button", { className: "pl-inbox-q as-btn", onClick: () => decisionBus.open({ kind: "ask", messageId: m.id, taskId: m.taskId, msg: m }) }, m.question),
        (m.options || []).length ? h2(
          "span",
          { className: "pl-inbox-opts" },
          m.options.map((o) => h2("button", {
            key: o,
            className: "pl-button" + ((picked[m.id] || []).includes(o) ? " primary" : ""),
            disabled: busy,
            onClick: () => toggle(m.id, o, m.multi)
          }, o))
        ) : null,
        h2(
          "span",
          { className: "pl-inbox-actions" },
          h2("input", { className: "pl-inbox-text", placeholder: tr("inbox.textPlaceholder"), value: textAnswer[m.id] || "", disabled: busy, onChange: (e) => setTextAnswer((pp) => ({ ...pp, [m.id]: e.target.value })) }),
          h2("button", { className: "pl-button primary", disabled: busy || !((picked[m.id] || []).length || String(textAnswer[m.id] || "").trim()), onClick: () => submit(m) }, tr("inbox.submit"))
        )
      ))
    );
  }
  const statusBadge = (s) => h2("span", { className: "pl-sbadge " + (s || "") }, statusText(s));
  const taskRank = (t) => taskHumanBlocked(t).length ? 0 : taskAnyBlocked(t) ? 1 : t.status === "running" ? 2 : t.status === "todo" ? 3 : 4;
  const taskCountText = (n) => pluralText(n, tr("tasks.groupCountOne"), tr("tasks.groupCount"));
  function groupAggregate(groupTasks) {
    const pending = groupTasks.filter((t) => taskHumanBlocked(t).length).length;
    const blocked = groupTasks.filter((t) => !taskHumanBlocked(t).length && taskAnyBlocked(t)).length;
    const running = groupTasks.filter((t) => !taskAnyBlocked(t) && t.status === "running").length;
    const todo = groupTasks.filter((t) => !taskAnyBlocked(t) && t.status === "todo").length;
    const parts2 = [];
    if (pending) parts2.push(tr("tasks.aggPending", { n: pending }));
    if (blocked) parts2.push(tr("tasks.aggBlocked", { n: blocked }));
    if (running) parts2.push(tr("tasks.aggRunning", { n: running }));
    if (todo) parts2.push(tr("tasks.aggTodo", { n: todo }));
    return parts2.slice(0, 2).join(" · ");
  }
  const taskMatches = (t, q) => !q || [t.title, t.displayId, t.graphName].some((v) => String(v || "").toLowerCase().includes(q));
  function NewTaskDialog({ published, busy, onClose, onCreate, onGoWorkflows }) {
    const own = (published || []).filter((g) => !isShared(g.id));
    const first = own[0] || null;
    const [graphId, setGraphId] = useState(first ? first.id : "");
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [priority, setPriority] = useState("2");
    const [cycle, setCycle] = useState("");
    const [error, setError] = useState(null);
    const submit = async () => {
      if (!String(title).trim()) {
        setError(tr("validation.requiredField", { field: tr("tasks.titleField") }));
        return;
      }
      if (!String(description).trim()) {
        setError(tr("validation.requiredField", { field: tr("tasks.descLabel") }));
        return;
      }
      const r = await onCreate({ graphId, title: title.trim(), description, priority, cycle: cycle.trim() });
      if (r && r.ok === false) setError(errText(r.error, r.code));
    };
    const options = (list) => list.map((g) => h2("option", { key: g.id, value: g.id }, g.version ? `${g.name} v${g.version}` : g.name));
    return h2(
      Modal,
      { onClose, label: tr("tasks.newTask") },
      h2("h2", null, tr("tasks.newTask")),
      !own.length ? h2(
        React.Fragment,
        null,
        h2("div", { className: "pl-newtask-note" }, tr("tasks.newTaskBlocked")),
        h2(
          "div",
          { className: "pl-newtask-actions" },
          h2("button", { className: "pl-button", onClick: onClose }, tr("common.cancel")),
          h2("button", { className: "pl-button primary", onClick: () => {
            onGoWorkflows();
          } }, tr("tasks.goWorkflows"))
        )
      ) : h2(
        React.Fragment,
        null,
        h2(
          Field,
          { id: "pl-newtask-graph", label: tr("tasks.workflowField") },
          h2(
            "select",
            { id: "pl-newtask-graph", className: "pl-select", value: graphId, onChange: (e) => setGraphId(e.target.value) },
            h2("optgroup", { label: tr("workflows.srcOwn") }, options(own))
          )
        ),
        h2(
          Field,
          { id: "pl-newtask-title", label: tr("tasks.titleRequired") },
          h2("input", { id: "pl-newtask-title", className: "pl-input", value: title, placeholder: tr("tasks.titlePlaceholder"), "aria-required": "true", onChange: (e) => setTitle(e.target.value) })
        ),
        h2(
          Field,
          { id: "pl-newtask-priority", label: tr("tasks.priorityField") },
          h2(
            "select",
            { id: "pl-newtask-priority", className: "pl-select", value: priority, onChange: (e) => setPriority(e.target.value) },
            [0, 1, 2, 3, 4].map((pr2) => h2("option", { key: pr2, value: String(pr2) }, priorityLabel(pr2)))
          )
        ),
        h2(
          Field,
          { id: "pl-newtask-cycle", label: tr("tasks.cycleField") },
          h2("input", { id: "pl-newtask-cycle", className: "pl-input", value: cycle, placeholder: tr("tasks.cyclePlaceholder"), onChange: (e) => setCycle(e.target.value) })
        ),
        h2(
          Field,
          { id: "pl-newtask-desc", label: tr("tasks.descField") },
          h2("textarea", { id: "pl-newtask-desc", className: "pl-textarea", value: description, placeholder: tr("tasks.descPlaceholder"), "aria-required": "true", onChange: (e) => setDescription(e.target.value) })
        ),
        error ? h2("div", { className: "pl-error", style: { marginBottom: 10 } }, error) : null,
        h2(
          "div",
          { className: "pl-newtask-actions" },
          h2("button", { className: "pl-button", onClick: onClose }, tr("common.cancel")),
          h2("button", { className: "pl-button primary", disabled: busy, onClick: submit }, tr("common.create"))
        )
      )
    );
  }
  const TASK_COLUMNS = TASK_COLUMN_IDS;
  const TASK_COLUMNS_REQUIRED = TASK_REQUIRED_COLUMNS;
  const TASK_COLUMN_LABELS = {
    id: "tasks.colId",
    title: "tasks.colName",
    priority: "tasks.colPriority",
    module: "tasks.colModule",
    stage: "tasks.colCurrent",
    owner: "tasks.headOwner",
    progress: "tasks.colProgress",
    updated: "tasks.colUpdated",
    status: "tasks.headStatus"
  };
  function ColumnPicker({ columns, onApply, onClose }) {
    const [order, setOrder] = useState(columns);
    const [dragId, setDragId] = useState(null);
    const [overId, setOverId] = useState(null);
    const [error, setError] = useState(false);
    const boxRef = useRef(null);
    const [offset, setOffset] = useState(null);
    useLayoutEffect(() => {
      const box = boxRef.current;
      const wrap = box && box.parentElement;
      const root = box && box.closest(".pl-root");
      if (!box || !wrap || !root) return;
      const w = box.getBoundingClientRect().width || 252;
      const wrapR = wrap.getBoundingClientRect();
      const rootR = root.getBoundingClientRect();
      const leftInRoot = Math.max(8, Math.min(wrapR.right - w - rootR.left, rootR.width - w - 8));
      setOffset(leftInRoot - (wrapR.left - rootR.left));
    }, []);
    const orderKey = columns.join(",");
    useEffect(() => {
      setOrder(columns);
    }, [orderKey]);
    useEffect(() => {
      const onDown = (e) => {
        if (boxRef.current && !boxRef.current.contains(e.target) && !(e.target.closest && e.target.closest(".pl-coltoggle"))) onClose();
      };
      document.addEventListener("pointerdown", onDown, true);
      return () => document.removeEventListener("pointerdown", onDown, true);
    }, [onClose]);
    const commit = async (next) => {
      setOrder(next);
      const ok = await onApply(next);
      setError(!ok);
    };
    const toggle = (id) => {
      const has = order.includes(id);
      if (has && TASK_COLUMNS_REQUIRED.includes(id)) return;
      commit(has ? order.filter((x2) => x2 !== id) : [...order, id]);
    };
    const moved = (from, to) => {
      if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return null;
      const next = order.slice();
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    };
    const drop = (id) => {
      if (dragId === null) return;
      const from = order.indexOf(dragId), to = order.indexOf(id);
      setDragId(null);
      setOverId(null);
      const next = moved(from, to);
      if (next) commit(next);
    };
    const step = (id, delta) => {
      const from = order.indexOf(id);
      const next = moved(from, from + delta);
      if (next) commit(next);
    };
    const rows = [...order, ...TASK_COLUMNS.filter((id) => !order.includes(id))];
    return h2(
      "div",
      { className: "pl-colpop", ref: boxRef, role: "dialog", "aria-label": tr("tasks.colDialogTitle"), style: offset === null ? { visibility: "hidden", right: 0 } : { left: offset + "px" } },
      h2("div", { className: "pl-colpop-head" }, h2("span", null, tr("tasks.colDialogTitle")), h2("span", { className: "pl-spacer" }), h2("span", null, tr("tasks.colDragHint"))),
      rows.map((id) => {
        const shown = order.includes(id);
        const required = TASK_COLUMNS_REQUIRED.includes(id);
        const label = tr(TASK_COLUMN_LABELS[id]);
        return h2(
          "div",
          {
            key: id,
            className: "pl-colpop-row" + (overId === id ? " over" : "") + (dragId === id ? " dragging" : ""),
            draggable: shown,
            onDragStart: (e) => {
              if (!shown) return;
              setDragId(id);
              try {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", id);
              } catch {
              }
            },
            onDragOver: (e) => {
              if (!shown || dragId === null) return;
              e.preventDefault();
              if (overId !== id) setOverId(id);
            },
            onDragLeave: () => setOverId((v) => v === id ? null : v),
            onDrop: (e) => {
              if (!shown) return;
              e.preventDefault();
              drop(id);
            },
            onDragEnd: () => {
              setDragId(null);
              setOverId(null);
            }
          },
          h2("input", { type: "checkbox", id: "pl-col-" + id, checked: shown, disabled: required, onChange: () => toggle(id) }),
          h2("label", { htmlFor: "pl-col-" + id, title: required ? tr("tasks.colRequired") : "" }, label),
          h2("button", {
            className: "pl-colpop-grip",
            type: "button",
            "aria-label": tr("tasks.colGripAria", { name: label }),
            title: tr("tasks.colDragHint"),
            tabIndex: shown ? 0 : -1,
            onKeyDown: (e) => {
              if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                step(id, e.key === "ArrowUp" ? -1 : 1);
              }
            }
          }, "⠿")
        );
      }),
      error ? h2("div", { className: "pl-colpop-err" }, tr("tasks.colSaveFailed")) : null
    );
  }
  const COMPOSER_FROZEN_PHASES = ["adjudicating", "submitting", "sending"];
  function detectAppendOffset(snapshot) {
    const draft = String(snapshot && snapshot.draft || "");
    const occurrences = Array.isArray(snapshot && snapshot.occurrences) ? snapshot.occurrences : [];
    const claimed = snapshot && snapshot.phase === "claimed" && snapshot.claim && draft.indexOf(String(snapshot.claim.token)) === 0;
    const token = claimed ? String(snapshot.claim.token) : "";
    const fold = (text2, occ, offset) => {
      const target = Math.max(0, Math.min(offset, text2.length));
      let shrink = 0;
      for (const item of occ) {
        if (target >= item.offset + item.length) {
          shrink += item.length - 1;
          continue;
        }
        if (target > item.offset) return item.offset - shrink + 1;
        break;
      }
      return target - shrink;
    };
    if (!token) return fold(draft, occurrences, draft.length);
    const rest = draft.slice(token.length);
    const restOcc = occurrences.filter((item) => item.offset >= token.length).map((item) => ({ offset: item.offset - token.length, length: item.length }));
    return 1 + fold(rest, restOcc, rest.length);
  }
  function appendToComposer(ctx, sessionId, text2) {
    if (!sessionId) return { ok: false, reason: "no-session" };
    const svc = (name) => {
      try {
        return ctx && typeof ctx.get === "function" ? ctx.get(name) : null;
      } catch {
        return null;
      }
    };
    const sessions = svc("sessions") || ctx && ctx.sessions || null;
    const conversation = svc("conversation") || null;
    if (!sessions || !conversation || typeof sessions.scope !== "function") return { ok: false, reason: "no-session" };
    let actx = null;
    try {
      actx = sessions.scope(sessionId);
    } catch {
      actx = null;
    }
    if (!actx) return { ok: false, reason: "no-session" };
    let input = null;
    try {
      input = conversation.input.for(actx);
    } catch {
      input = null;
    }
    if (!input || !input.state || typeof input.state.getSnapshot !== "function") return { ok: false, reason: "no-session" };
    let snapshot;
    try {
      snapshot = input.state.getSnapshot();
    } catch {
      return { ok: false, reason: "no-session" };
    }
    const draft = String(snapshot.draft || "");
    const separator = draft.trim() === "" ? "" : /\s$/.test(draft) ? "" : " ";
    const appended = separator + text2;
    const frozen = COMPOSER_FROZEN_PHASES.includes(snapshot.phase);
    const hasChips = Array.isArray(snapshot.occurrences) && snapshot.occurrences.length > 0 || snapshot.phase === "claimed";
    if (!frozen && hasChips) {
      try {
        const at2 = detectAppendOffset(snapshot);
        if (snapshot.draftRev !== void 0 && at2 !== void 0) {
          actx.emit("slash/input-insert-text", { text: appended, span: { draftRev: snapshot.draftRev, start: at2, end: at2 } });
          if (input.state.getSnapshot().draftRev !== snapshot.draftRev) {
            try {
              input.focus();
            } catch {
            }
            return { ok: true };
          }
        }
      } catch {
      }
    }
    try {
      input.setDraft(draft + appended);
      const after = String(input.state.getSnapshot().draft || "");
      if (after === draft + appended) {
        try {
          input.focus();
        } catch {
        }
        return { ok: true };
      }
      return { ok: false, reason: "refused" };
    } catch {
      return { ok: false, reason: "refused" };
    }
  }
  function insertPathReference(ctx, sessionId, info) {
    if (!sessionId) return { ok: false, reason: "no-session" };
    const svc = (name) => {
      try {
        return ctx && typeof ctx.get === "function" ? ctx.get(name) : null;
      } catch {
        return null;
      }
    };
    const sessions = svc("sessions") || ctx && ctx.sessions || null;
    const conversation = svc("conversation") || null;
    if (!sessions || !conversation || typeof sessions.scope !== "function") return { ok: false, reason: "no-session" };
    let actx = null;
    try {
      actx = sessions.scope(sessionId);
    } catch {
      actx = null;
    }
    if (!actx) return { ok: false, reason: "no-session" };
    let input = null;
    try {
      input = conversation.input.for(actx);
    } catch {
      input = null;
    }
    if (!input) return { ok: false, reason: "no-session" };
    const rel = String(info.rel || "");
    const ref = {
      source: "piline",
      ref: String(info.abs || rel),
      label: String(info.label || rel.split("/").pop() || rel),
      appearance: info.kind === "dir" ? "folder" : "file",
      clipboardText: rel
    };
    try {
      if (typeof input.addReferences === "function" && input.addReferences([ref])) {
        try {
          input.focus();
        } catch {
        }
        return { ok: true };
      }
    } catch {
    }
    return appendToComposer(ctx, sessionId, rel);
  }
  function TasksView(props) {
    const { state, agents, busy, openTask, createTask, canvasTaskId, setCanvasTaskId, canvasTask, barWide, act, ctx, setToast, sessionId } = props;
    const wtPrefsKey = PL_WT_PREFS_PREFIX + String(state.workspace && (state.workspace.id || state.workspace.path) || "default");
    const bootPrefsRef = useRef(null);
    if (bootPrefsRef.current === null) bootPrefsRef.current = readWtPrefs(wtPrefsKey);
    const boot = bootPrefsRef.current;
    const [filter, setFilter] = useState(() => ["all", "running", "pending", "done"].includes(boot.filter) ? boot.filter : "all");
    const [zen, setZen] = useState(() => boot.zen === true);
    const [query, setQuery] = useState(() => typeof boot.query === "string" ? boot.query : "");
    const [colOpen, setColOpen] = useState(false);
    const [pendingCols, setPendingCols] = useState(null);
    const serverColumns = (() => {
      const raw = Array.isArray(state.taskColumns) ? state.taskColumns.filter((id) => TASK_COLUMNS.includes(id)) : [];
      return raw.length ? raw : TASK_COLUMNS;
    })();
    const columns = pendingCols || serverColumns;
    const columnsKey = serverColumns.join(",");
    useEffect(() => {
      setPendingCols(null);
    }, [columnsKey]);
    const applyColumns = async (next) => {
      setPendingCols(next);
      const r = await act("task.columns.set", { columns: next }, false);
      if (!r.ok) setPendingCols(null);
      return r.ok;
    };
    const [openedWfs, setOpenedWfs] = useState(() => new Set(Array.isArray(boot.opened) ? boot.opened : []));
    const [closedWfs, setClosedWfs] = useState(() => new Set(Array.isArray(boot.closed) ? boot.closed : []));
    const [openNodes, setOpenNodes] = useState(() => new Set(Array.isArray(boot.tasks) ? boot.tasks : []));
    useEffect(() => {
      writeWtPrefs(wtPrefsKey, {
        filter,
        zen,
        query,
        opened: [...openedWfs],
        closed: [...closedWfs],
        tasks: [...openNodes]
      });
    }, [wtPrefsKey, filter, zen, query, openedWfs, closedWfs, openNodes]);
    const mainRef = useRef(null);
    const searchRef = useRef(null);
    const rowRefs = useRef(/* @__PURE__ */ new Map());
    const [mainW, setMainW] = useState(0);
    useLayoutEffect(() => {
      const el = mainRef.current;
      if (!el) return;
      const apply3 = () => setMainW(el.clientWidth || 0);
      apply3();
      if (typeof ResizeObserver === "undefined") {
        window.addEventListener("resize", apply3);
        return () => window.removeEventListener("resize", apply3);
      }
      const ro = new ResizeObserver(apply3);
      ro.observe(el);
      return () => ro.disconnect();
    }, [canvasTask]);
    const tasks = state.tasks || [];
    const q = query.trim().toLowerCase();
    const tableWide = mainW >= 720;
    const visible = tasks.filter((t) => {
      const byFilter = filter === "all" || filter === "running" && t.status === "running" || filter === "pending" && taskHumanBlocked(t).length > 0 || filter === "done" && t.status === "done";
      return byFilter && taskMatches(t, q);
    });
    const groupMap = /* @__PURE__ */ new Map();
    for (const t of visible) {
      const gid = t.graphId || "ungrouped";
      if (!groupMap.has(gid)) groupMap.set(gid, { gid, name: t.graphName || tr("tasks.detail.noWorkflow"), tasks: [], latest: t.updatedAt });
      const grp = groupMap.get(gid);
      grp.tasks.push(t);
      if (Number(new Date(t.updatedAt || 0)) > Number(new Date(grp.latest || 0))) grp.latest = t.updatedAt;
    }
    const groups = Array.from(groupMap.values());
    for (const grp of groups) {
      grp.tasks.sort((a, b) => taskRank(a) - taskRank(b) || Number(new Date(b.updatedAt || 0)) - Number(new Date(a.updatedAt || 0)));
    }
    groups.sort((a, b) => {
      const aa = a.tasks.some((t) => taskHumanBlocked(t).length || taskAnyBlocked(t)) ? 1 : 0;
      const bb = b.tasks.some((t) => taskHumanBlocked(t).length || taskAnyBlocked(t)) ? 1 : 0;
      if (aa !== bb) return bb - aa;
      return Number(new Date(b.latest || 0)) - Number(new Date(a.latest || 0));
    });
    const wfOpen = (grp) => closedWfs.has(grp.gid) ? false : openedWfs.has(grp.gid) ? true : grp.tasks.some((t) => t.status !== "done" && t.status !== "terminated");
    const toggleWf = (gid) => {
      const grp = groups.find((x2) => x2.gid === gid);
      const open = grp ? wfOpen(grp) : false;
      if (open) {
        setOpenedWfs((prev) => {
          const n = new Set(prev);
          n.delete(gid);
          return n;
        });
        setClosedWfs((prev) => new Set(prev).add(gid));
      } else {
        setClosedWfs((prev) => {
          const n = new Set(prev);
          n.delete(gid);
          return n;
        });
        setOpenedWfs((prev) => new Set(prev).add(gid));
      }
    };
    const setRowRef = (id) => (el) => {
      if (el) rowRefs.current.set(id, el);
      else rowRefs.current.delete(id);
    };
    const scrollToTask = (target) => {
      if (!target) return;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const el = rowRefs.current.get(target.id);
        try {
          if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
        } catch {
        }
      }));
    };
    const goPending = () => {
      setZen(false);
      setFilter("pending");
      scrollToTask(tasks.find((t) => taskHumanBlocked(t).length > 0));
    };
    const goBlocked = () => {
      setZen(false);
      setFilter("all");
      scrollToTask(tasks.find((t) => taskAnyBlocked(t) && !taskHumanBlocked(t).length) || tasks.find((t) => taskAnyBlocked(t)));
    };
    const groupIds = () => groups.map((g) => g.gid);
    const expandAll = () => {
      const st2 = bulkExpandState(groups.flatMap((g) => g.tasks), groupIds());
      setOpenedWfs(new Set(st2.openedGroups));
      setClosedWfs(new Set(st2.closedGroups));
      setOpenNodes(new Set(st2.openNodes));
    };
    const collapseAll = () => {
      const st2 = collapseToTasksState(groupIds());
      setOpenedWfs(new Set(st2.openedGroups));
      setClosedWfs(new Set(st2.closedGroups));
      setOpenNodes(new Set(st2.openNodes));
    };
    const toggleTaskNodes = (t, e) => {
      if (e) e.stopPropagation();
      setOpenNodes((prev) => {
        const n = new Set(prev);
        if (n.has(t.id)) n.delete(t.id);
        else n.add(t.id);
        return n;
      });
    };
    const rowAria = (t, open) => open ? tr("tasks.rowCollapseAria", { id: t.displayId }) : tr("tasks.rowExpandAria", { id: t.displayId });
    const nodeNo = (n, i) => n.nodeRole === "start" ? "S" : n.nodeRole === "end" ? "E" : n.displayId || String(i + 1);
    const openNodeSession = (sid) => {
      if (!sid) return;
      try {
        ctx?.uiWorkspace?.openSession?.(sid);
      } catch {
      }
    };
    const nodeSubRowCompact = (n, i) => {
      const marker = n.nodeRole === "start" || n.nodeRole === "end";
      const ag = n.assigneeAgentId ? agents.get(n.assigneeAgentId) : null;
      const who = ag || (n.assigneeName ? { name: n.assigneeName, displayName: n.assigneeName } : null);
      return h2(
        "div",
        { key: n.id || i, className: "pl-subrow compact" + (n.status === "done" || n.status === "terminated" ? " dim" : "") },
        h2("span", { className: "no" }, nodeNo(n, i)),
        h2("span", { className: "nm", title: n.name }, n.name),
        h2("span", { className: "kind" }, marker ? null : h2(NodeKindIcon, { kind: n.kind, size: 12, iconOnly: true })),
        who ? h2("span", { className: "who", title: who.displayName || who.name }, h2(Avatar, { agent: who, size: 18 }), h2("span", { className: "nm2" }, who.displayName || who.name)) : h2("span", { className: "who" }),
        h2("span", { className: "stt " + n.status }, h2(StatusIcon, { status: n.status, size: 12 })),
        h2("span", { className: "pl-time", title: timeTitle(n.updatedAt) }, relativeTime(n.updatedAt) || "—")
      );
    };
    const compactSubRows = (t) => {
      const nodes = t.nodes || [];
      if (!openNodes.has(t.id) || !nodes.length) return null;
      return h2("div", { className: "pl-tc-subs" }, nodes.map((n, i) => nodeSubRowCompact(n, i)));
    };
    const copyTaskId = async (t, e) => {
      if (e) {
        e.stopPropagation();
        e.preventDefault();
      }
      const text2 = String(t.displayId || "");
      const ok = () => {
        if (setToast) setToast({ text: tr("toast.taskIdCopied", { id: text2 }) });
      };
      const fail = () => {
        if (setToast) setToast({ text: tr("toast.taskIdCopyFailed"), kind: "error" });
      };
      if (!text2) {
        fail();
        return;
      }
      try {
        if (!(navigator.clipboard && navigator.clipboard.writeText)) throw new Error("clipboard api unavailable");
        await navigator.clipboard.writeText(text2);
        ok();
        return;
      } catch {
      }
      try {
        const ta = document.createElement("textarea");
        ta.value = text2;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        const copied = document.execCommand("copy");
        document.body.removeChild(ta);
        if (!copied) throw new Error("execCommand copy failed");
        ok();
      } catch {
        fail();
      }
    };
    const copyTimerRef = useRef(null);
    useEffect(() => () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    }, []);
    const scheduleCopyId = (t, e) => {
      if (e) {
        e.stopPropagation();
        e.preventDefault();
      }
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        copyTaskId(t, null);
      }, 250);
    };
    const insertTaskRef = (t, e) => {
      if (e) {
        e.stopPropagation();
        e.preventDefault();
      }
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
      const r = appendToComposer(ctx, sessionId, `${t.displayId} ${t.title}`);
      if (r.ok) {
        if (setToast) setToast({ text: tr("toast.taskIdInserted", { id: t.displayId }) });
        return;
      }
      if (setToast) setToast({ text: r.reason === "no-session" ? tr("tasks.insertNoSession") : tr("toast.taskIdInsertFailed"), kind: "error" });
    };
    const onRowActivate = (t, hasNodes) => (e) => {
      if (!hasNodes) return;
      const el = e.target;
      if (el && el.closest && (el.closest(".pl-tt-title") || el.closest(".pl-tt-exp") || el.closest(".pl-id-copy") || el.closest(".pl-tsub-agent"))) return;
      toggleTaskNodes(t, e);
    };
    const taskCell = (id, t, cur, lead) => {
      if (id === "id") return h2("button", {
        type: "button",
        className: "pl-id pl-id-copy",
        title: tr("tasks.copyIdTitle"),
        "aria-label": tr("tasks.copyIdAria", { id: t.displayId }),
        onClick: (e) => scheduleCopyId(t, e),
        onDoubleClick: (e) => insertTaskRef(t, e)
      }, t.displayId);
      if (id === "title") return h2("button", { className: "pl-tt-title", onClick: () => openTask(t), title: t.title }, t.title);
      if (id === "priority") {
        const key = priorityColorKey(t.priority);
        const pri = priorityBadge(t.priority);
        return key && pri ? h2("span", { className: "pl-pri " + key }, pri) : h2("span", { className: "pl-muted" }, "—");
      }
      if (id === "module") return t.module ? h2("span", { className: "pl-module", title: t.module }, t.module) : h2("span", { className: "pl-muted" }, "—");
      if (id === "stage") return cur ? h2("span", { className: "pl-tt-cur " + cur.status, title: cur.name }, cur.name) : h2("span", { className: "pl-muted" }, "—");
      if (id === "owner") return lead ? owner(lead, null, 22) : h2("span", { className: "pl-muted" }, "—");
      if (id === "progress") return h2(TaskProgress, { task: t });
      if (id === "updated") return h2("span", { className: "pl-time", title: timeTitle(t.updatedAt) }, relativeTime(t.updatedAt) || "—");
      if (id === "status") return h2(
        "span",
        { className: "pl-tt-status " + t.status },
        h2(StatusIcon, { status: t.status, size: 16 }),
        h2("span", { className: "txt" }, statusText(t.status))
      );
      return null;
    };
    const nodeTableCell = (id, n, i) => {
      if (id === "id") return h2("span", { className: "pl-tsub-no" }, nodeNo(n, i));
      if (id === "title") return h2(
        "span",
        { className: "pl-tsub-name", title: n.name },
        n.name,
        n.nodeRole === "start" || n.nodeRole === "end" ? null : h2(NodeKindIcon, { kind: n.kind, size: 10 })
      );
      if (id === "owner") {
        const ag = n.assigneeAgentId ? agents.get(n.assigneeAgentId) : null;
        const who = ag || (n.assigneeName ? { name: n.assigneeName, displayName: n.assigneeName } : null);
        if (!who) return h2("span", { className: "pl-muted" }, "—");
        const sid = n.assigneeSessionId || "";
        const label = who.displayName || who.name;
        return h2("button", {
          className: "pl-tsub-agent",
          type: "button",
          disabled: !sid,
          title: sid ? tr("tasks.detail.openSession") : tr("tasks.nodeNoSession"),
          "aria-label": sid ? tr("tasks.openNodeSession", { name: label }) : tr("tasks.nodeNoSession"),
          onClick: (e) => {
            e.stopPropagation();
            openNodeSession(sid);
          }
        }, h2(Avatar, { agent: who, size: 22 }), h2("span", { className: "nm2" }, label));
      }
      if (id === "status") return h2(
        "span",
        { className: "pl-tt-status " + n.status },
        h2(StatusIcon, { status: n.status, size: 13 }),
        h2("span", { className: "txt" }, statusText(n.status))
      );
      if (id === "updated") return h2("span", { className: "pl-time", title: timeTitle(n.updatedAt) }, relativeTime(n.updatedAt) || "—");
      return null;
    };
    const groupHeadInner = (grp) => {
      const open = wfOpen(grp);
      const agg = groupAggregate(grp.tasks);
      return h2(
        React.Fragment,
        null,
        h2("span", { className: "pl-chev-btn", "aria-hidden": true }, h2(FoldIcon, { open, size: 13 })),
        h2("span", { className: "pl-wf-name" }, grp.name),
        h2("span", { className: "pl-count" }, taskCountText(grp.tasks.length)),
        agg ? h2("span", { className: "pl-agg" }, agg) : null
      );
    };
    const groupAria = (grp) => wfOpen(grp) ? tr("tasks.collapseGroup", { name: grp.name }) : tr("tasks.expandGroup", { name: grp.name });
    const bp = taskBreakpoint(mainW);
    if (canvasTask) return h2(
      "div",
      { ref: mainRef, className: "pl-tv " + bp },
      h2(TaskCanvas, { task: canvasTask, agents, onClose: () => setCanvasTaskId(null), backLabel: tr("nav.backTasks") })
    );
    const pendingTasks = tasks.filter((t) => taskHumanBlocked(t).length > 0).length;
    const blockedTasks = tasks.filter((t) => taskAnyBlocked(t) && !taskHumanBlocked(t).length).length;
    const filters = [["all", "common.all"], ["running", "canvas.nodeStatus.running"], ["pending", "tasks.filterPending"], ["done", "canvas.nodeStatus.done"]];
    const searchInput = h2("input", {
      ref: searchRef,
      className: "pl-input pl-task-search",
      type: "search",
      value: query,
      disabled: zen,
      placeholder: tr("tasks.searchPlaceholder"),
      "aria-label": tr("tasks.searchPlaceholder"),
      onChange: (e) => setQuery(e.target.value)
    });
    const zenRows = tasks.map((t) => ({ t, nodes: (t.nodes || []).filter((n) => n.nodeRole === "normal" && (n.status === "blocked" || n.status === "running")) })).filter((x2) => x2.nodes.length).sort((a, b) => Number(new Date(b.t.updatedAt || 0)) - Number(new Date(a.t.updatedAt || 0)));
    return h2(
      "div",
      { ref: mainRef, className: "pl-tv " + bp },
      !zen && (pendingTasks || blockedTasks) ? h2(
        "div",
        { className: "pl-notice", role: "status" },
        pendingTasks ? h2(
          "button",
          { className: "pl-notice-part", onClick: goPending },
          h2("span", { className: "dot" }),
          tr(pendingTasks === 1 ? "tasks.noticePendingOne" : "tasks.noticePending", pendingTasks === 1 ? void 0 : { n: pendingTasks })
        ) : null,
        pendingTasks && blockedTasks ? h2("span", { className: "sep" }, "·") : null,
        blockedTasks ? h2(
          "button",
          { className: "pl-notice-part", onClick: goBlocked },
          h2("span", { className: "dot" }),
          tr(blockedTasks === 1 ? "tasks.noticeBlockedOne" : "tasks.noticeBlocked", blockedTasks === 1 ? void 0 : { n: blockedTasks })
        ) : null
      ) : null,
      h2(DecisionInbox, { state, act, busy, openTask }),
      h2(
        "div",
        { className: "pl-task-toolbar" },
        h2("div", { className: "pl-seg", role: "group" }, filters.map(([key, label]) => h2("button", {
          key,
          className: filter === key && !zen ? "on" : "",
          disabled: zen,
          "aria-pressed": filter === key && !zen,
          onClick: () => setFilter(key)
        }, tr(label)))),
        h2("span", { className: "pl-spacer" }),
        /* §6.3 + D6（2026-12-08 拍板）：Zen 保留文字（narrow 档收成纯图标档由 CSS 处理）；
           展开/折叠改纯图标按钮（title 说明），工具栏压成一行。 */
        h2("button", { className: "pl-zen" + (zen ? " on" : ""), "aria-pressed": zen, onClick: () => setZen((v) => !v), title: tr("tasks.zenHintTitle") }, h2("span", { className: "lbl" }, tr("tasks.zen"))),
        h2("button", { className: "pl-button pl-icon-btn", disabled: zen, title: tr("common.expandAll"), "aria-label": tr("common.expandAll"), onClick: expandAll }, h2(ChevronsIcon, { up: false })),
        h2("button", { className: "pl-button pl-icon-btn", disabled: zen, title: tr("tasks.collapseToTasks"), "aria-label": tr("tasks.collapseToTasks"), onClick: collapseAll }, h2(ChevronsIcon, { up: true })),
        /* §6.10 R5：列配置入口只在宽屏表格出现（窄屏卡片无列概念）。 */
        tableWide ? h2(
          "div",
          { className: "pl-addwrap" },
          h2("button", {
            className: "pl-button pl-coltoggle",
            "aria-haspopup": "dialog",
            "aria-expanded": colOpen,
            title: tr("tasks.colButton"),
            disabled: busy,
            onClick: () => setColOpen((v) => !v)
          }, tr("tasks.colButton")),
          colOpen ? h2(ColumnPicker, { columns, onApply: applyColumns, onClose: () => setColOpen(false) }) : null
        ) : null,
        h2("button", { className: "pl-button primary", disabled: busy, onClick: createTask }, tr("tasks.newTask"))
      ),
      colOpen ? h2(EscapeCatch, { onEscape: () => setColOpen(false) }) : null,
      /* T4/T5（2026-12-08 拍板）：搜索框独占一行、flex:1 1 auto 满宽；⋯ 菜单只有
         Search 一项且与可见搜索框重复 → 整块删除（按钮与菜单代码一并移除）。 */
      !zen ? h2("div", { className: "pl-task-searchrow" }, searchInput) : null,
      zen ? h2(
        React.Fragment,
        null,
        h2("div", { className: "pl-zen-note" }, tr("tasks.zenHint")),
        zenRows.length ? zenRows.map(({ t, nodes }) => h2(
          "div",
          { className: "pl-zen-task", key: t.id },
          h2(
            "button",
            { className: "pl-zen-task-head", onClick: () => openTask(t), title: t.title },
            h2("span", { className: "pl-id" }, t.displayId),
            h2("span", { className: "t" }, t.title),
            h2("span", { className: "wf" }, t.graphName || "")
          ),
          nodes.map((n) => {
            const a = agents.get(n.assigneeAgentId);
            return h2(
              "div",
              { className: "pl-zen-node", key: n.id },
              h2(StatusIcon, { status: n.status, size: 14 }),
              h2("span", { className: "nm", title: n.name }, n.name),
              h2("span", { className: "st " + n.status }, statusText(n.status)),
              a ? owner(a, null) : h2("span", { className: "pl-muted" }, tr("canvas.unassigned")),
              h2("span", { className: "pl-time", title: timeTitle(n.updatedAt) }, relativeTime(n.updatedAt) || "—")
            );
          })
        )) : h2(
          "div",
          { className: "pl-empty" },
          /* T3（2026-12-08 拍板）：空态＝一句面向用户的说明 + 两个引导按钮；
             旧的开发者口吻英文说明已删除。 */
          h2("strong", null, tr("tasks.zenEmpty")),
          tr("tasks.zenHint"),
          h2(
            "div",
            { className: "pl-empty-actions" },
            h2("button", { className: "pl-button", onClick: () => {
              setZen(false);
              setFilter("all");
            } }, tr("tasks.zenShowAll")),
            h2("button", { className: "pl-button", onClick: () => setZen(false) }, tr("tasks.zenExit"))
          )
        )
      ) : tasks.length === 0 ? h2(
        "div",
        { className: "pl-empty" },
        h2("strong", null, tr("empty.tasksAll")),
        tr("empty.tasksAllHint"),
        h2("div", { style: { marginTop: 10 } }, h2("button", { className: "pl-button primary", onClick: createTask }, tr("tasks.newTask")))
      ) : visible.length === 0 ? h2(
        "div",
        { className: "pl-empty" },
        h2("strong", null, tr("tasks.emptyFilter")),
        tr("tasks.emptyFilterHint"),
        h2("div", { style: { marginTop: 10 } }, h2("button", { className: "pl-button", onClick: () => {
          setFilter("all");
          setQuery("");
        } }, tr("tasks.clearFilter")))
      ) : tableWide ? h2("div", { className: "pl-card" }, h2(
        "table",
        { className: "pl-ttable" },
        h2("colgroup", null, [h2("col", { key: "exp", className: "pl-ttc-exp" }), ...columns.map((id) => h2("col", { key: id, className: "pl-ttc-" + id }))]),
        h2("thead", null, h2(
          "tr",
          null,
          h2("th", { className: "pl-ttc-exp", "aria-hidden": "true" }, ""),
          columns.map((id) => h2("th", { key: id, className: "pl-ttc-" + id, scope: "col" }, tr(TASK_COLUMN_LABELS[id])))
        )),
        h2("tbody", null, groups.map((grp) => [
          h2(
            "tr",
            { className: "pl-wf", key: "g-" + grp.gid },
            h2("td", { colSpan: columns.length + 1 }, h2("div", { className: "pl-flex", role: "button", tabIndex: 0, "aria-expanded": wfOpen(grp), "aria-label": groupAria(grp), onClick: () => toggleWf(grp.gid), onKeyDown: (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggleWf(grp.gid);
              }
            } }, groupHeadInner(grp)))
          ),
          wfOpen(grp) ? grp.tasks.map((t) => {
            const cur = taskCurrentNode(t);
            const lead = agents.get(t.l1AgentId) || agents.get(taskNormalNodes(t).find((n) => n.assigneeAgentId)?.assigneeAgentId);
            const open = openNodes.has(t.id);
            const hasNodes = (t.nodes || []).length > 0;
            return h2(
              React.Fragment,
              { key: t.id },
              h2(
                "tr",
                { className: "pl-task-row", ref: setRowRef(t.id), onClick: onRowActivate(t, hasNodes) },
                h2(
                  "td",
                  { className: "pl-ttc-exp" },
                  h2("button", {
                    className: "pl-tt-exp",
                    "aria-expanded": open,
                    disabled: !hasNodes,
                    "aria-label": rowAria(t, open),
                    title: rowAria(t, open),
                    onClick: (e) => toggleTaskNodes(t, e)
                  }, h2(FoldIcon, { open, size: 14 }))
                ),
                columns.map((id) => h2("td", { key: id, className: "pl-ttc-" + id }, taskCell(id, t, cur, lead)))
              ),
              open && hasNodes ? (t.nodes || []).map((n, i) => h2(
                "tr",
                {
                  key: n.id || i,
                  className: "pl-tsub-row" + (n.status === "running" || n.status === "blocked" ? " on" : "") + (n.status === "done" || n.status === "terminated" ? " dim" : "")
                },
                h2("td", { className: "pl-ttc-exp" }),
                columns.map((id) => h2("td", { key: id, className: "pl-ttc-" + id }, nodeTableCell(id, n, i)))
              )) : null
            );
          }) : null
        ]))
      )) : groups.map((grp) => h2(
        "div",
        { className: "pl-task-group", key: grp.gid },
        h2("div", { className: "pl-group-head", role: "button", tabIndex: 0, "aria-expanded": wfOpen(grp), "aria-label": groupAria(grp), onClick: () => toggleWf(grp.gid), onKeyDown: (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleWf(grp.gid);
          }
        } }, groupHeadInner(grp)),
        wfOpen(grp) ? grp.tasks.map((t) => {
          const cur = taskCurrentNode(t);
          const lead = agents.get(t.l1AgentId) || agents.get(taskNormalNodes(t).find((n) => n.assigneeAgentId)?.assigneeAgentId);
          const open = openNodes.has(t.id);
          const hasNodes = (t.nodes || []).length > 0;
          const st2 = taskSegments(t);
          return h2(
            "div",
            { className: "pl-task-card", key: t.id, ref: setRowRef(t.id), onClick: onRowActivate(t, hasNodes) },
            h2("button", {
              className: "pl-tt-exp pl-tc-exp",
              "aria-expanded": open,
              disabled: !hasNodes,
              "aria-label": rowAria(t, open),
              title: rowAria(t, open),
              onClick: (e) => toggleTaskNodes(t, e)
            }, h2(FoldIcon, { open, size: 14 })),
            h2("button", { className: "pl-tc-title", onClick: () => openTask(t), title: t.title }, t.title),
            h2(
              "div",
              { className: "pl-tc-top" },
              statusBadge(t.status),
              h2("span", { className: "pl-time", title: timeTitle(t.updatedAt) }, relativeTime(t.updatedAt) || "—")
            ),
            h2(
              "div",
              { className: "pl-tc-meta", title: metaJoin([cur ? cur.name : "", lead ? lead.displayName || lead.name : ""]) },
              h2("button", { type: "button", className: "pl-id pl-id-copy", title: tr("tasks.copyIdTitle"), "aria-label": tr("tasks.copyIdAria", { id: t.displayId }), onClick: (e) => scheduleCopyId(t, e), onDoubleClick: (e) => insertTaskRef(t, e) }, t.displayId),
              cur ? [h2("span", { className: "sep", key: "s1" }, "·"), h2("span", { className: "cur", title: cur.name }, cur.name)] : null,
              lead ? [h2("span", { className: "sep", key: "s2" }, "·"), owner(lead, null, 18)] : null
            ),
            h2("span", { className: "pl-tc-prog" }, `${st2.done}/${st2.total}`),
            compactSubRows(t)
          );
        }) : null
      ))
    );
  }
  function TaskWorkspace(props) {
    const treeW = typeof props.treeW === "number" ? props.treeW : 320;
    const setTreeW = typeof props.setTreeW === "function" ? props.setTreeW : () => {
    };
    const [railOpen, setRailOpen] = useState(() => loadTreeUi().open !== false);
    const [barWide, setBarWide] = useState(true);
    const [avail, setAvail] = useState(null);
    const rootRef = useRef(null);
    const treeData = Array.isArray(props.state.agentTree) ? props.state.agentTree : props.state.agentTree?.roots || props.state.agentTree?.flat || [];
    useLayoutEffect(() => {
      const el = rootRef.current;
      const root = el && el.closest ? el.closest(".pl-root") : null;
      if (!el) return;
      const apply3 = () => {
        setBarWide((el.clientWidth || 0) >= 720);
        const rr = (root || el).getBoundingClientRect();
        let padB = 0;
        try {
          padB = parseFloat(getComputedStyle(root || el).paddingBottom || "0") || 0;
        } catch {
        }
        setAvail(Math.max(320, Math.round(rr.bottom - padB - el.getBoundingClientRect().top)));
      };
      apply3();
      let ro = null;
      if (typeof ResizeObserver !== "undefined") {
        ro = new ResizeObserver(apply3);
        ro.observe(el);
        if (root) ro.observe(root);
      }
      window.addEventListener("resize", apply3);
      return () => {
        if (ro) ro.disconnect();
        window.removeEventListener("resize", apply3);
      };
    }, []);
    const agents = props.state.agents || [];
    const wsName = String(props.state.workspace?.name || "").trim();
    const treeExpanded = railOpen;
    const [treeResizing, setTreeResizing] = useState(false);
    const dragRef = useRef(null);
    const cleanupRef = useRef(null);
    const startTreeResize = (e) => {
      if (e.button != null && e.button !== 0) return;
      e.preventDefault();
      try {
        e.currentTarget.focus();
      } catch {
      }
      if (cleanupRef.current) cleanupRef.current();
      const startX = e.clientX;
      const startW = treeW;
      dragRef.current = { startX, startW };
      const onMove = (ev) => {
        const d = dragRef.current;
        if (!d) return;
        setTreeW(Math.max(240, Math.min(600, d.startW + (d.startX - ev.clientX))));
      };
      const finish = () => {
        dragRef.current = null;
        cleanupRef.current = null;
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", finish);
        document.removeEventListener("pointercancel", finish);
        document.body.style.userSelect = "";
        document.body.style.cursor = "";
        setTreeResizing(false);
      };
      cleanupRef.current = finish;
      document.body.style.userSelect = "none";
      document.body.style.cursor = "col-resize";
      setTreeResizing(true);
      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", finish);
      document.addEventListener("pointercancel", finish);
    };
    useEffect(() => () => {
      if (cleanupRef.current) cleanupRef.current();
    }, []);
    const onGripKey = (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      setTreeW(Math.max(240, Math.min(600, treeW + (e.key === "ArrowLeft" ? -16 : 16))));
    };
    const treeGrip = () => h2("div", {
      className: "pl-tree-grip" + (treeResizing ? " on" : ""),
      role: "separator",
      "aria-orientation": "vertical",
      "aria-label": tr("agents.tree.resize"),
      "aria-valuenow": treeW,
      "aria-valuemin": 240,
      "aria-valuemax": 600,
      tabIndex: 0,
      title: tr("agents.tree.resize"),
      onPointerDown: startTreeResize,
      onKeyDown: onGripKey
    });
    const openTree = () => {
      saveTreeUi({ open: true });
      setRailOpen(true);
    };
    const closeTree = () => {
      saveTreeUi({ open: false });
      setRailOpen(false);
    };
    const treeBody = (hideTitle) => treeData.length ? h2(AgentTree, { treeData, agents, hideTitle, onOpen: (sid) => {
      try {
        props.ctx?.uiWorkspace?.openSession?.(sid);
      } catch {
      }
    } }) : h2(
      "div",
      { className: "pl-tree" },
      hideTitle ? null : h2("h4", null, tr("agents.tree.title")),
      h2("div", { className: "pl-tree-empty" }, h2("strong", null, tr("empty.tree")), h2("span", null, tr("empty.treeHint")))
    );
    return h2(
      "div",
      { className: "pl-task-layout", ref: rootRef, style: avail ? { height: avail + "px" } : null },
      h2("div", { className: "pl-task-main" }, h2(TasksView, { ...props, barWide })),
      treeExpanded ? h2(
        "aside",
        { className: "pl-tree-col", style: { width: treeW + "px" } },
        treeGrip(),
        h2(
          "div",
          { className: "pl-tree-col-body" },
          h2(
            "div",
            { className: "pl-tree-col-head" },
            h2("strong", { title: tr("agents.tree.title") }, wsName ? `${tr("agents.tree.title")} · ${wsName}` : tr("agents.tree.title")),
            h2("span", { className: "pl-spacer" }),
            h2("button", { className: "pl-mini pl-tree-collapse", onClick: closeTree, "aria-expanded": true, "aria-label": tr("agents.tree.collapse"), title: tr("agents.tree.collapse") }, "»")
          ),
          treeBody(true)
        )
      ) : h2(
        "button",
        { className: "pl-tree-rail", onClick: openTree, "aria-label": tr("agents.tree.expand"), title: tr("agents.tree.expand"), "aria-expanded": false },
        h2("span", { className: "ic" }, "«"),
        h2("span", { className: "lbl" }, "Agent")
      )
    );
  }
  const WS_TREE_CACHE = /* @__PURE__ */ new Map();
  function formatBytes(size) {
    const n = Number(size) || 0;
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
    return (n / 1024 / 1024).toFixed(1) + " MB";
  }
  function FolderGlyph({ open, size }) {
    const s = size || 16;
    return h2(
      "svg",
      { width: s, height: s, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true },
      open ? h2(
        "g",
        { transform: "scale(0.6667)" },
        h2("path", {
          d: "M6 14l1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 2.1,
          strokeLinecap: "round",
          strokeLinejoin: "round"
        })
      ) : h2("path", { d: "M1.6 12.4V3.5h3.9l1.5 1.7h5.3a1 1 0 0 1 1 1v6.2a1 1 0 0 1-1 1H2.6a1 1 0 0 1-1-1Z", stroke: "currentColor", strokeWidth: 1.25, strokeLinejoin: "round" })
    );
  }
  function ChevronsIcon({ up, size }) {
    const s = size || 14;
    const common = { stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" };
    return h2(
      "svg",
      { width: s, height: s, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true, focusable: "false" },
      up ? h2("g", common, h2("path", { d: "m7 3 5 6 5-6" }), h2("path", { d: "m7 21 5-6 5 6" })) : h2("g", common, h2("path", { d: "m7 9 5-6 5 6" }), h2("path", { d: "m7 15 5 6 5-6" }))
    );
  }
  function WsChevron({ open }) {
    return h2("svg", {
      className: "pl-ws-chev-ico" + (open ? " open" : ""),
      viewBox: "0 0 12 12",
      width: 14,
      height: 14,
      "aria-hidden": true,
      focusable: "false"
    }, h2("path", { d: "M4.2 2.6 8.4 6l-4.2 3.4", fill: "none", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round", strokeLinejoin: "round" }));
  }
  function WorkspaceFiles({ task, setToast, sessionId, ctx, workspacePath }) {
    const [data, setData] = useState(() => WS_TREE_CACHE.get(task.id) || null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [selected, setSelected] = useState(null);
    const [menu, setMenu] = useState(null);
    const [sortBy, setSortBy] = useState(() => {
      try {
        return localStorage.getItem("piline.wsSort") === "time" ? "time" : "name";
      } catch {
        return "name";
      }
    });
    const [expanded, setExpanded] = useState(() => {
      const entries3 = data && Array.isArray(data.entries) ? data.entries : [];
      return new Set(entries3.filter((e) => e.kind === "dir").map((e) => String(e.name)));
    });
    const seqRef = useRef(0);
    const load2 = async (force) => {
      if (!force && WS_TREE_CACHE.has(task.id)) {
        setData(WS_TREE_CACHE.get(task.id));
        return;
      }
      const seq = ++seqRef.current;
      setLoading(true);
      setError(null);
      try {
        const body = await call("/api/piline/action", {
          method: "POST",
          body: JSON.stringify({ type: "task.dir", payload: { taskId: task.id }, sessionId })
        });
        if (seq !== seqRef.current) return;
        const next = body && body.data ? body.data : null;
        if (next) WS_TREE_CACHE.set(task.id, next);
        setData(next);
      } catch (e) {
        if (seq !== seqRef.current) return;
        setError(e && e.message ? e.message : String(e));
      } finally {
        if (seq === seqRef.current) setLoading(false);
      }
    };
    useEffect(() => {
      load2(false);
      return () => {
        seqRef.current += 1;
      };
    }, [task.id]);
    const autoExpandedRef = useRef(false);
    useEffect(() => {
      if (!data || autoExpandedRef.current) return;
      autoExpandedRef.current = true;
      const entries3 = Array.isArray(data.entries) ? data.entries : [];
      setExpanded(new Set(entries3.filter((e) => e.kind === "dir").map((e) => String(e.name))));
    }, [data]);
    useEffect(() => {
      if (!menu) return;
      const close = () => setMenu(null);
      const onKey = (e) => {
        if (e.key === "Escape") setMenu(null);
      };
      window.addEventListener("click", close);
      window.addEventListener("keydown", onKey);
      window.addEventListener("resize", close);
      return () => {
        window.removeEventListener("click", close);
        window.removeEventListener("keydown", onKey);
        window.removeEventListener("resize", close);
      };
    }, [menu]);
    const toggle = (rel) => setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(rel)) next.delete(rel);
      else next.add(rel);
      return next;
    });
    const setSort = (v) => {
      setSortBy(v);
      try {
        localStorage.setItem("piline.wsSort", v);
      } catch {
      }
    };
    const base = String(workspacePath || "").replace(/\/+$/, "");
    const absRoot = String(task.tempDir || data && data.root || "");
    const relRoot = base && absRoot.startsWith(base + "/") ? absRoot.slice(base.length + 1) : absRoot;
    const copyText = async (text2) => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text2);
        else {
          const ta = document.createElement("textarea");
          ta.value = text2;
          ta.style.cssText = "position:fixed;left:-9999px";
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
        }
        if (setToast) setToast({ text: tr("toast.taskPathCopied") });
        return true;
      } catch {
        if (setToast) setToast({ text: tr("toast.taskPathCopyFailed"), kind: "error" });
        return false;
      }
    };
    const addToInput = (info) => {
      const r = insertPathReference(ctx, sessionId, info);
      if (!setToast) return;
      if (r.ok) setToast({ text: tr("toast.pathAddedToInput") });
      else setToast({ text: r.reason === "no-session" ? tr("toast.pathNoSession") : tr("toast.pathAddFailed"), kind: "error" });
    };
    const [channels, setChannels] = useState({ dsh: true, system: true, probed: false });
    useEffect(() => {
      let dead = false;
      (async () => {
        try {
          const body = await call("/api/piline/action", {
            method: "POST",
            body: JSON.stringify({ type: "file.open", payload: { taskId: task.id, path: ".", mode: "probe" }, sessionId })
          });
          if (!dead && body && body.data && body.data.channels) setChannels({ ...body.data.channels, probed: true });
          else if (!dead) setChannels((c) => ({ ...c, probed: true }));
        } catch {
          if (!dead) setChannels((c) => ({ ...c, probed: true }));
        }
      })();
      return () => {
        dead = true;
      };
    }, [task.id]);
    const dshFileAddress = (abs) => "dsh-resource://file/absolute/" + String(abs || "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
    const openWithDsh = (abs) => {
      try {
        const sidebar = ctx && typeof ctx.get === "function" ? ctx.get("sidebarRight") : null;
        if (!sidebar || typeof sidebar.openResource !== "function") return false;
        sidebar.openResource(dshFileAddress(abs));
        return true;
      } catch {
        return false;
      }
    };
    const openWithSystem = async (abs) => {
      const r = await call("/api/piline/action", {
        method: "POST",
        body: JSON.stringify({ type: "file.open", payload: { taskId: task.id, path: abs, mode: "system" }, sessionId })
      });
      if (setToast && (!r || !r.ok)) setToast({ text: tr("tasks.file.openFailed"), kind: "error" });
      return !!(r && r.ok);
    };
    const openAuto = async (abs) => {
      if (openWithDsh(abs)) return;
      await openWithSystem(abs);
    };
    const openMenu = (e, info) => {
      e.preventDefault();
      e.stopPropagation();
      setMenu({ x: e.clientX + 2, y: e.clientY + 2, ...info });
    };
    const entries2 = data && Array.isArray(data.entries) ? data.entries : [];
    const reason = data && typeof data.reason === "string" ? data.reason : "";
    const sortEntries = (list) => [...list || []].sort((a, b) => {
      if (a.kind === "dir" !== (b.kind === "dir")) return a.kind === "dir" ? -1 : 1;
      if (sortBy === "time") {
        const t = String(b.mtime || "").localeCompare(String(a.mtime || ""));
        if (t) return t;
      }
      return String(a.name).localeCompare(String(b.name), void 0, { numeric: true });
    });
    const rows = [];
    const walk = (list, depth, prefix, parentAbs) => {
      sortEntries(list).forEach((entry) => {
        const rel = prefix ? prefix + "/" + entry.name : String(entry.name);
        const abs = (parentAbs || absRoot) + "/" + entry.name;
        const isDir = entry.kind === "dir";
        const open = isDir && expanded.has(rel);
        const kids = isDir && Array.isArray(entry.children) ? entry.children : [];
        const relWs = base && abs.startsWith(base + "/") ? abs.slice(base.length + 1) : abs;
        const info = { rel: relWs, abs, label: String(entry.name), kind: entry.kind };
        rows.push(h2(
          "div",
          {
            key: rel,
            className: "pl-ws-row" + (isDir ? " dir" : "") + (selected === rel ? " sel" : ""),
            style: { paddingLeft: 8 + depth * 14 + "px" },
            title: rel,
            onClick: () => isDir ? toggle(rel) : setSelected(rel),
            onDoubleClick: (e) => {
              e.preventDefault();
              openAuto(abs);
            },
            onContextMenu: (e) => openMenu(e, info)
          },
          h2("span", { className: "pl-ws-chev", "aria-hidden": true }, isDir ? h2(WsChevron, { open }) : null),
          isDir ? h2("span", { className: "pl-ws-ico folder" }, h2(FolderGlyph, { open })) : h2("span", { className: "pl-ws-ico file", "aria-hidden": true, dangerouslySetInnerHTML: { __html: fileIconSvg(entry.name, entry.kind) } }),
          h2("span", { className: "pl-ws-name" }, entry.name),
          /* U4：大小与时间独立列（固定宽、右对齐）；目录 0 项不显示数量（D9）。 */
          h2("span", { className: "pl-ws-size" }, isDir ? kids.length > 0 ? kids.length === 1 ? tr("tasks.detail.dirCountOne") : tr("tasks.detail.dirCount", { n: kids.length }) : "" : formatBytes(entry.size)),
          h2("span", { className: "pl-ws-time", title: friendlyTime(Date.parse(entry.mtime)).absolute }, friendlyTimeText(entry.mtime))
        ));
        if (open) walk(kids, depth + 1, rel, abs);
      });
    };
    walk(entries2, 0, "", absRoot);
    const ctxMenu = menu ? h2(
      "div",
      {
        className: "pl-ctxmenu",
        style: { left: Math.min(menu.x, Math.max(8, (window.innerWidth || 1200) - 190)), top: menu.y },
        role: "menu",
        onClick: (e) => e.stopPropagation()
      },
      h2("button", { role: "menuitem", onClick: () => {
        openWithDsh(menu.abs) || openWithSystem(menu.abs);
        setMenu(null);
      } }, tr("tasks.file.openDsh")),
      h2("button", { role: "menuitem", onClick: () => {
        openWithSystem(menu.abs);
        setMenu(null);
      } }, tr("tasks.file.openFinder")),
      h2("button", { role: "menuitem", onClick: () => {
        copyText(menu.rel);
        setMenu(null);
      } }, tr("tasks.detail.copyRelPath")),
      h2("button", { role: "menuitem", onClick: () => {
        copyText(menu.abs);
        setMenu(null);
      } }, tr("tasks.detail.copyAbsPath")),
      h2("button", { role: "menuitem", onClick: () => {
        addToInput({ rel: menu.rel, abs: menu.abs, label: menu.label, kind: menu.kind });
        setMenu(null);
      } }, tr("tasks.detail.addToInput"))
    ) : null;
    return h2(
      "div",
      { className: "pl-ws" },
      /* U4：路径行只留「路径 + 刷新」；复制路径移入右键菜单（路径行右键即菜单）。 */
      h2(
        "div",
        { className: "pl-ws-pathrow" },
        h2("code", {
          className: "pl-ws-path",
          title: absRoot || "",
          onContextMenu: (e) => openMenu(e, { rel: relRoot, abs: absRoot, label: String(relRoot || "").split("/").pop() || "", kind: "dir" })
        }, relRoot || tr("tasks.emptyValue")),
        h2("button", { className: "pl-iconbtn", type: "button", onClick: () => load2(true), title: tr("tasks.detail.filesRefresh"), "aria-label": tr("tasks.detail.filesRefresh") }, "⟳")
      ),
      loading ? h2("div", { className: "pl-ws-state" }, tr("tasks.detail.filesLoading")) : null,
      error ? h2("div", { className: "pl-ws-state" }, error) : null,
      reason ? h2("div", { className: "pl-ws-state" }, reason) : null,
      !loading && !error && !reason && entries2.length === 0 ? h2("div", { className: "pl-ws-state" }, tr("tasks.detail.filesEmpty")) : null,
      !loading && !error && !reason && entries2.length ? h2(
        "div",
        { className: "pl-ws-tree", "aria-label": tr("tasks.detail.workspaceLabel") },
        /* U4/D8：排序独立成行，带列头 名称/大小/修改时间（点击排序）。 */
        h2(
          "div",
          { className: "pl-ws-head" },
          h2("button", {
            type: "button",
            className: sortBy === "name" ? "on" : "",
            title: tr("tasks.detail.sortByName"),
            onClick: () => setSort("name")
          }, tr("tasks.detail.sortName")),
          h2("button", {
            type: "button",
            className: "pl-ws-hsize" + (sortBy === "time" ? " on" : ""),
            title: tr("tasks.detail.sortByTime"),
            onClick: () => setSort("time")
          }, tr("tasks.file.sizeCol")),
          h2("span", { className: "pl-ws-htime" }, tr("tasks.file.timeCol"))
        ),
        data && data.truncated ? h2("div", { className: "pl-ws-banner" }, tr("tasks.detail.filesTruncated")) : null,
        rows
      ) : null,
      ctxMenu
    );
  }
  function TaskDetail({ task, agents, act, busy, close, onEdit, runTask: runTask2, ctx, leaderSessionId, tick, editOpen, setToast, sessionId, workspacePath }) {
    const [confirmTerm, setConfirmTerm] = useState(false);
    const [fresh, setFresh] = useState(false);
    const [termUnsupported, setTermUnsupported] = useState(false);
    const [drawerW, setDrawerW] = useState(readDrawerWidth);
    const [dragW, setDragW] = useState(null);
    const [tab, setTab] = useState(readDrawerTab);
    const [menuOpen, setMenuOpen] = useState(false);
    const [descOpen, setDescOpen] = useState(false);
    const [dynLimit, setDynLimit] = useState(DYN_PAGE);
    useEffect(() => {
      setDynLimit(DYN_PAGE);
    }, [task.id]);
    const panelRef = useRef(null);
    const boxRef = useRef(null);
    const [rect, setRect] = useState(null);
    const seenTick = useRef(tick);
    const closeRef = useRef(close);
    closeRef.current = close;
    const closeStable = useCallback(() => closeRef.current(), []);
    useDialogFocus(panelRef, closeStable, !editOpen);
    useEffect(() => {
      const apply3 = () => setRect(scopeRectOf(boxRef.current));
      apply3();
      window.addEventListener("resize", apply3);
      let ro = null;
      const root = boxRef.current && boxRef.current.closest ? boxRef.current.closest(".pl-root") : null;
      if (typeof ResizeObserver !== "undefined" && root) {
        ro = new ResizeObserver(apply3);
        ro.observe(root);
      }
      return () => {
        window.removeEventListener("resize", apply3);
        if (ro) ro.disconnect();
      };
    }, []);
    useEffect(() => {
      if (!rect) return;
      const panel = panelRef.current;
      if (!panel) return;
      const first = panel.querySelector(FOCUSABLE);
      try {
        (first || panel).focus();
      } catch {
      }
    }, [rect]);
    useEffect(() => {
      if (!confirmTerm) return;
      const t = setTimeout(() => setConfirmTerm(false), 2500);
      return () => clearTimeout(t);
    }, [confirmTerm]);
    useEffect(() => {
      if (tick === seenTick.current) return;
      seenTick.current = tick;
      setFresh(true);
      const t = setTimeout(() => setFresh(false), 2e3);
      return () => clearTimeout(t);
    }, [tick]);
    useEffect(() => {
      if (!menuOpen) return;
      const onDoc = (ev) => {
        const t = ev && ev.target;
        if (t && t.closest && t.closest(".pl-drawer-more,.pl-drawer-menu")) return;
        setMenuOpen(false);
      };
      document.addEventListener("mousedown", onDoc);
      return () => document.removeEventListener("mousedown", onDoc);
    }, [menuOpen]);
    const terminate = async () => {
      if (!confirmTerm) {
        setConfirmTerm(true);
        return;
      }
      setConfirmTerm(false);
      const r = await act("task.terminate", { taskId: task.id });
      if (r.ok) {
        close();
        return;
      }
      if (/Unknown action/i.test(r.error || "")) setTermUnsupported(true);
    };
    const openSession = () => {
      if (!leaderSessionId) return;
      try {
        ctx?.uiWorkspace?.openSession?.(leaderSessionId);
      } catch {
      }
    };
    const nodes = task.nodes || [];
    const flowLayout = useMemo(() => {
      const mapped = nodes.map((n) => ({ ...n, key: n.id || n.templateKey || n.displayId }));
      const flowEdges = (task.edges || []).map((e) => ({ ...e, fromKey: e.fromId || e.fromKey, toKey: e.toId || e.toKey }));
      const laid = taskFlowLayout(mapped, flowEdges, { vertical: true });
      return mapped.map((n) => {
        const p = laid.pos.get(n.key) || { x: 0, y: 0 };
        return { key: n.key, x: p.x, y: p.y, role: n.nodeRole };
      });
    }, [nodes, task.edges]);
    const agentsById = agents instanceof Map ? agents : agentById(agents || []);
    const normal = nodes.filter((n) => n.nodeRole === "normal");
    const st2 = taskSegments(task);
    const pri = priorityBadge(task.priority);
    const leadAgent = agentsById.get(task.l1AgentId);
    const humanBlocked = taskHumanBlocked(task);
    const runningNode = normal.find((n) => n.status === "running");
    const readyNode = normal.find((n) => n.status !== "done" && n.status !== "terminated" && n.isReady);
    const finished = task.status === "done" || task.status === "terminated";
    const version = task.graphVersion;
    const liveW = dragW || drawerW;
    const panelW = rect ? rect.width < PL_DRAWER_W.def ? rect.width : Math.min(liveW, rect.width) : liveW;
    const boxStyle = {
      left: (rect ? rect.left : 0) + "px",
      top: (rect ? rect.top : 0) + "px",
      width: (rect ? rect.width : 0) + "px",
      height: (rect ? rect.height : 0) + "px",
      visibility: rect ? "visible" : "hidden"
    };
    const primary = (() => {
      const human = humanBlocked[0];
      if (human) return { label: tr("common.confirmAction"), title: tr("tasks.detail.humanConfirm", { name: human.name }), run: () => decisionBus.open({ kind: "gate", taskId: task.id, nodeId: human.id }) };
      if (task.status === "todo") return { label: tr("tasks.actionStart"), run: () => runTask2(task.id, ctx, sessionId, task) };
      if (task.status === "running") {
        const cur = runningNode || readyNode;
        if (cur) return { label: tr("tasks.actionComplete"), run: () => act("task.complete", { taskId: task.id, nodeId: cur.id }) };
      }
      return null;
    })();
    const attr = (k, v) => h2("div", { className: "pl-attr" }, h2("span", { className: "k" }, k), h2("span", { className: "v" }, v));
    const [note, setNote] = useState(() => task.note && typeof task.note === "object" && !Array.isArray(task.note) ? task.note : {});
    const [noteEdit, setNoteEdit] = useState(null);
    useEffect(() => {
      setNote(task.note && typeof task.note === "object" && !Array.isArray(task.note) ? task.note : {});
      setNoteEdit(null);
    }, [task.id]);
    const NOTE_KEY_RE = /^[A-Za-z0-9_.-]{1,64}$/;
    const applyNoteResult = (r) => {
      if (r.ok) {
        const next = r.data && r.data.note;
        if (next && typeof next === "object") setNote(next);
        setNoteEdit(null);
        return true;
      }
      if (noteEdit) setNoteEdit({ ...noteEdit, error: r.error || tr("toast.updateFailed") });
      return false;
    };
    const saveNote = async () => {
      const k = String(noteEdit.key || "").trim();
      if (!NOTE_KEY_RE.test(k)) {
        setNoteEdit({ ...noteEdit, error: tr("tasks.note.keyInvalid") });
        return;
      }
      const patch = {};
      patch[k] = String(noteEdit.value ?? "");
      await applyNoteResult(await act("task.note.set", { taskId: task.id, patch }));
    };
    const deleteNoteKey = async (k) => {
      const patch = {};
      patch[k] = null;
      await applyNoteResult(await act("task.note.set", { taskId: task.id, patch }));
    };
    const events = Array.isArray(task.events) ? task.events.slice(0, 5) : [];
    const focusNode = runningNode || humanBlocked[0] || normal.find((n) => n.status === "blocked") || readyNode || normal[normal.length - 1] || null;
    const summaryText = finished ? task.status === "done" ? tr("tasks.detail.summaryDone", { done: st2.done, total: st2.total }) : tr("tasks.detail.summaryTerminated", { done: st2.done, total: st2.total }) : focusNode ? tr("tasks.detail.summaryNode", { status: statusText(focusNode.status), name: `${focusNode.displayId || ""} ${focusNode.name || ""}`.trim() }) : tr("tasks.detail.noEvents");
    const tabKeys = ["b", "c", "d"];
    const selectTab = (key) => {
      setTab(key);
      try {
        localStorage.setItem(PL_DRAWER_TAB_KEY, key);
      } catch {
      }
    };
    const onTabsKey = (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const idx = tabKeys.indexOf(tab);
      const next = tabKeys[(idx + (e.key === "ArrowRight" ? 1 : tabKeys.length - 1)) % tabKeys.length];
      selectTab(next);
      requestAnimationFrame(() => {
        const el = panelRef.current && panelRef.current.querySelector('[role="tab"][aria-selected="true"]');
        if (el) {
          try {
            el.focus();
          } catch {
          }
        }
      });
    };
    const startDrag = (e) => {
      if (!rect || rect.width < PL_DRAWER_W.def) return;
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startW = panelW;
      const move = (ev) => {
        const want = startW + (startX - ev.clientX);
        const max = Math.min(PL_DRAWER_W.max, rect.width);
        setDragW(Math.max(PL_DRAWER_W.min, Math.min(max, want)));
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        setDragW((w) => {
          if (w) {
            setDrawerW(w);
            try {
              localStorage.setItem(PL_DRAWER_W_KEY, String(Math.round(w)));
            } catch {
            }
          }
          return null;
        });
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    };
    const dynamics = (() => {
      const rows = [];
      (Array.isArray(task.notices) ? task.notices : []).forEach((no) => rows.push({
        id: "n" + (no.id || rows.length),
        at: no.createdAt,
        text: (no.level === "warn" ? "⚠ " : "") + (no.summary || "") + (no.body ? "：" + no.body : "")
      }));
      (Array.isArray(task.consults) ? task.consults : []).forEach((c) => rows.push({
        id: "c" + (c.id || rows.length),
        at: c.createdAt,
        text: tr("consult.askLine", { from: c.fromNodeName ? `${c.fromName || ""}（${c.fromNodeName}）` : c.fromName || "", to: c.targetNodeName || "", q: c.question || "" }) + (c.status === "replied" ? tr("consult.replied") + (c.reply ? tr("consult.replyPrefix") + c.reply : "") : c.status === "unroutable" ? tr("consult.unroutable") : tr("consult.pending"))
      }));
      (Array.isArray(task.events) ? task.events : []).forEach((ev) => {
        const lab = eventCodeLabel(ev.type);
        const evText = ev.note || (lab.known ? lab.label : "");
        rows.push({
          id: "e" + (ev.id || rows.length),
          at: ev.createdAt || ev.at,
          text: evText + (ev.actorKind === "human" ? " · " + tr("tasks.detail.actorHuman") : ""),
          /* 未知事件码降级：没有 note、码不在本地化表内时，保留原文等宽小字。 */
          code: !ev.note && evText === "" && ev.type ? String(ev.type) : null
        });
      });
      rows.sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
      return rows;
    })();
    const dynItems = dynamics.slice(0, dynLimit);
    const desc = String(task.description || "");
    const descLong = desc.length > 320 || desc.split("\n").length > 8;
    const currentLabel = focusNode ? String(focusNode.name || "") : "";
    return h2(
      "div",
      { ref: boxRef, className: "pl-drawer", style: boxStyle, onClick: close },
      h2(
        "div",
        { className: "pl-drawer-panel", ref: panelRef, style: { width: panelW + "px" }, onClick: (e) => e.stopPropagation(), role: "dialog", "aria-modal": true, "aria-label": tr("tasks.detail.title", { id: task.displayId }) },
        rect && rect.width >= PL_DRAWER_W.def ? h2("div", { className: "pl-drawer-grip", onPointerDown: startDrag, title: tr("tasks.detail.resizeHint"), role: "separator", "aria-orientation": "vertical" }) : null,
        fresh ? h2("div", { className: "pl-drawer-fresh", role: "status" }, tr("tasks.detail.fresh")) : null,
        /* A：常驻头部（不随页签滚动）；状态/当前环节在此（D3=A），终止收进 ⋯（D4=A）。 */
        h2(
          "div",
          { className: "pl-drawer-a" },
          h2("button", { className: "pl-drawer-close pl-iconbtn", onClick: close, "aria-label": tr("common.close"), title: tr("common.close") }, "✕"),
          /* U3：三行结构——① 标识行（ID + 工作流名，状态胶囊右对齐、按钮同排右侧）
             ② 标题行 ③ 元信息行（负责人 + 当前环节）。行间距见 .pl-a-* CSS。 */
          h2(
            "div",
            { className: "pl-a-kicker" },
            h2("span", { className: "pl-id" }, task.displayId),
            task.graphName ? h2("span", { className: "gk", style: { fontSize: "var(--pl-font-sm)" } }, "· " + task.graphName + (version ? ` v${version}` : "")) : null,
            h2("span", { className: "pl-spacer" }),
            statusCell(task.status),
            h2("button", { className: "pl-button", title: tr("common.edit"), onClick: () => onEdit(task) }, tr("common.edit")),
            leaderSessionId ? h2("button", { className: "pl-button", title: leaderSessionId, onClick: openSession }, tr("tasks.detail.openSession")) : null,
            h2(
              "div",
              { className: "pl-drawer-more" },
              h2("button", {
                className: "pl-iconbtn",
                "aria-label": tr("common.more"),
                "aria-haspopup": "menu",
                "aria-expanded": menuOpen ? "true" : "false",
                title: tr("common.more"),
                onClick: () => setMenuOpen((v) => !v)
              }, "⋯"),
              menuOpen ? h2(
                "div",
                { className: "pl-menu pl-drawer-menu", role: "menu" },
                h2("button", {
                  role: "menuitem",
                  className: "pl-mi danger",
                  disabled: finished || busy || termUnsupported,
                  title: termUnsupported ? tr("tasks.detail.terminateUnsupported") : tr("tasks.detail.abortDanger"),
                  onClick: () => {
                    if (!confirmTerm) {
                      setConfirmTerm(true);
                      return;
                    }
                    setMenuOpen(false);
                    terminate();
                  }
                }, confirmTerm ? tr("tasks.detail.abortTitle") : tr("tasks.detail.abort")),
                h2("button", { role: "menuitem", className: "pl-mi", onClick: () => {
                  setConfirmTerm(false);
                  setMenuOpen(false);
                } }, tr("common.cancel"))
              ) : null
            )
          ),
          h2("h2", { className: "pl-a-title" }, task.title),
          h2(
            "div",
            { className: "pl-a-meta" },
            h2(
              "span",
              { className: "pl-a-owner" },
              leadAgent || task.ownerName ? owner(leadAgent || { name: task.ownerName, displayName: task.ownerName }, null) : h2("span", { className: "pl-muted" }, tr("common.unassigned"))
            ),
            h2("span", { className: "pl-a-sep", "aria-hidden": true }, "·"),
            h2("span", { className: "pl-a-node", title: currentLabel }, tr("tasks.colCurrent") + " · " + (currentLabel || tr("tasks.emptyValue"))),
            primary ? h2("button", { className: "pl-button primary", disabled: busy, title: primary.title || void 0, onClick: primary.run }, primary.label) : null
          )
        ),
        /* 三页签：默认 B（D5=A 的日志在 B 底部） */
        h2(
          "div",
          { className: "pl-drawer-tabs", role: "tablist", "aria-label": tr("tasks.detail.tabsLabel"), onKeyDown: onTabsKey },
          [["b", tr("tasks.detail.tabBasic")], ["c", tr("tasks.detail.tabWorkspace")], ["d", tr("tasks.detail.tabFlow")]].map(([key, label]) => h2("button", {
            key,
            role: "tab",
            type: "button",
            className: "pl-tab" + (tab === key ? " on" : ""),
            "aria-selected": tab === key ? "true" : "false",
            tabIndex: tab === key ? 0 : -1,
            "aria-controls": "pl-pane-" + key,
            id: "pl-tab-" + key,
            onClick: () => selectTab(key)
          }, label))
        ),
        h2(
          "div",
          { className: "pl-drawer-panes" },
          h2(
            "div",
            { className: "pl-pane", role: "tabpanel", id: "pl-pane-b", "aria-labelledby": "pl-tab-b", hidden: tab !== "b" },
            desc ? h2("div", { className: "pl-md pl-desc" + (descLong && !descOpen ? " clamp" : ""), dangerouslySetInnerHTML: { __html: renderMarkdown(desc) } }) : h2("span", { className: "pl-muted" }, tr("tasks.detail.descEmpty")),
            descLong ? h2("button", { className: "pl-desc-toggle", onClick: () => setDescOpen((v) => !v) }, descOpen ? tr("tasks.detail.descLess") : tr("tasks.detail.descMore")) : null,
            /* 组一：基础属性 —— label 在上、value 在下，横向排列（第 9 条）。 */
            h2("div", { className: "pl-gsec" }, tr("tasks.detail.groupBasic")),
            h2(
              "div",
              { className: "pl-attrs" },
              /* 2026-12-08 Geeson：空值统一显示 "-"（用专用 key，避免把优先级下拉里的「不设置」也改掉）。 */
              attr(tr("tasks.detail.moduleLabel"), task.module ? h2("span", { className: "pl-module" }, task.module) : h2("span", { className: "pl-muted" }, tr("tasks.emptyValue"))),
              attr(tr("tasks.priorityField"), pri ? h2("span", { className: "pl-pri p" + task.priority }, pri) : h2("span", { className: "pl-muted" }, tr("tasks.emptyValue"))),
              attr(tr("tasks.detail.cycleLabel"), task.cycle ? h2("span", { className: "pl-cycle" }, task.cycle) : h2("span", { className: "pl-muted" }, tr("tasks.emptyValue"))),
              attr(tr("tasks.detail.createdAtLabel"), task.createdAt ? friendlyTimeCell(task.createdAt) : h2("span", { className: "pl-muted" }, tr("tasks.emptyValue"))),
              attr(tr("tasks.colUpdated"), friendlyTimeCell(task.updatedAt)),
              attr(tr("tasks.colProgress"), h2("span", { className: "pl-a-link", title: tr("tasks.detail.tabFlow"), onClick: () => selectTab("d") }, h2(TaskProgress, { task })))
            ),
            /* 组二：任务笔记（U2 取代扩展字段）——KV 列表 + 新增/编辑/删除 + 空态引导。 */
            h2("div", { className: "pl-gsec" }, tr("tasks.detail.groupNote")),
            Object.keys(note).length ? h2(
              "div",
              { className: "pl-note" },
              Object.entries(note).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => h2(
                "div",
                { className: "pl-note-item", key: k },
                h2(
                  "div",
                  { className: "pl-note-head" },
                  h2("span", { className: "pl-note-key", title: k }, k),
                  h2(
                    "span",
                    { className: "pl-note-acts" },
                    h2("button", { className: "pl-note-act", onClick: () => setNoteEdit({ key: k, value: String(v), isNew: false, error: null }) }, tr("common.edit")),
                    h2("button", { className: "pl-note-act", title: tr("common.delete"), onClick: () => deleteNoteKey(k) }, tr("common.delete"))
                  )
                ),
                h2("div", { className: "pl-md pl-note-val", dangerouslySetInnerHTML: { __html: renderMarkdown(v) } })
              ))
            ) : h2("div", { className: "pl-muted", style: { fontSize: "var(--pl-font-sm)" } }, tr("tasks.note.empty")),
            h2(
              "div",
              { style: { display: "flex", gap: 8, marginTop: 8 } },
              h2("button", { className: "pl-mini", onClick: () => setNoteEdit({ key: "", value: "", isNew: true, error: null }) }, tr("tasks.note.add")),
              noteEdit ? h2("span", { className: "pl-muted", style: { fontSize: "var(--pl-font-xs)", alignSelf: "center" } }, tr("tasks.note.hint")) : null
            ),
            noteEdit ? h2(
              "div",
              { className: "pl-note-edit", style: { marginTop: 8 } },
              h2("input", {
                value: noteEdit.key,
                placeholder: tr("tasks.note.keyPlaceholder"),
                disabled: !noteEdit.isNew,
                onChange: (e) => setNoteEdit({ ...noteEdit, key: e.target.value })
              }),
              h2("textarea", {
                rows: 3,
                value: noteEdit.value,
                placeholder: tr("tasks.note.valuePlaceholder"),
                onChange: (e) => setNoteEdit({ ...noteEdit, value: e.target.value })
              }),
              noteEdit.error ? h2("div", { className: "pl-ws-banner", role: "alert" }, noteEdit.error) : null,
              h2(
                "div",
                { style: { display: "flex", gap: 8 } },
                h2("button", { className: "pl-button primary", onClick: saveNote }, tr("common.save")),
                h2("button", { className: "pl-button", onClick: () => setNoteEdit(null) }, tr("common.cancel"))
              )
            ) : null,
            /* 组三：动态（U8：与上方段之间额外加大间距；不折叠，20 条一页）。 */
            h2("div", { className: "pl-gsec dyn" }, tr("tasks.detail.dynamicLabel")),
            h2(
              "div",
              { className: "pl-dyn" },
              dynItems.length ? dynItems.map((row, i) => h2(
                "div",
                { className: "pl-dyn-row", key: row.id || i, title: row.text },
                h2("span", { className: "pl-tl-dot", "aria-hidden": true }),
                row.code ? h2("code", { className: "pl-dyn-code" }, row.code) : h2("span", { className: "pl-dyn-ev" }, row.text),
                friendlyTimeCell(row.at)
              )) : h2(
                "div",
                { className: "pl-dyn-row" },
                h2(StatusIcon, { status: focusNode ? focusNode.status : "todo", size: 13 }),
                h2("span", { className: "pl-dyn-ev" }, summaryText),
                h2("span", { className: "pl-derived" }, tr("tasks.detail.eventDerived"))
              )
            ),
            dynamics.length > dynLimit ? h2("button", { className: "pl-desc-toggle", onClick: () => setDynLimit((v) => v + DYN_PAGE) }, tr("tasks.detail.dynMore")) : null
          ),
          /* C：工作空间（本轮只搬不改） */
          h2(
            "div",
            { className: "pl-pane pl-pane-fill", role: "tabpanel", id: "pl-pane-c", "aria-labelledby": "pl-tab-c", hidden: tab !== "c" },
            h2(WorkspaceFiles, { task, setToast, sessionId, ctx, workspacePath })
          ),
          /* D：节点流程（本轮只搬不改） */
          h2(
            "div",
            { className: "pl-pane pl-pane-fill", role: "tabpanel", id: "pl-pane-d", "aria-labelledby": "pl-tab-d", hidden: tab !== "d" },
            nodes.length ? h2(
              "div",
              { className: "pl-drawer-flow" },
              h2(FitToBox, { mode: "width" }, h2(Canvas, { nodes, edges: task.edges || [], agents: agentsById, instance: true, layoutOverride: flowLayout })),
              h2("div", { className: "pl-canvas-foot" }, h2(CanvasLegend, null), h2("span", null, tr("canvas.instanceHint")))
            ) : h2("div", { className: "pl-muted", style: { fontSize: "var(--pl-font-sm)" } }, tr("tasks.detail.noNodes"))
          )
        )
      )
    );
  }
  function wfGuardText(raw) {
    if (!raw) return "";
    try {
      const v = JSON.parse(raw);
      if (v && typeof v === "object") return String(v.condition || v.reason || v.when || v.text || "");
    } catch {
    }
    return String(raw);
  }
  const wfGuardJson = (text2) => String(text2 || "").trim() ? JSON.stringify({ condition: String(text2).trim() }) : "";
  const wfAxisX = (nodes, edges) => Math.round((wfLayout(nodes, edges).width - wfSizeOf("normal").w) / 2);
  function wfPlace(nodes, edges) {
    const { pos } = wfLayout(nodes, edges);
    return nodes.map((n) => {
      if (wfHasPos(n)) return { ...n, x: Number(n.x), y: Number(n.y) };
      const p = pos.get(n.key) || { x: 40, y: 40 };
      return { ...n, x: p.x, y: p.y };
    });
  }
  function wfEdgePath(a, b, kind, bulge) {
    const sa = wfSizeOf(a.nodeRole), sb = wfSizeOf(b.nodeRole);
    if (kind === "rework") {
      const x12 = a.x + sa.w, y12 = a.y + sa.h / 2;
      const x22 = b.x + sb.w, y22 = b.y + sb.h / 2;
      const mid = Math.max(x12, x22) + (bulge || 44);
      return { d: `M${x12},${y12} C${mid},${y12} ${mid},${y22} ${x22},${y22}`, lx: mid - 8, ly: (y12 + y22) / 2 - 6 };
    }
    const x1 = a.x + sa.w / 2, y1 = a.y + sa.h;
    const x2 = b.x + sb.w / 2, y2 = b.y;
    const my = (y1 + y2) / 2;
    return { d: `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`, lx: (x1 + x2) / 2, ly: my };
  }
  function wfValidate(draft, agents) {
    const nodes = draft && draft.nodes || [];
    const edges = draft && draft.edges || [];
    const checks = [];
    const push = (key, label, ok, reason) => checks.push({ key, label, ok: !!ok, reason: reason || label });
    const byKey = new Map(nodes.map((n) => [n.key, n]));
    const flow = edges.filter((e) => (e.kind || "flow") === "flow");
    const out = new Map(nodes.map((n) => [n.key, []]));
    const inc = new Map(nodes.map((n) => [n.key, []]));
    for (const e of flow) {
      if (!out.has(e.fromKey) || !inc.has(e.toKey)) continue;
      out.get(e.fromKey).push(e.toKey);
      inc.get(e.toKey).push(e.fromKey);
    }
    const reach = (map, root) => {
      const seen = /* @__PURE__ */ new Set([root]);
      const q = [root];
      while (q.length) for (const k of map.get(q.shift()) || []) if (!seen.has(k)) {
        seen.add(k);
        q.push(k);
      }
      return seen;
    };
    const starts = nodes.filter((n) => n.nodeRole === "start");
    const ends = nodes.filter((n) => n.nodeRole === "end");
    const start = starts[0], end = ends[0];
    push("endpoints", tr("validation.startEnd.rule"), starts.length === 1 && ends.length === 1, tr("validation.startEnd.fail"));
    push("terminals", tr("validation.seEdges.rule"), !(start && edges.some((e) => e.toKey === start.key)) && !(end && edges.some((e) => e.fromKey === end.key)), tr("validation.seEdges.fail"));
    const rOut = new Map(nodes.map((n) => [n.key, [...out.get(n.key) || []]]));
    const rInc = new Map(nodes.map((n) => [n.key, [...inc.get(n.key) || []]]));
    for (const e of edges) {
      if ((e.kind || "flow") !== "rework" || !rOut.has(e.fromKey) || !rInc.has(e.toKey)) continue;
      rOut.get(e.fromKey).push(e.toKey);
      rInc.get(e.toKey).push(e.fromKey);
    }
    const unreachable = start ? nodes.filter((n) => !reach(rOut, start.key).has(n.key)) : [];
    const stuck = end ? nodes.filter((n) => !reach(rInc, end.key).has(n.key)) : [];
    push("connected", tr("validation.reach.rule"), start && end && !unreachable.length && !stuck.length, unreachable.length ? tr("validation.reach.failUnreachable", { node: unreachable[0].name || unreachable[0].key }) : stuck.length ? tr("validation.reach.failNoExit", { node: stuck[0].name || stuck[0].key }) : tr("validation.reach.failMissing"));
    const indeg = new Map(nodes.map((n) => [n.key, 0]));
    for (const n of nodes) for (const to of out.get(n.key) || []) indeg.set(to, (indeg.get(to) || 0) + 1);
    const queue = nodes.filter((n) => indeg.get(n.key) === 0).map((n) => n.key);
    let seenCount = 0;
    while (queue.length) {
      const k = queue.shift();
      seenCount++;
      for (const to of out.get(k) || []) {
        indeg.set(to, indeg.get(to) - 1);
        if (indeg.get(to) === 0) queue.push(to);
      }
    }
    push("acyclic", tr("validation.acyclic.rule"), !nodes.length || seenCount === nodes.length, tr("validation.acyclic.fail"));
    const kindBad = nodes.filter((n) => n.nodeRole === "normal" && n.kind !== "agent" && n.kind !== "human" && n.kind !== "collab");
    push("kinds", tr("validation.nodeKind.rule"), !kindBad.length, tr("validation.nodeKind.fail", { node: kindBad[0]?.name || kindBad[0]?.key }));
    const agentNodes = nodes.filter((n) => n.nodeRole === "normal" && (n.kind === "agent" || n.kind === "collab"));
    const assignBad = agentNodes.filter((n) => !(n.assigneeKind === "l1_owner" || n.agentId) || !String(n.prompt || "").trim());
    push("agentNodes", tr("validation.assign.rule"), !assignBad.length, tr("validation.assign.fail", { node: assignBad[0]?.name || assignBad[0]?.key }));
    const collabBad = nodes.filter((n) => n.nodeRole === "normal" && n.kind === "collab").filter((n) => {
      if (!n.agentId || n.assigneeKind !== "agent") return true;
      const a = (agents || []).find((x2) => x2.id === n.agentId);
      return a ? a.kind === "human" : false;
    });
    push("collabNodes", tr("validation.collab.rule"), !collabBad.length, tr("validation.collab.fail", { node: collabBad[0]?.name || collabBad[0]?.key }));
    const humanNodes = nodes.filter((n) => n.nodeRole === "normal" && n.kind === "human");
    const humanBad = humanNodes.filter((n) => {
      if (!n.agentId) return true;
      const a = (agents || []).find((x2) => x2.id === n.agentId);
      return a ? a.kind !== "human" : false;
    });
    push("humanNodes", tr("validation.humanAssign.rule"), !humanBad.length, tr("validation.humanAssign.fail", { node: humanBad[0]?.name || humanBad[0]?.key }));
    const l1 = (agents || []).find((a) => a.id === draft?.defaultL1AgentId);
    const l1Ok = l1 ? l1.kind !== "human" : !!(draft && draft.defaultL1AgentId && draft.defaultL1Name);
    push("defaultL1", tr("validation.defaultL1.rule"), l1Ok, tr("validation.defaultL1.fail"));
    const reworkBad = edges.filter((e) => (e.kind || "flow") === "rework").filter((e) => {
      const t = byKey.get(e.toKey);
      return !t || t.nodeRole !== "normal" || e.toKey === e.fromKey || !String(wfGuardText(e.guardJson)).trim() || !(Number(e.maxIterations) >= 1);
    });
    push("rework", tr("validation.rework.rule"), !reworkBad.length, tr("validation.rework.fail"));
    const sigs = /* @__PURE__ */ new Set();
    const edgeBad = edges.filter((e) => {
      const s = `${e.fromKey}>${e.toKey}>${e.kind || "flow"}`;
      const dup = sigs.has(s);
      sigs.add(s);
      return dup || e.fromKey === e.toKey || !byKey.has(e.fromKey) || !byKey.has(e.toKey);
    });
    push("edges", tr("validation.nodup.rule"), !edgeBad.length, tr("validation.nodup.fail"));
    return { checks, errors: checks.filter((c) => !c.ok).map((c) => c.reason) };
  }
  function wfMetaLine(graph, scope) {
    const n = scope === "global" || graph.taskCount == null ? null : Number(graph.taskCount);
    return [
      n != null && Number.isFinite(n) ? pluralText(n, tr("plural.taskOne"), tr("plural.task")) : null,
      tr("common.updatedAge", { age: relativeTime(graph.updatedAt) || "—" })
    ].filter(Boolean).join(" · ");
  }
  function wfStatusBadge(graph) {
    return h2("span", { className: "pl-badge" + (graph.versionStatus === "published" ? " L1" : "") }, graph.versionStatus === "published" ? tr("workflows.badgePublished", { n: graph.version }) : tr("workflows.badgeDraft"));
  }
  function WorkflowCanvas({ nodes, edges, agents, defaultL1, selected, onSelect, editable, onMoveStart, onMove, onConnect, onAvatarPick }) {
    const agentMap = useMemo(() => agents instanceof Map ? agents : agentById(agents || []), [agents]);
    const l1 = useMemo(() => l1OwnerOf(defaultL1, agents || []), [defaultL1, agents]);
    const display = useMemo(() => wfPlace(nodes || [], edges || []), [nodes, edges]);
    const size = useMemo(() => {
      let w = 340, h3 = 240;
      for (const n of display) {
        const s = wfSizeOf(n.nodeRole);
        w = Math.max(w, n.x + s.w + 34);
        h3 = Math.max(h3, n.y + s.h + 30);
      }
      return { w, h: h3 };
    }, [display]);
    const pos = useMemo(() => new Map(display.map((n) => [n.key, n])), [display]);
    const span = useMemo(() => {
      let minX = 0, minY = 0;
      for (const n of display) {
        minX = Math.min(minX, n.x);
        minY = Math.min(minY, n.y);
      }
      return { minX, minY, w: size.w - minX, h: size.h - minY };
    }, [display, size]);
    const wrapRef = useRef(null);
    const innerRef = useRef(null);
    const canvasRef = useRef(null);
    const [scale, setScale] = useState(1);
    const [link, setLink] = useState(null);
    const movedRef = useRef(false);
    const selectedNode = selected && selected.kind === "node" ? selected.key : null;
    const selectedEdge = selected && selected.kind === "edge" ? selected.index : null;
    const fit = () => {
      const el = wrapRef.current;
      if (!el) return;
      const s = Math.min(1, (el.clientHeight - 20) / size.h, (el.clientWidth - 28) / size.w);
      setScale(Number.isFinite(s) && s > 0 ? Math.max(0.35, s) : 1);
    };
    const canvasRectOf = () => {
      const el = canvasRef.current;
      return el && typeof el.getBoundingClientRect === "function" ? el.getBoundingClientRect() : null;
    };
    const clientToCanvas = (clientX, clientY, rect) => {
      const r = rect || canvasRectOf();
      if (!r) return { x: 0, y: 0 };
      const k = scale > 0 ? scale : 1;
      return { x: (clientX - r.left) / k, y: (clientY - r.top) / k };
    };
    const nodeAt = (p, skipKey) => {
      for (let i = display.length - 1; i >= 0; i--) {
        const n = display[i];
        if (n.key === skipKey) continue;
        const s = wfSizeOf(n.nodeRole);
        if (p.x >= n.x && p.x <= n.x + s.w && p.y >= n.y && p.y <= n.y + s.h) return n;
      }
      return null;
    };
    const EDGE = 24;
    const pointerRef = useRef(null);
    const rafRef = useRef(0);
    const dragMoveRef = useRef(null);
    const tickScroll = () => {
      rafRef.current = 0;
      const wrap = wrapRef.current;
      const p = pointerRef.current;
      if (!wrap || !p) return;
      const r = wrap.getBoundingClientRect();
      const speed = (d) => Math.min(16, Math.max(2, Math.ceil((EDGE - d) / 2)));
      const dx = p.x < r.left + EDGE ? -speed(p.x - r.left) : p.x > r.right - EDGE ? speed(r.right - p.x) : 0;
      const dy = p.y < r.top + EDGE ? -speed(p.y - r.top) : p.y > r.bottom - EDGE ? speed(r.bottom - p.y) : 0;
      if (!dx && !dy) return;
      const beforeL = wrap.scrollLeft, beforeT = wrap.scrollTop;
      wrap.scrollLeft += dx;
      wrap.scrollTop += dy;
      const applyFunc = dragMoveRef.current;
      if (applyFunc) applyFunc();
      if (wrap.scrollLeft === beforeL && wrap.scrollTop === beforeT) return;
      rafRef.current = requestAnimationFrame(tickScroll);
    };
    const startAutoScroll = (clientX, clientY) => {
      pointerRef.current = { x: clientX, y: clientY };
      if (!rafRef.current) rafRef.current = requestAnimationFrame(tickScroll);
    };
    const stopAutoScroll = () => {
      pointerRef.current = null;
      dragMoveRef.current = null;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
    useEffect(() => () => stopAutoScroll(), []);
    const scrollAt = () => {
      const el = wrapRef.current;
      return { l: el ? el.scrollLeft : 0, t: el ? el.scrollTop : 0 };
    };
    const pointerCanvas = (pt2, origin, startScroll) => {
      if (!origin) return { x: 0, y: 0 };
      const k = scale > 0 ? scale : 1;
      const sl = scrollAt();
      const cx = pt2 == null ? 0 : typeof pt2.clientX === "number" ? pt2.clientX : pt2.x;
      const cy = pt2 == null ? 0 : typeof pt2.clientY === "number" ? pt2.clientY : pt2.y;
      return {
        x: (cx - origin.left + (sl.l - startScroll.l)) / k,
        y: (cy - origin.top + (sl.t - startScroll.t)) / k
      };
    };
    const down = (e, n) => {
      if (!editable) return;
      e.stopPropagation();
      e.preventDefault();
      onMoveStart && onMoveStart(n.key);
      movedRef.current = false;
      const origin = canvasRectOf();
      const startScroll = scrollAt();
      const start = clientToCanvas(e.clientX, e.clientY, origin);
      const ox = start.x - Number(n.x), oy = start.y - Number(n.y);
      const applyPointer = () => {
        const pt2 = pointerRef.current;
        if (!pt2) return;
        const p = pointerCanvas(pt2, origin, startScroll);
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
        if (Math.abs(p.x - start.x) + Math.abs(p.y - start.y) > 2) movedRef.current = true;
        onMove && onMove(n.key, { x: Math.round(p.x - ox), y: Math.round(p.y - oy) });
      };
      dragMoveRef.current = applyPointer;
      startAutoScroll(e.clientX, e.clientY);
      const move = (ev) => {
        startAutoScroll(ev.clientX, ev.clientY);
        applyPointer();
      };
      const finish = () => {
        stopAutoScroll();
        window.removeEventListener("mousemove", move);
        window.removeEventListener("mouseup", finish);
        window.removeEventListener("blur", finish);
      };
      window.addEventListener("mousemove", move);
      window.addEventListener("mouseup", finish);
      window.addEventListener("blur", finish);
    };
    const anchorDown = (e, n) => {
      if (!editable) return;
      e.stopPropagation();
      e.preventDefault();
      const fromKey = n.key;
      const origin = canvasRectOf();
      const startScroll = scrollAt();
      const start = clientToCanvas(e.clientX, e.clientY, origin);
      setLink({ fromKey, x: start.x, y: start.y });
      const applyPointer = () => {
        const pt2 = pointerRef.current;
        if (!pt2) return;
        const p = pointerCanvas(pt2, origin, startScroll);
        setLink((l3) => l3 ? { ...l3, x: p.x, y: p.y } : l3);
      };
      dragMoveRef.current = applyPointer;
      startAutoScroll(e.clientX, e.clientY);
      const move = (ev) => {
        startAutoScroll(ev.clientX, ev.clientY);
        applyPointer();
      };
      const detach = () => {
        stopAutoScroll();
        window.removeEventListener("mousemove", move);
        window.removeEventListener("mouseup", up);
        window.removeEventListener("blur", detach);
      };
      const up = (ev) => {
        detach();
        setLink(null);
        const target = nodeAt(pointerCanvas(ev, origin, startScroll), fromKey);
        if (target) onConnect && onConnect(fromKey, target.key);
      };
      window.addEventListener("mousemove", move);
      window.addEventListener("mouseup", up);
      window.addEventListener("blur", detach);
    };
    const wires = [];
    const labels = [];
    const rowOf = useMemo(() => wfRows(display, edges || []), [display, edges]);
    (edges || []).forEach((e, i) => {
      const a = pos.get(e.fromKey), b = pos.get(e.toKey);
      if (!a || !b) return;
      const kind = e.kind || "flow";
      const g = wfEdgePath(a, b, kind, kind === "rework" ? wfReworkBulge(rowOf, edges, e.fromKey, e.toKey) : 0);
      wires.push(h2("path", { key: "w" + i, className: "wire" + (kind === "rework" ? " rework" : "") + (selectedEdge === i ? " sel" : ""), d: g.d, markerEnd: kind === "rework" ? "url(#pl-wf-arrow-rework)" : "url(#pl-wf-arrow)" }));
      wires.push(h2("path", { key: "h" + i, className: "hit", d: g.d, onClick: (ev) => {
        ev.stopPropagation();
        onSelect && onSelect({ kind: "edge", index: i });
      } }));
      const label = e.label || (kind === "rework" && e.maxIterations ? tr("canvas.reworkTag", { n: e.maxIterations }) : "");
      if (label) labels.push(h2("text", { key: "l" + i, className: "elabel" + (kind === "rework" ? " rework" : ""), x: g.lx, y: g.ly, textAnchor: "middle" }, label));
    });
    const cards = display.map((n) => {
      const marker = n.nodeRole === "start" || n.nodeRole === "end";
      const sel = selectedNode === n.key;
      if (marker) {
        return h2(
          "div",
          {
            key: n.key,
            className: "pl-wfc-node pl-wfc-marker" + (n.nodeRole === "end" ? " end" : "") + (sel ? " sel" : ""),
            style: { left: n.x, top: n.y, width: 46, height: 46 },
            onClick: (e) => {
              e.stopPropagation();
              if (movedRef.current) {
                movedRef.current = false;
                return;
              }
              onSelect && onSelect({ kind: "node", key: n.key });
            },
            onMouseDown: (e) => down(e, n),
            ...editable ? { role: "button", tabIndex: 0 } : {}
          },
          h2("span", { className: "ic" }, n.nodeRole === "start" ? "▶" : "■"),
          h2("span", { className: "lb" }, n.name || (n.nodeRole === "start" ? tr("canvas.startLabel") : tr("canvas.endLabel"))),
          editable && n.nodeRole === "start" ? h2("span", { className: "pl-wfc-anchor", title: tr("workflows.editor.dragToConnect"), onMouseDown: (e) => anchorDown(e, n) }) : null
        );
      }
      const l1Node = n.assigneeKind === "l1_owner";
      const agent = l1Node ? l1.agent || null : agentMap.get(n.agentId);
      const who = l1Node ? agent ? agent.displayName || agent.name : l1.name || tr("workflows.editor.currentL1") : agent ? agent.displayName || agent.name : n.agentName || tr("common.unassigned");
      return h2(
        "div",
        {
          key: n.key,
          className: "pl-wfc-node" + (sel ? " sel" : ""),
          style: { left: n.x, top: n.y },
          onClick: (e) => {
            e.stopPropagation();
            if (movedRef.current) {
              movedRef.current = false;
              return;
            }
            onSelect && onSelect({ kind: "node", key: n.key });
          },
          onMouseDown: (e) => down(e, n),
          ...editable ? { role: "button", tabIndex: 0 } : {}
        },
        h2(
          "div",
          { className: "pl-wfc-card" + (n.kind === "human" ? " human" : n.kind === "collab" ? " collab" : "") },
          h2(
            "div",
            { className: "wfc-who" },
            agent ? h2("span", {
              className: "pl-wfc-ava",
              title: editable ? tr("workflows.inspector.assignField") : void 0,
              /* 双击头像直接打开 Agent 选择弹框（spec §8.2.3）；只有有头像的节点响应。 */
              onDoubleClick: editable && onAvatarPick ? (ev) => {
                ev.stopPropagation();
                ev.preventDefault();
                onAvatarPick(n.key);
              } : void 0
            }, h2(Avatar, { agent, size: 32 })) : h2("span", { className: "pl-avatar pl-avatar-fallback", style: { width: 32, height: 32, minWidth: 32, borderRadius: 9 } }, l1Node ? "L1" : "?"),
            h2("span", { className: "w", title: who }, who)
          ),
          h2("div", { className: "n" }, n.name || tr("workflows.editor.unnamedNode")),
          h2(
            "div",
            { className: "badges" },
            h2(NodeKindIcon, { kind: n.kind, size: 10 }),
            l1Node ? h2("span", { className: "l1" }, tr("canvas.l1Badge")) : null
          ),
          h2("div", { className: "p" + (n.kind !== "human" && !String(n.prompt || "").trim() ? " miss" : "") }, String(n.prompt || "").trim() || (n.kind === "human" ? tr("workflows.editor.humanGate") : tr("canvas.noPrompt")))
        ),
        editable && n.nodeRole !== "end" ? h2("span", { className: "pl-wfc-anchor", title: tr("workflows.editor.dragToConnect"), onMouseDown: (e) => anchorDown(e, n) }) : null
      );
    });
    const linkPath = link && pos.get(link.fromKey) ? (() => {
      const a = pos.get(link.fromKey);
      const s = wfSizeOf(a.nodeRole);
      const x1 = a.x + s.w / 2, y1 = a.y + s.h;
      const x2 = link.x, y2 = link.y;
      const my = (y1 + y2) / 2;
      return `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`;
    })() : null;
    return h2(
      "div",
      {
        className: "pl-wfc-wrap" + (editable ? "" : " readonly"),
        ref: wrapRef,
        onClick: () => onSelect && onSelect(null),
        role: "application",
        "aria-label": editable ? tr("workflows.editor.canvasTitle") : tr("workflows.editor.previewCanvasTitle")
      },
      h2(
        "div",
        { className: "pl-wfc-inner", ref: innerRef, style: { width: Math.round(span.w * scale), height: Math.round(span.h * scale) } },
        h2(
          "div",
          { className: "pl-wfc", style: { width: span.w, height: span.h, transform: `scale(${scale})`, transformOrigin: "top left" } },
          h2(
            "div",
            { className: "pl-wfc-frame", ref: canvasRef, style: { position: "absolute", left: -span.minX, top: -span.minY, width: size.w, height: size.h } },
            h2(
              "svg",
              { viewBox: `0 0 ${size.w} ${size.h}`, preserveAspectRatio: "none", "aria-hidden": true },
              h2(
                "defs",
                null,
                h2("marker", { id: "pl-wf-arrow", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, h2("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "var(--dsw-alias-label-secondary)" })),
                h2("marker", { id: "pl-wf-arrow-rework", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, h2("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "var(--dsw-alias-state-warn-primary)" }))
              ),
              wires,
              linkPath ? h2("path", { className: "wire sel", d: linkPath, markerEnd: "url(#pl-wf-arrow)" }) : null,
              labels
            ),
            cards
          )
        )
      ),
      h2(
        "div",
        { className: "pl-wfc-foot", style: { padding: "6px 2px 0" }, onClick: (e) => e.stopPropagation() },
        h2("button", { className: "pl-mini", onClick: fit, title: tr("workflows.editor.fitAria") }, tr("workflows.editor.fitWindow")),
        h2("span", null, editable ? tr("workflows.editor.editHint") : tr("workflows.editor.previewHint")),
        editable ? h2("span", { className: "pl-wf-foot-hint" }, tr("workflows.editor.autoLayoutHint")) : null
      )
    );
  }
  function AgentPicker({ title, scope, agents, mode, currentL1, currentKey, onPick, onClose }) {
    const [q, setQ] = useState("");
    const needle = q.trim().toLowerCase();
    const pool = (agents || []).filter((a) => !isShared(a.id) && (mode === "human" ? a.kind === "human" : a.kind !== "human"));
    const list = !needle ? pool : pool.filter((a) => [a.displayName, a.name, a.role].join(" ").toLowerCase().includes(needle));
    const nameOf = (a) => a.displayName || a.name || "?";
    const roleOf = (a) => String(a.role || "").trim() || tr("workflows.inspector.noRole");
    const row = ({ key, agent, label, desc, tag, on: on2, onPick: pick }) => h2(
      "button",
      {
        key,
        type: "button",
        role: "option",
        "aria-selected": !!on2,
        className: "pl-wf-agentsel-row" + (on2 ? " on" : ""),
        onClick: pick
      },
      agent ? h2(Avatar, { agent, size: 32 }) : h2("span", { className: "pl-avatar pl-avatar-fallback" }, "L1"),
      h2(
        "span",
        { className: "who" },
        h2("span", { className: "n" }, label),
        desc ? h2("span", { className: "r" }, desc) : null
      ),
      tag ? h2("span", { className: "tag" }, tag) : null
    );
    const emptyText = needle ? tr("empty.noMatchAgents") : mode === "human" ? tr("workflows.editor.noHumans") : tr("empty.agentsGlobal");
    return h2(
      Modal,
      { onClose, label: title, scope: true },
      h2(
        "div",
        { className: "pl-wf-agentsel" },
        h2("h2", null, title),
        h2("input", {
          className: "pl-wf-agentsel-search",
          value: q,
          placeholder: tr("workflows.palette.searchPlaceholder"),
          "aria-label": tr("workflows.palette.searchPlaceholder"),
          onChange: (e) => setQ(e.target.value)
        }),
        h2(
          "div",
          { className: "pl-wf-agentsel-list", role: "listbox", "aria-label": title },
          mode === "agent" ? row({
            key: "__l1",
            label: tr("workflows.editor.currentL1"),
            desc: currentL1 || "",
            on: currentKey === "__l1",
            onPick: () => onPick({ l1: true })
          }) : null,
          list.map((a) => row({
            key: a.id,
            agent: a,
            label: nameOf(a),
            desc: roleOf(a),
            tag: srcTagOf(a, scope),
            on: currentKey === a.id,
            onPick: () => onPick({ agent: a })
          })),
          list.length ? null : h2(
            "div",
            { className: "empty" },
            h2("strong", null, emptyText),
            mode === "human" ? null : h2("span", null, tr("empty.agentsGlobalHint"))
          )
        )
      )
    );
  }
  function WorkflowEditor({ scope, graph, agents, act, setToast, onClose, onPublished, ctx, sessionId, surface }) {
    useLang();
    let normalizeDirtyFlag = false;
    const [draft, setDraft] = useState(() => {
      const nodes = (graph.nodes || []).map((n) => ({
        key: n.key,
        name: n.name || "",
        nodeRole: n.nodeRole || "normal",
        kind: n.nodeRole === "normal" ? ["agent", "human", "collab"].includes(n.kind) ? n.kind : "agent" : "marker",
        prompt: n.prompt || "",
        outcome: n.outcome || "",
        assigneeKind: n.assigneeKind || (n.kind === "human" ? "human" : "agent"),
        agentId: n.agentId || null,
        agentName: n.agentName || "",
        x: Number(n.x) || 0,
        y: Number(n.y) || 0,
        /* 节点级 Skills / 模型（与 Agent 同形：数组，首个模型为默认）；老数据缺键按 [] 处理。
           归属技能：模板里带全文；工作区副本只有名字（内容在项目目录）。 */
        skills: strListOf(n.skills),
        models: strListOf(n.models),
        ownedSkills: parseOwnedSkills(n.ownedSkills),
        /* config_json 原样保留：state 的节点查询已返回 configJson，保存时回传，不得丢。 */
        configJson: n.configJson || "{}"
      }));
      const normalized = wfNormalizeCoords(nodes, graph.edges || []);
      normalizeDirtyFlag = normalized.changed;
      const placed = normalized.nodes;
      return {
        name: graph.name || "",
        description: graph.description || "",
        defaultL1AgentId: graph.defaultL1AgentId || "",
        defaultL1Name: graph.defaultL1Name || "",
        nodes: placed,
        edges: (graph.edges || []).map((e) => ({ fromKey: e.fromKey, toKey: e.toKey, kind: e.kind || "flow", label: e.label || "", guardJson: e.guardJson || "", maxIterations: Number(e.maxIterations) || 0 }))
      };
    });
    const draftRef = useRef(draft);
    draftRef.current = draft;
    const undoRef = useRef([]);
    const redoRef = useRef([]);
    const [, bump] = useState(0);
    const syncHist = () => bump((x2) => x2 + 1);
    const [sel, setSel] = useState(null);
    const [dirty, setDirty] = useState(false);
    useEffect(() => {
      if (normalizeDirtyFlag) setDirty(true);
    }, []);
    const [busy, setBusy] = useState(false);
    const [confirmExit, setConfirmExit] = useState(false);
    const [picker, setPicker] = useState(null);
    const [fullscreen, setFullscreen] = useState(false);
    const [catalog, setCatalog] = useState({ providers: [], skills: [] });
    const [modelInput, setModelInput] = useState("");
    const [skillTarget, setSkillTarget] = useState(null);
    const [addTarget, setAddTarget] = useState("");
    const [width, setWidth] = useState(1200);
    const rootRef = useRef(null);
    const versionRef = useRef(graph.versionId);
    const [version, setVersion] = useState(graph.version);
    const [status, setStatus] = useState(graph.versionStatus);
    const [baseVersion, setBaseVersion] = useState(graph.versionStatus === "published" ? graph.version : null);
    const scopeKey = scope === "global" ? "globalDesign" : "workspace";
    useEffect(() => {
      const el = rootRef.current;
      if (!el) return;
      const apply3 = () => setWidth(el.clientWidth || 1200);
      apply3();
      if (typeof ResizeObserver === "undefined") {
        window.addEventListener("resize", apply3);
        return () => window.removeEventListener("resize", apply3);
      }
      const ro = new ResizeObserver(apply3);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);
    const compact = width < 1080;
    const layoutApi = ctx && ctx.layout && typeof ctx.layout.openRightbar === "function" ? ctx.layout : null;
    const canFullscreen = true;
    const fsRef = useRef(false);
    const enterFullscreen = () => {
      if (layoutApi) {
        try {
          layoutApi.openRightbar(false, true);
        } catch {
        }
      }
      fsRef.current = true;
      setFullscreen(true);
    };
    const exitFullscreen = () => {
      if (layoutApi) {
        try {
          layoutApi.openRightbar(true, false);
        } catch {
        }
      }
      fsRef.current = false;
      setFullscreen(false);
    };
    useEffect(() => () => {
      if (fsRef.current) exitFullscreen();
    }, []);
    useEffect(() => {
      if (!fullscreen) return;
      const onKey = (e) => {
        if (e.key === "Escape" && !picker) {
          e.stopPropagation();
          exitFullscreen();
        }
      };
      window.addEventListener("keydown", onKey, true);
      return () => window.removeEventListener("keydown", onKey, true);
    }, [fullscreen, picker]);
    useEffect(() => {
      setPicker(null);
      setModelInput("");
    }, [sel]);
    useEffect(() => {
      let alive = true;
      const q = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : "";
      call("/api/piline/catalog" + q).then((r) => {
        if (alive) setCatalog(r && r.data || { providers: [], skills: [] });
      }).catch(() => {
      });
      return () => {
        alive = false;
      };
    }, [sessionId]);
    const commit = (next) => {
      if (!next || next === draftRef.current) return false;
      undoRef.current = [...undoRef.current.slice(-49), draftRef.current];
      redoRef.current = [];
      draftRef.current = next;
      setDraft(next);
      setDirty(true);
      syncHist();
      return true;
    };
    const mutate = (fn2) => commit(fn2(draftRef.current));
    const undo = () => {
      if (!undoRef.current.length) return;
      const prev = undoRef.current[undoRef.current.length - 1];
      redoRef.current = [...redoRef.current, draftRef.current];
      undoRef.current = undoRef.current.slice(0, -1);
      draftRef.current = prev;
      setDraft(prev);
      setDirty(true);
      syncHist();
    };
    const redo = () => {
      if (!redoRef.current.length) return;
      const next = redoRef.current[redoRef.current.length - 1];
      undoRef.current = [...undoRef.current, draftRef.current];
      redoRef.current = redoRef.current.slice(0, -1);
      draftRef.current = next;
      setDraft(next);
      setDirty(true);
      syncHist();
    };
    const dragHistRef = useRef(false);
    const beginDrag = () => {
      dragHistRef.current = false;
    };
    const moveNode = (key, p) => {
      if (!dragHistRef.current) {
        undoRef.current = [...undoRef.current.slice(-49), draftRef.current];
        redoRef.current = [];
        dragHistRef.current = true;
        syncHist();
      }
      const next = { ...draftRef.current, nodes: draftRef.current.nodes.map((n) => n.key === key ? { ...n, x: p.x, y: p.y } : n) };
      draftRef.current = next;
      setDraft(next);
      setDirty(true);
    };
    const patchNode = (key, patch) => mutate((d) => ({ ...d, nodes: d.nodes.map((n) => n.key === key ? { ...n, ...patch } : n) }));
    const patchEdge = (index, patch) => mutate((d) => ({ ...d, edges: d.edges.map((e, i) => i === index ? { ...e, ...patch } : e) }));
    const selectedNode = sel && sel.kind === "node" ? draft.nodes.find((n) => n.key === sel.key) : null;
    const selectedEdge = sel && sel.kind === "edge" ? draft.edges[sel.index] : null;
    const nodeName = (key) => (draft.nodes.find((n) => n.key === key) || {}).name || key;
    const addNode = (kind) => {
      const key = "n" + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10);
      const pool = (agents || []).filter((a2) => !isShared(a2.id) && (kind === "human" ? a2.kind === "human" : a2.kind !== "human"));
      const a = pool[0];
      const maxY = draftRef.current.nodes.reduce((m, n) => Math.max(m, Number(n.y) || 0), 0);
      const endNode = draftRef.current.nodes.find((n) => n.nodeRole === "end");
      const insertBeforeEnd = !!endNode && Number(endNode.y) >= maxY - 1;
      const y2 = insertBeforeEnd ? Number(endNode.y) : maxY + 148;
      const x2 = wfAxisX(draftRef.current.nodes, draftRef.current.edges);
      const node = { key, name: kind === "human" ? tr("workflows.editor.humanNodeLabel") : tr("workflows.editor.newNodeLabel"), nodeRole: "normal", kind, prompt: "", outcome: "", assigneeKind: kind === "human" ? "human" : "agent", agentId: a ? a.id : null, x: x2, y: y2 };
      mutate((d) => ({
        ...d,
        nodes: [...d.nodes.map((n) => insertBeforeEnd && n.key === endNode.key ? { ...n, y: y2 + 148 } : n), node]
      }));
      setSel({ kind: "node", key });
      if (!a) setToast({ text: kind === "human" ? tr("workflows.editor.noHumans") : tr("workflows.editor.noAgents"), kind: "error" });
    };
    const addEdge = (fromKey, toKey, kind = "flow") => {
      if (!fromKey || !toKey || fromKey === toKey) {
        setToast({ text: tr("workflows.editor.edgeNeedTwo"), kind: "error" });
        return;
      }
      const from = draftRef.current.nodes.find((n) => n.key === fromKey);
      const to = draftRef.current.nodes.find((n) => n.key === toKey);
      if (!from || !to) return;
      if (from.nodeRole === "end") {
        setToast({ text: tr("workflows.editor.endNoOut"), kind: "error" });
        return;
      }
      if (to.nodeRole === "start") {
        setToast({ text: tr("workflows.editor.flowNoEnterStart"), kind: "error" });
        return;
      }
      if (draftRef.current.edges.some((e) => e.fromKey === fromKey && e.toKey === toKey && (e.kind || "flow") === kind)) {
        setToast({ text: tr("workflows.editor.edgeExists"), kind: "error" });
        return;
      }
      mutate((d) => ({ ...d, edges: [...d.edges, { fromKey, toKey, kind, label: "", guardJson: "", maxIterations: kind === "rework" ? 1 : 0 }] }));
      setSel({ kind: "edge", index: draftRef.current.edges.length - 1 });
    };
    const removeSelection = () => {
      if (!sel) return;
      if (sel.kind === "node") {
        const n = draftRef.current.nodes.find((x2) => x2.key === sel.key);
        if (!n || n.nodeRole === "start" || n.nodeRole === "end") return;
        mutate((d) => ({ ...d, nodes: d.nodes.filter((x2) => x2.key !== sel.key), edges: d.edges.filter((e) => e.fromKey !== sel.key && e.toKey !== sel.key) }));
      } else {
        mutate((d) => ({ ...d, edges: d.edges.filter((e, i) => i !== sel.index) }));
      }
      setSel(null);
    };
    const relayoutDraft = (d) => ({ ...d, nodes: wfRelayoutAll(d.nodes, d.edges) });
    const autoLayout = () => mutate((d) => relayoutDraft(d));
    const flatten = (d) => ({
      name: String(d.name || "").trim() || graph.name,
      description: d.description || "",
      defaultL1AgentId: d.defaultL1AgentId || void 0,
      nodes: d.nodes.map((n) => ({
        key: n.key,
        name: n.name || n.key,
        nodeRole: n.nodeRole,
        kind: n.nodeRole === "normal" ? n.kind : "marker",
        x: Math.round(Number(n.x) || 0),
        y: Math.round(Number(n.y) || 0),
        prompt: n.prompt || "",
        outcome: n.outcome || void 0,
        assigneeKind: n.nodeRole === "normal" ? n.assigneeKind || (n.kind === "human" ? "human" : "agent") : void 0,
        agentId: n.nodeRole === "normal" && n.assigneeKind !== "l1_owner" ? n.agentId || void 0 : void 0,
        /* 节点级 Skills/模型走独立字段（不进 configJson）。configJson 原样回传：
           打开再保存后 config_json 必须不变（spec §8.2.5）。 */
        /* 2026-12-08 Geeson：开始/结束节点与业务节点字段完全对齐——同样可配 Skills 与模型。 */
        skills: strListOf(n.skills),
        models: strListOf(n.models),
        /* 模板节点带全文，工作区副本按读到的形态原样回传（新加的只记名字）。 */
        ownedSkills: (n.ownedSkills || []).map((skill) => skill.files && Object.keys(skill.files).length ? { name: skill.name, files: skill.files } : { name: skill.name }),
        configJson: n.configJson || "{}"
      })),
      edges: d.edges.map((e) => ({
        fromKey: e.fromKey,
        toKey: e.toKey,
        kind: e.kind || "flow",
        label: e.label || "",
        guardJson: (e.kind || "flow") === "rework" ? e.guardJson || void 0 : void 0,
        maxIterations: (e.kind || "flow") === "rework" ? Math.max(1, Number(e.maxIterations) || 1) : void 0
      }))
    });
    const persist = async () => {
      const relayouted = relayoutDraft(draftRef.current);
      draftRef.current = relayouted;
      setDraft(relayouted);
      const r = await act("graph.save", { versionId: versionRef.current, ...flatten(draftRef.current) }, false);
      if (!r.ok && /immutable|Published/i.test(r.error || "")) {
        setToast({ text: tr("toast.newDraftOpened") });
        const nd = await act("graph.newDraft", { graphId: graph.id }, false);
        if (!nd.ok) return nd;
        const fresh = (latestStateOf(scopeKey)?.graphs || []).find((x2) => x2.id === graph.id);
        if (!fresh || !fresh.versionId) return { ok: false, error: tr("workflows.editor.newDraftMissing") };
        versionRef.current = fresh.versionId;
        setVersion(fresh.version);
        setStatus("draft");
        setBaseVersion(fresh.version - 1);
        return act("graph.save", { versionId: versionRef.current, ...flatten(draftRef.current) }, false);
      }
      return r;
    };
    const saveDraft = async () => {
      setBusy(true);
      const r = await persist();
      setBusy(false);
      if (r.ok) {
        setDirty(false);
        setToast({ text: tr("toast.draftSaved") });
      }
      return r;
    };
    const publish = async () => {
      const { errors } = wfValidate(draftRef.current, agents || []);
      if (errors.length) {
        setToast({ text: tr("workflows.editor.publishBlockedToast", { first: errors[0] }), kind: "error" });
        return;
      }
      setBusy(true);
      const s = await persist();
      if (!s.ok) {
        setBusy(false);
        return;
      }
      const pr2 = await act("graph.publish", { versionId: versionRef.current }, false);
      setBusy(false);
      if (!pr2.ok) return;
      setDirty(false);
      onPublished && onPublished(graph.id);
    };
    const requestClose = () => {
      if (!dirty) {
        onClose();
        return;
      }
      setConfirmExit(true);
    };
    const saveAndExit = async () => {
      const r = await saveDraft();
      if (r.ok) onClose();
    };
    const typingEl = (el) => {
      if (!el) return false;
      const tag = String(el.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return true;
      if (el.isContentEditable === true) return true;
      try {
        return !!(el.closest && el.closest('[contenteditable="true"],[contenteditable=""],[role="textbox"]'));
      } catch {
        return false;
      }
    };
    const focusInEditor = () => {
      const root = rootRef.current;
      const active = document.activeElement;
      if (!root || !active) return false;
      return root === active || root.contains(active);
    };
    useEffect(() => {
      const onKey = (e) => {
        if (picker) return;
        const typing = typingEl(document.activeElement) || typingEl(e.target);
        if (e.key === "Escape") {
          if (typing) return;
          if (!confirmExit && !focusInEditor()) return;
          e.preventDefault();
          if (confirmExit) setConfirmExit(false);
          else requestClose();
          return;
        }
        if (e.key !== "Delete" && e.key !== "Backspace") return;
        if (typing || !focusInEditor() || !sel) return;
        e.preventDefault();
        removeSelection();
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }, [dirty, sel, confirmExit, draft, picker]);
    const checks = wfValidate(draft, agents || []).checks;
    const agentNameOf = (a) => a ? a.displayName || a.name : "";
    const currentAgentOf = (n) => (agents || []).find((a) => a.id === n.agentId) || null;
    const l1Owner = l1OwnerOf(draft, agents || []);
    const roleOfAgent = (a) => String(a && a.role || "").trim() || tr("workflows.inspector.noRole");
    const pickerTitleOf = (mode) => mode === "owner" ? tr("workflows.inspector.ownerLabel") : mode === "human" ? tr("workflows.inspector.assignHumanLabel") : tr("workflows.inspector.assignField");
    const agentCtl = ({ label, agent, fallback, name, desc, placeholder, onOpen }) => h2(
      "div",
      { className: "field" },
      h2("label", null, label),
      h2(
        "button",
        {
          type: "button",
          className: "pl-wf-agentctl",
          "aria-haspopup": "dialog",
          "aria-label": label,
          title: name || placeholder || "",
          onClick: onOpen
        },
        agent ? h2(Avatar, { agent, size: 18 }) : name ? h2("span", { className: "pl-avatar pl-avatar-fallback" }, fallback || "·") : null,
        name ? h2("span", { className: "n" }, name) : h2("span", { className: "ph" }, placeholder || ""),
        name && desc ? h2("span", { className: "d" }, desc) : null,
        h2("span", { className: "caret", "aria-hidden": true }, "▾")
      )
    );
    const ownerAgent = (agents || []).find((a) => a.id === draft.defaultL1AgentId) || null;
    const ownerField = agentCtl({
      label: tr("workflows.inspector.ownerLabel"),
      agent: ownerAgent,
      name: ownerAgent ? agentNameOf(ownerAgent) : draft.defaultL1AgentId ? draft.defaultL1Name || tr("workflows.inspector.assignedShared") : "",
      desc: ownerAgent ? roleOfAgent(ownerAgent) : "",
      placeholder: tr("workflows.inspector.pickAgent"),
      onOpen: () => setPicker({ mode: "owner" })
    });
    const assignField = (n) => {
      const isL1 = n.assigneeKind === "l1_owner" || !n.agentId;
      const a = currentAgentOf(n);
      const label = tr("workflows.inspector.assignField");
      const l1Agent = isL1 ? l1Owner.agent : null;
      return agentCtl({
        label,
        agent: isL1 ? l1Agent : a,
        fallback: "L1",
        name: isL1 ? l1Owner.name || tr("workflows.editor.currentL1") : a ? agentNameOf(a) : n.agentName || tr("workflows.inspector.assignedShared"),
        desc: isL1 ? tr("canvas.l1Badge") : a ? roleOfAgent(a) : "",
        placeholder: label,
        onOpen: () => setPicker({ mode: "agent", nodeKey: n.key })
      });
    };
    const humanField = (n) => {
      const a = currentAgentOf(n);
      return agentCtl({
        label: tr("workflows.inspector.assignHumanLabel"),
        agent: a,
        fallback: "·",
        name: a ? agentNameOf(a) : n.agentName || "",
        desc: a ? roleOfAgent(a) : "",
        placeholder: tr("workflows.inspector.humanPlaceholder"),
        onOpen: () => setPicker({ mode: "human", nodeKey: n.key })
      });
    };
    const nodeModelOptions = catalogModelOptions(catalog);
    const nodeAssets = (n) => {
      const models = strListOf(n.models);
      const skills = strListOf(n.skills);
      const addModel = (o) => {
        const v = String(o && o.value || "").trim();
        setModelInput("");
        if (!v || models.includes(v)) return;
        if (models.length >= 12) {
          setToast({ text: tr("agents.maxModels"), kind: "error" });
          return;
        }
        patchNode(n.key, { models: [...models, v] });
      };
      return h2(
        "div",
        { className: "pl-agent-form" },
        h2(
          "div",
          { className: "field" },
          h2("label", null, tr("agents.modelField")),
          h2(
            "div",
            { className: "pl-model-chips" },
            models.length ? models.map((m, i) => h2(
              "span",
              { key: m, className: "pl-model-chip", title: modelTitleOf(m, nodeModelOptions) },
              i === 0 ? h2("span", { className: "def" }, tr("agents.modelDefault")) : null,
              h2("span", { className: "txt" }, modelValueLabel(m)),
              h2("button", { "aria-label": tr("agents.removeModel", { m }), onClick: () => patchNode(n.key, { models: models.filter((x2) => x2 !== m) }) }, "×")
            )) : h2("span", { className: "pl-agent-note" }, tr("workflows.inspector.emptyModels"))
          ),
          h2(AgentCombo, { value: modelInput, onChange: setModelInput, options: nodeModelOptions, placeholder: tr("workflows.inspector.modelPlaceholder"), ariaLabel: tr("agents.modelSearchLabel"), onPick: addModel })
        ),
        h2(
          "div",
          { className: "field" },
          h2(
            "div",
            { className: "pl-field-head" },
            h2("label", null, tr("workflows.inspector.skillsLabel")),
            h2("button", { className: "pl-mini", onClick: () => setSkillTarget(n.key) }, tr("skills.configTitle"))
          ),
          (() => {
            const ownedNames = new Set((n.ownedSkills || []).map((item) => item.name));
            const refNames = skills.filter((name) => !ownedNames.has(name));
            return h2(
              React.Fragment,
              null,
              h2(
                "div",
                { className: "pl-chip-row" },
                refNames.length ? refNames.map((s) => h2(
                  "span",
                  { key: s, className: "pl-skill-chip" },
                  s,
                  h2("button", { "aria-label": tr("agents.removeSkill", { s }), onClick: () => patchNode(n.key, { skills: skills.filter((x2) => x2 !== s) }) }, "×")
                )) : h2("span", { className: "pl-agent-note" }, tr("workflows.inspector.emptySkills"))
              ),
              (n.ownedSkills || []).length ? h2("div", { className: "pl-agent-note" }, tr("skills.ownNames", { names: (n.ownedSkills || []).map((item) => item.name).join("、") })) : null
            );
          })()
        )
      );
    };
    const applyPick = (choice) => {
      const mode = picker && picker.mode;
      const nodeKey = picker && picker.nodeKey;
      setPicker(null);
      if (!mode) return;
      if (mode === "owner") {
        const a2 = choice && choice.agent;
        if (!a2) return;
        mutate((d) => ({ ...d, defaultL1AgentId: a2.id, defaultL1Name: agentNameOf(a2) }));
        return;
      }
      if (!nodeKey) return;
      if (choice && choice.l1) {
        patchNode(nodeKey, { assigneeKind: "l1_owner", agentId: null });
        return;
      }
      const a = choice && choice.agent;
      if (!a) return;
      patchNode(nodeKey, mode === "human" ? { agentId: a.id, assigneeKind: "human" } : { assigneeKind: "agent", agentId: a.id });
    };
    const pickerNode = picker && picker.nodeKey ? draft.nodes.find((n) => n.key === picker.nodeKey) || null : null;
    const pickerCurrentKey = picker ? picker.mode === "owner" ? draft.defaultL1AgentId : picker.mode === "agent" && (!pickerNode || pickerNode.assigneeKind === "l1_owner" || !pickerNode.agentId) ? "__l1" : pickerNode && pickerNode.agentId || "" : "";
    const defaultL1Agent = (agents || []).find((a) => a.id === draft.defaultL1AgentId) || null;
    const graphProps = h2(
      React.Fragment,
      null,
      h2("div", { className: "field" }, h2("label", null, tr("agents.nameField")), h2("input", { value: draft.name, onChange: (e) => mutate((d) => ({ ...d, name: e.target.value })) })),
      h2("div", { className: "field" }, h2("label", null, tr("tasks.descLabel")), h2("textarea", { value: draft.description, placeholder: tr("workflows.inspector.namePlaceholder"), onChange: (e) => mutate((d) => ({ ...d, description: e.target.value })) })),
      ownerField,
      h2(
        "div",
        { className: "stat" },
        h2("span", { className: "pill" }, tr("workflows.nodeCount", { n: draft.nodes.length })),
        h2("span", { className: "pill" }, tr("workflows.reworkCount", { n: draft.edges.filter((e) => (e.kind || "flow") === "rework").length }))
      ),
      h2("div", { className: "sec" }, tr("workflows.inspector.validationTitle")),
      h2("div", { className: "check" }, checks.map((c) => h2("span", { key: c.key, className: c.ok ? "ok" : "bad", title: c.reason }, `${c.ok ? "✓" : "✗"} ${c.label}`))),
      h2("div", { className: "sec" }, tr("workflows.inspector.addNode")),
      h2(
        "div",
        { className: "acts" },
        h2("button", { className: "pl-button", onClick: () => addNode("agent") }, tr("workflows.inspector.addAgentNode")),
        h2("button", { className: "pl-button", onClick: () => addNode("human") }, tr("workflows.inspector.addHumanNode"))
      ),
      h2("div", { className: "hint" }, tr("workflows.inspector.startEndFixed"))
    );
    const changeNodeKind = (n, kind) => {
      if (kind !== "agent" && kind !== "human" && kind !== "collab") return;
      const cur = currentAgentOf(n);
      const patch = { kind };
      if (kind === "human") {
        patch.assigneeKind = "human";
        if (cur && cur.kind !== "human") patch.agentId = null;
      } else {
        patch.assigneeKind = kind === "agent" && n.assigneeKind === "l1_owner" ? "l1_owner" : "agent";
        if (cur && cur.kind === "human") patch.agentId = null;
      }
      patchNode(n.key, patch);
    };
    const nodeProps = selectedNode ? (() => {
      const n = selectedNode;
      const marker = n.nodeRole === "start" || n.nodeRole === "end";
      const outs = draft.edges.map((e, i) => ({ e, i })).filter((x2) => x2.e.fromKey === n.key);
      return h2(
        React.Fragment,
        null,
        h2("h3", null, marker ? n.nodeRole === "start" ? tr("workflows.inspector.startNode") : tr("workflows.inspector.endNode") : tr("workflows.inspector.nodeProps")),
        h2("div", { className: "field" }, h2("label", null, tr("agents.nameField")), h2("input", { value: n.name, onChange: (e) => patchNode(n.key, { name: e.target.value }) })),
        marker ? h2("div", { className: "hint" }, n.nodeRole === "start" ? tr("workflows.inspector.startDesc") : tr("workflows.inspector.endDesc")) : h2("div", { className: "field" }, h2("label", null, tr("workflows.inspector.typeLabel")), h2(
          "select",
          { value: n.kind, "aria-label": tr("workflows.inspector.typeLabel"), onChange: (e) => changeNodeKind(n, e.target.value) },
          h2("option", { value: "agent" }, tr("workflows.kind.agent")),
          h2("option", { value: "human" }, tr("workflows.kind.human")),
          h2("option", { value: "collab" }, tr("workflows.kind.collab"))
        )),
        n.nodeRole === "end" ? h2("div", { className: "field" }, h2("label", null, tr("workflows.inspector.outcomeField")), h2(
          "select",
          { value: n.outcome || "success", onChange: (e) => patchNode(n.key, { outcome: e.target.value }) },
          h2("option", { value: "success" }, "success"),
          h2("option", { value: "cancel" }, "cancel"),
          h2("option", { value: "abort" }, "abort")
        )) : null,
        /* 2026-12-08 Geeson：开始/结束节点同样是「任务负责人（L1）要执行的节点」，
           因此与业务节点完全对齐——Skills、模型、系统提示词（prompt）都可配置，
           字段名与数据表列名（prompt / skills / models）一致。 */
        marker ? h2(
          React.Fragment,
          null,
          nodeAssets(n),
          h2("div", { className: "field" }, h2("label", null, tr("workflows.inspector.promptField")), h2(PromptField, { value: n.prompt || "", height: 160, onChange: (v) => patchNode(n.key, { prompt: v }), ariaLabel: tr("workflows.inspector.promptField") })),
          h2("div", { className: "hint" }, tr("workflows.inspector.markerRunsByL1"))
        ) : null,
        n.nodeRole === "normal" && (n.kind === "agent" || n.kind === "collab") ? h2(
          React.Fragment,
          null,
          assignField(n),
          nodeAssets(n),
          h2("div", { className: "field" }, h2("label", null, tr("workflows.inspector.promptField")), h2(PromptField, { value: n.prompt || "", height: 160, onChange: (v) => patchNode(n.key, { prompt: v }), ariaLabel: tr("workflows.inspector.promptField") }))
        ) : null,
        n.nodeRole === "normal" && n.kind === "human" ? h2(
          React.Fragment,
          null,
          humanField(n),
          h2("div", { className: "field" }, h2("label", null, tr("workflows.inspector.noteField")), h2(PromptField, { value: n.prompt || "", height: 160, onChange: (v) => patchNode(n.key, { prompt: v }), ariaLabel: tr("workflows.inspector.noteField") }))
        ) : null,
        !marker ? h2("div", { className: "sec" }, tr("workflows.inspector.outEdges")) : null,
        !marker ? h2(
          "div",
          { style: { display: "grid", gap: 4 } },
          outs.length ? outs.map(({ e, i }) => h2("button", { key: i, className: "edge-row", onClick: () => setSel({ kind: "edge", index: i }) }, tr("workflows.inspector.outEdgeItem", { target: nodeName(e.toKey), kind: (e.kind || "flow") === "rework" ? tr("gate.rework") + (e.maxIterations ? ` ≤${e.maxIterations}` : "") : "flow" }))) : h2("span", { className: "hint" }, tr("workflows.inspector.noOutEdges"))
        ) : null,
        !marker ? h2("div", { className: "field" }, h2("label", null, tr("workflows.inspector.addOutEdge")), h2(
          "div",
          { className: "pl-wf-inline" },
          h2(
            "select",
            { value: addTarget, onChange: (e) => setAddTarget(e.target.value) },
            h2("option", { value: "" }, tr("workflows.inspector.targetPlaceholder")),
            draft.nodes.filter((x2) => x2.key !== n.key && x2.nodeRole !== "start").map((x2) => h2("option", { key: x2.key, value: x2.key }, x2.name || x2.key))
          ),
          h2("button", { className: "pl-mini", disabled: !addTarget, onClick: () => {
            if (addTarget) addEdge(n.key, addTarget, "flow");
            setAddTarget("");
          } }, tr("common.add"))
        )) : null,
        h2(
          "div",
          { className: "acts", style: { marginTop: 4 } },
          h2("button", { className: "pl-mini", onClick: () => setSel(null) }, tr("workflows.inspector.clearSelection")),
          !marker ? h2("button", { className: "pl-mini", onClick: removeSelection }, tr("workflows.inspector.deleteNode")) : null
        )
      );
    })() : null;
    const edgeProps = selectedEdge ? (() => {
      const e = selectedEdge;
      const index = sel.index;
      return h2(
        React.Fragment,
        null,
        h2("h3", null, tr("workflows.inspector.edgeProps")),
        h2("div", { className: "field" }, h2("label", null, tr("canvas.edgeFrom")), h2(
          "select",
          { value: e.fromKey, onChange: (ev) => patchEdge(index, { fromKey: ev.target.value }) },
          draft.nodes.filter((n) => n.nodeRole !== "end").map((n) => h2("option", { key: n.key, value: n.key }, n.name || n.key))
        )),
        h2("div", { className: "field" }, h2("label", null, tr("canvas.edgeTo")), h2(
          "select",
          { value: e.toKey, onChange: (ev) => patchEdge(index, { toKey: ev.target.value }) },
          draft.nodes.filter((n) => n.nodeRole !== "start").map((n) => h2("option", { key: n.key, value: n.key }, n.name || n.key))
        )),
        h2("div", { className: "field" }, h2("label", null, tr("workflows.inspector.typeLabel")), h2(
          "select",
          { value: e.kind || "flow", onChange: (ev) => patchEdge(index, ev.target.value === "rework" ? { kind: "rework", maxIterations: Number(e.maxIterations) || 1 } : { kind: "flow", guardJson: "", maxIterations: 0 }) },
          h2("option", { value: "flow" }, tr("workflows.inspector.kindFlow")),
          h2("option", { value: "rework" }, tr("workflows.inspector.kindRework"))
        )),
        (e.kind || "flow") === "rework" ? h2(
          React.Fragment,
          null,
          h2("div", { className: "field" }, h2("label", null, tr("workflows.inspector.guardField")), h2("input", { value: wfGuardText(e.guardJson), placeholder: tr("workflows.inspector.guardPlaceholder"), onChange: (ev) => patchEdge(index, { guardJson: wfGuardJson(ev.target.value) }) })),
          h2("div", { className: "field" }, h2("label", null, tr("workflows.inspector.maxIterField")), h2("input", { type: "number", min: 1, value: e.maxIterations || 1, onChange: (ev) => patchEdge(index, { maxIterations: Math.max(1, Number(ev.target.value) || 1) }) })),
          h2("div", { className: "hint" }, tr("workflows.inspector.reworkHint"))
        ) : h2("div", { className: "field" }, h2("label", null, tr("workflows.inspector.labelField")), h2("input", { value: e.label || "", onChange: (ev) => patchEdge(index, { label: ev.target.value }) })),
        (e.kind || "flow") === "rework" ? h2("div", { className: "field" }, h2("label", null, tr("workflows.inspector.labelField")), h2("input", { value: e.label || "", onChange: (ev) => patchEdge(index, { label: ev.target.value }) })) : null,
        h2(
          "div",
          { className: "acts", style: { marginTop: 4 } },
          h2("button", { className: "pl-mini", onClick: () => setSel(null) }, tr("workflows.inspector.clearSelection")),
          h2("button", { className: "pl-mini", onClick: removeSelection }, tr("workflows.inspector.deleteEdge"))
        )
      );
    })() : null;
    const inspector = h2(
      "aside",
      { className: "pl-wf-inspector", "aria-label": tr("workflows.inspector.title") },
      edgeProps || nodeProps || graphProps
    );
    return h2(
      "div",
      { className: "pl-wf-editor" + (compact ? " compact" : "") + (fullscreen ? " fs" : ""), ref: rootRef, role: "region", "aria-label": tr("workflows.editor.title", { name: draft.name || graph.name }) },
      h2(
        "div",
        { className: "pl-wf-editor-head" },
        h2(
          "button",
          { className: "pl-button pl-icon-btn", onClick: requestClose, "aria-label": tr("nav.backWorkflows"), title: tr("nav.backWorkflows") },
          h2(
            "svg",
            { viewBox: "0 0 16 16", width: 14, height: 14, fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round" },
            h2("path", { d: "M10 3 L5 8 L10 13" })
          )
        ),
        h2(
          "div",
          { className: "pl-wf-editor-title" },
          h2("span", { className: "t", title: draft.name }, draft.name || graph.name),
          h2("span", { className: "pl-wf-ver" }, `v${version}`),
          h2("span", { className: "pl-badge" + (status === "published" ? " L1" : "") }, status === "published" ? tr("workflows.badgePublished", { n: version }) : baseVersion || (version > 1 ? version - 1 : null) ? tr("workflows.badgeDraftBased", { n: baseVersion || version - 1 }) : tr("workflows.filterDraft")),
          dirty ? h2("span", { className: "pl-wf-dirty" }, tr("workflows.editor.unsaved")) : null
        ),
        h2("div", { className: "pl-spacer" }),
        h2("button", { className: "pl-button", disabled: busy || !undoRef.current.length, onClick: undo, title: tr("workflows.editor.undo") }, tr("workflows.editor.undo")),
        h2("button", { className: "pl-button", disabled: busy || !redoRef.current.length, onClick: redo, title: tr("workflows.editor.redo") }, tr("workflows.editor.redo")),
        /* 全屏：四角括号进入、收拢图标退出；侧栏与主面板都渲染（spec §8.2.1）。 */
        canFullscreen ? h2(
          "button",
          {
            className: "pl-button pl-icon-btn",
            onClick: fullscreen ? exitFullscreen : enterFullscreen,
            "aria-pressed": !!fullscreen,
            "aria-label": fullscreen ? tr("workflows.editor.exitFullscreen") : tr("workflows.editor.fullscreen"),
            title: fullscreen ? tr("workflows.editor.exitFullscreen") : tr("workflows.editor.fullscreen")
          },
          h2(
            "svg",
            { viewBox: "0 0 16 16", width: 14, height: 14, fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round" },
            fullscreen ? [h2("path", { key: "a", d: "M6 2v4H2" }), h2("path", { key: "b", d: "M14 6h-4V2" }), h2("path", { key: "c", d: "M10 14v-4h4" }), h2("path", { key: "d", d: "M2 10h4v4" })] : [h2("path", { key: "a", d: "M2 6V2h4" }), h2("path", { key: "b", d: "M10 2h4v4" }), h2("path", { key: "c", d: "M14 10v4h-4" }), h2("path", { key: "d", d: "M6 14H2v-4" })]
          )
        ) : null,
        h2("button", { className: "pl-button", disabled: busy, onClick: saveDraft }, tr("workflows.editor.saveDraft")),
        h2("button", { className: "pl-button primary", disabled: busy || !checks.every((c) => c.ok), title: checks.every((c) => c.ok) ? tr("workflows.editor.publishAria") : tr("workflows.editor.publishBlockedAria", { reason: (checks.find((c) => !c.ok) || {}).reason || "" }), onClick: publish }, tr("common.publish"))
      ),
      confirmExit ? h2(
        "div",
        { className: "pl-wf-confirm" },
        h2("span", null, tr("workflows.editor.exitConfirm")),
        h2("span", { className: "pl-spacer" }),
        h2("button", { className: "pl-button primary", disabled: busy, onClick: saveAndExit }, tr("workflows.editor.saveExit")),
        h2("button", { className: "pl-button danger", disabled: busy, onClick: onClose }, tr("workflows.editor.discard")),
        h2("button", { className: "pl-button", onClick: () => setConfirmExit(false) }, tr("common.cancel"))
      ) : null,
      h2(
        "div",
        { className: "pl-wf-editor-body" },
        h2(
          "div",
          { className: "pl-wf-canvas-main" },
          h2(
            "div",
            { className: "pl-wf-canvas-tools" },
            h2("button", { className: "pl-mini", onClick: autoLayout, title: tr("workflows.editor.autoLayoutAria") }, tr("workflows.editor.autoLayout")),
            h2("button", { className: "pl-mini", onClick: () => addNode("agent") }, tr("workflows.inspector.addAgentNode")),
            h2("button", { className: "pl-mini", onClick: () => addNode("human") }, tr("workflows.inspector.addHumanNode")),
            /* 类型图例（spec §8.3.4）：三种节点类型一眼可辨。 */
            h2(
              "span",
              { className: "pl-kind-legend", role: "list", "aria-label": tr("workflows.kindLegend") },
              h2(NodeKindIcon, { kind: "agent", size: 10 }),
              h2(NodeKindIcon, { kind: "human", size: 10 }),
              h2(NodeKindIcon, { kind: "collab", size: 10 })
            ),
            h2("span", { className: "pl-spacer" }),
            h2("button", {
              className: "pl-wf-check-pill " + (checks.every((c) => c.ok) ? "ok" : "bad"),
              onClick: () => setSel(null),
              title: checks.every((c) => c.ok) ? tr("workflows.publishable") : tr("workflows.fixCount", { n: checks.filter((c) => !c.ok).length, first: (checks.find((c) => !c.ok) || {}).reason || "" })
            }, checks.every((c) => c.ok) ? tr("workflows.publishable") : tr("workflows.inspector.validationTitle") + " " + checks.filter((c) => !c.ok).length)
          ),
          h2(WorkflowCanvas, {
            nodes: draft.nodes,
            edges: draft.edges,
            agents: agents || [],
            editable: true,
            selected: sel,
            onSelect: setSel,
            defaultL1: draft,
            onMoveStart: beginDrag,
            onMove: moveNode,
            onConnect: (from, to) => addEdge(from, to, "flow"),
            /* 双击节点头像 → 同一个 Agent 选择弹框（mode=agent，带该节点 key）。 */
            onAvatarPick: (key) => setPicker({ mode: "agent", nodeKey: key })
          })
        ),
        inspector
      ),
      picker ? h2(AgentPicker, {
        title: pickerTitleOf(picker.mode),
        scope,
        agents: agents || [],
        mode: picker.mode,
        currentL1: defaultL1Agent ? agentNameOf(defaultL1Agent) : draft.defaultL1Name || "",
        currentKey: pickerCurrentKey,
        onPick: applyPick,
        onClose: () => setPicker(null)
      }) : null,
      skillTarget && draft.nodes.some((n) => n.key === skillTarget) ? (() => {
        const node = draft.nodes.find((n) => n.key === skillTarget);
        return h2(SkillConfigDialog, {
          scope,
          skills: strListOf(node.skills),
          ownedSkills: node.ownedSkills || [],
          catalog,
          /* 当前主人＝这个节点：删除时宿主用它判定「引用者只有当前主人自己」。 */
          ownerRef: scope === "workspace" ? { kind: "node", graphName: graph.name, nodeKey: skillTarget } : null,
          getWorkspaceSkill: scope === "workspace" ? (name) => skillAction("skill.get", { name }, sessionId) : null,
          saveWorkspaceSkill: scope === "workspace" ? (payload) => skillAction("skill.save", payload, sessionId) : null,
          deleteWorkspaceSkill: scope === "workspace" ? (name) => skillAction("skill.delete", { name, owner: { kind: "node", graphName: graph.name, nodeKey: skillTarget } }, sessionId) : null,
          onApply: (result) => patchNode(skillTarget, { skills: result.skills, ownedSkills: result.ownedSkills }),
          onClose: () => setSkillTarget(null)
        });
      })() : null
    );
  }
  function WorkflowWorkspace({ scope, graphs, agents, sessionId, act, busy, setToast, setDialog, selectedId, onSelect, copyToWorkspace, ctx, surface }) {
    const scopeKey = scope === "global" ? "globalDesign" : "workspace";
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("all");
    const [activeId, setActiveId] = useState(selectedId || null);
    const [editorGraph, setEditorGraph] = useState(null);
    const [importing, setImporting] = useState(false);
    const inputRef = useRef(null);
    const libColRef = useRef(null);
    const [confirmDelId, setConfirmDelId] = useState(null);
    useEffect(() => {
      if (!confirmDelId) return;
      const t = setTimeout(() => setConfirmDelId(null), 2500);
      return () => clearTimeout(t);
    }, [confirmDelId]);
    const removeGraph = async (g) => {
      if (!g || scope !== "workspace" || isShared(g.id)) return;
      if ((Number(g.taskCount) || 0) > 0) {
        setToast({ text: tr("workflows.archiveBlocked", { n: g.taskCount }), kind: "error" });
        return;
      }
      if (confirmDelId !== g.id) {
        setConfirmDelId(g.id);
        return;
      }
      setConfirmDelId(null);
      const r = await act("graph.archive", { graphId: g.id, confirm: true }, false);
      if (!r.ok) return;
      if (activeId === g.id) setActiveId(null);
      setToast({ text: tr("toast.workflowArchived") });
    };
    useEffect(() => {
      if (selectedId && selectedId !== activeId) setActiveId(selectedId);
    }, [selectedId]);
    useEffect(() => {
      const col = libColRef.current;
      if (!col || !activeId) return;
      const el = Array.from(col.querySelectorAll("[data-gid]")).find((n) => n.getAttribute("data-gid") === activeId);
      if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
    }, [activeId]);
    const freshGraphs = () => latestStateOf(scopeKey)?.graphs || [];
    const sorted = [...graphs || []].sort((a, b) => {
      const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
      const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
      if (ta !== tb) return tb - ta;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
    const q = query.trim().toLowerCase();
    const filtered = sorted.filter((g) => {
      if (q && !(String(g.name || "").toLowerCase().includes(q) || String(g.description || "").toLowerCase().includes(q))) return false;
      if (filter === "published") return g.versionStatus === "published";
      if (filter === "draft") return g.versionStatus !== "published";
      return true;
    });
    const own = filtered.filter((g) => !isShared(g.id));
    const shared = filtered.filter((g) => isShared(g.id));
    const active = filtered.find((g) => g.id === activeId) || null;
    const filtering = Boolean(q) || filter !== "all";
    const importClick = () => inputRef.current && inputRef.current.click();
    const openPreview = (g) => {
      setActiveId(g.id);
      onSelect && onSelect(g.id);
    };
    const editGraph = async (g) => {
      if (!g) return;
      if (scope === "workspace" && isShared(g.id)) {
        setToast({ text: tr("workflows.globalReadonlyAction"), kind: "error" });
        return;
      }
      let target = g;
      if (g.versionStatus === "published") {
        const r = await act("graph.newDraft", { graphId: g.id }, false);
        if (!r.ok) return;
        const fresh = freshGraphs().find((x2) => x2.id === g.id);
        if (fresh) target = fresh;
        if (fresh) setToast({ text: tr("toast.draftCreated", { n: fresh.version }) });
      }
      setEditorGraph(target);
    };
    const copyGraph = async (g) => {
      const id = g.sourceId || String(g.id).replace(/^shared:graph:/, "");
      if (scope === "global") {
        if (copyToWorkspace) await copyToWorkspace("workflow.instantiate", { graphId: id });
        return;
      }
      const before = new Set(freshGraphs().map((x2) => x2.id));
      const r = await act("workflow.instantiate", { graphId: id }, false);
      if (!r.ok) return;
      const fresh = freshGraphs().find((x2) => !before.has(x2.id));
      if (fresh) {
        setActiveId(fresh.id);
        onSelect && onSelect(fresh.id);
      }
      setToast({ text: instantiateSummary(r.data && r.data.result, tr) });
    };
    const createWorkflow = () => setDialog({
      heading: scope === "global" ? tr("workflows.newShared") : tr("workflows.new"),
      confirmText: tr("common.create"),
      fields: [
        { key: "name", label: tr("workflows.nameField"), type: "text", required: true, placeholder: tr("workflows.namePlaceholder") },
        { key: "description", label: tr("workflows.descField"), type: "textarea" }
      ],
      onSubmit: async (values) => {
        const before = new Set(freshGraphs().map((g) => g.id));
        const r = await act("graph.create", { name: values.name, description: values.description }, false);
        if (!r.ok) return r;
        const fresh = freshGraphs().find((g) => !before.has(g.id));
        if (fresh) {
          setActiveId(fresh.id);
          onSelect && onSelect(fresh.id);
          setToast({ text: tr("toast.workflowCreated") });
        }
        setDialog(null);
        return { ok: true };
      }
    });
    const importFile = async (file) => {
      if (!file) return;
      setImporting(true);
      const before = new Set(freshGraphs().map((g) => g.id));
      try {
        const body = JSON.parse(await file.text());
        const url = scope === "global" ? "/api/piline/global/import" : "/api/piline/import";
        const envelope = await call(url, { method: "POST", body: JSON.stringify({ workflow: body, sessionId }) });
        await adoptState(scopeKey, envelope, sessionId);
        const fresh = freshGraphs().find((g) => !before.has(g.id));
        if (fresh) {
          setActiveId(fresh.id);
          onSelect && onSelect(fresh.id);
        }
        setToast({ text: scope === "global" ? tr("toast.workflowImportedShared") : tr("toast.workflowImported") });
      } catch (e) {
        setToast({ text: errText(e.message || String(e), e.code), kind: "error" });
      } finally {
        setImporting(false);
        if (inputRef.current) inputRef.current.value = "";
      }
    };
    const exportGraph = async (g) => {
      try {
        const url = scope === "global" ? `/api/piline/global/export?graphId=${encodeURIComponent(g.id)}` : `/api/piline/export?graphId=${encodeURIComponent(g.id)}&sessionId=${encodeURIComponent(sessionId || "")}`;
        const res = await call(url);
        const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${String(g.key || g.name || "workflow")}.piline.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
      } catch (e) {
        setToast({ text: errText(e.message || String(e), e.code), kind: "error" });
      }
    };
    const cardOf = (g) => {
      const sharedRow = isShared(g.id);
      const globalCard = scope === "global" || sharedRow;
      return h2(
        "div",
        {
          key: g.id,
          className: "pl-wf-card" + (globalCard ? " shared" : "") + (activeId === g.id ? " on" : ""),
          "data-gid": g.id,
          /* 单击只更新预览（openPreview 无副作用）；双击直接进编辑器（spec §8.2.3）。
             双击前浏览器会先发两次 click，只更新预览，不会误进两次编辑器。 */
          ...pressable(() => openPreview(g), {
            "aria-pressed": activeId === g.id,
            "aria-label": g.name,
            onDoubleClick: () => {
              editGraph(g);
            }
          })
        },
        h2(
          "div",
          { className: "row" },
          h2("span", { className: "name", title: g.name }, g.name),
          globalCard ? h2("span", { className: "pl-badge shared" }, tr("workflows.templateTag")) : null
        ),
        g.description ? h2("div", { className: "desc" }, g.description) : null,
        h2("div", { className: "meta" }, wfMetaLine(g, scope))
      );
    };
    const actions = (createLabel) => h2(
      "div",
      { className: "pl-agent-empty-actions" },
      h2("button", { className: "pl-button primary", disabled: busy, onClick: createWorkflow }, createLabel),
      h2("button", { className: "pl-button", disabled: importing, onClick: importClick }, importing ? tr("workflows.importing") : tr("common.import"))
    );
    const groupEmpty = (key) => {
      if (filtering) return h2("div", { className: "pl-wf-group-empty" }, tr("empty.workflowSearch"));
      if (key === "own") return h2(
        "div",
        { className: "pl-agent-empty" },
        h2("strong", null, tr("empty.workflowsOwn")),
        h2("span", null, tr("empty.workflowsWwHint")),
        actions(tr("workflows.new"))
      );
      if (scope === "global") return h2(
        "div",
        { className: "pl-agent-empty" },
        h2("strong", null, tr("empty.workflows")),
        h2("span", null, tr("empty.workflowsSwHint")),
        actions(tr("workflows.newShared"))
      );
      return h2(
        "div",
        { className: "pl-agent-empty" },
        h2("strong", null, tr("empty.workflowsGlobal")),
        h2("span", null, tr("empty.workflowsGlobalHint"))
      );
    };
    const groups = scope === "global" ? [{ key: "global", title: tr("workflows.templateGroup"), list: filtered }] : [{ key: "own", title: tr("workflows.groupOwn"), list: own }, { key: "global", title: tr("workflows.srcGlobal"), list: shared }];
    const groupsNode = filtering && !filtered.length ? h2(
      "div",
      { className: "pl-wf-empty" },
      h2("strong", null, tr("empty.workflowSearch")),
      h2("span", null, tr("empty.workflowSearchHint")),
      h2("button", { className: "pl-button", onClick: () => {
        setQuery("");
        setFilter("all");
      } }, tr("workflows.clearSearch"))
    ) : h2(React.Fragment, null, groups.map((gr2) => h2(
      "section",
      { className: "pl-agent-section", key: gr2.key },
      h2("div", { className: "pl-agent-section-head" }, h2("h3", null, gr2.title), h2("span", { className: "count" }, gr2.list.length)),
      gr2.list.length ? h2("div", { className: "pl-wf-grid" }, gr2.list.map(cardOf)) : groupEmpty(gr2.key)
    )));
    const onlyGlobalNotice = scope === "workspace" && !own.length && shared.length ? h2("div", { className: "pl-wf-notice" }, tr("workflows.globalReadonlyHint")) : null;
    const previewNode = (() => {
      if (!active) return h2("div", { className: "pl-wf-empty pl-wf-preview-empty" }, h2("strong", null, tr("empty.preview")), h2("span", null, tr("empty.previewHint")));
      const sharedRow = isShared(active.id);
      const readOnly = scope === "workspace" && sharedRow;
      const checks = wfValidate({ nodes: active.nodes || [], edges: active.edges || [], defaultL1AgentId: active.defaultL1AgentId, defaultL1Name: active.defaultL1Name }, agents || []);
      const l1Preview = l1OwnerOf(active, agents || []);
      const l1Name = l1Preview.name;
      const nodes = active.nodes || [];
      const agentMap = agentById(agents || []);
      const nodeRow = (n, i) => {
        const marker = n.nodeRole === "start" || n.nodeRole === "end";
        const title = n.name || (marker ? n.nodeRole === "start" ? tr("canvas.startLabel") : tr("canvas.endLabel") : tr("workflows.editor.unnamedNode"));
        if (marker) {
          const status2 = n.nodeRole === "start" ? tr("workflows.preview.startRow") : tr("workflows.preview.endRow");
          return h2(
            "div",
            { className: "pl-wf-node", key: n.key },
            h2("span", { className: "idx" }, String(i + 1)),
            h2("div", { className: "n", title }, title),
            h2("span", { className: "st" }, status2)
          );
        }
        const human = n.kind === "human";
        const agent = n.agentId ? agentMap.get(n.agentId) : null;
        const isL1 = n.assigneeKind === "l1_owner";
        const who = isL1 ? l1Name : agent ? agent.displayName || agent.name : human ? n.agentName || "" : "";
        const status = who || (human ? tr("workflows.editor.humanGate") : tr("common.unassigned"));
        return h2(
          "div",
          { className: "pl-wf-node", key: n.key },
          h2("span", { className: "idx" }, String(i + 1)),
          h2("div", { className: "n", title }, title),
          h2(NodeKindIcon, { kind: human ? "human" : "agent" }),
          h2("span", { className: "st", title: status }, status)
        );
      };
      const nodeList = nodes.length ? h2("div", { className: "pl-wf-nodes", role: "list" }, nodes.map(nodeRow)) : h2("div", { className: "pl-wf-empty" }, h2("strong", null, tr("workflows.editor.emptyNodes")));
      const primary = readOnly ? h2("button", { className: "pl-button primary", disabled: busy, onClick: () => copyGraph(active) }, tr("workflows.copyToWorkspace")) : h2("button", { className: "pl-button primary", disabled: busy, onClick: () => editGraph(active) }, active.versionStatus === "published" ? tr("workflows.editNewDraft") : tr("common.edit"));
      return h2(
        "div",
        { className: "pl-wf-preview-card" },
        h2(
          "div",
          { className: "pl-wf-preview-head" },
          h2(
            "div",
            { className: "pl-wf-actions" },
            primary,
            scope === "global" && !sharedRow ? h2("button", { className: "pl-button", disabled: busy || !latestWorkspaceSessionId(), title: latestWorkspaceSessionId() ? tr("workflows.copyToWorkspace") : tr("workflows.templateNeedWorkspace"), onClick: () => copyGraph(active) }, tr("workflows.copyToWorkspace")) : null,
            h2("button", { className: "pl-button", disabled: busy, onClick: () => exportGraph(active) }, tr("common.export")),
            scope === "workspace" && !sharedRow ? h2("button", {
              className: "pl-button danger",
              disabled: busy || (Number(active.taskCount) || 0) > 0,
              title: (Number(active.taskCount) || 0) > 0 ? tr("workflows.archiveBlocked", { n: active.taskCount }) : tr("workflows.archiveHint"),
              onClick: () => removeGraph(active)
            }, confirmDelId === active.id ? tr("workflows.archiveConfirm") : tr("workflows.archive")) : null
          )
        ),
        h2(
          "div",
          { className: "pl-wf-meta" },
          h2("span", { className: "pill" }, tr("workflows.defaultL1Line", { name: l1Name || tr("common.unset") }))
        ),
        readOnly ? h2("div", { className: "pl-wf-notice" }, tr("workflows.readonlyBanner")) : null,
        nodeList,
        /* W5：✓ Ready to publish 只在「草稿 + 校验通过」时出现；校验未通过时显示缺什么；
           已发布的工作流不再出现「可发布」，避免与 Published 语义冲突。 */
        active.versionStatus !== "published" && checks.errors.length === 0 ? h2("div", { className: "pl-wf-valid" }, h2("div", { className: "row ok" }, tr("workflows.publishable"))) : checks.errors.length ? h2(
          "div",
          { className: "pl-wf-valid" },
          h2("div", { className: "row bad" }, tr("workflows.fixCount", { n: checks.errors.length, first: checks.errors[0] })),
          !readOnly ? h2("button", { className: "pl-mini", style: { alignSelf: "flex-start", marginTop: 2 }, onClick: () => editGraph(active) }, tr("workflows.fixInEditor")) : null
        ) : null
      );
    })();
    const toolbar = h2(
      "div",
      { className: "pl-wfws-bar" },
      h2("input", { className: "pl-wf-search", value: query, placeholder: tr("workflows.searchPlaceholder"), "aria-label": tr("workflows.searchPlaceholder"), onChange: (e) => setQuery(e.target.value) }),
      h2(
        "span",
        { className: "pl-seg", role: "group", "aria-label": tr("workflows.filterAria") },
        [["all", tr("common.all")], ["draft", tr("workflows.filterDraft")], ["published", tr("workflows.filterPublished")]].map(([id, label]) => h2("button", { key: id, className: filter === id ? "on" : "", "aria-pressed": filter === id, onClick: () => setFilter(id) }, label))
      ),
      h2("div", { className: "pl-spacer" }),
      h2("button", { className: "pl-button", disabled: importing || busy, onClick: importClick }, importing ? tr("workflows.importing") : tr("common.import")),
      h2("button", { className: "pl-button primary", disabled: busy, onClick: createWorkflow }, scope === "global" ? tr("workflows.newShared") : tr("workflows.new")),
      h2("input", { ref: inputRef, type: "file", accept: "application/json", style: { display: "none" }, onChange: (e) => importFile(e.target.files && e.target.files[0]) })
    );
    return h2("div", { className: "pl-wfws" }, editorGraph ? h2(WorkflowEditor, {
      scope,
      graph: editorGraph,
      agents: agents || [],
      act,
      setToast,
      ctx,
      sessionId,
      surface,
      onClose: () => setEditorGraph(null),
      onPublished: (id) => {
        setEditorGraph(null);
        setActiveId(id);
        onSelect && onSelect(id);
        setToast({ text: tr("toast.published") });
      }
    }) : h2(
      React.Fragment,
      null,
      toolbar,
      h2(
        "div",
        { className: "pl-wfws-body" },
        h2(
          "div",
          { className: "pl-wf-libcol", ref: libColRef },
          scope === "global" ? h2("div", { className: "pl-wf-notice" }, tr("workflows.templateNote")) : null,
          onlyGlobalNotice,
          groupsNode
        ),
        h2(
          "div",
          { className: "pl-wf-maincol" },
          h2("div", { className: "pl-agent-section-head" }, h2("h3", null, tr("workflows.previewTitle"))),
          h2("div", { className: "pl-wf-maincol-scroll" }, previewNode)
        )
      )
    ));
  }
  const PL_TREE_UI_KEY = "piline.agentTree.ui.v1";
  const loadTreeUi = () => {
    try {
      const v = JSON.parse(localStorage.getItem(PL_TREE_UI_KEY) || "null");
      return v && typeof v === "object" && !Array.isArray(v) ? v : {};
    } catch {
      return {};
    }
  };
  const saveTreeUi = (patch) => {
    try {
      localStorage.setItem(PL_TREE_UI_KEY, JSON.stringify({ ...loadTreeUi(), ...patch }));
    } catch {
    }
  };
  const TREE_STATES = ["running", "idle", "done", "planned"];
  const TREE_STATE_LABEL = { running: "agents.tree.st.running", idle: "agents.tree.st.idle", done: "agents.tree.st.completed", planned: "agents.tree.st.planned" };
  const treeStateOf = (t) => TREE_STATES.includes(t.state) ? t.state : t.status === "running" ? "running" : "idle";
  const shortTaskLabel = (label, id) => {
    const m = String(label || "").match(/^\S+/);
    return m && /^[A-Za-z]+-?\d+$/.test(m[0]) ? m[0] : String(label || id || "").trim().slice(0, 10) || tr("agents.tree.f.task");
  };
  function AgentTree({ treeData, agents, onOpen, hideTitle }) {
    const ui0 = useRef(null);
    if (ui0.current === null) ui0.current = loadTreeUi();
    const [statusF, setStatusF] = useState(String(ui0.current.status || "all"));
    const [taskF, setTaskF] = useState(String(ui0.current.task || "all"));
    const [collapsed, setCollapsed] = useState(() => new Set(Array.isArray(ui0.current.collapsed) ? ui0.current.collapsed : []));
    const [pop, setPop] = useState(null);
    const popTimer = useRef(null);
    useEffect(() => {
      saveTreeUi({ status: statusF, task: taskF, collapsed: [...collapsed] });
    }, [statusF, taskF, collapsed]);
    useEffect(() => () => clearTimeout(popTimer.current), []);
    const nested = Array.isArray(treeData) ? treeData : [];
    const flatOf = (list, acc = []) => {
      for (const n of list) {
        acc.push(n);
        flatOf(n.children || [], acc);
      }
      return acc;
    };
    const roots = nested.filter((n) => (n.children || []).length > 0);
    const shown = flatOf(roots);
    const counts = { all: shown.length, running: 0, idle: 0, done: 0 };
    for (const n of shown) {
      const s = treeStateOf(n);
      if (s in counts) counts[s]++;
    }
    const tasks = /* @__PURE__ */ new Map();
    for (const n of shown) if (n.taskId && !tasks.has(n.taskId)) tasks.set(n.taskId, `${n.taskDisplayId || ""} ${n.taskTitle || ""}`.trim());
    const prune = (node, pred) => {
      const kids = (node.children || []).map((c) => prune(c, pred)).filter(Boolean);
      return pred(node) || kids.length ? { ...node, children: kids } : null;
    };
    let items = roots;
    if (statusF !== "all") items = items.map((n) => prune(n, (x2) => treeStateOf(x2) === statusF)).filter(Boolean);
    if (taskF !== "all" && tasks.has(taskF)) items = items.map((n) => prune(n, (x2) => x2.taskId === taskF)).filter(Boolean);
    const bootRef = useRef(false);
    useEffect(() => {
      if (bootRef.current || !shown.length) return;
      bootRef.current = true;
      if (!items.length) {
        setStatusF("all");
        setTaskF("all");
      }
    }, [shown.length, items.length]);
    const toggle = (key) => setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
    const expandAll = () => setCollapsed(/* @__PURE__ */ new Set());
    const collapseAll = () => setCollapsed(new Set(shown.filter((n) => (n.children || []).length > 0).map((n) => String(n.key || n.sessionId))));
    const row = (t) => {
      const short = String(t.sessionId || "").replace(/^session-/, "").slice(0, 8);
      const isRoot = !t.depth;
      const name = t.label || t.name || (isRoot ? `${tr("agents.tree.mainSession")} ${short}` : short);
      const kids = t.children || [];
      const open = !collapsed.has(t.key);
      const when = t.lastActive ? relativeTime(new Date(Number(t.lastActive)).toISOString()) : "";
      return h2(
        "div",
        {
          className: "pl-tree-row",
          key: t.key,
          role: "button",
          tabIndex: 0,
          style: { paddingLeft: (isRoot ? 2 : 2 + t.depth * 16) + "px" },
          "aria-label": tr("agents.openChat", { name }),
          /* A planned instance that was never spawned has no conversation; its row
           * is informational and must not try to open one. */
          onClick: () => onOpen && t.sessionId && onOpen(t.sessionId),
          onKeyDown: (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpen && t.sessionId && onOpen(t.sessionId);
            }
          },
          onPointerEnter: () => {
            clearTimeout(popTimer.current);
            popTimer.current = setTimeout(() => setPop(t.key), 400);
          },
          onPointerLeave: () => {
            clearTimeout(popTimer.current);
            setPop(null);
          }
        },
        kids.length ? h2("button", {
          className: "pl-tree-fold",
          "aria-expanded": open,
          "aria-label": open ? tr("agents.tree.collapse") : tr("agents.tree.expand"),
          onClick: (e) => {
            e.stopPropagation();
            toggle(t.key);
          },
          onKeyDown: (e) => e.stopPropagation()
        }, h2(FoldIcon, { open, size: 13 })) : h2("span", { className: "pl-tree-fold ph" }),
        isRoot ? h2("span", { className: "pl-tree-pi", title: "PiLine" }, "P") : h2(Avatar, { agent: { name, avatarSeed: t.avatarSeed || t.name || t.sessionId, avatarColor: t.avatarColor }, size: 16 }),
        h2("span", { className: "n" }, name),
        h2("span", { className: "s" }, tr(TREE_STATE_LABEL[treeStateOf(t)])),
        /* 停留 0.4 秒后只出这一张卡：角色、实例号、（L1 任务标题／L2+ 环节名）、最后活跃。
           行本身的 title 已撤掉，避免两个提示打架。 */
        pop === t.key ? h2(
          "span",
          { className: "pl-tree-pop", role: "tooltip" },
          h2("span", { className: "k" }, tr("agents.tree.popRole")),
          h2("span", { className: "v" }, t.agentRole || "—"),
          h2("span", { className: "k" }, tr("agents.tree.popInstance")),
          h2("span", { className: "v" }, t.instanceId || "—"),
          t.depth === 1 ? [h2("span", { className: "k" }, tr("agents.tree.popTask")), h2("span", { className: "v" }, t.taskTitle || "—")] : null,
          t.depth >= 2 ? [h2("span", { className: "k" }, tr("agents.tree.popNode")), h2("span", { className: "v" }, t.nodeName || "—")] : null,
          h2("span", { className: "k" }, tr("agents.tree.popLastActive")),
          h2("span", { className: "v" }, when || tr("agents.tree.noActivity"))
        ) : null
      );
    };
    const renderTree = (node) => {
      const kids = collapsed.has(node.key) ? [] : node.children || [];
      return [row(node), ...kids.flatMap(renderTree)];
    };
    return h2(
      "div",
      { className: "pl-tree" },
      hideTitle ? null : h2("h4", null, tr("agents.tree.title")),
      h2(
        "div",
        { className: "pl-tree-filters" },
        h2(
          "div",
          { className: "pl-seg pl-tree-seg", role: "group", "aria-label": tr("agents.tree.f.status") },
          [["all", "agents.tree.f.all"], ["running", "agents.tree.st.running"], ["idle", "agents.tree.st.idle"], ["done", "agents.tree.st.completed"]].map(([k, label]) => h2(
            "button",
            { key: k, className: statusF === k ? "on" : "", "aria-pressed": statusF === k, title: tr(label), onClick: () => setStatusF(k) },
            tr(label),
            h2("span", { className: "pl-tree-cnt" }, counts[k])
          ))
        ),
        tasks.size ? h2(
          "select",
          { className: "pl-select pl-tree-task", value: taskF, "aria-label": tr("agents.tree.f.task"), title: taskF === "all" ? tr("agents.tree.f.task") : tasks.get(taskF) || "", onChange: (e) => setTaskF(e.target.value) },
          h2("option", { value: "all" }, tr("agents.tree.f.task")),
          [...tasks].map(([id, label]) => h2("option", { key: id, value: id, title: label }, shortTaskLabel(label, id)))
        ) : null,
        h2(
          "div",
          { className: "pl-tree-filters-r" },
          h2("button", { className: "pl-button pl-icon-btn", onClick: expandAll, title: tr("agents.tree.expandAll"), "aria-label": tr("agents.tree.expandAll") }, h2(ChevronsIcon, { up: false, size: 13 })),
          h2("button", { className: "pl-button pl-icon-btn", onClick: collapseAll, title: tr("agents.tree.collapseAll"), "aria-label": tr("agents.tree.collapseAll") }, h2(ChevronsIcon, { up: true, size: 13 }))
        )
      ),
      /* 空态分两种：本工作区压根没有派生的 Agent（提示去启动任务）／筛选把行筛没了。 */
      !items.length ? h2(
        "div",
        { className: "pl-tree-empty" },
        shown.length ? [h2("strong", null, tr("agents.tree.f.empty")), h2("span", null, `${tr("agents.tree.f.status")}：${statusF === "all" ? tr("agents.tree.f.all") : tr(TREE_STATE_LABEL[statusF] || "agents.tree.f.all")}`)] : [h2("strong", null, tr(nested.length ? "agents.tree.noAgents" : "empty.tree")), h2("span", null, tr("empty.treeHint"))]
      ) : items.map((root) => h2("div", { className: "pl-tree-group", key: root.key }, renderTree(root)))
    );
  }
  function usageOf(agentId, graphs) {
    const rows = [];
    for (const g of graphs || []) for (const n of g.nodes || []) if (n.agentId === agentId) rows.push({ graph: g.name, node: n.name });
    return rows;
  }
  const agentKeyOf = (name) => String(name || "").trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || `agent-${Date.now().toString(36)}`;
  const modelsOf = (a) => {
    const list = Array.isArray(a?.models) ? a.models.filter(Boolean) : [];
    if (!list.length && a?.model) list.push(a.model);
    return [...new Set(list.map((x2) => String(x2).trim()).filter(Boolean))];
  };
  const strListOf = (v) => Array.isArray(v) ? [...new Set(v.map((x2) => String(x2 == null ? "" : x2).trim()).filter(Boolean))] : [];
  const srcTagOf = (a, scope) => scope === "global" || isShared(a && a.id) ? tr("workflows.srcGlobal") : tr("workflows.srcOwn");
  const modelNameOf = (raw) => {
    let s = String(raw || "");
    const bar = s.lastIndexOf("|");
    if (bar >= 0) s = s.slice(bar + 1).trim();
    return s.trim() || String(raw || "");
  };
  const catalogModelOptions = (catalog) => {
    const list = [];
    for (const p of catalog?.providers || []) {
      for (const m of p.models || []) {
        list.push({
          value: `${p.id}:${m.id}`,
          label: modelNameOf(m.name || m.id),
          group: p.name || p.id,
          keywords: `${p.id} ${p.name || ""} ${m.id} ${m.name || ""}`
        });
      }
    }
    return list;
  };
  const modelValueLabel = (v) => String(v || "").replace(":", "/");
  const modelTitleOf = (v, options) => {
    const opt = (options || []).find((o) => o.value === v);
    if (opt) return opt.label;
    const s = String(v || "");
    const i = s.indexOf(":");
    return i > 0 ? s.slice(i + 1) : s;
  };
  function AgentCard({ agent, scope, usage, onOpen, onCopy, busy, catalog }) {
    const human = agent.kind === "human";
    const models = modelsOf(agent);
    const shared = scope !== "global" && isShared(agent.id);
    const globalScope = shared || scope === "global";
    const source = globalScope ? tr("workflows.srcGlobal") : tr("workflows.srcOwn");
    const canCopy = scope === "global" ? !human : shared;
    const noSession = scope === "global" && !latestWorkspaceSessionId();
    const modelLabel = (v) => {
      const s = String(v || "");
      const i = s.indexOf(":");
      const provider = i > 0 ? s.slice(0, i) : "";
      const id = i > 0 ? s.slice(i + 1) : s;
      for (const p of catalog?.providers || []) {
        if (provider && p.id !== provider) continue;
        const m = (p.models || []).find((x2) => x2.id === id);
        if (m) {
          let label = String(m.name || m.id);
          const bar = label.lastIndexOf("|");
          if (bar >= 0) label = label.slice(bar + 1).trim();
          return label.replace(/^[^\p{L}\p{N}]+/u, "") || label;
        }
      }
      return id;
    };
    return h2(
      "div",
      {
        className: "pl-agent-card" + (globalScope ? " shared" : ""),
        title: `${agent.displayName || agent.name} · ${source} · ${agent.id}`,
        ...pressable(onOpen, { "aria-label": tr("agents.openChat", { name: agent.displayName || agent.name }) })
      },
      /* 2026-12-08 Geeson 定稿：头像是固定左上角的 grid 单元（不随内容浮动），
         名字放大一档、角色另起一行；不再显示 6 位随机码与「独有/全局」字眼（退到 title）。 */
      h2("div", { className: "av" }, h2(Avatar, { agent, size: 40 })),
      h2(
        "div",
        { className: "idn" },
        h2(
          "div",
          { className: "name" },
          h2("span", { className: "txt" }, agent.displayName || agent.name),
          human ? h2("span", { className: "pl-badge human badge" }, tr("agents.kindHuman")) : null
        ),
        h2("div", { className: "role", title: agent.role || "" }, agent.role || "")
      ),
      h2(
        "div",
        { className: "facts" },
        human ? null : models.length ? h2("span", { className: "pill model", title: models.map(modelLabel).join("\n") }, modelLabel(models[0]), models.length > 1 ? ` +${models.length - 1}` : "") : h2("span", { className: "nomodel", title: tr("agents.noModel") }, tr("agents.noModel")),
        human ? null : h2("span", { className: "pill" }, pluralText((agent.skills || []).length, tr("plural.skillOne"), tr("plural.skill"))),
        h2("span", { className: "pill", title: tr("agents.usedByHint") }, pluralText(usage, tr("plural.usedByOne"), tr("plural.usedBy"))),
        canCopy ? h2("button", { className: "pl-mini copy", disabled: busy || noSession, title: noSession ? tr("workflows.templateNeedWorkspace") : tr("workflows.copyToWorkspace"), onClick: (e) => {
          e.stopPropagation();
          onCopy && onCopy(agent);
        } }, tr("workflows.copyToWorkspace")) : null
      )
    );
  }
  function AgentCombo({ value, onChange, options, placeholder, onPick, ariaLabel }) {
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const boxRef = useRef(null);
    const q = String(value || "").trim().toLowerCase();
    const filtered = useMemo(() => {
      const list = Array.isArray(options) ? options : [];
      if (!q) return list.slice(0, 80);
      return list.filter((o) => String(o.keywords || `${o.label} ${o.sub || ""}`).toLowerCase().includes(q)).slice(0, 80);
    }, [q, options]);
    useEffect(() => {
      const onDoc = (e) => {
        if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
      };
      document.addEventListener("mousedown", onDoc);
      return () => document.removeEventListener("mousedown", onDoc);
    }, []);
    const pick = (o) => {
      if (!o) return;
      onPick(o);
      setOpen(false);
      setActive(0);
    };
    const current = filtered[Math.min(active, Math.max(0, filtered.length - 1))];
    const onKeyDown = (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setOpen(true);
        setActive((a) => Math.min(a + 1, Math.max(0, filtered.length - 1)));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setOpen(true);
        setActive((a) => Math.max(a - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (open && current) pick(current);
        else pick({ value: String(value || "").trim(), label: String(value || "").trim(), free: true });
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    return h2(
      "div",
      { className: "pl-combo", ref: boxRef },
      h2("input", { className: "pl-combo-input", value, placeholder, "aria-label": ariaLabel, onFocus: () => setOpen(true), onChange: (e) => {
        onChange(e.target.value);
        setOpen(true);
        setActive(0);
      }, onKeyDown }),
      open ? h2(
        "div",
        { className: "pl-combo-menu", role: "listbox" },
        filtered.length ? (() => {
          let prevGroup = null;
          return filtered.map((o, i) => {
            const g = o.group || null;
            const head = g && g !== prevGroup ? h2("div", { className: "pl-combo-group", role: "presentation" }, g) : null;
            prevGroup = g;
            return h2(
              React.Fragment,
              { key: `${o.value}-${i}` },
              head,
              h2(
                "button",
                { type: "button", role: "option", "aria-selected": i === active, className: "pl-combo-option" + (i === active ? " on" : ""), onMouseEnter: () => setActive(i), onClick: () => pick(o) },
                h2("span", { className: "t" }, o.label),
                o.sub ? h2("span", { className: "s" }, o.sub) : null
              )
            );
          });
        })() : String(value || "").trim() ? h2("button", { type: "button", className: "pl-combo-option", onClick: () => pick({ value: String(value).trim(), label: String(value).trim(), free: true }) }, tr("agents.addToken", { v: String(value).trim() })) : h2("div", { className: "pl-combo-empty" }, tr("empty.noMatchItems"))
      ) : null
    );
  }
  function AgentProfile({ agent, isNew, scope, graphs, act, busy, catalog, onClose, onCopy, initialKind, sessionId }) {
    const shared = scope !== "global" && agent && isShared(agent.id);
    const readOnly = Boolean(shared);
    const [f, setF] = useState(() => {
      const displayName = agent?.displayName || agent?.name || "";
      const avatarSeed = agent?.avatarSeed || agent?.name || "";
      return {
        displayName,
        role: agent?.role || "",
        /* kind 只来自既有记录或新建入口（initialKind），编辑页没有类型字段。 */
        kind: agent?.kind || initialKind || "agent",
        models: modelsOf(agent),
        basePrompt: agent?.basePrompt || "",
        avatarSeed,
        avatarColor: avatarBg({ avatarColor: agent?.avatarColor, avatarSeed: avatarSeed || displayName }),
        skills: Array.isArray(agent?.skills) ? [...agent.skills] : [],
        /* 归属技能：模板里带全文；工作区副本只有名字（内容在项目目录）。 */
        ownedSkills: parseOwnedSkills(agent?.ownedSkills)
      };
    });
    const human = f.kind === "human";
    const [modelInput, setModelInput] = useState("");
    const [skillDialog, setSkillDialog] = useState(false);
    const [error, setError] = useState(null);
    const [dirty, setDirty] = useState(false);
    const [leave, setLeave] = useState(false);
    const [confirmDel, setConfirmDel] = useState(false);
    useEffect(() => {
      if (!confirmDel) return;
      const t = setTimeout(() => setConfirmDel(false), 3e3);
      return () => clearTimeout(t);
    }, [confirmDel]);
    const usage = useMemo(() => agent ? usageOf(agent.id, graphs) : [], [agent, graphs]);
    const modelOptions = useMemo(() => catalogModelOptions(catalog), [catalog]);
    const modelLabel = (v) => modelTitleOf(v, modelOptions);
    const set = (k, v) => {
      setF((p) => ({ ...p, [k]: v }));
      setDirty(true);
    };
    const pickModel = (o) => {
      const v = String(o?.value || "").trim();
      if (!v) {
        setModelInput("");
        return;
      }
      if (f.models.includes(v)) {
        setModelInput("");
        return;
      }
      if (f.models.length >= 12) {
        setError(tr("agents.maxModels"));
        return;
      }
      set("models", [...f.models, v]);
      setModelInput("");
    };
    const removeModel = (m) => set("models", f.models.filter((x2) => x2 !== m));
    const shuffleAvatar = () => {
      setF((p) => ({ ...p, avatarSeed: randomSeed(), avatarColor: MACARON_COLORS[Math.floor(Math.random() * MACARON_COLORS.length)] }));
      setDirty(true);
    };
    const save = async () => {
      if (readOnly) return;
      if (!String(f.displayName).trim()) {
        setError(tr("agents.nameEmpty"));
        return;
      }
      const models = human ? [] : f.models;
      const payload = {
        name: agent?.name || agentKeyOf(f.displayName),
        displayName: f.displayName.trim(),
        role: f.role,
        models,
        basePrompt: f.basePrompt,
        avatarSeed: f.avatarSeed || agentKeyOf(f.displayName),
        avatarColor: f.avatarColor || macaronFor(f.avatarSeed || f.displayName)
      };
      if (!human) {
        payload.skills = f.skills;
        payload.ownedSkills = f.ownedSkills;
      }
      if (isNew) payload.kind = human ? "human" : "agent";
      else payload.agentId = agent.agentId || agent.id;
      const r = await act(isNew ? "agent.create" : "agent.save", payload, isNew ? tr("toast.agentCreated") : tr("toast.agentSaved"));
      if (r.ok) {
        setDirty(false);
        onClose();
      } else setError(errText(r.error, r.code));
    };
    const remove = async () => {
      if (readOnly || !agent) return;
      if (!confirmDel) {
        setConfirmDel(true);
        return;
      }
      const r = await act("agent.delete", { agentId: agent.agentId || agent.id, confirm: true }, tr("toast.agentDeleted"));
      if (r.ok) onClose();
      else setError(errText(r.error, r.code));
    };
    const requestClose = () => {
      if (dirty) setLeave(true);
      else onClose();
    };
    const title = isNew ? human ? tr("agents.newHuman") : tr("agents.newAgent") : f.displayName || "Agent";
    const source = shared || scope === "global" ? tr("workflows.srcGlobal") : tr("workflows.srcOwn");
    const canDelete = !isNew && !readOnly && scope === "workspace";
    const canCopy = (readOnly || scope === "global") && !human;
    const canSave = !readOnly;
    return h2(
      "div",
      { className: "pl-agent-detail" },
      h2(
        "div",
        { className: "pl-agent-detail-head" },
        h2(
          "button",
          { className: "pl-button pl-icon-btn", onClick: requestClose, "aria-label": tr("nav.backAgents"), title: tr("nav.backAgents") },
          h2(
            "svg",
            { viewBox: "0 0 16 16", width: 14, height: 14, fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round" },
            h2("path", { d: "M10 3 L5 8 L10 13" })
          )
        ),
        h2(
          "div",
          { className: "title" },
          h2("span", { className: "txt" }, title),
          human ? h2("span", { className: "pl-badge human" }, tr("agents.kindHuman")) : h2("span", { className: "pl-badge agent" }, "Agent"),
          h2("span", { className: "pl-badge shared" }, source)
        ),
        h2("div", { className: "pl-spacer" }),
        canCopy ? h2("button", { className: "pl-button", disabled: busy || scope === "global" && !latestWorkspaceSessionId(), title: scope === "global" && !latestWorkspaceSessionId() ? tr("workflows.templateNeedWorkspace") : tr("workflows.copyToWorkspace"), onClick: () => onCopy && onCopy(agent) }, tr("workflows.copyToWorkspace")) : null,
        canDelete ? h2("button", { className: "pl-button danger", disabled: busy || usage.length > 0, title: usage.length ? tr("agents.deleteBlocked", { n: usage.length }) : tr("agents.softDeleteHint"), onClick: remove }, confirmDel ? tr("agents.deleteConfirm") : tr("common.delete")) : null,
        canSave ? h2("button", { className: "pl-button primary", disabled: busy, onClick: save }, isNew ? tr("common.create") : tr("common.save")) : null
      ),
      leave ? h2(
        "div",
        { className: "pl-agent-leave" },
        h2("span", null, tr("agents.unsavedBadge")),
        h2("span", { className: "spacer" }),
        h2("button", { className: "pl-mini", onClick: () => {
          setLeave(false);
          save();
        } }, tr("common.saveLeave")),
        h2("button", { className: "pl-mini", onClick: onClose }, tr("workflows.editor.discard")),
        h2("button", { className: "pl-mini", onClick: () => setLeave(false) }, tr("common.cancel"))
      ) : null,
      h2(
        "div",
        { className: "pl-agent-detail-grid" },
        h2(
          "div",
          { className: "pl-agent-block" },
          h2(
            "div",
            { className: "pl-agent-identity" },
            h2(Avatar, { agent: { ...agent, ...f, avatarSeed: f.avatarSeed, avatarColor: f.avatarColor }, size: "big" }),
            h2(
              "div",
              { className: "who" },
              h2("div", { className: "n" }, f.displayName || tr("common.unnamed")),
              h2("div", { className: "s" }, human ? tr("agents.humanGateBadge") : f.role || tr("agents.noRole"))
            ),
            readOnly ? null : h2("button", { className: "pl-mini", onClick: shuffleAvatar }, tr("common.shuffle"))
          ),
          h2(
            "div",
            { className: "pl-agent-form" },
            h2("div", { className: "field" }, h2("label", null, tr("agents.nameField")), h2("input", { value: f.displayName, disabled: readOnly, placeholder: tr("agents.namePlaceholder"), onChange: (e) => set("displayName", e.target.value) })),
            /* 编辑页不显示类型：kind 只从既有 agent 读取（用于真人卡隐藏模型/Skills/提示词），
               新建默认 agent；角色字段单列全宽。 */
            h2("div", { className: "field" }, h2("label", null, tr("agents.roleField")), h2("input", { value: f.role, disabled: readOnly, placeholder: tr("agents.rolePlaceholder"), onChange: (e) => set("role", e.target.value) })),
            human ? null : h2(
              React.Fragment,
              null,
              h2(
                "div",
                { className: "field" },
                h2("label", null, tr("agents.modelField")),
                h2(
                  "div",
                  { className: "pl-model-chips" },
                  f.models.length ? f.models.map((m, i) => h2(
                    "span",
                    { key: m, className: "pl-model-chip", title: modelLabel(m) },
                    i === 0 ? h2("span", { className: "def" }, tr("agents.modelDefault")) : null,
                    h2("span", { className: "txt" }, modelValueLabel(m)),
                    readOnly ? null : h2("button", { "aria-label": tr("agents.removeModel", { m }), onClick: () => removeModel(m) }, "×")
                  )) : h2("span", { className: "pl-agent-note" }, tr("empty.models"))
                ),
                readOnly ? null : h2(AgentCombo, { value: modelInput, onChange: setModelInput, options: modelOptions, placeholder: tr("agents.modelPlaceholder"), ariaLabel: tr("agents.modelSearchLabel"), onPick: pickModel })
              ),
              h2(
                "div",
                { className: "field" },
                h2(
                  "div",
                  { className: "pl-field-head" },
                  h2("label", null, tr("agents.skillField")),
                  readOnly ? null : h2("button", { className: "pl-mini", disabled: busy, onClick: () => setSkillDialog(true) }, tr("skills.configTitle"))
                ),
                (() => {
                  const ownedNames = new Set(f.ownedSkills.map((item) => item.name));
                  const refNames = f.skills.filter((name) => !ownedNames.has(name));
                  return h2(
                    React.Fragment,
                    null,
                    h2(
                      "div",
                      { className: "pl-chip-row" },
                      refNames.length ? refNames.map((name) => h2(
                        "span",
                        { key: name, className: "pl-skill-chip" },
                        name,
                        readOnly ? null : h2("button", { "aria-label": tr("agents.removeSkill", { s: name }), onClick: () => set("skills", f.skills.filter((x2) => x2 !== name)) }, "×")
                      )) : h2("span", { className: "pl-agent-note" }, tr("empty.skills"))
                    ),
                    f.ownedSkills.length ? h2("div", { className: "pl-agent-note" }, tr("skills.ownNames", { names: f.ownedSkills.map((item) => item.name).join("、") })) : null
                  );
                })()
              ),
              h2("div", { className: "field" }, h2("label", null, tr("agents.promptField")), h2(PromptField, { value: f.basePrompt, onChange: (v) => set("basePrompt", v), disabled: readOnly, height: 180, ariaLabel: tr("agents.promptField") }))
            )
          )
        ),
        h2(
          "div",
          { className: "pl-agent-block" },
          h2("h4", null, tr("agents.usedByTitle")),
          h2("p", { className: "pl-agent-hint" }, tr("agents.usedByHint")),
          usage.length ? usage.map((u, i) => h2("div", { className: "pl-agent-usage-row", key: i }, h2("span", { className: "u" }, h2("strong", null, u.graph), h2("span", { className: "pl-muted" }, " / "), u.node))) : h2("div", { className: "pl-agent-note" }, tr("empty.usedBy")),
          h2("h4", { style: { marginTop: 14 } }, tr("agents.semanticsTitle")),
          h2(
            "div",
            { className: "pl-agent-note" },
            human ? tr("agents.humanSemantics") : tr("agents.agentSemantics")
          ),
          error ? h2("div", { className: "pl-error", style: { marginTop: 12 } }, error) : null
        )
      ),
      skillDialog ? h2(SkillConfigDialog, {
        scope,
        skills: f.skills,
        ownedSkills: f.ownedSkills,
        catalog,
        /* 当前主人＝正在编辑的这个 Agent：删除时宿主用它判定「引用者只有当前主人自己」。 */
        ownerRef: scope === "workspace" && agent ? { kind: "agent", name: agent.name } : null,
        getWorkspaceSkill: scope === "workspace" ? (name) => skillAction("skill.get", { name }, sessionId) : null,
        saveWorkspaceSkill: scope === "workspace" ? (payload) => skillAction("skill.save", payload, sessionId) : null,
        deleteWorkspaceSkill: scope === "workspace" && agent ? (name) => skillAction("skill.delete", { name, owner: { kind: "agent", name: agent.name } }, sessionId) : null,
        onApply: (result) => {
          setF((prev) => ({ ...prev, skills: result.skills, ownedSkills: result.ownedSkills }));
          setDirty(true);
        },
        onClose: () => setSkillDialog(false)
      }) : null
    );
  }
  function SkillsPage({ scope, sessionId = void 0 }) {
    useLang();
    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);
    const [query, setQuery] = useState("");
    const [source, setSource] = useState("all");
    const [sortMode, setSortMode] = useState("name");
    const [selectedKey, setSelectedKey] = useState(null);
    const [preview, setPreview] = useState(null);
    const [previewState, setPreviewState] = useState("idle");
    const [fallback, setFallback] = useState(false);
    const load2 = useCallback(async () => {
      setLoading(true);
      setError(null);
      try {
        const r = await resolveSkillsStats({
          scope,
          sessionId,
          boundSessionId: scope === "workspace" ? sessionId : latestWorkspaceSessionId(),
          workspaceStats: (sid) => skillAction("skills.stats", {}, sid),
          globalStats: async () => (await call("/api/piline/global/action", { method: "POST", body: JSON.stringify({ type: "skills.stats", payload: {} }) })).data
        });
        if (!r.ok) throw new Error(r.error || "skills.stats failed");
        setData(r.data);
        setFallback(r.workspaceFallback);
      } catch (e) {
        setError(String(e && e.message || e));
        setData(null);
        setFallback(false);
      } finally {
        setLoading(false);
      }
    }, [scope, sessionId]);
    useEffect(() => {
      load2();
    }, [load2]);
    const ws = data && data.workspace;
    const system = data && data.system || [];
    const globalOwned = data && data.globalOwned || [];
    const entries2 = scope === "workspace" ? [...system, ...ws && ws.skills || []] : [...system, ...globalOwned];
    const counts = countSkillSources(entries2, scope);
    const sourceOptions = [
      ["all", "common.all"],
      ["A", "skills.typeSystem"],
      ...scope === "workspace" ? [["B", "skills.typeWorkspace"]] : [],
      ["C", "skills.typeNode"],
      ["D", "skills.typeAgent"]
    ];
    const filtered = sortSkillEntries(filterSkillEntriesBySource(searchSkillEntries(entries2, query), source), sortMode);
    const sourceBadge = (s) => s === "A" ? tr("skills.typeSystem") : s === "B" ? tr("skills.typeWorkspace") : s === "C" ? tr("skills.typeNode") : tr("skills.typeAgent");
    const shadowLabel = (v) => v === "by-workspace" ? tr("skills.shadowedByWorkspace") : tr("skills.shadowedBySystem");
    const whoLabel = (o) => o && o.kind === "agent" ? `Agent ${o.displayName || o.name}` : tr("skills.refNode", { graph: o && o.graphName, node: o && (o.nodeName || o.nodeKey) || "" });
    const scopeLabel = (v) => v === "global" ? tr("skills.scopeGlobal") : tr("skills.scopeWorkspace");
    const selected = selectedKey ? filtered.find((s) => `${scope}:${s.name}` === selectedKey) || null : null;
    const previewKey = selected ? JSON.stringify([scope, selected.name, selected.sources, (selected.owners || [])[0] || null]) : "";
    useEffect(() => {
      if (!selected) {
        setPreview(null);
        setPreviewState("idle");
        return void 0;
      }
      let alive = true;
      setPreview(null);
      setPreviewState("loading");
      const reqSource = selected.sources && selected.sources[0] || "A";
      const firstOwner = reqSource === "C" || reqSource === "D" ? (selected.owners || [])[0] || null : null;
      const payload = {
        name: selected.name,
        source: reqSource,
        ...firstOwner ? { owner: { kind: firstOwner.kind, name: firstOwner.name, graphName: firstOwner.graphName, nodeKey: firstOwner.nodeKey } } : {}
      };
      const p = scope === "workspace" ? skillAction("skill.read", payload, sessionId) : call("/api/piline/global/action", { method: "POST", body: JSON.stringify({ type: "skill.read", payload }) });
      p.then((r) => {
        if (!alive) return;
        if (r && r.ok === false) throw new Error(r.error || "skill.read failed");
        setPreview(r && r.data || null);
        setPreviewState("ok");
      }).catch(() => {
        if (!alive) return;
        setPreview(null);
        setPreviewState("error");
      });
      return () => {
        alive = false;
      };
    }, [previewKey]);
    const openKey = (k) => {
      setSelectedKey(selectedKey === k ? null : k);
    };
    const title = tr("skills.pageTitle");
    const emptyKey = filtered.length || !entries2.length ? scope === "workspace" ? "skills.emptyWorkspace" : "skills.emptySystem" : query.trim() ? "skills.emptySearch" : "skills.emptyFiltered";
    const fromLines = (s) => {
      const lines = [];
      const sources = normalizeSkillSources(s.sources);
      if (sources.includes("A")) lines.push(tr("skills.fromSystemPath", { path: s.path || "" }));
      if (sources.includes("B")) lines.push(tr("skills.fromProjectPath", { path: s.path || `${ws && ws.dir || ""}/${s.name}` }));
      for (const o of s.owners || []) lines.push(whoLabel(o));
      if (s.missing) lines.push(tr("skills.missingPath", { path: s.path || "" }));
      if (s.shadowed) lines.push(shadowLabel(s.shadowed));
      return lines;
    };
    const skSec = (label, body) => h2(
      "div",
      { className: "pl-sk-sec" },
      h2("div", { className: "pl-sk-sec-label" }, label),
      body
    );
    const previewBody = (() => {
      let inner;
      if (!selected) inner = h2("div", { className: "pl-wf-empty pl-wf-preview-empty" }, h2("strong", null, tr("skills.previewEmpty")));
      else {
        const refs = skillRefsExceptOwners(selected.refs || [], selected.owners || []);
        const sources = normalizeSkillSources(selected.sources);
        const skillMd = preview && preview.files ? String(preview.files["SKILL.md"] || "") : "";
        const fileNames = preview && preview.files ? Object.keys(preview.files) : [];
        const binaries = preview && Array.isArray(preview.binaries) ? preview.binaries : [];
        const filesBody = previewState === "error" ? h2("span", { className: "pl-skills-note warn" }, tr("skills.previewError")) : h2(
          React.Fragment,
          null,
          fileNames.length ? h2("ul", { className: "pl-sk-files" }, fileNames.map((f) => h2("li", { key: f }, f))) : h2("span", { className: "pl-muted" }, tr("skills.noneValue")),
          binaries.length ? h2("div", { className: "pl-skills-note" }, tr("skills.binariesNote", { names: binaries.join("、") })) : null,
          previewState === "loading" ? h2("div", { className: "pl-muted", style: { padding: "8px 0" } }, tr("common.loading")) : null,
          previewState === "ok" && skillMd ? h2("div", { className: "pl-md pl-ws-preview-md pl-sk-body", dangerouslySetInnerHTML: { __html: renderMarkdown(skillMd) } }) : null
        );
        const lines = fromLines(selected);
        inner = h2(
          React.Fragment,
          null,
          h2(
            "div",
            { className: "pl-sk-subject" },
            h2("span", { className: "t" }, selected.name),
            h2(
              "span",
              { className: "badges" },
              sources.map((s) => h2("span", { key: s, className: "pl-badge" }, sourceBadge(s)))
            )
          ),
          h2("p", { className: "pl-sk-desc" }, selected.description || tr("skills.noneValue")),
          skSec(tr("skills.fromTitle"), lines.length ? h2("ul", { className: "pl-sk-from-list" }, lines.map((t, i) => h2("li", { key: `f-${i}` }, t))) : h2("span", { className: "pl-muted" }, tr("skills.noneValue"))),
          skSec(tr("skills.refsTitle"), refs.length ? h2("ul", { className: "pl-sk-refs" }, refs.map((r, i) => h2("li", { key: `r-${i}` }, `${scopeLabel(r.scope)} · ${whoLabel(r)}`))) : h2("span", { className: "pl-muted" }, tr("skills.refsOnlyNone"))),
          skSec(tr("skills.filesTitle"), filesBody)
        );
      }
      return h2(
        "div",
        { className: "pl-wf-preview-card pl-sk-preview" },
        h2("div", { className: "pl-sk-preview-body" }, inner)
      );
    })();
    return h2(
      "div",
      { className: "pl-agent-page pl-skills-page" },
      h2(
        "div",
        { className: "pl-agent-toolbar" },
        h2("input", { className: "pl-agent-search", value: query, placeholder: tr("skills.searchPlaceholder"), "aria-label": tr("skills.searchPlaceholder"), onChange: (e) => setQuery(e.target.value) }),
        h2(
          "div",
          { className: "pl-seg", role: "group", "aria-label": tr("skills.sourceFilterLabel") },
          sourceOptions.map(([key, i18n]) => h2(
            "button",
            { key, className: source === key ? "on" : "", "aria-pressed": source === key, onClick: () => setSource(key) },
            tr(i18n),
            h2("span", { className: "cnt" }, counts[key] || 0)
          ))
        ),
        h2(
          "div",
          { className: "pl-seg", role: "group", "aria-label": tr("skills.sortLabel") },
          [["name", "skills.sortName"], ["refs", "skills.sortRefs"]].map(([key, i18n]) => h2("button", { key, className: sortMode === key ? "on" : "", "aria-pressed": sortMode === key, onClick: () => setSortMode(key) }, tr(i18n)))
        ),
        h2("div", { className: "pl-spacer" }),
        h2("span", { className: "pl-agent-count" }, tr("skills.count", { n: filtered.length })),
        h2("button", { className: "pl-button", disabled: loading, onClick: load2 }, tr("common.refresh"))
      ),
      scope === "workspace" && ws && !ws.projectRootFound ? h2("div", { className: "pl-skills-note warn" }, tr("skills.wsRootHint", { path: ws.projectRoot })) : null,
      error ? h2("div", { className: "pl-skills-note warn" }, tr("skills.loadError", { error })) : null,
      !error && !loading && scope === "global" && !latestWorkspaceSessionId() ? h2("div", { className: "pl-skills-note" }, tr("skills.workspaceUnavailable")) : null,
      !error && !loading && fallback ? h2("div", { className: "pl-skills-note" }, tr("skills.workspaceRefsFallback")) : null,
      h2(
        "div",
        { className: "pl-wfws-body" },
        h2(
          "div",
          { className: "pl-wf-libcol" },
          h2(
            "section",
            { className: "pl-agent-section" },
            h2("div", { className: "pl-agent-section-head" }, h2("h3", null, title), h2("span", { className: "count" }, filtered.length)),
            filtered.length ? h2("div", { className: "pl-skill-grid", role: "list" }, filtered.map((s) => {
              const key = `${scope}:${s.name}`;
              const on2 = selectedKey === key;
              const owners = s.owners || [];
              const fromText = owners.length ? owners.length > 1 ? tr("skills.fromMore", { who: whoLabel(owners[0]), n: owners.length }) : tr("skills.fromOwner", { who: whoLabel(owners[0]) }) : normalizeSkillSources(s.sources).includes("A") ? tr("skills.fromSystem") : normalizeSkillSources(s.sources).includes("B") ? tr("skills.fromProject") : null;
              return h2(
                "div",
                {
                  className: on2 ? "pl-skill-card on" : "pl-skill-card",
                  key,
                  role: "listitem",
                  "aria-selected": on2,
                  tabIndex: 0,
                  title: s.description || "",
                  onClick: () => openKey(key),
                  onKeyDown: (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openKey(key);
                    }
                  }
                },
                h2(
                  "div",
                  { className: "head" },
                  h2("span", { className: "name" }, s.name),
                  h2(
                    "span",
                    { className: "badges" },
                    normalizeSkillSources(s.sources).map((x2) => h2("span", { key: x2, className: "pl-badge" }, sourceBadge(x2))),
                    s.missing ? h2("span", { key: "missing", className: "pl-badge both" }, tr("skills.statusMissing")) : null,
                    s.shadowed ? h2("span", { key: "shadow", className: "pl-badge" }, tr("skills.shadowedTag")) : null
                  )
                ),
                s.description ? h2("div", { className: "desc" }, s.description) : h2("div", { className: "desc" }, tr("skills.noneValue")),
                fromText ? h2("div", { className: "foot pl-skill-from" }, fromText) : null
              );
            })) : h2("div", { className: "pl-empty", style: { padding: "18px 0" } }, loading ? tr("common.loading") : tr(emptyKey, emptyKey === "skills.emptySearch" ? { q: query.trim() } : void 0))
          )
        ),
        h2(
          "div",
          { className: "pl-wf-maincol" },
          h2("div", { className: "pl-agent-section-head" }, h2("h3", null, tr("skills.previewTitle"))),
          previewBody
        )
      )
    );
  }
  function AgentPage({ scope, agents, graphs, act, busy, copyAgent, sessionId }) {
    const [query, setQuery] = useState("");
    const [detail, setDetail] = useState(null);
    const [catalog, setCatalog] = useState({ providers: [], skills: [] });
    useEffect(() => {
      let alive = true;
      const q = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : "";
      call("/api/piline/catalog" + q).then((r) => {
        if (alive) setCatalog(r.data || { providers: [], skills: [] });
      }).catch(() => {
      });
      return () => {
        alive = false;
      };
    }, [sessionId]);
    const all = Array.isArray(agents) ? agents : [];
    const local = scope === "global" ? [] : all.filter((a) => !isShared(a.id));
    const global = all.filter((a) => scope === "global" || isShared(a.id));
    const needle = query.trim().toLowerCase();
    const filter = (a) => !needle || [a.displayName, a.name, a.role, ...modelsOf(a), ...a.skills || []].join(" ").toLowerCase().includes(needle);
    const sort = (list) => [...list].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")) || String(a.displayName || a.name || "").localeCompare(String(b.displayName || b.name || "")));
    const localList = sort(local.filter(filter));
    const globalList = sort(global.filter(filter));
    const usageCount = (id) => usageOf(id, graphs).length;
    const open = (agent, isNew = false, initialKind = "agent") => setDetail({ agent, isNew, initialKind });
    const onCopy = (agent) => {
      if (copyAgent) copyAgent(agent);
    };
    if (detail) return h2(
      "div",
      { className: "pl-agent-page" },
      h2(
        "div",
        { className: "pl-agent-body" },
        h2(AgentProfile, { agent: detail.agent, isNew: detail.isNew, initialKind: detail.initialKind, scope, graphs, act, busy, catalog, sessionId, onClose: () => setDetail(null), onCopy })
      )
    );
    const total = local.length + global.length;
    const groups = scope === "global" ? [{ key: "global", title: tr("workflows.templateGroup"), list: globalList }] : [{ key: "local", title: tr("workflows.groupOwn"), list: localList }, { key: "global", title: tr("workflows.srcGlobal"), list: globalList }];
    const empty = (g) => h2(
      "div",
      { className: "pl-agent-empty" },
      h2("strong", null, g.key === "local" ? tr("empty.agentsOwn") : scope === "global" ? tr("empty.agentsShared") : tr("empty.agentsGlobal")),
      h2("span", null, g.key === "local" ? tr("empty.agentsOwnHint") : scope === "global" ? tr("empty.agentsSharedHint") : tr("empty.agentsGlobalHint")),
      g.key === "local" || scope === "global" ? h2(
        "div",
        { className: "pl-agent-empty-actions" },
        h2("button", { className: "pl-button primary", disabled: busy, onClick: () => open(null, true, "agent") }, scope === "global" ? tr("agents.newShared") : tr("agents.newAgent")),
        h2("button", { className: "pl-button", disabled: busy, onClick: () => open(null, true, "human") }, tr("agents.newHuman"))
      ) : null
    );
    const cardGrid = (list) => h2("div", { className: "pl-agent-grid" }, list.map((a) => h2(AgentCard, { key: a.id, agent: a, scope, usage: usageCount(a.id), busy, catalog, onOpen: () => open(a), onCopy })));
    const groupBody = (g) => {
      if (!g.list.length) return empty(g);
      const agents2 = g.list.filter((a) => a.kind !== "human");
      const humans = g.list.filter((a) => a.kind === "human");
      if (!humans.length) return cardGrid(agents2);
      if (!agents2.length) return cardGrid(humans);
      return h2(React.Fragment, null, cardGrid(agents2), h2("div", { className: "pl-agent-human-sep", role: "presentation" }), cardGrid(humans));
    };
    return h2(
      "div",
      { className: "pl-agent-page" },
      scope === "global" ? h2("div", { className: "pl-skills-note" }, tr("workflows.templateNote")) : null,
      h2(
        "div",
        { className: "pl-agent-toolbar" },
        h2("input", { className: "pl-agent-search", value: query, placeholder: tr("workflows.palette.searchPlaceholder"), "aria-label": tr("workflows.palette.searchPlaceholder"), onChange: (e) => setQuery(e.target.value) }),
        h2("div", { className: "pl-spacer" }),
        h2("span", { className: "pl-agent-count" }, tr("agents.count", { n: total })),
        h2("button", { className: "pl-button primary", disabled: busy, onClick: () => open(null, true, "agent") }, scope === "global" ? tr("agents.newShared") : tr("agents.newAgent")),
        h2("button", { className: "pl-button", disabled: busy, onClick: () => open(null, true, "human") }, tr("agents.newHuman"))
      ),
      h2(
        "div",
        { className: "pl-agent-body" },
        groups.map((g) => h2(
          "section",
          { className: "pl-agent-section", key: g.key },
          h2("div", { className: "pl-agent-section-head" }, h2("h3", null, g.title), h2("span", { className: "count" }, g.list.length)),
          groupBody(g)
        ))
      )
    );
  }
  function GlobalPanel({ ctx }) {
    const theme = usePluginTheme();
    useLang();
    const { state, error, reload, updatedAt } = usePiline("global");
    const design = usePiline("globalDesign");
    const [tab, setTab] = useState("workflows");
    const [busy, setBusy] = useState(false);
    const [toast, setToast] = useState(null);
    const [selectedGraph, setSelectedGraph] = useState(null);
    const [dialog, setDialog] = useState(null);
    const [copyResult, setCopyResult] = useState(null);
    const overlayKeyRef = useRef(null);
    if (!overlayKeyRef.current) overlayKeyRef.current = nextOverlayKey();
    const tick = useStoreTick();
    const tickAtEdit = useRef(null);
    useEffect(() => {
      if (!toast || toast.sticky) return;
      const t = setTimeout(() => setToast(null), toast.kind === "error" ? 6e3 : 2600);
      return () => clearTimeout(t);
    }, [toast]);
    const draftOpen = !!dialog;
    useEffect(() => {
      if (draftOpen) {
        if (tickAtEdit.current === null) tickAtEdit.current = tick;
      } else tickAtEdit.current = null;
    }, [draftOpen, tick]);
    const dataMoved = draftOpen && tickAtEdit.current !== null && tick > tickAtEdit.current;
    const act = useCallback(async (type, payload, doneMessage) => {
      setBusy(true);
      const result = await postAction("global", type, payload);
      setBusy(false);
      if (result.ok) {
        if (doneMessage !== false) setToast({ text: doneMessage || tr("toast.updated") });
        return { ok: true };
      }
      setToast({ text: errText(result.error, result.code), kind: "error" });
      return result;
    }, []);
    const copyToWorkspace = async (type, payload) => {
      if (!latestWorkspaceSessionId()) {
        setToast({ text: tr("workflows.templateNeedWorkspace"), kind: "error" });
        return { ok: false };
      }
      setBusy(true);
      const result = await postAction("workspace", type, payload, latestWorkspaceSessionId());
      setBusy(false);
      if (result.ok) {
        setCopyResult({ type, result: result.data && result.data.result || {} });
        return { ok: true };
      }
      setToast({ text: errText(result.error, result.code), kind: "error" });
      return result;
    };
    if (error && !state) return h2(PlRoot, null, h2("div", { className: "pl-error" }, tr("toast.loadErrorGlobal", { error }), h2("div", { style: { marginTop: 8 } }, h2("button", { className: "pl-button primary", onClick: reload }, tr("common.retry")))));
    if (!state) return h2(PlRoot, null, h2("div", { className: "pl-skel", "aria-label": tr("common.loading") }, [0, 1, 2].map((i) => h2("div", { key: i, className: "pl-skel-row" }))));
    const g = state.global || {};
    const meta = g.meta || {};
    const graphs = design.state?.graphs || [];
    const agents = design.state?.agents || [];
    return h2(
      PlRoot,
      { className: "pl-root pl-page-global" },
      h2(
        "div",
        { className: "pl-head" },
        h2("div", { className: "pl-brand" }, h2(Icon, { size: 16 }), h2("div", null, h2("h1", null, "PiLine"), h2("p", null, tr("nav.pageGlobal")))),
        h2(
          "div",
          { className: "pl-tabs", role: "tablist", "aria-label": tr("nav.viewGlobal") },
          [["workflows", tr("nav.tabWorkflows")], ["agents", tr("nav.tabAgents")], ["skills", tr("nav.tabSkills")], ["settings", tr("nav.tabSettings")]].map(([key, label]) => h2("button", {
            key,
            role: "tab",
            "aria-selected": tab === key,
            className: tab === key ? "on" : "",
            onClick: () => {
              setTab(key);
              setDialog(null);
            }
          }, label))
        ),
        h2("div", { className: "pl-spacer" }),
        latestWorkspaceSessionId() ? h2("button", { className: "pl-button ghost", title: latestWorkspaceSessionId(), onClick: () => {
          try {
            ctx?.uiWorkspace?.openSession?.(latestWorkspaceSessionId());
          } catch {
          }
        } }, tr("nav.backSession")) : null,
        h2(LiveBadge, { updatedAt: design.updatedAt || updatedAt }),
        h2(ThemeButton),
        h2(LangButton),
        error || sseState.phase !== "open" ? h2("button", { className: "pl-button ghost", onClick: () => {
          reload();
          load("globalDesign");
        } }, tr("common.refresh")) : null
      ),
      dataMoved ? h2("div", { className: "pl-fresh" }, h2("span", null, tr("common.dataMoved")), h2("button", { className: "pl-mini", onClick: () => {
        reload();
        load("globalDesign");
      } }, tr("common.viewLatest"))) : null,
      tab === "workflows" ? h2(
        "div",
        { className: "pl-page pl-page-workflows" },
        design.state ? h2(WorkflowWorkspace, {
          scope: "global",
          graphs,
          agents,
          act,
          busy,
          setToast,
          setDialog,
          selectedId: selectedGraph,
          onSelect: setSelectedGraph,
          copyToWorkspace,
          ctx,
          surface: "main"
        }) : h2("div", { className: "pl-skel", "aria-label": tr("common.loadingWorkflow") }, [0, 1, 2].map((i) => h2("div", { key: i, className: "pl-skel-row" })))
      ) : tab === "agents" ? h2(
        "div",
        { className: "pl-page pl-page-agents" },
        h2(AgentPage, {
          scope: "global",
          agents,
          graphs,
          act,
          busy,
          sessionId: latestWorkspaceSessionId(),
          copyAgent: (a) => copyToWorkspace("agent.instantiate", { agentId: a.sourceId || a.id })
        })
      ) : tab === "skills" ? h2("div", { className: "pl-page pl-page-skills" }, h2(SkillsPage, { scope: "global" })) : h2(
        "div",
        { className: "pl-page pl-page-settings" },
        h2(
          "div",
          { className: "pl-global-grid" },
          h2(
            "div",
            { className: "pl-card pl-global-card" },
            h2("h3", null, tr("settings.instanceSection")),
            h2("div", { className: "pl-kv" }, h2("span", null, tr("settings.pluginVersion")), h2("strong", null, meta.pluginVersion || "—")),
            h2("div", { className: "pl-kv" }, h2("span", null, tr("settings.globalSchema")), h2("strong", null, `v${meta.schemaVersion || "—"}`)),
            h2("div", { className: "pl-kv" }, h2("span", null, tr("settings.instanceId")), h2("code", null, meta.instanceId || "—")),
            h2("div", { className: "pl-kv" }, h2("span", null, tr("settings.globalLibrary")), h2("code", { title: g.dbPath }, g.dbPath || "—"))
          ),
          h2(
            "div",
            { className: "pl-card pl-global-card" },
            h2("h3", null, tr("settings.globalSettingsTitle")),
            g.settings?.length ? g.settings.map((x2) => h2("div", { className: "pl-kv" }, h2("span", null, x2.key), h2("strong", null, x2.value))) : h2("div", { className: "pl-empty", style: { padding: "18px 0" } }, tr("empty.globalSettings"))
          ),
          h2(
            "div",
            { className: "pl-card pl-global-card" },
            h2("h3", null, tr("settings.workspacesTitle")),
            state.workspaces?.length ? state.workspaces.map((w) => h2(
              "div",
              { className: "pl-ws-row", key: w.id },
              h2("div", null, h2("strong", null, w.title || w.path), h2("div", { className: "pl-muted pl-mono", title: w.path }, w.path)),
              h2("span", { className: "pl-muted" }, tr("settings.sessionCount", { n: w.sessions }))
            )) : h2("div", { className: "pl-empty", style: { padding: "18px 0" } }, tr("empty.workspaces"))
          )
        ),
        h2("div", { className: "pl-global-note" }, tr("settings.workspaceHint"))
      ),
      h2(
        OverlaySlot,
        { id: overlayKeyRef.current },
        dialog ? h2(Prompt, { ...dialog, busy, onClose: () => setDialog(null) }) : null,
        copyResult ? (() => {
          const r = copyResult.result;
          const agents2 = r.agents || [];
          const skills = r.skills || [];
          const skipped = r.skipped || [];
          const warnings = r.warnings || [];
          const line = (label, names) => h2(
            "div",
            { className: "pl-kv" },
            h2("span", null, label),
            h2("strong", null, names)
          );
          return h2(
            Modal,
            { onClose: () => setCopyResult(null), label: copyResult.type === "agent.instantiate" ? tr("instantiate.titleAgent") : tr("instantiate.titleWorkflow") },
            h2("h2", null, copyResult.type === "agent.instantiate" ? tr("instantiate.titleAgent") : tr("instantiate.titleWorkflow")),
            r.graphName ? line(tr("instantiate.workflowCreated"), r.graphName) : null,
            agents2.map((a, i) => line(a.reused ? tr("instantiate.agentReused") : tr("instantiate.agentCreated"), a.name || a.agentId)),
            skills.length ? line(tr("instantiate.skills"), skills.join("、")) : null,
            skipped.length ? line(tr("instantiate.skipped"), skipped.join("、")) : null,
            warnings.length ? warnings.map((w, i) => h2(
              "div",
              { key: `w-${i}`, className: "pl-kv" },
              h2("span", null, tr("instantiate.warnings")),
              h2("strong", null, w)
            )) : null,
            h2(
              "div",
              { className: "pl-newtask-actions" },
              h2("button", { className: "pl-button", onClick: () => setCopyResult(null) }, tr("common.close")),
              h2("button", { className: "pl-button primary", onClick: () => {
                setCopyResult(null);
                try {
                  ctx?.uiWorkspace?.openSession?.(latestWorkspaceSessionId());
                } catch {
                }
              } }, tr("instantiate.open"))
            )
          );
        })() : null
      ),
      toast ? h2(Toast, { text: toast.text ?? toast, kind: toast.kind }) : null
    );
  }
  const WS_MENU_GROUPS = [
    { id: "prompt", key: "ws.nav.prompt" },
    { id: "preferences", key: "ws.nav.preferences" },
    { id: "appearance", key: "ws.nav.appearance" },
    { id: "overview", key: "ws.nav.overview" }
  ];
  function InlineColumnList({ columns, onApply }) {
    const [order, setOrder] = useState(columns);
    const [dragId, setDragId] = useState(null);
    const [overId, setOverId] = useState(null);
    const [error, setError] = useState(false);
    const orderKey = columns.join(",");
    useEffect(() => {
      setOrder(columns);
    }, [orderKey]);
    const commit = async (next) => {
      setOrder(next);
      const ok = await onApply(next);
      setError(!ok);
    };
    const toggle = (id) => {
      const has = order.includes(id);
      if (has && TASK_COLUMNS_REQUIRED.includes(id)) return;
      commit(has ? order.filter((x2) => x2 !== id) : [...order, id]);
    };
    const moved = (from, to) => {
      if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return null;
      const next = order.slice();
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    };
    const drop = (id) => {
      if (dragId === null) return;
      const from = order.indexOf(dragId), to = order.indexOf(id);
      setDragId(null);
      setOverId(null);
      const next = moved(from, to);
      if (next) commit(next);
    };
    const step = (id, delta) => {
      const from = order.indexOf(id);
      const next = moved(from, from + delta);
      if (next) commit(next);
    };
    const rows = [...order, ...TASK_COLUMNS.filter((id) => !order.includes(id))];
    return h2(
      "div",
      { className: "pl-ws-colwrap" },
      h2(
        "div",
        { className: "pl-ws-collist", role: "list", "aria-label": tr("ws.columnsTitle") },
        rows.map((id) => {
          const shown = order.includes(id);
          const required = TASK_COLUMNS_REQUIRED.includes(id);
          const label = tr(TASK_COLUMN_LABELS[id]);
          return h2(
            "div",
            {
              key: id,
              role: "listitem",
              className: "pl-ws-colitem" + (overId === id ? " over" : "") + (dragId === id ? " dragging" : ""),
              draggable: shown,
              onDragStart: (e) => {
                if (!shown) return;
                setDragId(id);
                try {
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", id);
                } catch {
                }
              },
              onDragOver: (e) => {
                if (!shown || dragId === null) return;
                e.preventDefault();
                if (overId !== id) setOverId(id);
              },
              onDragLeave: () => setOverId((v) => v === id ? null : v),
              onDrop: (e) => {
                if (!shown) return;
                e.preventDefault();
                drop(id);
              },
              onDragEnd: () => {
                setDragId(null);
                setOverId(null);
              }
            },
            h2("input", { type: "checkbox", id: "pl-ws-col-" + id, checked: shown, disabled: required, onChange: () => toggle(id) }),
            h2("label", { htmlFor: "pl-ws-col-" + id, title: required ? tr("tasks.colRequired") : "" }, label),
            required ? h2("span", { className: "req" }, tr("ws.colRequiredTag")) : null,
            h2("button", {
              className: "pl-colpop-grip",
              type: "button",
              "aria-label": tr("tasks.colGripAria", { name: label }),
              title: tr("tasks.colDragHint"),
              tabIndex: shown ? 0 : -1,
              onKeyDown: (e) => {
                if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                  e.preventDefault();
                  step(id, e.key === "ArrowUp" ? -1 : 1);
                }
              }
            }, "⠿")
          );
        })
      ),
      error ? h2("div", { className: "pl-colpop-err" }, tr("tasks.colSaveFailed")) : null
    );
  }
  function WorkspaceSettingsPage({ state, act, busy, setToast, ctx }) {
    const [activeGroup, setActiveGroup] = useState("prompt");
    const maxChars = 131072;
    const saved = String(state?.workspaceSettings?.projectPrompt || "");
    const info = state?.workspaceInfo || {};
    const [draft, setDraft] = useState(saved);
    useEffect(() => {
      setDraft(saved);
    }, [saved]);
    const chars = [...draft].length;
    const dirty = draft !== saved;
    const saveDisabled = busy || !dirty || chars > maxChars;
    const savePrompt = async () => {
      const r = await act("workspace.prompt.save", { prompt: draft }, tr("ws.toastSaved"));
      return r.ok;
    };
    const agents = (state?.agents || []).filter((a) => a.kind === "agent" && !/^(clone|shared):/.test(String(a.id || "")));
    const wsAgentLabel = (a) => {
      const display = String(a.displayName || a.name || "");
      const name = String(a.name || "");
      const dupes = agents.filter((x2) => String(x2.displayName || x2.name || "") === display);
      return dupes.length > 1 && display !== name ? `${display}（${name}）` : display;
    };
    const published = (state?.graphs || []).filter((g) => g.versionStatus === "published");
    const nodeOptions = [];
    for (const g of published) for (const n of g.nodes || []) if (String(n.prompt || "").trim() !== "") nodeOptions.push({ id: n.id, label: `${g.name} · ${n.name}` });
    const [agentId, setAgentId] = useState("");
    const [nodeId, setNodeId] = useState("");
    const [preview, setPreview] = useState(null);
    const [previewError, setPreviewError] = useState("");
    const generate = async () => {
      if (!agentId) return;
      const r = await act("workspace.prompt.preview", { agentId, nodeId: nodeId || void 0 }, false);
      if (r.ok) {
        setPreview(String(r.data?.text ?? ""));
        setPreviewError("");
      } else {
        setPreview(null);
        setPreviewError(tr("ws.previewFailed") + (r.error ? `：${errText(r.error, r.code)}` : ""));
      }
    };
    const copyPreview = async () => {
      const text2 = String(preview ?? "");
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text2);
        else {
          const ta = document.createElement("textarea");
          ta.value = text2;
          ta.style.cssText = "position:fixed;left:-9999px";
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
        }
        setToast({ text: tr("ws.toastCopied") });
      } catch {
        setToast({ text: tr("ws.taskDirsCopyFailed"), kind: "error" });
      }
    };
    const wsServerColumns = (() => {
      const raw = Array.isArray(state?.taskColumns) ? state.taskColumns.filter((id) => TASK_COLUMNS.includes(id)) : [];
      return raw.length ? raw : TASK_COLUMNS;
    })();
    const wsApplyColumns = async (next) => {
      const r = await act("task.columns.set", { columns: next }, tr("ws.toastSaved"));
      return r.ok;
    };
    const wsAgents = (state?.agents || []).filter((a) => a.kind === "agent" && !/^(clone|shared):/.test(String(a.id || "")));
    const savedOwner = String(state?.workspaceSettings?.defaultL1Agent || "");
    const [ownerDraft, setOwnerDraft] = useState(savedOwner);
    useEffect(() => {
      setOwnerDraft(savedOwner);
    }, [savedOwner]);
    const ownerDirty = ownerDraft !== savedOwner;
    const saveOwner = async () => {
      const r = await act("workspace.defaultL1Agent.set", { agentId: ownerDraft }, tr("ws.toastSaved"));
      return r.ok;
    };
    const [dirsData, setDirsData] = useState(null);
    const [dirsFailed, setDirsFailed] = useState(false);
    useEffect(() => {
      let dead = false;
      (async () => {
        const r = await act("workspace.taskDirs.get", {}, false);
        if (dead) return;
        if (r.ok) {
          setDirsData({ root: String(r.data?.root || ""), tasks: Array.isArray(r.data?.tasks) ? r.data.tasks : [] });
          setDirsFailed(false);
        } else setDirsFailed(true);
      })();
      return () => {
        dead = true;
      };
    }, []);
    const wsDshAddress = (abs) => "dsh-resource://file/absolute/" + String(abs || "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
    const wsOpenDir = async (dir) => {
      try {
        const sidebar = ctx && typeof ctx.get === "function" ? ctx.get("sidebarRight") : null;
        if (sidebar && typeof sidebar.openResource === "function") {
          sidebar.openResource(wsDshAddress(dir));
          return;
        }
      } catch {
      }
      try {
        await navigator.clipboard.writeText(dir);
        setToast({ text: tr("ws.toastCopied") });
      } catch {
        setToast({ text: tr("ws.taskDirsCopyFailed"), kind: "error" });
      }
    };
    const wsTheme = usePluginTheme();
    const wsLang = useLang();
    const kv = (labelKey, valueNode) => h2("div", { className: "pl-kv" }, h2("span", null, tr(labelKey)), valueNode);
    const pathNode = (path) => h2("code", { title: path }, String(path || "—"));
    const cfg = state?.configFiles || null;
    const cfgTs = (value) => value ? h2("code", { title: String(value) }, new Date(value).toLocaleString()) : h2("span", null, tr("ws.configNever"));
    const [cfgConfirm, setCfgConfirm] = useState(false);
    const cfgExport = async () => {
      setCfgConfirm(false);
      await act("config.export", {}, tr("toast.configExported"));
    };
    const cfgImport = async () => {
      setCfgConfirm(false);
      await act("config.import", { overwrite: false }, tr("toast.configImported"));
    };
    const wsMenu = h2(
      "nav",
      { className: "pl-ws-menu", role: "tablist", "aria-label": tr("ws.sectionNavAria") },
      WS_MENU_GROUPS.map((g) => h2("button", {
        key: g.id,
        type: "button",
        role: "tab",
        className: activeGroup === g.id ? "on" : "",
        "aria-selected": activeGroup === g.id,
        onClick: () => setActiveGroup(g.id)
      }, tr(g.key)))
    );
    const promptStage = h2(
      "div",
      { className: "pl-ws-stage", role: "tabpanel", "aria-label": tr("ws.nav.prompt") },
      h2(
        "div",
        { className: "pl-card pl-ws-panel", id: "pl-ws-sec-prompt" },
        h2("h3", null, tr("ws.projectPromptTitle")),
        h2("p", { className: "pl-ws-desc" }, tr("ws.projectPromptDesc")),
        saved === "" ? h2("div", { className: "pl-ws-hint-banner" }, tr("ws.projectPromptEmptyHint")) : null,
        h2(
          "div",
          { className: "pl-field", style: { marginBottom: 0 } },
          h2(PromptField, { value: draft, onChange: setDraft, height: 260, ariaLabel: tr("ws.projectPromptTitle") })
        ),
        h2(
          "div",
          { className: "pl-ws-meta-row" },
          h2("span", { className: "pl-muted pl-mono" }, tr("ws.projectPromptChars", { used: chars, max: maxChars })),
          h2("button", { className: "pl-button primary", disabled: saveDisabled || busy, onClick: savePrompt }, tr("common.save"))
        )
      ),
      h2(
        "div",
        { className: "pl-card pl-ws-panel", id: "pl-ws-sec-preview" },
        h2("h3", null, tr("ws.previewTitle")),
        h2("p", { className: "pl-ws-desc" }, tr("ws.previewNote")),
        h2(
          "div",
          { className: "pl-ws-preview-bar" },
          h2(
            "div",
            { className: "pl-field" },
            h2("label", { htmlFor: "pl-ws-preview-agent" }, tr("ws.previewAgentLabel")),
            h2(
              "select",
              { id: "pl-ws-preview-agent", className: "pl-select", value: agentId, onChange: (e) => {
                setAgentId(e.target.value);
                setPreview(null);
                setPreviewError("");
              } },
              h2("option", { value: "" }, tr("ws.previewAgentPlaceholder")),
              agents.map((a) => h2("option", { key: a.id, value: a.id }, wsAgentLabel(a)))
            )
          ),
          h2(
            "div",
            { className: "pl-field" },
            h2("label", { htmlFor: "pl-ws-preview-node" }, tr("ws.previewNodeLabel")),
            h2(
              "select",
              { id: "pl-ws-preview-node", className: "pl-select", value: nodeId, onChange: (e) => {
                setNodeId(e.target.value);
                setPreview(null);
                setPreviewError("");
              } },
              h2("option", { value: "" }, tr("ws.previewNodeNone")),
              nodeOptions.map((o) => h2("option", { key: o.id, value: o.id }, o.label))
            )
          ),
          h2("button", { className: "pl-button primary", style: { height: 30 }, disabled: busy || !agentId, onClick: generate }, tr("ws.previewGenerate"))
        ),
        previewError ? h2("p", { className: "pl-muted", role: "alert", style: { marginTop: 10 } }, previewError) : null,
        preview != null && !previewError ? h2(
          "div",
          { className: "pl-ws-pre-wrap" },
          h2(
            "div",
            { className: "pl-ws-pre-head" },
            h2("span", { className: "pl-mono" }, `${[...preview].length} chars`),
            h2("button", { className: "pl-mini", type: "button", onClick: copyPreview }, tr("ws.previewCopy"))
          ),
          h2("div", { className: "pl-md pl-ws-preview-md", dangerouslySetInnerHTML: { __html: renderMarkdown(preview) } })
        ) : h2("div", { className: "pl-ws-pre-empty" }, tr("ws.previewEmpty"))
      )
    );
    const preferencesStage = h2(
      "div",
      { className: "pl-ws-stage", role: "tabpanel", "aria-label": tr("ws.nav.preferences") },
      h2(
        "div",
        { className: "pl-card pl-ws-panel", id: "pl-ws-sec-owner" },
        h2("h3", null, tr("ws.defaultOwnerTitle")),
        h2("p", { className: "pl-ws-desc" }, tr("ws.defaultOwnerHint")),
        h2(
          "div",
          { className: "pl-ws-owner-bar" },
          h2(
            "select",
            { id: "pl-ws-default-owner", className: "pl-select", "aria-label": tr("ws.defaultOwnerTitle"), value: ownerDraft, onChange: (e) => setOwnerDraft(e.target.value) },
            h2("option", { value: "" }, tr("ws.defaultOwnerUnset")),
            wsAgents.map((a) => h2("option", { key: a.id, value: a.id }, wsAgentLabel(a)))
          ),
          h2("button", { className: "pl-button primary", disabled: busy || !ownerDirty, onClick: saveOwner }, tr("common.save"))
        )
      ),
      h2(
        "div",
        { className: "pl-card pl-ws-panel", id: "pl-ws-sec-columns" },
        h2(
          "div",
          { className: "pl-ws-subhead" },
          h2("h3", { style: { margin: 0 } }, tr("ws.columnsTitle")),
          h2("span", { className: "pl-muted", style: { fontSize: "var(--pl-font-xs)", fontWeight: 400 } }, tr("tasks.colDragHint"))
        ),
        h2("p", { className: "pl-ws-desc" }, tr("ws.columnsDesc")),
        h2(InlineColumnList, { columns: wsServerColumns, onApply: wsApplyColumns })
      )
    );
    const appearanceStage = h2(
      "div",
      { className: "pl-ws-stage", role: "tabpanel", "aria-label": tr("ws.nav.appearance") },
      h2(
        "div",
        { className: "pl-card pl-ws-panel", id: "pl-ws-sec-appearance" },
        h2("h3", null, tr("ws.appearanceTitle")),
        h2("p", { className: "pl-ws-desc" }, tr("ws.appearanceDesc")),
        h2(
          "div",
          { className: "pl-ws-setting-row" },
          h2(
            "div",
            { className: "pl-ws-setting-meta" },
            h2("div", { className: "lbl" }, tr("ws.appearanceThemeLabel"))
          ),
          h2(
            "div",
            { className: "pl-ws-setting-ctl" },
            h2(
              "div",
              { className: "pl-seg", role: "group", "aria-label": tr("ws.appearanceThemeLabel") },
              PL_THEME_MODES.map((mode) => h2("button", {
                key: mode,
                type: "button",
                className: wsTheme.mode === mode ? "on" : "",
                "aria-pressed": wsTheme.mode === mode,
                onClick: () => setPluginTheme(mode)
              }, tr("theme." + mode)))
            )
          )
        ),
        h2(
          "div",
          { className: "pl-ws-setting-row" },
          h2(
            "div",
            { className: "pl-ws-setting-meta" },
            h2("div", { className: "lbl" }, tr("ws.appearanceLangLabel"))
          ),
          h2(
            "div",
            { className: "pl-ws-setting-ctl" },
            h2(
              "div",
              { className: "pl-seg", role: "group", "aria-label": tr("ws.appearanceLangLabel") },
              PL_LANGS.map((l3) => h2("button", {
                key: l3,
                type: "button",
                className: wsLang === l3 ? "on" : "",
                "aria-pressed": wsLang === l3,
                onClick: () => setLang(l3)
              }, l3 === "zh" ? LANG_BUTTON_PARTS[0] || "中文" : LANG_BUTTON_PARTS[1] || "EN"))
            )
          )
        )
      )
    );
    const overviewStage = h2(
      "div",
      { className: "pl-ws-stage", role: "tabpanel", "aria-label": tr("ws.nav.overview") },
      h2(
        "div",
        { className: "pl-ws-stats", id: "pl-ws-sec-stats" },
        h2("div", { className: "pl-ws-stat" }, h2("span", { className: "v" }, String(info.taskCount ?? "—")), h2("span", { className: "k" }, tr("ws.statTasks"))),
        h2("div", { className: "pl-ws-stat" }, h2("span", { className: "v" }, String(info.graphCount ?? "—")), h2("span", { className: "k" }, tr("ws.statWorkflows"))),
        h2("div", { className: "pl-ws-stat" }, h2("span", { className: "v" }, String(info.agentCount ?? "—")), h2("span", { className: "k" }, tr("ws.statAgents"))),
        h2("div", { className: "pl-ws-stat" }, h2("span", { className: "v" }, String(info.humanCount ?? "—")), h2("span", { className: "k" }, tr("ws.statHumans")))
      ),
      h2(
        "div",
        { className: "pl-card pl-ws-panel", id: "pl-ws-sec-info" },
        h2("h3", null, tr("ws.envPathsTitle")),
        h2("p", { className: "pl-ws-desc" }, tr("ws.infoDesc")),
        kv("ws.infoWorkspacePath", pathNode(info.workspacePath)),
        kv("ws.infoDbPath", pathNode(info.dbPath)),
        kv("ws.taskDirsRootLabel", pathNode(dirsData?.root || "")),
        kv("ws.infoSchemaVersion", h2("strong", null, info.schemaVersion == null ? "—" : `v${info.schemaVersion}`))
      ),
      h2(
        "div",
        { className: "pl-card pl-ws-panel", id: "pl-ws-sec-dirs" },
        h2("h3", null, tr("ws.taskDirsTitle")),
        h2("p", { className: "pl-ws-desc" }, tr("ws.taskDirsDesc")),
        dirsFailed ? h2("p", { className: "pl-muted", role: "alert" }, tr("ws.taskDirsLoadFailed")) : h2(
          React.Fragment,
          null,
          h2("p", { className: "pl-muted", style: { margin: "0 0 6px", fontSize: "var(--pl-font-xs)" } }, tr("ws.taskDirsNaming")),
          !dirsData || (dirsData.tasks || []).length === 0 ? h2("p", { className: "pl-muted" }, tr("ws.taskDirsEmpty")) : h2(
            "div",
            { className: "pl-taskdirs-list" },
            dirsData.tasks.map((item, i) => h2(
              "div",
              { className: "pl-taskdirs-row", key: item.taskId || i },
              h2("span", { className: "pl-id" }, item.displayId || ""),
              h2("span", { className: "pl-taskdirs-title", title: item.title }, item.title || ""),
              h2("span", { className: "pl-taskdirs-status" }, taskStatusText(item.status)),
              item.exists ? h2("button", { type: "button", className: "pl-taskdirs-path", title: item.dir, "aria-label": tr("ws.taskDirsOpen"), onClick: () => wsOpenDir(item.dir) }, item.dir) : h2("span", { className: "pl-taskdirs-path pl-taskdirs-missing" }, tr("ws.taskDirsMissing"))
            ))
          )
        )
      )
    );
    const configCard = h2(
      "div",
      { className: "pl-card pl-ws-panel", id: "pl-ws-sec-config" },
      h2("h3", null, tr("ws.configTitle")),
      h2("p", { className: "pl-ws-desc" }, tr("ws.configDesc")),
      cfg == null ? h2("p", { className: "pl-muted", role: "alert" }, tr("ws.taskDirsLoadFailed")) : h2(
        React.Fragment,
        null,
        kv("ws.configDirLabel", pathNode(cfg.dir)),
        kv("ws.configAgentFiles", String(cfg.agentCount ?? 0)),
        kv("ws.configWorkflowFiles", String(cfg.workflowCount ?? 0)),
        kv("ws.configLastExport", cfgTs(cfg.lastExportAt)),
        kv("ws.configLastImport", cfgTs(cfg.lastImportAt)),
        cfg.lastError ? h2("p", { className: "pl-muted", role: "alert", style: { margin: "6px 0 0" } }, `${tr("ws.configExportError")}：${cfg.lastError.message || ""}`) : null,
        h2(
          "div",
          { className: "pl-ws-owner-bar", style: { marginTop: 10 } },
          h2("button", { className: "pl-button", disabled: busy, onClick: cfgExport }, tr("ws.configExportBtn")),
          cfgConfirm ? h2("button", { className: "pl-button danger", disabled: busy, onClick: cfgImport, title: tr("ws.configImportConfirm") }, tr("ws.configImportConfirmBtn")) : h2("button", { className: "pl-button", disabled: busy, onClick: () => setCfgConfirm(true) }, tr("ws.configImportBtn"))
        )
      )
    );
    return h2(
      "div",
      { className: "pl-ws-shell" },
      wsMenu,
      activeGroup === "prompt" ? promptStage : activeGroup === "preferences" ? preferencesStage : activeGroup === "appearance" ? appearanceStage : h2("div", { className: "pl-ws-stage", role: "tabpanel", "aria-label": tr("ws.nav.overview") }, overviewStage, configCard)
    );
  }
  const TAB_ID = "piline.workspace";
  const TAB_KIND = "pilineWorkspace";
  function WorkspaceSidebar(props) {
    return h2(WorkspacePanel, { sessionId: props && props.sessionId, compact: true, ctx: props && props.ctx });
  }
  class CrashBoundary extends React.Component {
    constructor(...a) {
      super(...a);
      this.state = {};
    }
    static getDerivedStateFromError(error) {
      return { error };
    }
    componentDidCatch(error, info) {
      window.__plCrash = String(error && error.stack || error) + " :: " + String(info && info.componentStack || "").slice(0, 500);
    }
    render() {
      return this.state.error ? h2("pre", { style: { whiteSpace: "pre-wrap", fontSize: "var(--pl-font-xs)", color: "var(--dsw-alias-state-error-primary)" } }, String(this.state.error)) : this.props.children;
    }
  }
  function TabTitle() {
    return h2("span", { className: "pl-rt-title" }, h2(Icon, { size: 16 }), "PiLine");
  }
  return {
    /* `theme` stays declared for compatibility, but the plugin no longer
       reads or writes it: PiLine paints its own palette (see themeStore). */
    inject: ["slots", "sidebarRight", "sidebarRightTabs", "theme", "uiWorkspace", "layout"],
    apply(ctx) {
      ctx.effect(() => {
        const style = document.createElement("style");
        style.setAttribute("data-piline", "plugin");
        style.textContent = [CSS, CSS2, CSS3, CSS4, CSS5].join("\n");
        document.head.appendChild(style);
        return () => {
          style.remove();
        };
      }, "piline: client styles");
      ctx.effect(() => {
        themeStore.mode = readThemeMode();
        themeStore.resolved = resolveThemeMode(themeStore.mode);
        paintPluginRoots();
        notifyTheme();
        let mql = null;
        const onSystemTheme = () => {
          if (themeStore.mode !== "auto") return;
          const next = resolveThemeMode("auto");
          if (next === themeStore.resolved) return;
          themeStore.resolved = next;
          paintPluginRoots();
          notifyTheme();
        };
        try {
          if (typeof matchMedia === "function") {
            mql = matchMedia("(prefers-color-scheme: dark)");
            if (mql && typeof mql.addEventListener === "function") mql.addEventListener("change", onSystemTheme);
          }
        } catch {
          mql = null;
        }
        try {
          window.__pilineTheme = themeStore;
        } catch {
        }
        return () => {
          try {
            if (mql && typeof mql.removeEventListener === "function") mql.removeEventListener("change", onSystemTheme);
          } catch {
          }
        };
      }, "piline: plugin theme");
      ctx.effect(() => {
        ensureStream();
        try {
          window.__pilineSse = sseState;
        } catch {
        }
        const watchdog = setInterval(watchdogStream, SSE_WATCHDOG_TICK_MS);
        return () => {
          clearInterval(watchdog);
          try {
            stream?.close();
          } catch {
          }
          stream = null;
          sseState.phase = "closed";
        };
      }, "piline: sse push");
      ctx.effect(() => {
        const onVisible = () => {
          if (document.visibilityState === "visible") refreshLoadedScopes();
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => document.removeEventListener("visibilitychange", onVisible);
      }, "piline: visibility refresh");
      ctx.effect(() => {
        const ac = ctx.get?.("actionCards") || ctx.actionCards || null;
        try {
          window.__pilineActionCards = Boolean(ac && typeof ac.register === "function");
        } catch {
        }
        if (!ac || typeof ac.register !== "function") return;
        try {
          return ac.register({
            action: "piline_gate",
            Body: GateCardBody
          });
        } catch {
          return;
        }
      }, "piline: action card body");
      try {
        ctx.slots.inject("conversation.composer.dock", () => ctx.slots.register(
          { name: "conversation.composer.dock", id: "piline-gate-guide", order: 5 },
          (props) => h2(GateGuide, { sessionId: props && props.sessionId, ctx })
        ));
      } catch (error) {
        try {
          window.__pilineGuideError = String(error?.message || error);
        } catch {
        }
      }
      ctx.effect(() => ctx.sidebarRightTabs.register({
        id: TAB_ID,
        kind: TAB_KIND,
        priority: "builtin",
        keepMounted: true,
        title: () => "PiLine",
        icon: () => h2(Icon, { size: 16 }),
        guide: [{ id: "workspace", order: 15, title: () => tr("nav.workspaceGuide"), description: () => tr("nav.workspaceGuideDesc"), icon: (props) => h2(Icon, { size: 28, ...props || {} }) }]
      }), "piline: workspace tab type");
      ctx.slots.inject("main", () => ctx.slots.register({ name: "main", key: "piline" }, guarded("nav.slotGlobal", (props) => h2(GlobalPanel, { ctx }))));
      ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({ name: "sidebar.panellist", id: "piline", order: 20, label: () => "PiLine" }, (props) => h2(Icon, props)));
      ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register({ name: "sidebar.right.pane.tab", key: TAB_ID }, guarded("nav.slotWorkspace", (props) => h2(WorkspaceSidebar, { sessionId: props && props.sessionId, ctx }))));
      ctx.slots.inject("sidebar.right.pane.tab.title", () => ctx.slots.register({ name: "sidebar.right.pane.tab.title", key: TAB_ID }, TabTitle));
      try {
        ctx.slots.inject("shell.overlay", () => ctx.slots.register({ name: "shell.overlay", id: "piline.overlay" }, () => h2(OverlayMount, null)));
        overlayLive = true;
      } catch {
        overlayLive = false;
      }
    }
  };
  function Icon({ size, className }) {
    const s = size || 16;
    return h2(
      "svg",
      {
        className: className ? `pl-nav-icon ${className}` : "pl-nav-icon",
        width: s,
        height: s,
        /* 视窗按字形实际范围收：整箱留给 32×32 时，16px 下描边只剩 4px 宽，肉眼近似「没有图标」。 */
        viewBox: "8 6 19 22",
        fill: "none",
        style: { width: s, height: s, flex: "none", display: "block" },
        "aria-hidden": true
      },
      h2("path", { d: "M10 26V8h7.4a5.2 5.2 0 0 1 0 10.4H10", stroke: "currentColor", strokeWidth: 3.4, strokeLinecap: "round", strokeLinejoin: "round" }),
      h2("circle", { cx: 22.4, cy: 24.4, r: 2.6, fill: "currentColor" })
    );
  }
}
/*! Bundled license information:

dompurify/dist/purify.es.mjs:
  (*! @license DOMPurify 3.5.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.5.1/LICENSE *)
  (*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE *)
*/

    return pilineClientFactory(require);
  },
});
