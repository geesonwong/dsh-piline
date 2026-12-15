// Pure workflow validation & node list helpers shared by Host and Web Client.

import { ownedSkillsConflictErrors, parseOwnedSkills, validateOwnedSkillRefs, validateOwnedSkills } from './owned-skills.js';

const NODE_ITEM_MAX = 120;

export const parseNodeList = (raw: any): any[] => {
  if (Array.isArray(raw)) return raw;
  try {
    const v = JSON.parse(String(raw ?? '[]'));
    return Array.isArray(v) ? v : [];
  } catch { return []; }
};

function dedupeStrings(items: any[], limit: number): string[] {
  const seen = new Set<string>();
  for (const item of items) {
    const v = String(item ?? '').trim().slice(0, NODE_ITEM_MAX);
    if (v) seen.add(v);
    if (seen.size >= limit) break;
  }
  return [...seen];
}

export const sanitizeNodeList = (input: any): string[] => dedupeStrings(parseNodeList(input), 50);
export const nodeListJson = (input: any): string => JSON.stringify(sanitizeNodeList(input));
export const nodeSkills = (node: any): string[] => sanitizeNodeList(node?.skills_json ?? node?.skillsJson ?? node?.skills);
export const mergeSkills = (a: any, b: any): string[] =>
  dedupeStrings([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])], 200);

function projectNode(row: any, withRole: boolean) {
  const { skillsJson, ownedSkillsJson, skills_json, owned_skills_json, ...rest } = row || {};
  return {
    ...rest,
    ...(withRole ? { role: row?.nodeRole } : {}),
    skills: sanitizeNodeList(skillsJson ?? skills_json),
    ownedSkills: parseOwnedSkills(ownedSkillsJson ?? owned_skills_json),
  };
}

export const nodeExportView = (row: any) => projectNode(row, false);
export const nodeView = (row: any) => projectNode(row, true);

export function isProviderModel(value: any): boolean {
  const text = String(value ?? '').trim();
  if (!text || text.length > NODE_ITEM_MAX || /\s/.test(text)) return false;
  const parts = text.split('/');
  return parts.length === 2 && parts.every(p => p.length > 0);
}

export function splitProviderModel(value: any): { provider: string; model: string } | null {
  const s = String(value ?? '').trim();
  if (!isProviderModel(s)) return null;
  const idx = s.indexOf('/');
  const provider = s.slice(0, idx).trim();
  const model = s.slice(idx + 1).trim();
  if (!provider || !model) return null;
  return { provider, model };
}

export function graphConfigWarnings(input: any = {}): string[] {
  const warnings: string[] = [];
  for (const node of Array.isArray(input.nodes) ? input.nodes : []) {
    const label = node?.key || node?.name || '?';
    if (parseNodeList(node?.skills_json ?? node?.skillsJson).some(i => !String(i ?? '').trim())) {
      warnings.push(`节点 ${label} 的 Skills 含空项，运行时会忽略。`);
    }
  }
  return warnings;
}

function bfsReach(adj: Map<string, string[]>, root: string): Set<string> {
  const seen = new Set<string>([root]);
  for (const cur of seen) {
    for (const next of adj.get(cur) || []) seen.add(next);
  }
  return seen;
}

