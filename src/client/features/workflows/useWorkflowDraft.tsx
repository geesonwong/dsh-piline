import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { tr } from '../../i18n';
import { agentById, graphSessionKeyOf, isShared, strListOf, wfGuardText } from '../../lib/format';
import { latestStateOf } from '../../store/piline-store';
import { wfAxisX, wfNormalizeCoords, wfRelayoutAll } from '../../lib/canvas-math';
import { validateGraphDefinition, graphConfigWarnings } from '../../../shared/wf-validate';
import { parseOwnedSkills } from '../../../shared/owned-skills';
import type { UiRow } from '../../lib/types';

type CheckItem = { key: string; label: string; ok: boolean; reason: string };
const CHECK_DEFS: Array<[string, string]> = [
  ['endpoints', 'validation.startEnd.rule'], ['terminals', 'validation.seEdges.rule'], ['connected', 'validation.reach.rule'], ['acyclic', 'validation.acyclic.rule'],
  ['kinds', 'validation.nodeKind.rule'], ['agentNodes', 'validation.assign.rule'], ['collabNodes', 'validation.collab.rule'], ['humanNodes', 'validation.humanAssign.rule'],
  ['defaultL1', 'validation.defaultL1.rule'], ['rework', 'validation.rework.rule'], ['edges', 'validation.nodup.rule'], ['sessions', 'validation.sessions.rule'],
];
type ValidationRule = [RegExp, string, string, ((m: RegExpMatchArray, labelOf: (k: string) => string) => Record<string, string>)?];
const SIMPLE_RULES: ValidationRule[] = [
  [/^Workflow needs exactly one (Start|End)/, 'endpoints', 'validation.startEnd.fail'], [/^Default L1 must be an Agent\.$/, 'defaultL1', 'validation.defaultL1.fail'],
  [/^(Start must not have incoming|End must not have outgoing)/, 'terminals', 'validation.seEdges.fail'], [/^Flow edges must not form a cycle\.$/, 'acyclic', 'validation.acyclic.fail'],
  [/^Node (.+) is not reachable from Start\.$/, 'connected', 'validation.reach.failUnreachable', (m, l) => ({ node: l(m[1]) })],
  [/^Node (.+) cannot reach End\.$/, 'connected', 'validation.reach.failNoExit', (m, l) => ({ node: l(m[1]) })],
  [/^Node (.+) must be an agent, human or collab node\.$/, 'kinds', 'validation.nodeKind.fail', (m, l) => ({ node: l(m[1]) })],
  [/^Agent node (.+) needs a prompt\.$/, 'agentNodes', 'validation.assign.fail', (m, l) => ({ node: l(m[1]) })],
  [/^(?:Human node|Node) (.+) needs a (?:matching )?human assignee\.$/, 'humanNodes', 'validation.humanAssign.fail', (m, l) => ({ node: l(m[1]) })],
  [/^Rework edge /, 'rework', 'validation.rework.fail'],
  [/^Node (.+) has no session\.$/, 'sessions', 'validation.session.missing.fail', (m, l) => ({ node: l(m[1]) })],
  [/^Node (.+) references unknown session (.+)\.$/, 'sessions', 'validation.session.unknown.fail', (m, l) => ({ node: l(m[1]), session: m[2] })],
  [/^Node (.+) session (.+) kind mismatch\.$/, 'sessions', 'validation.session.kindMismatch.fail', (m, l) => ({ node: l(m[1]), session: m[2] })],
  [/^Session (.+) \(agent\) must bind an agent\.$/, 'sessions', 'validation.session.bindAgent.fail', m => ({ session: m[1] })],
  [/^Session (.+) \(l1_owner\) must not bind an agent\.$/, 'sessions', 'validation.session.l1Agent.fail', m => ({ session: m[1] })],
  [/^Session (.+) model (.+) must be in provider\/model format\.$/, 'sessions', 'validation.session.model.fail', m => ({ session: m[1], model: m[2] })],
  [/^Exactly one L1 owner session with key 'l1' is required\.$/, 'sessions', 'validation.session.l1.fail'],
  [/^Session keys must be unique within a version\.$/, 'sessions', 'validation.session.dupKey.fail'],
];

