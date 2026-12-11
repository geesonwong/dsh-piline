import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { tr } from '../../i18n';
import { agentById, isShared, strListOf, wfGuardText } from '../../lib/format';
import { latestStateOf } from '../../store/piline-store';
import { wfAxisX } from '../../components/FlowCanvasCore';
import { wfNormalizeCoords, wfRelayoutAll } from '../../../shared/wf-coords';
import { validateGraphDefinition, graphConfigWarnings } from '../../../shared/wf-validate';
import { parseOwnedSkills } from '../../../shared/owned-skills';

export interface CheckItem { key: string; label: string; ok: boolean; reason: string; }

/** 11 项界面校验清单：key → 文案键。 */
const CHECK_DEFS: Array<[string, string]> = [['endpoints', 'validation.startEnd.rule'], ['terminals', 'validation.seEdges.rule'], ['connected', 'validation.reach.rule'], ['acyclic', 'validation.acyclic.rule'],
  ['kinds', 'validation.nodeKind.rule'], ['agentNodes', 'validation.assign.rule'], ['collabNodes', 'validation.collab.rule'], ['humanNodes', 'validation.humanAssign.rule'],
  ['defaultL1', 'validation.defaultL1.rule'], ['rework', 'validation.rework.rule'], ['edges', 'validation.nodup.rule'], ];

/** Reuse shared/wf-validate and project errors onto the 11-item UI checklist. */
export function wfValidate(draft: any, agents: any[]) {const nodes = draft?.nodes || [], edges = draft?.edges || [];
  const byKey = new Map<string, any>(nodes.map((n: any) => [n.key, n])); const agentMap = agentById(agents || []), labelOf = (k: string) => byKey.get(k)?.name || k;
  const l1 = (agents || []).find((a: any) => a.id === draft?.defaultL1AgentId); const l1Ok = l1 ? l1.kind !== 'human' : !!(draft?.defaultL1AgentId && draft?.defaultL1Name);

  const rawErrors = validateGraphDefinition({nodes: nodes.map((n: any) => {const a = n.agentId ? agentMap.get(n.agentId) : null; const ak = n.assigneeKind || (n.kind === 'human' ? 'human' : (n.agentId ? 'agent' : null));
      return { ...n, assigneeKind: n.kind === 'collab' && ak === 'l1_owner' ? '' : ak, agentKind: a?.kind, agentName: a ? (a.displayName || a.name) : n.agentName }; }),
    edges: edges.map((e: any) => ({ ...e, guardJson: (e.kind || 'flow') === 'rework' ? wfGuardText(e.guardJson) : e.guardJson })), defaultL1Kind: l1Ok ? 'agent' : undefined, ownedSkillsRefs: true, });

  const fail: Record<string, string> = {}, extra: CheckItem[] = []; const mark = (k: string, r: string) => { if (!fail[k]) fail[k] = r; };
  const assignFail = (m: RegExpMatchArray) => mark('agentNodes', tr('validation.assign.fail', { node: labelOf(m[1]) })); const rules: Array<[RegExp, (m: RegExpMatchArray) => void]> = [
    [/^Workflow needs exactly one (Start|End)/, () => mark('endpoints', tr('validation.startEnd.fail'))],
    [/^(Start must not have incoming|End must not have outgoing)/, () => mark('terminals', tr('validation.seEdges.fail'))],
    [/^Node (.+) is not reachable from Start\.$/, m => mark('connected', tr('validation.reach.failUnreachable', { node: labelOf(m[1]) }))],
    [/^Node (.+) cannot reach End\.$/, m => mark('connected', tr('validation.reach.failNoExit', { node: labelOf(m[1]) }))], [/^Flow edges must not form a cycle\.$/, () => mark('acyclic', tr('validation.acyclic.fail'))],
    [/^Node (.+) must be an agent, human or collab node\.$/, m => mark('kinds', tr('validation.nodeKind.fail', { node: labelOf(m[1]) }))], [/^Agent node (.+) needs a prompt\.$/, assignFail],
    [/^Node (.+) needs (?:an Agent|a matching agent) assignee\.$/, m => {const node = byKey.get(m[1]);
      if (node?.kind === 'collab') { mark('collabNodes', tr('validation.collab.fail', { node: labelOf(m[1]) })); if (!node.agentId && node.assigneeKind !== 'l1_owner') assignFail(m); } else assignFail(m); }],
    [/^(?:Human node|Node) (.+) needs a (?:matching )?human assignee\.$/, m => mark('humanNodes', tr('validation.humanAssign.fail', { node: labelOf(m[1]) }))],
    [/^Default L1 must be an Agent\.$/, () => mark('defaultL1', tr('validation.defaultL1.fail'))], [/^Rework edge /, () => mark('rework', tr('validation.rework.fail'))],
    [/^(Edge .+ (?:points at a missing node|is a self-loop)|Duplicate .+ edge )/, m => { mark('edges', tr('validation.nodup.fail')); if (/is a self-loop/.test(m[0]) && edges.some((e: any) => (e.kind || 'flow') === 'rework' && e.fromKey === e.toKey)) mark('rework', tr('validation.rework.fail')); }],
  ];
  for (const msg of rawErrors) {const matched = rules.find(([re]) => re.test(msg));
    if (matched) matched[1](msg.match(matched[0])!); else extra.push({ key: `extra-${extra.length}`, label: msg, ok: false, reason: msg }); }
  if (fail.endpoints && !fail.connected) mark('connected', tr('validation.reach.failMissing'));
  const checks: CheckItem[] = [...CHECK_DEFS.map(([key, lk]) => { const label = tr(lk); return { key, label, ok: !fail[key], reason: fail[key] || label }; }), ...extra];
  return { checks, errors: checks.filter(c => !c.ok).map(c => c.reason), warnings: graphConfigWarnings({ nodes }) }; }

