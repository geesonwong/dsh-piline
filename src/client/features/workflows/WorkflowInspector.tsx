import React, { useState, useEffect, useMemo } from 'react';
import { tr } from '../../i18n';
import { strListOf, wfGuardText, wfGuardJson } from '../../lib/format';
import { Avatar } from '../../components/Avatar';
import { AssetFields } from '../../components/AssetFields';
import { PromptField } from '../../components/PromptEditor';
import { l1OwnerOf } from '../../../shared/l1-owner';

const Fld = ({ label, children }: any) => <div className="field"><label>{label}</label>{children}</div>;
const AgentSelectField = ({ label, agent, fallback, name, desc, placeholder, onOpen }: any) => (
  <Fld label={label}><button type="button" className="pl-wf-agentctl" aria-haspopup="dialog" aria-label={label} title={name || placeholder || ''} onClick={onOpen}>
    {agent ? <Avatar agent={agent} size={18} /> : (name ? <span className="pl-avatar pl-avatar-fallback">{fallback || '·'}</span> : null)}
    {name ? <span className="n">{name}</span> : <span className="ph">{placeholder || ''}</span>}{name && desc ? <span className="d">{desc}</span> : null}<span className="caret" aria-hidden="true">▾</span></button></Fld>
);

export function WorkflowInspector({ draft, agents, catalog, checks, sel, onSelect, mutate, patchNode, patchEdge, addNode, addEdge, removeSelection, onOpenPicker, onOpenSkillConfig, onError, onNewSession, renameSession, removeSession }: any) {
  const [addTarget, setAddTarget] = useState(''); useEffect(() => { setAddTarget(''); }, [sel]);
  const list = agents || [], l1Owner = useMemo(() => l1OwnerOf(draft, list), [draft, list]);
  const agentName = (a: any) => a ? (a.displayName || a.name) : '', roleOf = (a: any) => String(a?.name || '').trim() || tr('workflows.inspector.noRole');
  const currentAgent = (n: any) => list.find((a: any) => a.id === n.agentId) || null, nodeName = (key: string) => (draft.nodes.find((n: any) => n.key === key) || {}).name || key;
  const selectedNode = sel?.kind === 'node' ? draft.nodes.find((n: any) => n.key === sel.key) : null, selectedEdge = sel?.kind === 'edge' ? draft.edges[sel.index] : null;
  /* v0.4 M5：类型与会话联动——每种节点类型只允许绑对应 kind 的会话；类型切换后原会话不再合法时
     自动清空为「未选择会话」并轻提示（不静默保留非法绑定）。 */
  const allowedSessionKinds = (k: string) => k === 'human' ? ['human'] : ['agent', 'l1_owner'];
  const changeKind = (n: any, kind: string) => {
    if (kind !== 'agent' && kind !== 'human' && kind !== 'collab') return;
    const cur = currentAgent(n), patch: any = { kind };
    if (kind === 'human') { patch.assigneeKind = 'human'; if (cur && cur.kind !== 'human') patch.agentId = null; }
    else { patch.assigneeKind = (kind === 'agent' && n.assigneeKind === 'l1_owner') ? 'l1_owner' : 'agent'; if (cur && cur.kind === 'human') patch.agentId = null; }
    const sess = sessionOf(n);
    if (sess && !allowedSessionKinds(kind).includes(sess.kind)) { patch.sessionKey = null; onError(tr('workflows.sessionClearedOnType')); }
    patchNode(n.key, patch);
  };

  const renderEdge = (e: any, index: number) => (<>
    <h3>{tr('workflows.inspector.edgeProps')}</h3>
    <Fld label={tr('canvas.edgeFrom')}><select value={e.fromKey} onChange={ev => patchEdge(index, { fromKey: ev.target.value })}>{draft.nodes.filter((n: any) => n.nodeRole !== 'end').map((n: any) => <option key={n.key} value={n.key}>{n.name || n.key}</option>)}</select></Fld>
    <Fld label={tr('canvas.edgeTo')}><select value={e.toKey} onChange={ev => patchEdge(index, { toKey: ev.target.value })}>{draft.nodes.filter((n: any) => n.nodeRole !== 'start').map((n: any) => <option key={n.key} value={n.key}>{n.name || n.key}</option>)}</select></Fld>
    <Fld label={tr('workflows.inspector.typeLabel')}><select value={e.kind || 'flow'} onChange={ev => patchEdge(index, ev.target.value === 'rework' ? { kind: 'rework', maxIterations: Number(e.maxIterations) || 1 } : { kind: 'flow', guardJson: '', maxIterations: 0 })}><option value="flow">{tr('workflows.inspector.kindFlow')}</option><option value="rework">{tr('workflows.inspector.kindRework')}</option></select></Fld>
    {(e.kind || 'flow') === 'rework' ? (<>
      <Fld label={tr('workflows.inspector.guardField')}><input value={wfGuardText(e.guardJson)} placeholder={tr('workflows.inspector.guardPlaceholder')} onChange={ev => patchEdge(index, { guardJson: wfGuardJson(ev.target.value) })} /></Fld>
      <Fld label={tr('workflows.inspector.maxIterField')}><input type="number" min={1} value={e.maxIterations || 1} onChange={ev => patchEdge(index, { maxIterations: Math.max(1, Number(ev.target.value) || 1) })} /></Fld>
      <div className="hint">{tr('workflows.inspector.reworkHint')}</div></>) : null}
    <Fld label={tr('workflows.inspector.labelField')}><input value={e.label || ''} onChange={ev => patchEdge(index, { label: ev.target.value })} /></Fld>
    <div className="acts" style={{ marginTop: 4 }}><button className="pl-mini" onClick={() => onSelect(null)}>{tr('workflows.inspector.clearSelection')}</button><button className="pl-mini" onClick={removeSelection}>{tr('workflows.inspector.deleteEdge')}</button></div></>);

  /* v0.4 M3：会话字段——会话优先；选已有会话后 Agent 只读（复用 XX）；真人只绑真人会话；
     l1_owner 会话显示为「任务负责人（XX）」；绑定已软删 Agent 且无会话的节点标红提示。 */
  const sessions = draft.sessions || [];
  const sessionOf = (n: any) => sessions.find((s: any) => s.key === n.sessionKey) || null;
  const bindSession = (n: any, s: any) => patchNode(n.key, s.kind === 'l1_owner' ? { sessionKey: 'l1', assigneeKind: 'l1_owner', agentId: null }
    : { sessionKey: s.key, assigneeKind: s.kind === 'human' ? 'human' : 'agent', agentId: s.agentId || null });
  /* v0.4.2：v22 起会话默认名自带层级与 slug（`L1 auditor` / `L2 developer` / `human`），
     显示直接用存下来的名字；Agent 身份另由管理区/下拉的 Agent 列（头像 + 显示名 + slug）表达，
     不再拼「名字 · 显示名」，否则会出现 `L2 pm · Luna（PM）` 这种重复。 */
  const sessionAgent = (s: any) => list.find((a: any) => a.id === s.agentId) || null;
  const sessionParts = (s: any) => ({ primary: String(s.name || s.key || ''), secondary: '' });
  const sessionLabel = (s: any) => { const p = sessionParts(s); return p.secondary ? `${p.primary} · ${p.secondary}` : p.primary; };
  /* v0.4 M4：下拉与管理区统一排序——l1 → human → agent（按 Agent 显示名，再按创建序 key）。 */
  const sessionOrder = (a: any, b: any) => {
    const rank = (x: any) => x.kind === 'l1_owner' ? 0 : x.kind === 'human' ? 1 : 2;
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    if (a.kind === 'agent' && b.kind === 'agent') {
      const an = agentName(sessionAgent(a)) || '', bn = agentName(sessionAgent(b)) || '';
      if (an !== bn) return an.localeCompare(bn);
    }
    return String(a.key).localeCompare(String(b.key));
  };
  const agentSessions = () => sessions.filter((s: any) => s.kind === 'agent' || s.kind === 'l1_owner');
  const humanSessions = () => sessions.filter((s: any) => s.kind === 'human');
  const SessionField = ({ n }: { n: any }) => {
    const cur = sessionOf(n), isHuman = n.kind === 'human', isL1Node = n.assigneeKind === 'l1_owner' || (!n.sessionKey && !n.agentId);
    const dangling = !cur && n.agentId && !list.find((a: any) => a.id === n.agentId);
    return (<>
      <Fld label={tr('workflows.sessionField')}>
        <select value={n.sessionKey || ''} aria-label={tr('workflows.sessionField')}
          onChange={e => { const v = e.target.value; if (v === '__new') { onNewSession?.(n.key); return; } const s = sessions.find((x: any) => x.key === v); if (s) bindSession(n, s); }}>
          <option value="">{tr('workflows.sessionUnassigned')}</option>
          {cur ? <option value={cur.key}>{sessionLabel(cur)}</option> : null}
          {isHuman ? humanSessions().sort(sessionOrder).filter((s: any) => s.key !== cur?.key).map((s: any) => <option key={s.key} value={s.key}>{sessionLabel(s)}</option>)
            : <>{agentSessions().sort(sessionOrder).filter((s: any) => s.key !== cur?.key).map((s: any) => <option key={s.key} value={s.key}>{sessionLabel(s)}</option>)}
              <option value="__new">{tr('workflows.sessionNew')}</option></>}
        </select></Fld>
      {dangling ? <div className="pl-error">{tr('workflows.sessionAgentDeleted')}</div> : null}
    </>);
  };

  /* v0.4 M6：只读 Agent 卡——选定会话后展示会话绑定的 Agent（头像 + 显示名 + Slug），不可编辑不可点选。 */
  const renderBoundAgent = (s: any, isL1Session: boolean) => {
    const agent = sessionAgent(s) || (isL1Session ? l1Owner.agent : null);
    return (
      <div className="pl-card pl-bound-agent" data-bound-agent={s.key} style={{ padding: 8 }}>
        <div className="pl-flex" style={{ gap: 8 }}>
          {agent ? <Avatar agent={agent} size={22} /> : null}
          <span>{agent ? agentName(agent) : tr('agents.kindHuman')}</span>
          {agent ? <span className="pl-muted pl-mono" style={{ marginLeft: 'auto' }}>{agent.name}</span> : null}
          {isL1Session ? <span className="pl-badge L1">{tr('canvas.l1Badge')}</span> : null}
        </div>
        <div className="pl-agent-note" style={{ marginTop: 4 }}>{tr('workflows.sessionField')} {s.name || s.key}</div>
      </div>);
  };

  const renderNode = (n: any) => {
    const marker = n.nodeRole === 'start' || n.nodeRole === 'end', outs = draft.edges.map((e: any, i: number) => ({ e, i })).filter((x: any) => x.e.fromKey === n.key);
    const assigned = currentAgent(n);
    const curSession = sessionOf(n);
    const isL1 = n.assigneeKind === 'l1_owner' || !n.agentId;
    const l1Agent = isL1 ? l1Owner.agent : null;
    const promptLabel = tr(!marker && n.kind === 'human' ? 'workflows.inspector.noteField' : 'workflows.inspector.promptField');
    /* v0.4 M6 排版契约：名称 → 类型 → 会话 → 提示词 → Skill → 默认模型 → 出边 → 添加出边（受守卫锁定）。 */
    return (<>
      <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{marker ? tr(n.nodeRole === 'start' ? 'workflows.inspector.startNode' : 'workflows.inspector.endNode') : tr('workflows.inspector.nodeProps')}
        <button className="pl-mini" style={{ marginLeft: 'auto' }} onClick={() => onSelect(null)} title={tr('workflows.inspector.toWorkflowEdit')}>{tr('workflows.inspector.toWorkflowEdit')}</button></h3>
      <Fld label={tr('agents.nameField')}><input value={n.name} onChange={e => patchNode(n.key, { name: e.target.value })} /></Fld>
      {marker ? <div className="hint">{tr(n.nodeRole === 'start' ? 'workflows.inspector.startDesc' : 'workflows.inspector.endDesc')}</div>
        : <Fld label={tr('workflows.inspector.typeLabel')}><select value={n.kind} aria-label={tr('workflows.inspector.typeLabel')} onChange={e => changeKind(n, e.target.value)}><option value="agent">{tr('workflows.kind.agent')}</option><option value="human">{tr('workflows.kind.human')}</option><option value="collab">{tr('workflows.kind.collab')}</option></select></Fld>}
      {n.nodeRole === 'end' ? <Fld label={tr('workflows.inspector.outcomeField')}><select value={n.outcome || 'success'} onChange={e => patchNode(n.key, { outcome: e.target.value })}><option value="success">success</option><option value="cancel">cancel</option><option value="abort">abort</option></select></Fld> : null}
      {!marker && (n.kind === 'agent' || n.kind === 'collab') ? <>
        <SessionField n={n} />
        {curSession ? renderBoundAgent(curSession, curSession.kind === 'l1_owner')
          : <AgentSelectField label={tr('workflows.inspector.assignField')} agent={isL1 ? l1Agent : assigned} fallback="L1"
              name={isL1 ? (l1Owner.name || tr('workflows.editor.currentL1')) : (assigned ? agentName(assigned) : (n.agentName || tr('workflows.inspector.assignedShared')))}
              desc={isL1 ? tr('canvas.l1Badge') : (assigned ? roleOf(assigned) : '')} placeholder={tr('workflows.inspector.assignField')} onOpen={() => onOpenPicker({ mode: 'agent', nodeKey: n.key })} />}</> : null}
      {!marker && n.kind === 'human' ? <>
        <SessionField n={n} />
        {curSession ? renderBoundAgent(curSession, false)
          : <AgentSelectField label={tr('workflows.inspector.assignHumanLabel')} agent={assigned} fallback="·" name={assigned ? agentName(assigned) : (n.agentName || '')} desc={assigned ? roleOf(assigned) : ''} placeholder={tr('workflows.inspector.humanPlaceholder')} onOpen={() => onOpenPicker({ mode: 'human', nodeKey: n.key })} />}</> : null}
      {!curSession && !marker ? <div className="hint">{tr('workflows.sessionReuse', { name: sessionLabel(curSession) })}</div> : null}
      <Fld label={promptLabel}><PromptField value={n.prompt || ''} height={160} onChange={(v: string) => patchNode(n.key, { prompt: v })} ariaLabel={promptLabel} /></Fld>
      {/* 2026-12-10 决定：开始/结束节点与业务节点同形，也要能配 Skill 与模型（marker 由 L1 执行生命周期规程）。 */}
      {marker || n.kind !== 'human' ? <AssetFields showModels={true} skillsFirst={true} models={strListOf(n.models)} skills={strListOf(n.skills)} ownedSkills={n.ownedSkills || []} catalog={catalog}
        emptyModelsText={tr('workflows.inspector.emptyModels')} emptySkillsText={tr('workflows.inspector.emptySkills')} modelPlaceholder={tr('workflows.inspector.modelPlaceholder')} skillsLabel={tr('workflows.inspector.skillsLabel')}
        onChangeModels={(models: string[]) => patchNode(n.key, { models })} onChangeSkills={(skills: string[]) => patchNode(n.key, { skills })} onOpenSkillConfig={() => onOpenSkillConfig(n.key)} onError={onError} /> : null}
      {marker ? <div className="hint">{tr('workflows.inspector.markerRunsByL1')}</div> : (<>
        <div className="sec">{tr('workflows.inspector.outEdges')}</div>
        <div style={{ display: 'grid', gap: 4 }}>{outs.length ? outs.map(({ e, i }: any) => (
          <button key={i} className="edge-row" onClick={() => onSelect({ kind: 'edge', index: i })}>{tr('workflows.inspector.outEdgeItem', { target: nodeName(e.toKey), kind: (e.kind || 'flow') === 'rework' ? tr('gate.rework') + (e.maxIterations ? ` ≤${e.maxIterations}` : '') : 'flow' })}</button>))
          : <span className="hint">{tr('workflows.inspector.noOutEdges')}</span>}</div>
        <Fld label={tr('workflows.inspector.addOutEdge')}><div className="pl-wf-inline">
          <select value={addTarget} onChange={e => setAddTarget(e.target.value)}><option value="">{tr('workflows.inspector.targetPlaceholder')}</option>{draft.nodes.filter((x: any) => x.key !== n.key && x.nodeRole !== 'start').map((x: any) => <option key={x.key} value={x.key}>{x.name || x.key}</option>)}</select>
          <button className="pl-mini" disabled={!addTarget} onClick={() => { if (addTarget) addEdge(n.key, addTarget, 'flow'); setAddTarget(''); }}>{tr('common.add')}</button></div></Fld></>)}
      <div className="acts" style={{ marginTop: 4 }}><button className="pl-mini" onClick={() => onSelect(null)}>{tr('workflows.inspector.clearSelection')}</button>{!marker ? <button className="pl-mini" onClick={removeSelection}>{tr('workflows.inspector.deleteNode')}</button> : null}</div></>);
  };

  const ownerAgent = list.find((a: any) => a.id === draft.defaultL1AgentId) || null;
  /* v0.4 M6 排版契约：名称 → 描述 → 任务负责人 → 概览 pills → 会话 → 校验（添加节点入口移回画布工具条）。 */
  const renderGraph = () => (<>
    <Fld label={tr('agents.nameField')}><input value={draft.name} onChange={e => mutate((d: any) => ({ ...d, name: e.target.value }))} /></Fld>
    <Fld label={tr('tasks.descLabel')}><textarea value={draft.description} placeholder={tr('workflows.inspector.namePlaceholder')} onChange={e => mutate((d: any) => ({ ...d, description: e.target.value }))} /></Fld>
    <AgentSelectField label={tr('workflows.inspector.ownerLabel')} agent={ownerAgent} name={ownerAgent ? agentName(ownerAgent) : (draft.defaultL1AgentId ? (draft.defaultL1Name || tr('workflows.inspector.assignedShared')) : '')} desc={ownerAgent ? roleOf(ownerAgent) : ''} placeholder={tr('workflows.inspector.pickAgent')} onOpen={() => onOpenPicker({ mode: 'owner' })} />
    <div className="stat" style={{ fontSize: 'var(--pl-font-micro)' }}><span className="pill">{tr('workflows.nodeCount', { n: draft.nodes.length })}</span><span className="pill">{tr('workflows.reworkCount', { n: draft.edges.filter((e: any) => (e.kind || 'flow') === 'rework').length })}</span></div>
    {renderSessions()}
    <div className="sec">{tr('workflows.inspector.validationTitle')}</div><div className="check">{checks.map((c: any) => <span key={c.key} className={c.ok ? 'ok' : 'bad'} title={c.reason}>{`${c.ok ? '✓' : '✗'} ${c.label}`}</span>)}</div>
  </>);
  /* v0.4 M3：会话管理区——改名即时同步所有引用节点；被引用不可删（先解绑 N 个节点）；l1 固定不可删。 */
  const renderSessions = () => {
    const usageOf = (key: string) => draft.nodes.filter((n: any) => n.sessionKey === key).length;
    return (<div className="sec pl-session-mgr" aria-label={tr('workflows.sessionsTitle')}>
      <div className="sec">{tr('workflows.sessionsTitle')}</div>
      {[...sessions].sort(sessionOrder).map((s: any) => {
        const used = usageOf(s.key), fixed = s.kind === 'l1_owner' || s.key === 'l1', agent = list.find((a: any) => a.id === s.agentId) || null;
        return (
          <div key={s.key} className="pl-session-row" data-session={s.key}>
            <SessionName name={sessionLabel(s)} editable={true} onCommit={(v: string) => renameSession(s.key, v)} />
            <span className="pl-session-agent">{s.kind === 'agent' && agent ? <><Avatar agent={agent} size={16} />{s.name !== agentName(agent) ? <span className="pl-muted">{agentName(agent)}</span> : null}<span className="pl-muted pl-mono">{agent.name}</span></> : (fixed ? tr('canvas.l1Badge') : (s.kind === 'human' ? tr('agents.kindHuman') : ''))}</span>
            <span className="hint">{tr('workflows.sessionUsedBy', { n: used })}</span>
            <button className="pl-mini" disabled={fixed || used > 0} title={fixed ? tr('workflows.sessionL1Fixed') : (used > 0 ? tr('workflows.sessionDeleteBlocked', { n: used }) : tr('common.delete'))}
              onClick={() => removeSession(s.key)} aria-label={tr('common.delete')}>{tr('common.delete')}</button>
          </div>);
      })}
    </div>);
  };
  /* v0.4 M6：会话管理区只在 Workflow Edit 渲染；Node/Edge Edit 不出现。 */
  return <aside className="pl-wf-inspector" aria-label={tr('workflows.inspector.title')}>{selectedEdge ? renderEdge(selectedEdge, sel.index) : (selectedNode ? renderNode(selectedNode) : renderGraph())}</aside>;
}

/* 会话名：点击进入行内编辑，Enter/失焦提交，Esc 取消（改名即时同步所有引用节点）。 */
function SessionName({ name, editable, onCommit }: any) {
  const [editing, setEditing] = React.useState(false), [val, setVal] = React.useState(name);
  React.useEffect(() => { setVal(name); }, [name]);
  if (!editable) return <span className="pl-session-name fixed">{name}</span>;
  if (!editing) return <button type="button" className="pl-session-name" title={name} onClick={() => { setVal(name); setEditing(true); }}>{name}</button>;
  return <input className="pl-input" value={val} autoFocus aria-label={name} onChange={e => setVal(e.target.value)}
    onKeyDown={e => { if (e.key === 'Enter') { onCommit(val.trim() || name); setEditing(false); } if (e.key === 'Escape') setEditing(false); }}
    onBlur={() => { onCommit(val.trim() || name); setEditing(false); }} />;
}