export function validateGraphDefinition(input: any = {}): string[] {
  const errors: string[] = [];
  const nodes: any[] = Array.isArray(input.nodes) ? input.nodes : [];
  const edges: any[] = Array.isArray(input.edges) ? input.edges : [];
  const starts = nodes.filter(n => n.nodeRole === 'start');
  const ends = nodes.filter(n => n.nodeRole === 'end');
  if (starts.length !== 1) errors.push(`Workflow needs exactly one Start (found ${starts.length}).`);
  if (ends.length !== 1) errors.push(`Workflow needs exactly one End (found ${ends.length}).`);

  const byKey = new Map<string, any>(nodes.map(n => [n.key, n]));
  const flowOut = new Map<string, string[]>(nodes.map(n => [n.key, []]));
  const reachOut = new Map<string, string[]>(nodes.map(n => [n.key, []]));
  const reachIn = new Map<string, string[]>(nodes.map(n => [n.key, []]));
  const seen = new Set<string>();
  for (const e of edges) {
    const kind = e.kind || 'flow';
    if (!byKey.has(e.fromKey) || !byKey.has(e.toKey)) { errors.push(`Edge ${e.fromKey} → ${e.toKey} points at a missing node.`); continue; }
    if (e.fromKey === e.toKey) errors.push(`Edge ${e.fromKey} → ${e.toKey} is a self-loop.`);
    const sig = `${e.fromKey}>${e.toKey}>${kind}`;
    if (seen.has(sig)) errors.push(`Duplicate ${kind} edge ${e.fromKey} → ${e.toKey}.`);
    seen.add(sig);
    reachOut.get(e.fromKey)!.push(e.toKey);
    reachIn.get(e.toKey)!.push(e.fromKey);
    if (kind === 'flow') flowOut.get(e.fromKey)!.push(e.toKey);
    else {
      if (byKey.get(e.toKey)?.nodeRole !== 'normal') errors.push(`Rework edge ${e.fromKey} → ${e.toKey} must target a normal node.`);
      if (!String(e.guardJson || '').trim()) errors.push(`Rework edge ${e.fromKey} → ${e.toKey} needs a trigger condition.`);
      if (!(Number(e.maxIterations) >= 1)) errors.push(`Rework edge ${e.fromKey} → ${e.toKey} needs max iterations ≥ 1.`);
    }
  }

  const [start] = starts;
  const [end] = ends;
  if (start && edges.some(e => e.toKey === start.key)) errors.push('Start must not have incoming edges.');
  if (end && edges.some(e => e.fromKey === end.key)) errors.push('End must not have outgoing edges.');
  if (start) {
    const reach = bfsReach(reachOut, start.key);
    for (const n of nodes) if (!reach.has(n.key)) errors.push(`Node ${n.key} is not reachable from Start.`);
  }
  if (end) {
    const reach = bfsReach(reachIn, end.key);
    for (const n of nodes) if (!reach.has(n.key)) errors.push(`Node ${n.key} cannot reach End.`);
  }

  const indeg = new Map<string, number>(nodes.map(n => [n.key, 0]));
  for (const n of nodes) for (const to of flowOut.get(n.key) || []) indeg.set(to, indeg.get(to)! + 1);
  const q = nodes.filter(n => indeg.get(n.key) === 0).map(n => n.key);
  for (let i = 0; i < q.length; i++) {
    for (const to of flowOut.get(q[i]) || []) {
      const next = indeg.get(to)! - 1;
      indeg.set(to, next);
      if (next === 0) q.push(to);
    }
  }
  if (nodes.length && q.length !== nodes.length) errors.push('Flow edges must not form a cycle.');

  /* v0.4 M1：会话校验——只在版本带 sessions 定义时启用（旧客户端不传则由写路径自动生成）。 */
  const sessions: any[] = Array.isArray(input.sessions) ? input.sessions : [];
  if (sessions.length) {
    const l1s = sessions.filter(x => x.kind === 'l1_owner');
    if (l1s.length !== 1 || l1s[0].key !== 'l1') errors.push('Exactly one L1 owner session with key \'l1\' is required.');
    if (new Set(sessions.map(x => x.key)).size !== sessions.length) errors.push('Session keys must be unique within a version.');
    for (const x of sessions) {
      if (x.kind === 'l1_owner' && x.agentId) errors.push(`Session ${x.key} (l1_owner) must not bind an agent.`);
      if (x.kind === 'agent' && !x.agentId) errors.push(`Session ${x.key} (agent) must bind an agent.`);
      if (x.kind !== 'l1_owner' && !x.agentId && String(input.scope || 'workspace') === 'workspace') errors.push(`Session ${x.key} (${x.kind}) must bind an agent.`);
      const m = String(x.model ?? '').trim();
      if (m && !isProviderModel(m)) errors.push(`Session ${x.key} model ${m} must be in provider/model format.`);
    }
  }
  const sessionByKey = new Map(sessions.map(x => [x.key, x]));
  for (const n of nodes) {
    if (n.nodeRole !== 'normal') continue;
    if (!['agent', 'human', 'collab'].includes(n.kind)) { errors.push(`Node ${n.key} must be an agent, human or collab node.`); continue; }
    /* v0.4 M5 关系校验：带会话定义时，normal 节点必须有会话——但仅当「存在可绑的会话」时才报错。
       导入/旧数据路径可能还没有 human 会话（写路径会自动补），此时缺绑定不算错误，避免误伤。 */
    if (sessions.length && !n.sessionKey
        && sessions.some(x => n.kind === 'human' ? x.kind === 'human' : (x.kind === 'agent' || x.kind === 'l1_owner')))
      errors.push(`Node ${n.key} has no session.`);
    /* v0.4 M1：节点显式 sessionKey 必须存在于本版本会话，且 kind 匹配（human 节点只能绑 human 会话）。 */
    if (n.sessionKey) {
      const sess = sessionByKey.get(String(n.sessionKey));
      if (!sess) errors.push(`Node ${n.key} references unknown session ${n.sessionKey}.`);
      else if (n.kind === 'human' ? sess.kind !== 'human' : sess.kind === 'human') errors.push(`Node ${n.key} session ${n.sessionKey} kind mismatch.`);
    }
    const ak = n.assigneeKind || null;
    if (n.kind === 'human') {
      /* v0.3.0 v20：全局库不允许出现真人——global 模板的人工节点允许 agent_id 为空
         （靠 assignee_kind + agent_snapshot_json 表达，复制到工作区时再映射本地真人）。 */
      const scope = String(input.scope || 'workspace');
      if (ak !== 'human' || (!n.agentId && scope === 'workspace')) errors.push(`Human node ${n.key} needs a human assignee.`);
      else if (n.agentKind && n.agentKind !== 'human') errors.push(`Node ${n.key} needs a matching human assignee.`);
    } else {
      if (ak !== 'l1_owner') {
        if (ak !== 'agent' || !n.agentId) errors.push(`Node ${n.key} needs an Agent assignee.`);
        else if (n.agentKind && n.agentKind !== 'agent') errors.push(`Node ${n.key} needs a matching agent assignee.`);
      }
      if (!String(n.prompt || '').trim()) errors.push(`Agent node ${n.key} needs a prompt.`);
    }
  }
  if (input.defaultL1Kind !== 'agent') errors.push('Default L1 must be an Agent.');

  const reservedNames = Array.isArray(input.reservedSkillNames) ? input.reservedSkillNames : [];
  const owners: Array<{ label: string; raw: any }> = nodes.map(n => ({ label: `节点 ${n.key}`, raw: n.ownedSkillsJson ?? n.ownedSkills }));
  const seenAgents = new Set<string>();
  for (const n of nodes) {
    if (!n.agentId || seenAgents.has(n.agentId)) continue;
    seenAgents.add(n.agentId);
    owners.push({ label: `Agent ${n.agentName || n.agentId}`, raw: n.agentOwnedSkillsJson });
  }
  if (input.defaultL1OwnedSkillsJson !== undefined) {
    owners.push({ label: `默认 L1 Agent ${input.defaultL1Name || input.defaultL1AgentId || ''}`.trim(), raw: input.defaultL1OwnedSkillsJson });
  }
  const validateOwner = input.ownedSkillsRefs ? validateOwnedSkillRefs : validateOwnedSkills;
  const present: Array<{ label: string; skills: any[] }> = [];
  for (const o of owners) {
    if (o.raw == null) continue;
    const res = validateOwner(o.raw, { reservedNames, label: o.label });
    errors.push(...res.errors);
    if (res.skills.length) present.push({ label: o.label, skills: res.skills });
  }
  errors.push(...ownedSkillsConflictErrors(present));
  return errors;
}