function initDraft(graph: any) {const nodes = (graph.nodes || []).map((n: any) => ({key: n.key, name: n.name || '', nodeRole: n.nodeRole || 'normal',
    kind: n.nodeRole === 'normal' ? (['agent', 'human', 'collab'].includes(n.kind) ? n.kind : 'agent') : 'marker',
    prompt: n.prompt || '', outcome: n.outcome || '', assigneeKind: n.assigneeKind || (n.kind === 'human' ? 'human' : 'agent'),
    agentId: n.agentId || null, agentName: n.agentName || '', x: Number(n.x) || 0, y: Number(n.y) || 0,
    skills: strListOf(n.skills), models: strListOf(n.models), ownedSkills: parseOwnedSkills(n.ownedSkills), configJson: n.configJson || '{}', }));
  const norm = wfNormalizeCoords(nodes, graph.edges || []);
  return {changed: norm.changed, draft: {name: graph.name || '', description: graph.description || '', defaultL1AgentId: graph.defaultL1AgentId || '', defaultL1Name: graph.defaultL1Name || '', nodes: norm.nodes,
      edges: (graph.edges || []).map((e: any) => ({ fromKey: e.fromKey, toKey: e.toKey, kind: e.kind || 'flow', label: e.label || '', guardJson: e.guardJson || '', maxIterations: Number(e.maxIterations) || 0 })), }, }; }

