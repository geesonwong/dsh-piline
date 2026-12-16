// Pure workflow validation & node list helpers shared by Host and Web Client.
import { ownedSkillsConflictErrors, parseOwnedSkills, validateOwnedSkillRefs,
  validateOwnedSkills, type OwnedSkill } from './owned-skills.js';

import type { Row } from './action-contracts.js';

const NODE_ITEM_MAX = 120;

export const parseNodeList = (raw: unknown): Row[] => {
  if (Array.isArray(raw)) return raw;
  try { const v = JSON.parse(String(raw ?? '[]')); return Array.isArray(v) ? v : []; } catch { return []; }
};

function dedupeStrings(items: Row[], limit: number): string[] {
  const seen = new Set<string>();
  for (const item of items) { const v = String(item ?? '').trim().slice(0, NODE_ITEM_MAX);
    if (v) seen.add(v); if (seen.size >= limit) break; }
  return [...seen];
}

export const sanitizeNodeList = (input: Row): string[] => dedupeStrings(parseNodeList(input), 50);

export const nodeListJson = (input: Row): string => JSON.stringify(sanitizeNodeList(input));

export const nodeSkills = (node: Row): string[] => sanitizeNodeList(node?.skills_json ?? node?.skillsJson ?? node?.skills);

export const mergeSkills = (a: Row, b: Row): string[] => dedupeStrings([...(Array.isArray(a) ? a : []),
  ...(Array.isArray(b) ? b : [])],
  200);

function projectNode(row: Row, withRole: boolean) {
  const { skillsJson, ownedSkillsJson, skills_json, owned_skills_json, ...rest } = row || {};
  return { ...rest, ...(withRole ? { role: row?.nodeRole } : {}),
    skills: sanitizeNodeList(skillsJson ?? skills_json),
    ownedSkills: parseOwnedSkills(ownedSkillsJson ?? owned_skills_json) };
}

export const nodeExportView = (row: Row) => projectNode(row, false);

export const nodeView = (row: Row) => projectNode(row, true);

export function isProviderModel(value: unknown): boolean {
  const text = String(value ?? '').trim(), parts = text.split('/');
  return Boolean(text) && text.length <= NODE_ITEM_MAX && !/\s/.test(text) && parts.length === 2 &&
    parts.every(p => p.length > 0);
}

export function splitProviderModel(value: unknown): { provider: string; model: string } | null {
  const s = String(value ?? '').trim();
  if (!isProviderModel(s)) return null;
  const idx = s.indexOf('/'), provider = s.slice(0, idx).trim(), model = s.slice(idx + 1).trim();
  return provider && model ? { provider, model } : null;
}

export function graphConfigWarnings(input: Row = {}): string[] {
  const warnings: string[] = [];
  for (const node of Array.isArray(input.nodes) ? input.nodes : []) {
    const label = node?.key || node?.name || '?';
    if (parseNodeList(node?.skills_json ?? node?.skillsJson).some(i => !String(i ?? '').trim())) warnings.push(`节点 ${label} 的 Skills 含空项，运行时会忽略。`);
  }
  return warnings;
}

function bfsReach(adj: Map<string, string[]>, root: string): Set<string> {
  const seen = new Set<string>([root]);
  for (const cur of seen) for (const next of adj.get(cur) || []) seen.add(next);
  return seen;
}