export function wfValidate(draft: UiRow, agents: UiRow[], scope?: string) {
  const nodes = draft?.nodes || [], edges = draft?.edges || [], byKey = new Map<string, any>(nodes.map((n: UiRow) => [n.key, n])), agentMap = agentById(agents || []), labelOf = (k: string) => byKey.get(k)?.name || k;
  const l1 = (agents || []).find((a: UiRow) => a.id === draft?.defaultL1AgentId), l1Ok = l1 ? l1.kind !== 'human' : !!(draft?.defaultL1AgentId && draft?.defaultL1Name);
  const rawErrors = validateGraphDefinition({
    /* v0.6：全局模板不允许存在真人 Agent，人工节点按 assignee_kind=human 即合法；scope 必须随草稿传入，否则全局模板会被误报“需要选真人”。 */
    scope: scope || draft?.scope || 'workspace',
    nodes: nodes.map((n: UiRow) => { const a = n.agentId ? agentMap.get(n.agentId) : null, ak = n.assigneeKind || (n.kind === 'human' ? 'human' : (n.agentId ? 'agent' : null)); return { ...n, assigneeKind: n.kind === 'collab' && ak === 'l1_owner' ? '' : ak, agentKind: a?.kind, agentName: a ? (a.displayName || a.name) : n.agentName }; }),
    edges: edges.map((e: UiRow) => ({ ...e, guardJson: (e.kind || 'flow') === 'rework' ? wfGuardText(e.guardJson) : e.guardJson })), defaultL1Kind: l1Ok ? 'agent' : undefined, ownedSkillsRefs: true,
    /* v0.4 M5：会话定义随校验传入——空数组按「未携带会话信息」跳过（兼容旧数据）。 */
    sessions: draft?.sessions || [],
  });
  const fail: Record<string, string> = {}, extra: CheckItem[] = [], mark = (k: string, r: string) => { if (!fail[k]) fail[k] = r; };
  for (const msg of rawErrors) {
    const hit = SIMPLE_RULES.find(([re]) => re.test(msg));
    if (hit) { const m = msg.match(hit[0])!; mark(hit[1], tr(hit[2], hit[3]?.(m, labelOf))); continue; }
    const ma = msg.match(/^Node (.+) needs (?:an Agent|a matching agent) assignee\.$/);
    if (ma) { const node = byKey.get(ma[1]), vars = { node: labelOf(ma[1]) }; if (node?.kind === 'collab') { mark('collabNodes', tr('validation.collab.fail', vars)); if (!node.agentId && node.assigneeKind !== 'l1_owner') mark('agentNodes', tr('validation.assign.fail', vars)); } else mark('agentNodes', tr('validation.assign.fail', vars)); continue; }
    if (/^(Edge .+ (?:points at a missing node|is a self-loop)|Duplicate .+ edge )/.test(msg)) { mark('edges', tr('validation.nodup.fail')); if (/is a self-loop/.test(msg) && edges.some((e: UiRow) => (e.kind || 'flow') === 'rework' && e.fromKey === e.toKey)) mark('rework', tr('validation.rework.fail')); continue; }
    extra.push({ key: `extra-${extra.length}`, label: msg, ok: false, reason: msg });
  }
  if (fail.endpoints && !fail.connected) mark('connected', tr('validation.reach.failMissing'));
  const checks: CheckItem[] = [...CHECK_DEFS.map(([key, lk]) => { const label = tr(lk); return { key, label, ok: !fail[key], reason: fail[key] || label }; }), ...extra];
  return { checks, errors: checks.filter(c => !c.ok).map(c => c.reason), warnings: graphConfigWarnings({ nodes }) };
}

function initDraft(graph: UiRow) {
  const nodes = (graph.nodes || []).map((n: UiRow) => ({ key: n.key, name: n.name || '', nodeRole: n.nodeRole || 'normal', kind: n.nodeRole === 'normal' ? (['agent', 'human', 'collab'].includes(n.kind) ? n.kind : 'agent') : 'marker', prompt: n.prompt || '', outcome: n.outcome || '', assigneeKind: n.assigneeKind || (n.kind === 'human' ? 'human' : 'agent'), agentId: n.agentId || null, agentName: n.agentName || '', sessionKey: n.sessionKey || null, x: Number(n.x) || 0, y: Number(n.y) || 0, skills: strListOf(n.skills), ownedSkills: parseOwnedSkills(n.ownedSkills), configJson: n.configJson || '{}' }));
  const norm = wfNormalizeCoords(nodes, graph.edges || []);
  return { changed: norm.changed, draft: { name: graph.name || '', description: graph.description || '', defaultL1AgentId: graph.defaultL1AgentId || '', defaultL1Name: graph.defaultL1Name || '', sessions: (graph.sessions || []).map((s: UiRow) => ({ key: String(s.key || ''), name: String(s.name || s.key || ''), kind: s.kind || 'agent', agentId: s.agentId || null, model: String(s.model || '') })), nodes: norm.nodes, edges: (graph.edges || []).map((e: UiRow) => ({ fromKey: e.fromKey, toKey: e.toKey, kind: e.kind || 'flow', label: e.label || '', guardJson: e.guardJson || '', maxIterations: Number(e.maxIterations) || 0 })) } };
}

