// Pure workflow validation & node list helpers shared by Host and Web Client.

import { ownedSkillsConflictErrors, parseOwnedSkills, validateOwnedSkillRefs, validateOwnedSkills } from './owned-skills.js';

const NODE_ITEM_MAX = 120;

export const parseNodeList = (raw: any): any[] => {
  if (Array.isArray(raw)) return raw;
  try { const v = JSON.parse(String(raw ?? '[]')); return Array.isArray(v) ? v : []; } catch { return []; }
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
  return { ...rest, ...(withRole ? { role: row?.nodeRole } : {}), skills: sanitizeNodeList(skillsJson ?? skills_json), ownedSkills: parseOwnedSkills(ownedSkillsJson ?? owned_skills_json) };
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
  const idx = s.indexOf('/'), provider = s.slice(0, idx).trim(), model = s.slice(idx + 1).trim();
  return provider && model ? { provider, model } : null;
}

export function graphConfigWarnings(input: any = {}): string[] {
  const warnings: string[] = [];
  for (const node of Array.isArray(input.nodes) ? input.nodes : []) {
    if (parseNodeList(node?.skills_json ?? node?.skillsJson).some(i => !String(i ?? '').trim())) warnings.push(`节点 ${node?.key || node?.name || '?'} 的 Skills 含空项，运行时会忽略。`);
  }
  return warnings;
}

function bfsReach(adj: Map<string, string[]>, root: string): Set<string> {
  const seen = new Set<string>([root]);
  for (const cur of seen) for (const next of adj.get(cur) || []) seen.add(next);
  return seen;
}

