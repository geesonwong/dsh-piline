import { ownedSkillsConflictErrors, parseOwnedSkills, validateOwnedSkillRefs, validateOwnedSkills } from "./owned-skills.js";
const NODE_ITEM_MAX = 120;
const parseNodeList = (raw) => {
  if (Array.isArray(raw)) return raw;
  try {
    const v = JSON.parse(String(raw ?? "[]"));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
function dedupeStrings(items, limit) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of items) {
    const v = String(item ?? "").trim().slice(0, NODE_ITEM_MAX);
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
    if (out.length >= limit) break;
  }
  return out;
}
const sanitizeNodeList = (input) => dedupeStrings(parseNodeList(input), 50);
const nodeListJson = (input) => JSON.stringify(sanitizeNodeList(input));
const nodeSkills = (node) => sanitizeNodeList(node?.skills_json ?? node?.skillsJson ?? node?.skills);
const nodeModels = (node) => sanitizeNodeList(node?.models_json ?? node?.modelsJson ?? node?.models);
const mergeSkills = (a, b) => dedupeStrings([...Array.isArray(a) ? a : [], ...Array.isArray(b) ? b : []], 200);
function projectNode(row, withRole) {
  const { skillsJson, modelsJson, ownedSkillsJson, skills_json, models_json, owned_skills_json, ...rest } = row || {};
  return {
    ...rest,
    ...withRole ? { role: row?.nodeRole } : {},
    skills: sanitizeNodeList(skillsJson ?? skills_json),
    models: sanitizeNodeList(modelsJson ?? models_json),
    ownedSkills: parseOwnedSkills(ownedSkillsJson ?? owned_skills_json)
  };
}
const nodeExportView = (row) => projectNode(row, false);
const nodeView = (row) => projectNode(row, true);
function isProviderModel(value) {
  const text = String(value ?? "").trim();
  if (!text || text.length > NODE_ITEM_MAX || /\s/.test(text)) return false;
  const parts = text.split("/");
  return parts.length === 2 && parts.every((p) => p.length > 0);
}
function graphConfigWarnings(input = {}) {
  const warnings = [];
  for (const node of Array.isArray(input.nodes) ? input.nodes : []) {
    const label = node?.key || node?.name || "?";
    for (const m of nodeModels(node)) {
      if (!isProviderModel(m)) warnings.push(`节点 ${label} 的模型 ${m} 不是 provider/model 形态（仅警告，不阻塞发布）。`);
    }
    if (parseNodeList(node?.skills_json ?? node?.skillsJson).some((i) => !String(i ?? "").trim())) {
      warnings.push(`节点 ${label} 的 Skills 含空项，运行时会忽略。`);
    }
  }
  return warnings;
}
function bfsReach(adj, root) {
  const seen = /* @__PURE__ */ new Set([root]);
  const q = [root];
  while (q.length) {
    for (const next of adj.get(q.shift()) || []) {
      if (!seen.has(next)) {
        seen.add(next);
        q.push(next);
      }
    }
  }
  return seen;
}
function validateGraphDefinition(input = {}) {
  const errors = [];
  const nodes = Array.isArray(input.nodes) ? input.nodes : [];
  const edges = Array.isArray(input.edges) ? input.edges : [];
  const starts = nodes.filter((n) => n.nodeRole === "start");
  const ends = nodes.filter((n) => n.nodeRole === "end");
  if (starts.length !== 1) errors.push(`Workflow needs exactly one Start (found ${starts.length}).`);
  if (ends.length !== 1) errors.push(`Workflow needs exactly one End (found ${ends.length}).`);
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const flowOut = new Map(nodes.map((n) => [n.key, []]));
  const reachOut = new Map(nodes.map((n) => [n.key, []]));
  const reachIn = new Map(nodes.map((n) => [n.key, []]));
  const seen = /* @__PURE__ */ new Set();
  for (const e of edges) {
    const kind = e.kind || "flow";
    if (!byKey.has(e.fromKey) || !byKey.has(e.toKey)) {
      errors.push(`Edge ${e.fromKey} → ${e.toKey} points at a missing node.`);
      continue;
    }
    if (e.fromKey === e.toKey) errors.push(`Edge ${e.fromKey} → ${e.toKey} is a self-loop.`);
    const sig = `${e.fromKey}>${e.toKey}>${kind}`;
    if (seen.has(sig)) errors.push(`Duplicate ${kind} edge ${e.fromKey} → ${e.toKey}.`);
    seen.add(sig);
    reachOut.get(e.fromKey).push(e.toKey);
    reachIn.get(e.toKey).push(e.fromKey);
    if (kind === "flow") flowOut.get(e.fromKey).push(e.toKey);
  }
  const start = starts[0];
  const end = ends[0];
  if (start && edges.some((e) => e.toKey === start.key)) errors.push("Start must not have incoming edges.");
  if (end && edges.some((e) => e.fromKey === end.key)) errors.push("End must not have outgoing edges.");
  if (start) {
    const fromStart = bfsReach(reachOut, start.key);
    for (const n of nodes) if (!fromStart.has(n.key)) errors.push(`Node ${n.key} is not reachable from Start.`);
  }
  if (end) {
    const toEnd = bfsReach(reachIn, end.key);
    for (const n of nodes) if (!toEnd.has(n.key)) errors.push(`Node ${n.key} cannot reach End.`);
  }
  const indeg = new Map(nodes.map((n) => [n.key, 0]));
  for (const n of nodes) for (const to of flowOut.get(n.key) || []) indeg.set(to, (indeg.get(to) || 0) + 1);
  const q = nodes.filter((n) => indeg.get(n.key) === 0).map((n) => n.key);
  let visited = 0;
  while (q.length) {
    visited++;
    for (const to of flowOut.get(q.shift()) || []) {
      const next = indeg.get(to) - 1;
      indeg.set(to, next);
      if (next === 0) q.push(to);
    }
  }
  if (nodes.length && visited !== nodes.length) errors.push("Flow edges must not form a cycle.");
  for (const n of nodes) {
    if (n.nodeRole !== "normal") continue;
    if (!["agent", "human", "collab"].includes(n.kind)) {
      errors.push(`Node ${n.key} must be an agent, human or collab node.`);
      continue;
    }
    const ak = n.assigneeKind || null;
    if (n.kind === "human") {
      if (ak !== "human" || !n.agentId) errors.push(`Human node ${n.key} needs a human assignee.`);
      else if (n.agentKind && n.agentKind !== "human") errors.push(`Node ${n.key} needs a matching human assignee.`);
    } else {
      if (ak !== "l1_owner") {
        if (ak !== "agent" || !n.agentId) errors.push(`Node ${n.key} needs an Agent assignee.`);
        else if (n.agentKind && n.agentKind !== "agent") errors.push(`Node ${n.key} needs a matching agent assignee.`);
      }
      if (!String(n.prompt || "").trim()) errors.push(`Agent node ${n.key} needs a prompt.`);
    }
  }
  if (input.defaultL1Kind !== "agent") errors.push("Default L1 must be an Agent.");
  for (const e of edges) {
    if ((e.kind || "flow") !== "rework") continue;
    if (byKey.get(e.toKey)?.nodeRole !== "normal") errors.push(`Rework edge ${e.fromKey} → ${e.toKey} must target a normal node.`);
    if (!String(e.guardJson || "").trim()) errors.push(`Rework edge ${e.fromKey} → ${e.toKey} needs a trigger condition.`);
    if (!(Number(e.maxIterations) >= 1)) errors.push(`Rework edge ${e.fromKey} → ${e.toKey} needs max iterations ≥ 1.`);
  }
  const reservedNames = Array.isArray(input.reservedSkillNames) ? input.reservedSkillNames : [];
  const owners = nodes.map((n) => ({ label: `节点 ${n.key}`, raw: n.ownedSkillsJson ?? n.ownedSkills }));
  const seenAgents = /* @__PURE__ */ new Set();
  for (const n of nodes) {
    if (!n.agentId || seenAgents.has(n.agentId)) continue;
    seenAgents.add(n.agentId);
    owners.push({ label: `Agent ${n.agentName || n.agentId}`, raw: n.agentOwnedSkillsJson });
  }
  if (input.defaultL1OwnedSkillsJson !== void 0) {
    owners.push({ label: `默认 L1 Agent ${input.defaultL1Name || input.defaultL1AgentId || ""}`.trim(), raw: input.defaultL1OwnedSkillsJson });
  }
  const validateOwner = input.ownedSkillsRefs ? validateOwnedSkillRefs : validateOwnedSkills;
  const present = [];
  for (const o of owners) {
    if (o.raw === void 0 || o.raw === null) continue;
    const res = validateOwner(o.raw, { reservedNames, label: o.label });
    errors.push(...res.errors);
    if (res.skills.length) present.push({ label: o.label, skills: res.skills });
  }
  errors.push(...ownedSkillsConflictErrors(present));
  return errors;
}
export {
  graphConfigWarnings,
  isProviderModel,
  mergeSkills,
  nodeExportView,
  nodeListJson,
  nodeModels,
  nodeSkills,
  nodeView,
  parseNodeList,
  sanitizeNodeList,
  validateGraphDefinition
};