export function useWorkflowDraft({ scope, graph, agents, act, setToast, onPublished }: any) {const boot = useRef<{ changed: boolean; draft: any } | null>(null);
  if (!boot.current) boot.current = initDraft(graph);
  const [draft, setDraft] = useState(boot.current.draft); const draftRef = useRef(draft); draftRef.current = draft; const undoRef = useRef<any[]>([]), redoRef = useRef<any[]>([]), dragHistRef = useRef(false);
  const [, bump] = useState(0); const syncHist = () => bump(x => x + 1); const [sel, setSel] = useState<any>(null), [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false);
  const versionRef = useRef(graph.versionId); const [version, setVersion] = useState(graph.version), [status, setStatus] = useState(graph.versionStatus);
  const [baseVersion, setBaseVersion] = useState(graph.versionStatus === 'published' ? graph.version : null); const scopeKey = scope === 'global' ? 'globalDesign' : 'workspace';
  useEffect(() => { if (boot.current?.changed) setDirty(true); }, []);

  const applyDraft = (next: any) => { draftRef.current = next; setDraft(next); setDirty(true); };
  const pushUndo = () => { undoRef.current = [...undoRef.current.slice(-49), draftRef.current]; redoRef.current = []; syncHist(); };
  const mutate = useCallback((fn: (d: any) => any) => { const next = fn(draftRef.current); if (!next || next === draftRef.current) return false; pushUndo(); applyDraft(next); return true; }, []);
  const stepHist = (from: React.MutableRefObject<any[]>, to: React.MutableRefObject<any[]>) => {if (!from.current.length) return;
    to.current = [...to.current, draftRef.current];
    const target = from.current[from.current.length - 1]; from.current = from.current.slice(0, -1); applyDraft(target); syncHist(); };
  const undo = () => stepHist(undoRef, redoRef), redo = () => stepHist(redoRef, undoRef); const beginDrag = () => { dragHistRef.current = false; }; const moveNode = (key: string, p: { x: number; y: number }) => {
    if (!dragHistRef.current) { pushUndo(); dragHistRef.current = true; }
    applyDraft({ ...draftRef.current, nodes: draftRef.current.nodes.map((n: any) => n.key === key ? { ...n, x: p.x, y: p.y } : n) }); };
  const patchNode = (key: string, patch: any) => mutate(d => ({ ...d, nodes: d.nodes.map((n: any) => n.key === key ? { ...n, ...patch } : n) }));
  const patchEdge = (i: number, patch: any) => mutate(d => ({ ...d, edges: d.edges.map((e: any, idx: number) => idx === i ? { ...e, ...patch } : e) }));

  const addNode = (kind: string) => {const key = 'n' + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10);
    const pool = (agents || []).filter((a: any) => !isShared(a.id) && (kind === 'human' ? a.kind === 'human' : a.kind !== 'human'));
    const a = pool[0], cur = draftRef.current.nodes, maxY = cur.reduce((m: number, n: any) => Math.max(m, Number(n.y) || 0), 0);
    const endNode = cur.find((n: any) => n.nodeRole === 'end'), beforeEnd = !!endNode && Number(endNode.y) >= maxY - 1; const y = beforeEnd ? Number(endNode.y) : maxY + 148;
    const node = { key, name: tr(kind === 'human' ? 'workflows.editor.humanNodeLabel' : 'workflows.editor.newNodeLabel'), nodeRole: 'normal', kind, prompt: '', outcome: '', assigneeKind: kind === 'human' ? 'human' : 'agent', agentId: a?.id || null, x: wfAxisX(cur, draftRef.current.edges), y, skills: [], models: [], ownedSkills: [], configJson: '{}' };
    mutate(d => ({ ...d, nodes: [...d.nodes.map((n: any) => beforeEnd && n.key === endNode.key ? { ...n, y: y + 148 } : n), node] }));
    setSel({ kind: 'node', key });
    if (!a) setToast({ text: tr(kind === 'human' ? 'workflows.editor.noHumans' : 'workflows.editor.noAgents'), kind: 'error' }); };

  const addEdge = (fromKey: string, toKey: string, kind = 'flow') => {const err = (k: string) => setToast({ text: tr(k), kind: 'error' });
    if (!fromKey || !toKey || fromKey === toKey) return err('workflows.editor.edgeNeedTwo');
    const from = draftRef.current.nodes.find((n: any) => n.key === fromKey), to = draftRef.current.nodes.find((n: any) => n.key === toKey);
    if (!from || !to) return;
    if (from.nodeRole === 'end') return err('workflows.editor.endNoOut');
    if (to.nodeRole === 'start') return err('workflows.editor.flowNoEnterStart');
    if (draftRef.current.edges.some((e: any) => e.fromKey === fromKey && e.toKey === toKey && (e.kind || 'flow') === kind)) return err('workflows.editor.edgeExists');
    mutate(d => ({ ...d, edges: [...d.edges, { fromKey, toKey, kind, label: '', guardJson: '', maxIterations: kind === 'rework' ? 1 : 0 }] }));
    setSel({ kind: 'edge', index: draftRef.current.edges.length - 1 }); };

  const removeSelection = () => {if (!sel) return;
    if (sel.kind === 'node') {const n = draftRef.current.nodes.find((x: any) => x.key === sel.key);
      if (!n || n.nodeRole === 'start' || n.nodeRole === 'end') return;
      mutate(d => ({ ...d, nodes: d.nodes.filter((x: any) => x.key !== sel.key), edges: d.edges.filter((e: any) => e.fromKey !== sel.key && e.toKey !== sel.key) }));
    } else mutate(d => ({ ...d, edges: d.edges.filter((_: any, i: number) => i !== sel.index) })); setSel(null); };

  const relayout = (d: any) => ({ ...d, nodes: wfRelayoutAll(d.nodes, d.edges) }); const autoLayout = () => mutate(relayout); const isRework = (e: any) => (e.kind || 'flow') === 'rework'; const flatten = (d: any) => ({
    name: String(d.name || '').trim() || graph.name, description: d.description || '', defaultL1AgentId: d.defaultL1AgentId || undefined, nodes: d.nodes.map((n: any) => ({
      key: n.key, name: n.name || n.key, nodeRole: n.nodeRole, kind: n.nodeRole === 'normal' ? n.kind : 'marker',
      x: Math.round(Number(n.x) || 0), y: Math.round(Number(n.y) || 0), prompt: n.prompt || '', outcome: n.outcome || undefined,
      assigneeKind: n.nodeRole === 'normal' ? (n.assigneeKind || (n.kind === 'human' ? 'human' : 'agent')) : undefined,
      agentId: n.nodeRole === 'normal' && n.assigneeKind !== 'l1_owner' ? (n.agentId || undefined) : undefined, skills: strListOf(n.skills), models: strListOf(n.models),
      ownedSkills: (n.ownedSkills || []).map((s: any) => (s.files && Object.keys(s.files).length ? { name: s.name, files: s.files } : { name: s.name })), configJson: n.configJson || '{}', })),
    edges: d.edges.map((e: any) => ({ fromKey: e.fromKey, toKey: e.toKey, kind: e.kind || 'flow', label: e.label || '', guardJson: isRework(e) ? (e.guardJson || undefined) : undefined, maxIterations: isRework(e) ? Math.max(1, Number(e.maxIterations) || 1) : undefined })),
  });

  const persist = async () => {const next = relayout(draftRef.current); draftRef.current = next; setDraft(next); const r = await act('graph.save', { versionId: versionRef.current, ...flatten(next) }, false);
    if (!r.ok && /immutable|Published/i.test(r.error || '')) {setToast({ text: tr('toast.newDraftOpened') });
      const nd = await act('graph.newDraft', { graphId: graph.id }, false); if (!nd.ok) return nd; const fresh = (latestStateOf(scopeKey)?.graphs || []).find((x: any) => x.id === graph.id);
      if (!fresh?.versionId) return { ok: false, error: tr('workflows.editor.newDraftMissing') };
      versionRef.current = fresh.versionId; setVersion(fresh.version); setStatus('draft'); setBaseVersion(fresh.version - 1);
      return act('graph.save', { versionId: versionRef.current, ...flatten(draftRef.current) }, false); }
    return r; };
  const saveDraft = async () => { setBusy(true); const r = await persist(); setBusy(false); if (r.ok) { setDirty(false); setToast({ text: tr('toast.draftSaved') }); } return r; }; const publish = async () => {
    const { errors } = wfValidate(draftRef.current, agents || []);
    if (errors.length) { setToast({ text: tr('workflows.editor.publishBlockedToast', { first: errors[0] }), kind: 'error' }); return; }
    setBusy(true); const s = await persist(); if (!s.ok) { setBusy(false); return; }
    const pr = await act('graph.publish', { versionId: versionRef.current }, false); setBusy(false);
    if (pr.ok) { setDirty(false); onPublished?.(graph.id); } };

  const { checks } = useMemo(() => wfValidate(draft, agents || []), [draft, agents]);
  return {draft, sel, setSel, dirty, busy, version, status, baseVersion, checks, canUndo: undoRef.current.length > 0, canRedo: redoRef.current.length > 0,
    mutate, undo, redo, beginDrag, moveNode, patchNode, patchEdge, addNode, addEdge, removeSelection, autoLayout, saveDraft, publish, }; }
