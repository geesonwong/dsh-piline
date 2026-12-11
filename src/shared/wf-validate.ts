// Pure workflow validation & node list helpers shared by Host and Web Client.
// Zero DB / Node dependencies.

import {
  ownedSkillsConflictErrors,
  parseOwnedSkills,
  validateOwnedSkillRefs,
  validateOwnedSkills,
} from './owned-skills.js';

const NODE_LIST_MAX = 50;
const NODE_ITEM_MAX = 120;
const RUNTIME_SKILL_MAX = 200;

export const parseNodeList = (raw: any): any[] => {
  if (Array.isArray(raw)) return raw;
  try {
    const v = JSON.parse(String(raw ?? '[]'));
    return Array.isArray(v) ? v : [];
  } catch { return []; }
};

export function sanitizeNodeList(input: any): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of parseNodeList(input)) {
    const v = String(item ?? '').trim().slice(0, NODE_ITEM_MAX);
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
    if (out.length >= NODE_LIST_MAX) break;
  }
  return out;
}

export const nodeListJson = (input: any): string => JSON.stringify(sanitizeNodeList(input));
export const nodeSkills = (node: any): string[] => sanitizeNodeList(node?.skills_json ?? node?.skillsJson ?? node?.skills);
export const nodeModels = (node: any): string[] => sanitizeNodeList(node?.models_json ?? node?.modelsJson ?? node?.models);

export function mergeSkills(agentSkills: any, nodeSkillList: any): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of [...(Array.isArray(agentSkills) ? agentSkills : []), ...(Array.isArray(nodeSkillList) ? nodeSkillList : [])]) {
    const v = String(item ?? '').trim().slice(0, NODE_ITEM_MAX);
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
    if (out.length >= RUNTIME_SKILL_MAX) break;
  }
  return out;
}

export function nodeExportView(row: any) {
  const { skillsJson, modelsJson, ownedSkillsJson, skills_json, models_json, owned_skills_json, ...rest } = row || {};
  return {
    ...rest,
    skills: sanitizeNodeList(skillsJson ?? skills_json),
    models: sanitizeNodeList(modelsJson ?? models_json),
    ownedSkills: parseOwnedSkills(ownedSkillsJson ?? owned_skills_json),
  };
}

export function nodeView(row: any) {
  const { skillsJson, modelsJson, ownedSkillsJson, skills_json, models_json, owned_skills_json, ...rest } = row || {};
  return {
    ...rest,
    role: row?.nodeRole,
    skills: sanitizeNodeList(skillsJson ?? skills_json),
    models: sanitizeNodeList(modelsJson ?? models_json),
    ownedSkills: parseOwnedSkills(ownedSkillsJson ?? owned_skills_json),
  };
}

export const isProviderModel = (value: any): boolean => {
  const text = String(value ?? '').trim();
  if (!text || text.length > NODE_ITEM_MAX || /\s/.test(text)) return false;
  const parts = text.split('/');
  return parts.length === 2 && parts.every(part => part.length > 0);
};

export function graphConfigWarnings(input: any = {}): string[] {
  const warnings: string[] = [];
  for (const node of Array.isArray(input.nodes) ? input.nodes : []) {
    const label = node?.key || node?.name || '?';
    for (const model of nodeModels(node)) {
      if (!isProviderModel(model)) warnings.push(`节点 ${label} 的模型 ${model} 不是 provider/model 形态（仅警告，不阻塞发布）。`);
    }
    const rawSkills = parseNodeList(node?.skills_json ?? node?.skillsJson);
    if (rawSkills.some(item => !String(item ?? '').trim())) warnings.push(`节点 ${label} 的 Skills 含空项，运行时会忽略。`);
  }
  return warnings;
}