export function validateGraphDefinition(input: Row = {}): string[] {
  const errors: string[] = [], nodes: Row[] = Array.isArray(input.nodes) ? input.nodes : [], edges: Row[] = Array.isArray(input.edges) ? input.edges : [];
  const starts = nodes.filter(n => n.nodeRole === 'start'), ends = nodes.filter(n => n.nodeRole === 'end');
  if (starts.length !== 1) errors.push(`Workflow needs exactly one Start (found ${starts.length}).`);
  if (ends.length !== 1) errors.push(`Workflow needs exactly one End (found ${ends.length}).`);
  const byKey = new Map<string, any>(nodes.map(n => [n.key,
    n])), flowOut = new Map<string, string[]>(nodes.map(n => [n.key,
    []])), reachOut = new Map<string, string[]>(nodes.map(n => [n.key,
    []])), reachIn = new Map<string, string[]>(nodes.map(n => [n.key,
    []])), seen = new Set<string>();
  for (const e of edges) {
    const kind = e.kind || 'flow';
    if (!byKey.has(e.fromKey) ||
      !byKey.has(e.toKey)) { errors.push(`Edge ${e.fromKey} → ${e.toKey} points at a missing node.`);
      continue; }
    if (e.fromKey === e.toKey) errors.push(`Edge ${e.fromKey} → ${e.toKey} is a self-loop.`);
    const sig = `${e.fromKey}>${e.toKey}>${kind}`;
    if (seen.has(sig)) errors.push(`Duplicate ${kind} edge ${e.fromKey} → ${e.toKey}.`);
    seen.add(sig); reachOut.get(e.fromKey)!.push(e.toKey); reachIn.get(e.toKey)!.push(e.fromKey);
    if (kind === 'flow') flowOut.get(e.fromKey)!.push(e.toKey);
    else {
      if (byKey.get(e.toKey)?.nodeRole !== 'normal') errors.push(`Rework edge ${e.fromKey} → ${e.toKey} must target a normal node.`);
      if (!String(e.guardJson ||
        '').trim()) errors.push(`Rework edge ${e.fromKey} → ${e.toKey} needs a trigger condition.`);
      if (!(Number(e.maxIterations) >= 1)) errors.push(`Rework edge ${e.fromKey} → ${e.toKey} needs max iterations ≥ 1.`);
    }
  }
  const [start] = starts, [end] = ends;
  if (start &&
    edges.some(e => e.toKey === start.key)) errors.push('Start must not have incoming edges.');
  if (end && edges.some(e => e.fromKey === end.key)) errors.push('End must not have outgoing edges.');
  if (start) for (const n of nodes) if (!bfsReach(reachOut,
    start.key).has(n.key)) errors.push(`Node ${n.key} is not reachable from Start.`);
  if (end) for (const n of nodes) if (!bfsReach(reachIn,
    end.key).has(n.key)) errors.push(`Node ${n.key} cannot reach End.`);
  const indeg = new Map<string, number>(nodes.map(n => [n.key, 0]));
  for (const n of nodes) for (const to of flowOut.get(n.key) || []) indeg.set(to, indeg.get(to)! + 1);
  const q = nodes.filter(n => indeg.get(n.key) === 0).map(n => n.key);
  for (let i = 0; i < q.length; i++) for (const to of flowOut.get(q[i]) ||
    []) { const next = indeg.get(to)! - 1; indeg.set(to, next); if (next === 0) q.push(to); }
  if (nodes.length && q.length !== nodes.length) errors.push('Flow edges must not form a cycle.');
  /* v0.4 M1：会话校验——只在版本带 sessions 定义时启用（旧客户端不传则由写路径自动生成）。 */
  const sessions: Row[] = Array.isArray(input.sessions) ? input.sessions : [];
  if (sessions.length) {
    const l1s = sessions.filter(x => x.kind === 'l1_owner');
    if (l1s.length !== 1 ||
      l1s[0].key !== 'l1') errors.push('Exactly one L1 owner session with key \'l1\' is required.');
    if (new Set(sessions.map(x => x.key)).size !== sessions.length) errors.push('Session keys must be unique within a version.');
    for (const x of sessions) {
      if (x.kind === 'l1_owner' &&
        x.agentId) errors.push(`Session ${x.key} (l1_owner) must not bind an agent.`);
      if (x.kind === 'agent' && !x.agentId) errors.push(`Session ${x.key} (agent) must bind an agent.`);
      if (x.kind !== 'l1_owner' && !x.agentId && String(input.scope ||
        'workspace') === 'workspace') errors.push(`Session ${x.key} (${x.kind}) must bind an agent.`);
      const m = String(x.model ?? '').trim();
      if (m &&
        !isProviderModel(m)) errors.push(`Session ${x.key} model ${m} must be in provider/model format.`);
    }
  }
  const sessionByKey = new Map(sessions.map(x => [x.key, x]));
  for (const n of nodes) {
    if (n.nodeRole !== 'normal') continue;
    if (!['agent', 'human',
      'collab'].includes(n.kind)) { errors.push(`Node ${n.key} must be an agent, human or collab node.`);
      continue; }
    /* 带会话定义时 normal 节点必须有会话——但仅当「存在可绑的会话」时才报错（导入/旧数据路径兼容）。 */
    if (sessions.length && !n.sessionKey &&
      sessions.some(x => n.kind === 'human' ? x.kind === 'human' : (x.kind === 'agent' ||
      x.kind === 'l1_owner'))) errors.push(`Node ${n.key} has no session.`);
    if (n.sessionKey) {
      const sess = sessionByKey.get(String(n.sessionKey));
      if (!sess) errors.push(`Node ${n.key} references unknown session ${n.sessionKey}.`);
      else if (n.kind === 'human' ? sess.kind !== 'human' : sess.kind === 'human') errors.push(`Node ${n.key} session ${n.sessionKey} kind mismatch.`);
    }
    const ak = n.assigneeKind || null;
    if (n.kind === 'human') {
      const scope = String(input.scope || 'workspace');
      if (ak !== 'human' || (!n.agentId &&
        scope === 'workspace')) errors.push(`Human node ${n.key} needs a human assignee.`);
      else if (n.agentKind &&
        n.agentKind !== 'human') errors.push(`Node ${n.key} needs a matching human assignee.`);
    } else {
      if (ak !== 'l1_owner') {
        if (ak !== 'agent' || !n.agentId) errors.push(`Node ${n.key} needs an Agent assignee.`);
        else if (n.agentKind &&
          n.agentKind !== 'agent') errors.push(`Node ${n.key} needs a matching agent assignee.`);
      }
      if (!String(n.prompt || '').trim()) errors.push(`Agent node ${n.key} needs a prompt.`);
    }
  }
  if (input.defaultL1Kind !== 'agent') errors.push('Default L1 must be an Agent.');
  const reservedNames = Array.isArray(input.reservedSkillNames) ? input.reservedSkillNames : [];
  const owners: Array<{ label: string; raw: Row }> = nodes.map(n => ({ label: `节点 ${n.key}`,
    raw: n.ownedSkillsJson ?? n.ownedSkills })), seenAgents = new Set<string>();
  for (const n of nodes) { if (!n.agentId || seenAgents.has(n.agentId)) continue;
    seenAgents.add(n.agentId); owners.push({ label: `Agent ${n.agentName || n.agentId}`,
    raw: n.agentOwnedSkillsJson }); }
  if (input.defaultL1OwnedSkillsJson !== undefined) owners.push({ label: `默认 L1 Agent ${input.defaultL1Name || input.defaultL1AgentId || ''}`.trim(),
    raw: input.defaultL1OwnedSkillsJson });
  const validateOwner = input.ownedSkillsRefs ? validateOwnedSkillRefs : validateOwnedSkills, present: Array<{ label: string;
    skills: OwnedSkill[] }> = [];
  for (const o of owners) {
    if (o.raw == null) continue;
    const res = validateOwner(o.raw, { reservedNames, label: o.label });
    errors.push(...res.errors);
    if (res.skills.length) present.push({ label: o.label, skills: res.skills });
  }
  errors.push(...ownedSkillsConflictErrors(present));
  return errors;
}