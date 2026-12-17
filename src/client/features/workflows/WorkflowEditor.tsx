import React, { useState, useEffect, useRef } from 'react';
import type { UiRow } from '../../lib/types';
import { tr, useLang } from '../../i18n';
import { strListOf, isShared, srcTagOf } from '../../lib/format';
import { fetchCatalog, skillAction } from '../../store/api';
import { BackIcon, NodeKindIcon } from '../../components/Icons';
import { Avatar } from '../../components/Avatar';
import { Modal } from '../../components/Modal';
import { SkillConfigDialog } from '../../components/SkillConfigDialog';
import { useWorkflowDraft } from './useWorkflowDraft';
import { WorkflowCanvas } from './WorkflowCanvas';
import { WorkflowInspector } from './WorkflowInspector';
import { useResize } from '../../store/piline-store';
import { SessionManageModal } from './SessionManageModal';

function isTypingTarget(el: EventTarget | null) {
  if (!el) return false; const t = el as unknown as UiRow, tag = String(t.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable === true) return true;
  try { return !!t.closest?.('[contenteditable="true"],[contenteditable=""],[role="textbox"]'); } catch { return false; }
}

export function WorkflowEditor({ scope, graph, agents, act, setToast, onClose, onPublished, ctx, sessionId }: UiRow) {
  useLang();
  const wf = useWorkflowDraft({ scope, graph, agents, act, setToast, onPublished }), { draft, sel, setSel, dirty, busy, version, status, baseVersion, checks } = wf;
  const [confirmExit, setConfirmExit] = useState(false), [fullscreen, setFullscreen] = useState(false), [picker, setPicker] = useState<{ mode: string; nodeKey?: string } | null>(null);
  const [catalog, setCatalog] = useState<{ providers: UiRow[]; skills: UiRow[] }>({ providers: [], skills: [] }), [skillTarget, setSkillTarget] = useState<string | null>(null), [sessionModalOpen, setSessionModalOpen] = useState(false), [width, setWidth] = useState(1200);
  const rootRef = useRef<HTMLDivElement>(null), fsRef = useRef(false);

  useResize(rootRef, () => setWidth(rootRef.current?.clientWidth || 1200), []);
  const layoutApi = typeof ctx?.layout?.openRightbar === 'function' ? ctx.layout : null;
  const toggleFs = (next: boolean) => { if (layoutApi) try { layoutApi.openRightbar(!next, next); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } fsRef.current = next; setFullscreen(next); };
  useEffect(() => () => { if (fsRef.current) toggleFs(false); }, []);
  useEffect(() => { if (!fullscreen) return; const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !picker && !skillTarget && !sessionModalOpen) { e.stopPropagation(); toggleFs(false); } }; window.addEventListener('keydown', onKey, true); return () => window.removeEventListener('keydown', onKey, true); }, [fullscreen, picker, skillTarget, sessionModalOpen]);
  useEffect(() => { setPicker(null); }, [sel]);
  useEffect(() => { let alive = true; fetchCatalog(sessionId).then(d => { if (alive && d) setCatalog(d); }).catch(() => {}); return () => { alive = false; }; }, [sessionId]);

  const requestClose = () => (dirty ? setConfirmExit(true) : onClose()), saveAndExit = async () => { if ((await wf.saveDraft()).ok) onClose(); };
  useEffect(() => {
    const inEditor = () => { const r = rootRef.current, a = document.activeElement; return !!(r && a && (r === a || r.contains(a))); };
    const onKey = (e: KeyboardEvent) => {
      if (picker || skillTarget || sessionModalOpen) return; const typing = isTypingTarget(document.activeElement) || isTypingTarget(e.target);
      if (e.key === 'Escape') { if (typing || (!confirmExit && !inEditor())) return; e.preventDefault(); confirmExit ? setConfirmExit(false) : requestClose(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && inEditor() && sel) { e.preventDefault(); wf.removeSelection(); }
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [dirty, sel, confirmExit, draft, picker, skillTarget, sessionModalOpen]);

  const agentName = (a: UiRow) => a ? (a.displayName || a.name) : '';
  const applyPick = (choice: UiRow) => {
    const cur = picker; setPicker(null); if (!cur?.mode) return;
    if (cur.mode === 'owner') { if (choice?.agent) wf.mutate((d: UiRow) => ({ ...d, defaultL1AgentId: choice.agent.id, defaultL1Name: agentName(choice.agent) })); return; }
    if (!cur.nodeKey) return;
    if (choice?.l1) wf.patchNode(cur.nodeKey, { assigneeKind: 'l1_owner', agentId: null });
    else if (choice?.agent) {
      /* v0.4 M3：「＋ 新建会话」——选定 Agent 后自动建会话（默认名 = Agent 显示名，同 Agent 重名自动 2/3），并把节点绑上。 */
      if (cur.mode === 'newSession') { wf.addSession(choice.agent, cur.nodeKey); return; }
      wf.patchNode(cur.nodeKey, cur.mode === 'human' ? { agentId: choice.agent.id, assigneeKind: 'human' } : { assigneeKind: 'agent', agentId: choice.agent.id });
    }
  };
  const pickerNode = picker?.nodeKey ? draft.nodes.find((n: UiRow) => n.key === picker.nodeKey) || null : null;
  const pickerCurrentKey = picker ? (picker.mode === 'owner' ? draft.defaultL1AgentId : (picker.mode === 'agent' && (!pickerNode || pickerNode.assigneeKind === 'l1_owner' || !pickerNode.agentId) ? '__l1' : (pickerNode?.agentId || ''))) : '';
  const defaultL1Agent = (agents || []).find((a: UiRow) => a.id === draft.defaultL1AgentId) || null, skillNode = skillTarget ? draft.nodes.find((n: UiRow) => n.key === skillTarget) : null;
  const allOk = checks.every((c: { ok: boolean }) => c.ok), firstFail = checks.find((c: { ok: boolean }) => !c.ok), failCount = checks.filter((c: { ok: boolean }) => !c.ok).length;
  const fsLabel = tr(fullscreen ? 'workflows.editor.exitFullscreen' : 'workflows.editor.fullscreen'), ws = scope === 'workspace';

  return (<div className={'pl-wf-editor' + (width < 1080 ? ' compact' : '') + (fullscreen ? ' fs' : '')} ref={rootRef} role="region" aria-label={tr('workflows.editor.title', { name: draft.name || graph.name })}>
    <div className="pl-wf-editor-head">
      <button className="pl-button pl-icon-btn" onClick={requestClose} aria-label={tr('nav.backWorkflows')} title={tr('nav.backWorkflows')}><BackIcon /></button>
      <div className="pl-wf-editor-title"><span className="t" title={draft.name}>{draft.name || graph.name}</span><span className="pl-wf-ver">{`v${version}`}</span>
        <span className={'pl-badge' + (status === 'published' ? ' L1' : '')}>{status === 'published' ? tr('workflows.badgePublished', { n: version }) : ((baseVersion || (version > 1 ? version - 1 : null)) ? tr('workflows.badgeDraftBased', { n: baseVersion || (version - 1) }) : tr('workflows.filterDraft'))}</span>
        {dirty ? <span className="pl-wf-dirty">{tr('workflows.editor.unsaved')}</span> : null}</div>
      <div className="pl-spacer" />
      <button className="pl-button" disabled={busy || !wf.canUndo} onClick={wf.undo} title={tr('workflows.editor.undo')}>{tr('workflows.editor.undo')}</button>
      <button className="pl-button" disabled={busy || !wf.canRedo} onClick={wf.redo} title={tr('workflows.editor.redo')}>{tr('workflows.editor.redo')}</button>
      <button className="pl-button pl-icon-btn" onClick={() => toggleFs(!fullscreen)} aria-pressed={fullscreen} aria-label={fsLabel} title={fsLabel}>
        <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          {fullscreen ? <><path d="M6 2v4H2" /><path d="M14 6h-4V2" /><path d="M10 14v-4h4" /><path d="M2 10h4v4" /></>
            : <><path d="M2 6V2h4" /><path d="M10 2h4v4" /><path d="M14 10v4h-4" /><path d="M6 14H2v-4" /></>}</svg></button>
      <button className="pl-button" disabled={busy} onClick={wf.saveDraft}>{tr('workflows.editor.saveDraft')}</button>
      <button className="pl-button primary" disabled={busy || !allOk} title={allOk ? tr('workflows.editor.publishAria') : tr('workflows.editor.publishBlockedAria', { reason: firstFail?.reason || '' })} onClick={wf.publish}>{tr('common.publish')}</button></div>
    {confirmExit ? <div className="pl-wf-confirm"><span>{tr('workflows.editor.exitConfirm')}</span><span className="pl-spacer" />
      <button className="pl-button primary" disabled={busy} onClick={saveAndExit}>{tr('workflows.editor.saveExit')}</button>
      <button className="pl-button danger" disabled={busy} onClick={onClose}>{tr('workflows.editor.discard')}</button>
      <button className="pl-button" onClick={() => setConfirmExit(false)}>{tr('common.cancel')}</button></div> : null}
    <div className="pl-wf-editor-body"><div className="pl-wf-canvas-main">
      <div className="pl-wf-canvas-tools">
        <button className="pl-mini" onClick={wf.autoLayout} title={tr('workflows.editor.autoLayoutAria')}>{tr('workflows.editor.autoLayout')}</button>
        <button className="pl-mini" onClick={() => wf.addNode('agent')}>{tr('workflows.inspector.addAgentNode')}</button><button className="pl-mini" onClick={() => wf.addNode('human')}>{tr('workflows.inspector.addHumanNode')}</button>
        <span className="pl-kind-legend" role="list" aria-label={tr('workflows.kindLegend')}><NodeKindIcon kind="agent" size={10} /><NodeKindIcon kind="human" size={10} /><NodeKindIcon kind="collab" size={10} /></span><span className="pl-spacer" />
        <button className={'pl-wf-check-pill ' + (allOk ? 'ok' : 'bad')} onClick={() => setSel(null)} title={allOk ? tr('workflows.publishable') : tr('workflows.fixCount', { n: failCount, first: firstFail?.reason || '' })}>{allOk ? tr('workflows.publishable') : `${tr('workflows.inspector.validationTitle')} ${failCount}`}</button></div>
      <WorkflowCanvas nodes={draft.nodes} edges={draft.edges} agents={agents || []} sessions={draft.sessions} editable={true} selected={sel} onSelect={setSel} defaultL1={draft} onMoveStart={wf.beginDrag} onMove={wf.moveNode} onConnect={(from: string, to: string) => wf.addEdge(from, to, 'flow')} onAvatarPick={(key: string) => setPicker({ mode: 'agent', nodeKey: key })} /></div>
      <WorkflowInspector draft={draft} agents={agents || []} checks={checks} sel={sel} onSelect={setSel} mutate={wf.mutate} patchNode={wf.patchNode} patchEdge={wf.patchEdge} addEdge={wf.addEdge} removeSelection={wf.removeSelection} onOpenPicker={setPicker} onOpenSkillConfig={setSkillTarget} onError={(text: string) => setToast({ text, kind: 'error' })} onNewSession={(nodeKey: string) => setPicker({ mode: 'newSession', nodeKey })} onManageSessions={() => setSessionModalOpen(true)} /></div>
    {picker ? <AgentPicker title={tr(picker.mode === 'owner' ? 'workflows.inspector.ownerLabel' : (picker.mode === 'human' ? 'workflows.inspector.assignHumanLabel' : (picker.mode === 'newSession' ? 'workflows.sessionNew' : 'workflows.inspector.assignField')))} scope={scope} agents={agents || []} mode={picker.mode} currentL1={defaultL1Agent ? agentName(defaultL1Agent) : (draft.defaultL1Name || '')} currentKey={pickerCurrentKey} onPick={applyPick} onClose={() => setPicker(null)} /> : null}
    {sessionModalOpen ? <SessionManageModal draft={draft} agents={agents || []} catalog={catalog} renameSession={wf.renameSession} removeSession={wf.removeSession} setSessionModel={wf.setSessionModel} onClose={() => setSessionModalOpen(false)} /> : null}
    {skillNode ? <SkillConfigDialog scope={scope} skills={strListOf(skillNode.skills)} ownedSkills={skillNode.ownedSkills || []} catalog={catalog} ownerRef={ws ? { kind: 'node', graphName: graph.name, nodeKey: skillNode.key } : null}
      getWorkspaceSkill={ws ? (name: string) => skillAction('workspace', 'skill.get', { name }, sessionId) : undefined} saveWorkspaceSkill={ws ? (payload: UiRow) => skillAction('workspace', 'skill.save', payload, sessionId) : undefined}
      deleteWorkspaceSkill={ws ? (name: string) => skillAction('workspace', 'skill.delete', { name, owner: { kind: 'node', graphName: graph.name, nodeKey: skillNode.key } }, sessionId) : undefined}
      onApply={(r: { skills: string[]; ownedSkills: UiRow[] }) => wf.patchNode(skillNode.key, { skills: r.skills, ownedSkills: r.ownedSkills })} onClose={() => setSkillTarget(null)} /> : null}</div>);
}

/* ===== Agent / 人类选择弹框（原 AgentPicker.tsx） ===== */
export function AgentPicker({ title, scope, agents, mode, currentL1, currentKey, onPick, onClose }: UiRow) {
  const [q, setQ] = useState(''), needle = q.trim().toLowerCase();
  const pool = (agents || []).filter((a: UiRow) => !isShared(a.id) && (mode === 'human' ? a.kind === 'human' : a.kind !== 'human'));
  const list = !needle ? pool : pool.filter((a: UiRow) => [a.displayName, a.name, a.role].join(' ').toLowerCase().includes(needle));
  const row = (key: string, agent: UiRow | null, label: string, desc: string, tag: string | null, on: boolean, pick: () => void) => (
    <button key={key} type="button" role="option" aria-selected={on} className={'pl-wf-agentsel-row' + (on ? ' on' : '')} onClick={pick}>
      {agent ? <Avatar agent={agent} size={32} /> : <span className="pl-avatar pl-avatar-fallback">L1</span>}
      <span className="who"><span className="n">{label}</span>{desc ? <span className="r">{desc}</span> : null}</span>{tag ? <span className="tag">{tag}</span> : null}</button>
  );
  const emptyText = needle ? tr('empty.noMatchAgents') : tr(mode === 'human' ? 'workflows.editor.noHumans' : 'empty.agentsGlobal');
  return (<Modal onClose={onClose} label={title} scope={true}><div className="pl-wf-agentsel"><h2>{title}</h2>
    <input className="pl-wf-agentsel-search" value={q} placeholder={tr('workflows.palette.searchPlaceholder')} aria-label={tr('workflows.palette.searchPlaceholder')} onChange={e => setQ(e.target.value)} />
    <div className="pl-wf-agentsel-list" role="listbox" aria-label={title}>
      {mode === 'agent' ? row('__l1', null, tr('workflows.editor.currentL1'), currentL1 || '', null, currentKey === '__l1', () => onPick({ l1: true })) : null}
      {list.map((a: UiRow) => row(a.id, a, a.displayName || a.name || '?', String(a.name || '').trim() || tr('workflows.inspector.noRole'), srcTagOf(a, scope), currentKey === a.id, () => onPick({ agent: a })))}
      {list.length ? null : <div className="empty"><strong>{emptyText}</strong>{mode === 'human' ? null : <span>{tr('empty.agentsGlobalHint')}</span>}</div>}</div></div></Modal>);
}