export function validateGraphDefinition(input: any = {}): string[] {
  const errors: string[] = [];
  const nodes = Array.isArray(input.nodes) ? input.nodes : [];
  const edges = Array.isArray(input.edges) ? input.edges : [];
  const starts = nodes.filter(n => n.nodeRole === 'start');
  const ends = nodes.filter(n => n.nodeRole === 'end');
  if (starts.length !== 1) errors.push(`Workflow needs exactly one Start (found ${starts.length}).`);
  if (ends.length !== 1) errors.push(`Workflow needs exactly one End (found ${ends.length}).`);

  const byKey = new Map<string, any>(nodes.map(n => [n.key, n]));
  const flowOut = new Map<string, string[]>(nodes.map(n => [n.key, []]));
  const flowIn = new Map<string, string[]>(nodes.map(n => [n.key, []]));
  const seen = new Set<string>();
  for (const e of edges) {
    const kind = e.kind || 'flow';
    if (!byKey.has(e.fromKey) || !byKey.has(e.toKey)) {
      errors.push(`Edge ${e.fromKey} → ${e.toKey} points at a missing node.`);
      continue;
    }
    if (e.fromKey === e.toKey) errors.push(`Edge ${e.fromKey} → ${e.toKey} is a self-loop.`);
    const sig = `${e.fromKey}>${e.toKey}>${kind}`;
    if (seen.has(sig)) errors.push(`Duplicate ${kind} edge ${e.fromKey} → ${e.toKey}.`);
    seen.add(sig);
    if (kind === 'flow') {
      flowOut.get(e.fromKey)!.push(e.toKey);
      flowIn.get(e.toKey)!.push(e.fromKey);
    }
  }
  const start = starts[0], end = ends[0];
  if (start && edges.some(e => e.toKey === start.key)) errors.push('Start must not have incoming edges.');
  if (end && edges.some(e => e.fromKey === end.key)) errors.push('End must not have outgoing edges.');

  const visit = (map: Map<string, string[]>, root: string) => {
    const seenKeys = new Set<string>([root]);
    const queue = [root];
    while (queue.length) {
      for (const next of map.get(queue.shift()!) || []) {
        if (!seenKeys.has(next)) { seenKeys.add(next); queue.push(next); }
      }
    }
    return seenKeys;
  };
  const reachOut = new Map<string, string[]>(nodes.map(n => [n.key, [...(flowOut.get(n.key) || [])]]));
  const reachIn = new Map<string, string[]>(nodes.map(n => [n.key, [...(flowIn.get(n.key) || [])]]));
  for (const e of edges) {
    if ((e.kind || 'flow') === 'rework' && byKey.has(e.fromKey) && byKey.has(e.toKey)) {
      reachOut.get(e.fromKey)!.push(e.toKey);
      reachIn.get(e.toKey)!.push(e.fromKey);
    }
  }
  if (start) {
    const fromStart = visit(reachOut, start.key);
    for (const n of nodes) if (!fromStart.has(n.key)) errors.push(`Node ${n.key} is not reachable from Start.`);
  }
  if (end) {
    const toEnd = visit(reachIn, end.key);
    for (const n of nodes) if (!toEnd.has(n.key)) errors.push(`Node ${n.key} cannot reach End.`);
  }

  const indeg = new Map<string, number>(nodes.map(n => [n.key, 0]));
  for (const n of nodes) for (const to of flowOut.get(n.key) || []) indeg.set(to, (indeg.get(to) || 0) + 1);
  const queue = nodes.filter(n => indeg.get(n.key) === 0).map(n => n.key);
  let visited = 0;
  while (queue.length) {
    const key = queue.shift()!;
    visited++;
    for (const to of flowOut.get(key) || []) {
      indeg.set(to, indeg.get(to)! - 1);
      if (indeg.get(to) === 0) queue.push(to);
    }
  }
  if (nodes.length && visited !== nodes.length) errors.push('Flow edges must not form a cycle.');

  for (const n of nodes) {
    if (n.nodeRole !== 'normal') continue;
    const kind = n.kind;
    if (kind !== 'agent' && kind !== 'human' && kind !== 'collab') {
      errors.push(`Node ${n.key} must be an agent, human or collab node.`);
      continue;
    }
    const assigneeKind = n.assigneeKind || null;
    if (kind === 'agent' || kind === 'collab') {
      if (assigneeKind !== 'l1_owner') {
        if (assigneeKind !== 'agent' || !n.agentId) errors.push(`Node ${n.key} needs an Agent assignee.`);
        else if (n.agentKind && n.agentKind !== 'agent') errors.push(`Node ${n.key} needs a matching agent assignee.`);
      }
      if (!String(n.prompt || '').trim()) errors.push(`Agent node ${n.key} needs a prompt.`);
    } else {
      if (assigneeKind !== 'human' || !n.agentId) errors.push(`Human node ${n.key} needs a human assignee.`);
      else if (n.agentKind && n.agentKind !== 'human') errors.push(`Node ${n.key} needs a matching human assignee.`);
    }
  }
  if (input.defaultL1Kind !== 'agent') errors.push('Default L1 must be an Agent.');

  for (const e of edges) {
    if ((e.kind || 'flow') !== 'rework') continue;
    const target = byKey.get(e.toKey);
    if (!target || target.nodeRole !== 'normal') errors.push(`Rework edge ${e.fromKey} → ${e.toKey} must target a normal node.`);
    if (!String(e.guardJson || '').trim()) errors.push(`Rework edge ${e.fromKey} → ${e.toKey} needs a trigger condition.`);
    if (!(Number(e.maxIterations) >= 1)) errors.push(`Rework edge ${e.fromKey} → ${e.toKey} needs max iterations ≥ 1.`);
  }

  const reservedNames = Array.isArray(input.reservedSkillNames) ? input.reservedSkillNames : [];
  const owners: Array<{ label: string; raw: any }> = nodes.map(n => ({
    label: `节点 ${n.key}`,
    raw: n.ownedSkillsJson ?? n.ownedSkills,
  }));
  const seenAgents = new Set<string>();
  for (const n of nodes) {
    if (!n.agentId || seenAgents.has(n.agentId)) continue;
    seenAgents.add(n.agentId);
    owners.push({ label: `Agent ${n.agentName || n.agentId}`, raw: n.agentOwnedSkillsJson });
  }
  if (input.defaultL1OwnedSkillsJson !== undefined) {
    owners.push({ label: `默认 L1 Agent ${input.defaultL1Name || input.defaultL1AgentId || ''}`.trim(), raw: input.defaultL1OwnedSkillsJson });
  }
  const present: Array<{ label: string; skills: any[] }> = [];
  const validateOwner = input.ownedSkillsRefs ? validateOwnedSkillRefs : validateOwnedSkills;
  for (const owner of owners) {
    if (owner.raw === undefined || owner.raw === null) continue;
    const res = validateOwner(owner.raw, { reservedNames, label: owner.label });
    errors.push(...res.errors);
    if (res.skills.length) present.push({ label: owner.label, skills: res.skills });
  }
  errors.push(...ownedSkillsConflictErrors(present));
  return errors;
}