export function validateGraphDefinition(input: any = {}): string[] {
  const errors: string[] = [], err = (cond: boolean, msg: string) => { if (cond) errors.push(msg); };
  const nodes: any[] = Array.isArray(input.nodes) ? input.nodes : [], edges: any[] = Array.isArray(input.edges) ? input.edges : [];
  const starts = nodes.filter(n => n.nodeRole === 'start'), ends = nodes.filter(n => n.nodeRole === 'end');
  err(starts.length !== 1, `Workflow needs exactly one Start (found ${starts.length}).`);
  err(ends.length !== 1, `Workflow needs exactly one End (found ${ends.length}).`);

  const byKey = new Map<string, any>(nodes.map(n => [n.key, n])), blank = () => new Map<string, string[]>(nodes.map(n => [n.key, []]));
  const flowOut = blank(), reachOut = blank(), reachIn = blank(), seen = new Set<string>();
  for (const e of edges) {
    const kind = e.kind || 'flow';
    if (!byKey.has(e.fromKey) || !byKey.has(e.toKey)) { errors.push(`Edge ${e.fromKey} → ${e.toKey} points at a missing node.`); continue; }
    if (e.fromKey === e.toKey) errors.push(`Edge ${e.fromKey} → ${e.toKey} is a self-loop.`);
    const sig = `${e.fromKey}>${e.toKey}>${kind}`;
    if (seen.has(sig)) errors.push(`Duplicate ${kind} edge ${e.fromKey} → ${e.toKey}.`);
    seen.add(sig); reachOut.get(e.fromKey)!.push(e.toKey); reachIn.get(e.toKey)!.push(e.fromKey);
    if (kind === 'flow') { flowOut.get(e.fromKey)!.push(e.toKey); continue; }
    err(byKey.get(e.toKey)?.nodeRole !== 'normal', `Rework edge ${e.fromKey} → ${e.toKey} must target a normal node.`);
    err(!String(e.guardJson || '').trim(), `Rework edge ${e.fromKey} → ${e.toKey} needs a trigger condition.`);
    err(!(Number(e.maxIterations) >= 1), `Rework edge ${e.fromKey} → ${e.toKey} needs max iterations ≥ 1.`);
  }

  const [start] = starts, [end] = ends;
  err(Boolean(start) && edges.some(e => e.toKey === start.key), 'Start must not have incoming edges.');
  err(Boolean(end) && edges.some(e => e.fromKey === end.key), 'End must not have outgoing edges.');
  if (start) { const reach = bfsReach(reachOut, start.key); for (const n of nodes) err(!reach.has(n.key), `Node ${n.key} is not reachable from Start.`); }
  if (end) { const reach = bfsReach(reachIn, end.key); for (const n of nodes) err(!reach.has(n.key), `Node ${n.key} cannot reach End.`); }

  const indeg = new Map<string, number>(nodes.map(n => [n.key, 0]));
  for (const n of nodes) for (const to of flowOut.get(n.key) || []) indeg.set(to, indeg.get(to)! + 1);
  const q = nodes.filter(n => indeg.get(n.key) === 0).map(n => n.key);
  for (let i = 0; i < q.length; i++) for (const to of flowOut.get(q[i]) || []) { const next = indeg.get(to)! - 1; indeg.set(to, next); if (next === 0) q.push(to); }
  err(nodes.length > 0 && q.length !== nodes.length, 'Flow edges must not form a cycle.');

  /* v0.4 M1：会话校验——只在版本带 sessions 定义时启用（旧客户端不传则由写路径自动生成）。 */
  const sessions: any[] = Array.isArray(input.sessions) ? input.sessions : [], scope = String(input.scope || 'workspace');
  if (sessions.length) {
    const l1s = sessions.filter(x => x.kind === 'l1_owner');
    err(l1s.length !== 1 || l1s[0].key !== 'l1', 'Exactly one L1 owner session with key \'l1\' is required.');
    err(new Set(sessions.map(x => x.key)).size !== sessions.length, 'Session keys must be unique within a version.');
    for (const x of sessions) {
      err(x.kind === 'l1_owner' && Boolean(x.agentId), `Session ${x.key} (l1_owner) must not bind an agent.`);
      err(x.kind === 'agent' && !x.agentId, `Session ${x.key} (agent) must bind an agent.`);
      err(x.kind !== 'l1_owner' && !x.agentId && scope === 'workspace', `Session ${x.key} (${x.kind}) must bind an agent.`);
      const m = String(x.model ?? '').trim();
      err(Boolean(m) && !isProviderModel(m), `Session ${x.key} model ${m} must be in provider/model format.`);
    }
  }
  const sessionByKey = new Map(sessions.map(x => [x.key, x]));
  for (const n of nodes) {
    if (n.nodeRole !== 'normal') continue;
    if (!['agent', 'human', 'collab'].includes(n.kind)) { errors.push(`Node ${n.key} must be an agent, human or collab node.`); continue; }
    /* v0.4 M5 关系校验：带会话定义时，normal 节点必须有会话——但仅当「存在可绑的会话」时才报错。 */
    err(sessions.length > 0 && !n.sessionKey && sessions.some(x => n.kind === 'human' ? x.kind === 'human' : (x.kind === 'agent' || x.kind === 'l1_owner')), `Node ${n.key} has no session.`);
    if (n.sessionKey) {
      const sess = sessionByKey.get(String(n.sessionKey));
      err(!sess, `Node ${n.key} references unknown session ${n.sessionKey}.`);
      if (sess) err(n.kind === 'human' ? sess.kind !== 'human' : sess.kind === 'human', `Node ${n.key} session ${n.sessionKey} kind mismatch.`);
    }
    const ak = n.assigneeKind || null;
    if (n.kind === 'human') {
      /* v0.3.0 v20：全局库不允许出现真人——global 模板的人工节点允许 agent_id 为空。 */
      err(ak !== 'human' || (!n.agentId && scope === 'workspace'), `Human node ${n.key} needs a human assignee.`);
      err(ak === 'human' && !(!n.agentId && scope === 'workspace') && Boolean(n.agentKind) && n.agentKind !== 'human', `Node ${n.key} needs a matching human assignee.`);
    } else {
      if (ak !== 'l1_owner') {
        err(ak !== 'agent' || !n.agentId, `Node ${n.key} needs an Agent assignee.`);
        err(ak === 'agent' && Boolean(n.agentId) && Boolean(n.agentKind) && n.agentKind !== 'agent', `Node ${n.key} needs a matching agent assignee.`);
      }
      err(!String(n.prompt || '').trim(), `Agent node ${n.key} needs a prompt.`);
    }
  }
  err(input.defaultL1Kind !== 'agent', 'Default L1 must be an Agent.');

  const reservedNames = Array.isArray(input.reservedSkillNames) ? input.reservedSkillNames : [];
  const owners: Array<{ label: string; raw: any }> = nodes.map(n => ({ label: `节点 ${n.key}`, raw: n.ownedSkillsJson ?? n.ownedSkills }));
  const seenAgents = new Set<string>();
  for (const n of nodes) {
    if (!n.agentId || seenAgents.has(n.agentId)) continue;
    seenAgents.add(n.agentId);
    owners.push({ label: `Agent ${n.agentName || n.agentId}`, raw: n.agentOwnedSkillsJson });
  }
  if (input.defaultL1OwnedSkillsJson !== undefined) owners.push({ label: `默认 L1 Agent ${input.defaultL1Name || input.defaultL1AgentId || ''}`.trim(), raw: input.defaultL1OwnedSkillsJson });
  const validateOwner = input.ownedSkillsRefs ? validateOwnedSkillRefs : validateOwnedSkills, present: Array<{ label: string; skills: any[] }> = [];
  for (const o of owners) {
    if (o.raw == null) continue;
    const res = validateOwner(o.raw, { reservedNames, label: o.label });
    errors.push(...res.errors);
    if (res.skills.length) present.push({ label: o.label, skills: res.skills });
  }
  errors.push(...ownedSkillsConflictErrors(present));
  return errors;
}