export function useWorkflowDraft({ scope, graph, agents, act, setToast, onPublished }: UiRow) {
  const boot = useRef<{ changed: boolean; draft: UiRow } | null>(null); if (!boot.current) boot.current = initDraft(graph);
  const [draft, setDraft] = useState(boot.current.draft), draftRef = useRef(draft); draftRef.current = draft;
  const undoRef = useRef<any[]>([]), redoRef = useRef<any[]>([]), dragHistRef = useRef(false), [, bump] = useState(0), syncHist = () => bump(x => x + 1);
  /* v0.4 M7：dirty 改为「与基线比对」——加载时取规范化之后的快照作基线，wfNormalizeCoords 的
     changed 只是坐标规整，不再置 dirty；撤销回到初始状态会自动回到 false。 */
  const baselineRef = useRef<any>(JSON.parse(JSON.stringify(boot.current.draft)));
  const snapshotOf = (d: UiRow) => JSON.stringify(d);
  const [sel, setSel] = useState<any>(null), [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), versionRef = useRef(graph.versionId);
  const [version, setVersion] = useState(graph.version), [status, setStatus] = useState(graph.versionStatus), [baseVersion, setBaseVersion] = useState(graph.versionStatus === 'published' ? graph.version : null);
  const scopeKey = scope === 'global' ? 'globalDesign' : 'workspace';
  useEffect(() => { setDirty(snapshotOf(draftRef.current) !== snapshotOf(baselineRef.current)); }, [draft]);
  const resetBaseline = () => { baselineRef.current = JSON.parse(JSON.stringify(draftRef.current)); setDirty(false); };

  const applyDraft = (next: UiRow) => { draftRef.current = next; setDraft(next); setDirty(true); };
  const pushUndo = () => { undoRef.current = [...undoRef.current.slice(-49), draftRef.current]; redoRef.current = []; syncHist(); };
  const mutate = useCallback((fn: (d: UiRow) => any) => { const next = fn(draftRef.current); if (!next || next === draftRef.current) return false; pushUndo(); applyDraft(next); return true; }, []);
  const stepHist = (from: React.MutableRefObject<any[]>, to: React.MutableRefObject<any[]>) => { if (!from.current.length) return; to.current = [...to.current, draftRef.current]; const t = from.current[from.current.length - 1]; from.current = from.current.slice(0, -1); applyDraft(t); syncHist(); };
  const undo = () => stepHist(undoRef, redoRef), redo = () => stepHist(redoRef, undoRef), beginDrag = () => { dragHistRef.current = false; };
  const moveNode = (key: string, p: { x: number; y: number }) => { if (!dragHistRef.current) { pushUndo(); dragHistRef.current = true; } applyDraft({ ...draftRef.current, nodes: draftRef.current.nodes.map((n: UiRow) => n.key === key ? { ...n, x: p.x, y: p.y } : n) }); };
  const patchNode = (key: string, patch: UiRow) => mutate(d => ({ ...d, nodes: d.nodes.map((n: UiRow) => n.key === key ? { ...n, ...patch } : n) }));
  const patchEdge = (i: number, patch: UiRow) => mutate(d => ({ ...d, edges: d.edges.map((e: UiRow, idx: number) => idx === i ? { ...e, ...patch } : e) }));

  const addNode = (kind: string) => {
    const key = 'n' + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10);
    const pool = (agents || []).filter((a: UiRow) => !isShared(a.id) && (kind === 'human' ? a.kind === 'human' : a.kind !== 'human'));
    const a = pool[0], cur = draftRef.current.nodes, maxY = cur.reduce((m: number, n: UiRow) => Math.max(m, Number(n.y) || 0), 0), endNode = cur.find((n: UiRow) => n.nodeRole === 'end');
    const beforeEnd = !!endNode && Number(endNode.y) >= maxY - 1, y = beforeEnd ? Number(endNode.y) : maxY + 148;
    const node = { key, name: tr(kind === 'human' ? 'workflows.editor.humanNodeLabel' : 'workflows.editor.newNodeLabel'), nodeRole: 'normal', kind, prompt: '', outcome: '', assigneeKind: kind === 'human' ? 'human' : 'agent', agentId: a?.id || null, x: wfAxisX(cur, draftRef.current.edges), y, skills: [], ownedSkills: [], configJson: '{}' };
    mutate(d => ({ ...d, nodes: [...d.nodes.map((n: UiRow) => beforeEnd && n.key === endNode.key ? { ...n, y: y + 148 } : n), node] }));
    setSel({ kind: 'node', key }); if (!a) setToast({ text: tr(kind === 'human' ? 'workflows.editor.noHumans' : 'workflows.editor.noAgents'), kind: 'error' });
  };
  const addEdge = (fromKey: string, toKey: string, kind = 'flow') => {
    const err = (k: string) => setToast({ text: tr(k), kind: 'error' });
    if (!fromKey || !toKey || fromKey === toKey) return err('workflows.editor.edgeNeedTwo');
    const from = draftRef.current.nodes.find((n: UiRow) => n.key === fromKey), to = draftRef.current.nodes.find((n: UiRow) => n.key === toKey);
    if (!from || !to) return; if (from.nodeRole === 'end') return err('workflows.editor.endNoOut'); if (to.nodeRole === 'start') return err('workflows.editor.flowNoEnterStart');
    if (draftRef.current.edges.some((e: UiRow) => e.fromKey === fromKey && e.toKey === toKey && (e.kind || 'flow') === kind)) return err('workflows.editor.edgeExists');
    mutate(d => ({ ...d, edges: [...d.edges, { fromKey, toKey, kind, label: '', guardJson: '', maxIterations: kind === 'rework' ? 1 : 0 }] })); setSel({ kind: 'edge', index: draftRef.current.edges.length - 1 });
  };
  const removeSelection = () => {
    if (!sel) return;
    if (sel.kind === 'node') { const n = draftRef.current.nodes.find((x: UiRow) => x.key === sel.key); if (!n || n.nodeRole === 'start' || n.nodeRole === 'end') return; mutate(d => ({ ...d, nodes: d.nodes.filter((x: UiRow) => x.key !== sel.key), edges: d.edges.filter((e: UiRow) => e.fromKey !== sel.key && e.toKey !== sel.key) })); }
    else mutate(d => ({ ...d, edges: d.edges.filter((_: UiRow, i: number) => i !== sel.index) })); setSel(null);
  };
  const relayout = (d: UiRow) => ({ ...d, nodes: wfRelayoutAll(d.nodes, d.edges) }), autoLayout = () => mutate(relayout), isRework = (e: UiRow) => (e.kind || 'flow') === 'rework';
  const flatten = (d: UiRow) => ({
    name: String(d.name || '').trim() || graph.name, description: d.description || '', defaultL1AgentId: d.defaultL1AgentId || undefined,
    nodes: d.nodes.map((n: UiRow) => ({
      key: n.key, name: n.name || n.key, nodeRole: n.nodeRole, kind: n.nodeRole === 'normal' ? n.kind : 'marker', x: Math.round(Number(n.x) || 0), y: Math.round(Number(n.y) || 0),
      prompt: n.prompt || '', outcome: n.outcome || undefined, assigneeKind: n.nodeRole === 'normal' ? (n.assigneeKind || (n.kind === 'human' ? 'human' : 'agent')) : undefined,
      agentId: n.nodeRole === 'normal' && n.assigneeKind !== 'l1_owner' ? (n.agentId || undefined) : undefined, sessionKey: n.nodeRole === 'normal' ? (n.sessionKey || undefined) : undefined, skills: strListOf(n.skills),
      ownedSkills: (n.ownedSkills || []).map((s: UiRow) => (s.files && Object.keys(s.files).length ? { name: s.name, files: s.files } : { name: s.name })), configJson: n.configJson || '{}',
    })),
    edges: d.edges.map((e: UiRow) => ({ fromKey: e.fromKey, toKey: e.toKey, kind: e.kind || 'flow', label: e.label || '', guardJson: isRework(e) ? (e.guardJson || undefined) : undefined, maxIterations: isRework(e) ? Math.max(1, Number(e.maxIterations) || 1) : undefined })),
    /* v0.4 M3：始终随保存提交 sessions——否则 Host 会按指派自动重生成，覆盖用户自定义会话。 */
    sessions: (d.sessions || []).map((s: UiRow) => ({ key: s.key, name: s.name, kind: s.kind, agentId: s.agentId || undefined, model: String(s.model || '').trim() })),
  });
  const persist = async () => {
    const next = relayout(draftRef.current); draftRef.current = next; setDraft(next);
    const r = await act('graph.save', { versionId: versionRef.current, ...flatten(next) }, false);
    if (!r.ok && /immutable|Published/i.test(r.error || '')) {
      setToast({ text: tr('toast.newDraftOpened') }); const nd = await act('graph.newDraft', { graphId: graph.id }, false); if (!nd.ok) return nd;
      const fresh = (latestStateOf(scopeKey)?.graphs || []).find((x: UiRow) => x.id === graph.id); if (!fresh?.versionId) return { ok: false, error: tr('workflows.editor.newDraftMissing') };
      versionRef.current = fresh.versionId; setVersion(fresh.version); setStatus('draft'); setBaseVersion(fresh.version - 1);
      return act('graph.save', { versionId: versionRef.current, ...flatten(draftRef.current) }, false);
    }
    return r;
  };
  const saveDraft = async () => { setBusy(true); const r = await persist(); setBusy(false); if (r.ok) { resetBaseline(); setToast({ text: tr('toast.draftSaved') }); } return r; };
  const publish = async () => {
    const { errors } = wfValidate(draftRef.current, agents || [], scope); if (errors.length) { setToast({ text: tr('workflows.editor.publishBlockedToast', { first: errors[0] }), kind: 'error' }); return; }
    setBusy(true); const s = await persist(); if (!s.ok) { setBusy(false); return; }
    const pr = await act('graph.publish', { versionId: versionRef.current }, false); setBusy(false); if (pr.ok) { resetBaseline(); onPublished?.(graph.id); }
  };
  /* v0.4 M3：会话操作——同 Agent 重名自动 _2/_3；l1 会话固定不可删。 */
  const nextSessionKey = (agentId: UiRow) => {
    const taken = new Set(draftRef.current.sessions.map((s: UiRow) => s.key)), base = graphSessionKeyOf(agentId);
    let k = base, i = 2; while (taken.has(k)) k = base + '_' + i++; return k;
  };
  const addSession = (agent: UiRow, nodeKey?: string) => {
    const key = nextSessionKey(agent.id);
    /* v0.4 M5：默认名 = 层级 + Agent slug（L2 developer）；同层同 slug 第 N 个 → `L2 developer N`（N≥2）。
       真人会话恒为 human。命名仍可在会话管理区编辑。 */
    const slug = agent.name || agent.displayName || key;
    const isHuman = agent.kind === 'human';
    const siblings = draftRef.current.sessions.filter((s: UiRow) => s.agentId === agent.id).length;
    const name = isHuman ? 'human' : (siblings === 0 ? `L2 ${slug}` : `L2 ${slug} ${siblings + 1}`);
    mutate(d => ({ ...d, sessions: [...(d.sessions || []), { key, name, kind: 'agent', agentId: agent.id, model: '' }] }));
    if (nodeKey) patchNode(nodeKey, { sessionKey: key, assigneeKind: 'agent', agentId: agent.id });
    return key;
  };
  const renameSession = (key: string, name: string) => mutate(d => ({ ...d, sessions: d.sessions.map((s: UiRow) => s.key === key ? { ...s, name } : s) }));
  const removeSession = (key: string) => mutate(d => ({ ...d, sessions: d.sessions.filter((s: UiRow) => s.key !== key) }));
  const setSessionModel = (key: string, model: string) => mutate(d => ({ ...d, sessions: d.sessions.map((s: UiRow) => s.key === key ? { ...s, model: String(model || '').trim() } : s) }));
  const { checks } = useMemo(() => wfValidate(draft, agents || [], scope), [draft, agents, scope]);
  return { draft, sel, setSel, dirty, busy, version, status, baseVersion, checks, canUndo: undoRef.current.length > 0, canRedo: redoRef.current.length > 0, mutate, undo, redo, beginDrag, moveNode, patchNode, patchEdge, addNode, addEdge, removeSelection, autoLayout, saveDraft, publish, addSession, renameSession, removeSession, setSessionModel, resetBaseline };
}
