import React, { useState, useEffect, useMemo } from 'react';
import { tr } from '../../i18n';
import { strListOf, wfGuardText, wfGuardJson, formatModelOption } from '../../lib/format';
import * as FK from '../../components/FormKit';
import type { UiRow } from '../../lib/types';
import { Avatar } from '../../components/Avatar';
import { PromptField } from '../../components/Modal';
import { KindAgentIco, KindCollabIco, KindHumanIco } from '../../components/Icons';

import { l1OwnerOf, resolveNodeAgent } from '../../lib/text-utils';
import { SessionAgentInline, displayAgentForSession, sessionLabelOf, sessionOrderOf } from './SessionManageModal';

/* v0.4 M7：Fld 改为 FormKit.Field 别名（label/hint/error 位统一），调用语法保持不变。 */
const Fld = ({ label, children, hint, error }: UiRow) => <FK.Field label={label} hint={hint} error={error}>{children}</FK.Field>;
const AgentSelectField = ({ label, agent, fallback, name, desc, placeholder, onOpen, compact }: UiRow) => (
  compact
    ? <FK.SearchPick compact onOpen={onOpen} ariaLabel={label} />
    : <Fld label={label}><FK.SearchPick onOpen={onOpen} name={name || ''} desc={desc || ''} placeholder={placeholder || ''}
        ariaLabel={label} avatar={agent ? <Avatar agent={agent} size={18} /> : null} fallback={fallback || '·'} /></Fld>
);

export function WorkflowInspector({ draft, agents, checks, sel, onSelect, mutate, patchNode, patchEdge, addEdge, removeSelection, onOpenPicker, onOpenSkillConfig, onError, onNewSession, onManageSessions }: UiRow) {
  const [addTarget, setAddTarget] = useState(''); useEffect(() => { setAddTarget(''); }, [sel]);
  const list = agents || [], l1Owner = useMemo(() => l1OwnerOf(draft, list), [draft, list]);
  const agentName = (a: UiRow) => a ? (a.displayName || a.name) : '', roleOf = (a: UiRow) => String(a?.name || '').trim() || tr('workflows.inspector.noRole');
  const nodeName = (key: string) => (draft.nodes.find((n: UiRow) => n.key === key) || {}).name || key;
  const sessions = draft.sessions || [];
  /* v0.4 M9/M10：与 WorkflowCanvas 共用 shared/l1-owner.resolveNodeAgent——换 L1 后双端同步实时更新。 */
  const currentAgent = (n: UiRow) => resolveNodeAgent(n, draft, list, sessions).agent;
  const selectedNode = sel?.kind === 'node' ? draft.nodes.find((n: UiRow) => n.key === sel.key) : null, selectedEdge = sel?.kind === 'edge' ? draft.edges[sel.index] : null;
  /* v0.4 M5：类型与会话联动——每种节点类型只允许绑对应 kind 的会话；类型切换后原会话不再合法时
     自动清空为「未选择会话」并轻提示（不静默保留非法绑定）。 */
  const allowedSessionKinds = (k: string) => k === 'human' ? ['human'] : ['agent', 'l1_owner'];
  const changeKind = (n: UiRow, kind: string) => {
    if (kind !== 'agent' && kind !== 'human' && kind !== 'collab') return;
    const cur = currentAgent(n), patch: UiRow = { kind };
    if (kind === 'human') { patch.assigneeKind = 'human'; if (cur && cur.kind !== 'human') patch.agentId = null; }
    else { patch.assigneeKind = (kind === 'agent' && n.assigneeKind === 'l1_owner') ? 'l1_owner' : 'agent'; if (cur && cur.kind === 'human') patch.agentId = null; }
    const sess = sessionOf(n);
    if (sess && !allowedSessionKinds(kind).includes(sess.kind)) { patch.sessionKey = null; onError(tr('workflows.sessionClearedOnType')); }
    patchNode(n.key, patch);
  };

  /* 会话助手（被 changeKind / SessionField / renderBoundAgent / 只读表格共用）。 */
  const sessionOf = (n: UiRow) => sessions.find((s: UiRow) => s.key === n.sessionKey) || null;
  const sessionLabel = sessionLabelOf;
  const sessionOrder = useMemo(() => sessionOrderOf(draft, list), [draft, list]);
  const agentSessions = () => sessions.filter((s: UiRow) => s.kind === 'agent' || s.kind === 'l1_owner');
  const humanSessions = () => sessions.filter((s: UiRow) => s.kind === 'human');
  const SessionField = ({ n, extraControl }: { n: UiRow; extraControl?: UiRow }) => {
    const cur = sessionOf(n), isHuman = n.kind === 'human';
    const dangling = !cur && n.agentId && !list.find((a: UiRow) => a.id === n.agentId);
    return (
      <FK.FieldBlock label={tr('workflows.sessionField')}
        value={cur ? renderBoundAgent(cur, cur.kind === 'l1_owner') : undefined}
        control={<>
          <FK.Select value={n.sessionKey || ''} ariaLabel={tr('workflows.sessionField')}
            onChange={(v: string) => { if (v === '__new') { onNewSession?.(n.key); return; } const s = sessions.find((x: UiRow) => x.key === v); if (s) bindSession(n, s); }}>
            <option value="">{tr('workflows.sessionUnassigned')}</option>
            {cur ? <option value={cur.key}>{sessionLabel(cur)}</option> : null}
            {isHuman ? humanSessions().sort(sessionOrder).filter((s: UiRow) => s.key !== cur?.key).map((s: UiRow) => <option key={s.key} value={s.key}>{sessionLabel(s)}</option>)
              : <>{agentSessions().sort(sessionOrder).filter((s: UiRow) => s.key !== cur?.key).map((s: UiRow) => <option key={s.key} value={s.key}>{sessionLabel(s)}</option>)}
                <option value="__new">{tr('workflows.sessionNew')}</option></>}
          </FK.Select>
          {extraControl || null}
        </>}
        hint={cur ? tr('workflows.sessionReuse', { name: sessionLabel(cur) }) : undefined}
        error={dangling ? tr('workflows.sessionAgentDeleted') : undefined} />);
  };

  const bindSession = (n: UiRow, s: UiRow) => patchNode(n.key, s.kind === 'l1_owner' ? { sessionKey: 'l1', assigneeKind: 'l1_owner', agentId: null }
    : { sessionKey: s.key, assigneeKind: s.kind === 'human' ? 'human' : 'agent', agentId: s.agentId || null });

  /* v0.4 M9：Edge Edit 与 Node/Workflow 同一套 FieldBlock 三槽位；值区显示当前值，控件为选择/输入；
     危险操作（删除边）与「清除选择」同区但 danger 置右。 */
  const renderEdge = (e: UiRow, index: number) => (<>
    <h3>{tr('workflows.inspector.edgeProps')}</h3>
    <FK.FieldBlock label={tr('canvas.edgeFrom')}
      value={<FK.ValueText primary={nodeName(e.fromKey)} />}
      control={<FK.Select value={e.fromKey} onChange={(v: string) => patchEdge(index, { fromKey: v })} ariaLabel={tr('canvas.edgeFrom')}>{draft.nodes.filter((n: UiRow) => n.nodeRole !== 'end').map((n: UiRow) => <option key={n.key} value={n.key}>{n.name || n.key}</option>)}</FK.Select>} />
    <FK.FieldBlock label={tr('canvas.edgeTo')}
      value={<FK.ValueText primary={nodeName(e.toKey)} />}
      control={<FK.Select value={e.toKey} onChange={(v: string) => patchEdge(index, { toKey: v })} ariaLabel={tr('canvas.edgeTo')}>{draft.nodes.filter((n: UiRow) => n.nodeRole !== 'start').map((n: UiRow) => <option key={n.key} value={n.key}>{n.name || n.key}</option>)}</FK.Select>} />
    <FK.FieldBlock label={tr('workflows.inspector.typeLabel')}
      value={<FK.ValueText primary={tr((e.kind || 'flow') === 'rework' ? 'workflows.inspector.kindRework' : 'workflows.inspector.kindFlow')} />}
      control={<FK.Select value={e.kind || 'flow'} onChange={(v: string) => patchEdge(index, v === 'rework' ? { kind: 'rework', maxIterations: Number(e.maxIterations) || 1 } : { kind: 'flow', guardJson: '', maxIterations: 0 })}><option value="flow">{tr('workflows.inspector.kindFlow')}</option><option value="rework">{tr('workflows.inspector.kindRework')}</option></FK.Select>} />
    {(e.kind || 'flow') === 'rework' ? (<>
      <FK.FieldBlock label={tr('workflows.inspector.guardField')}
        value={<FK.ValueText primary={wfGuardText(e.guardJson) || tr('common.unset')} />}
        control={<FK.TextArea value={wfGuardText(e.guardJson)} rows={2} placeholder={tr('workflows.inspector.guardPlaceholder')} onChange={(v: string) => patchEdge(index, { guardJson: wfGuardJson(v) })} ariaLabel={tr('workflows.inspector.guardField')} />} />
      <FK.FieldBlock label={tr('workflows.inspector.maxIterField')}
        value={<FK.ValueText primary={String(e.maxIterations || 1)} />}
        control={<FK.TextInput value={e.maxIterations || 1} onChange={(v: string) => patchEdge(index, { maxIterations: Math.max(1, Number(v) || 1) })} ariaLabel={tr('workflows.inspector.maxIterField')} />} />
      <div className="pl-fk-hint">{tr('workflows.inspector.reworkHint')}</div></>) : null}
    <FK.FieldBlock label={tr('workflows.inspector.labelField')}
      value={<FK.ValueText primary={e.label || tr('common.unset')} />}
      control={<FK.TextInput value={e.label || ''} onChange={(v: string) => patchEdge(index, { label: v })} ariaLabel={tr('workflows.inspector.labelField')} />} />
    <FK.ButtonRow>
      <button className="pl-mini" onClick={() => onSelect(null)}>{tr('workflows.inspector.clearSelection')}</button>
      <button className="pl-mini danger" onClick={removeSelection}>{tr('workflows.inspector.deleteEdge')}</button></FK.ButtonRow></>);
  const renderBoundAgent = (s: UiRow, isL1Session: boolean) => {
    const agent = displayAgentForSession(s, draft, list);
    return (
      <div className="pl-card pl-bound-agent" data-bound-agent={s.key} style={{ padding: 8 }}>
        <div className="pl-flex" style={{ gap: 8 }}>
          <Avatar agent={agent} size={22} />
          <span>{agentName(agent)}</span>
          <span className="pl-muted pl-mono" style={{ marginLeft: 'auto' }}>{agent.name}</span>
          {isL1Session ? <span className="pl-badge L1">{tr('canvas.l1Badge')}</span> : null}
        </div>
        <div className="pl-agent-note" style={{ marginTop: 4 }}>{tr('workflows.sessionField')} {s.name || s.key}</div>
      </div>);
  };

  const renderNode = (n: UiRow) => {
    const marker = n.nodeRole === 'start' || n.nodeRole === 'end', outs = draft.edges.map((e: UiRow, i: number) => ({ e, i })).filter((x: UiRow) => x.e.fromKey === n.key);
    const assigned = currentAgent(n);
    const curSession = sessionOf(n);
    const isL1 = n.assigneeKind === 'l1_owner' || !n.agentId;
    const l1Agent = isL1 ? l1Owner.agent : null;
    const promptLabel = tr(!marker && n.kind === 'human' ? 'workflows.inspector.noteField' : 'workflows.inspector.promptField');
    /* v0.4 M10 排版契约：名称 → 类型 → 会话 → 提示词 → Skills → 出边（模型已迁至会话，不在节点编辑）。 */
    return (<>
      <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{marker ? tr(n.nodeRole === 'start' ? 'workflows.inspector.startNode' : 'workflows.inspector.endNode') : tr('workflows.inspector.nodeProps')}
        <button className="pl-mini" style={{ marginLeft: 'auto' }} onClick={() => onSelect(null)} title={tr('workflows.inspector.toWorkflowEdit')}>{tr('workflows.inspector.toWorkflowEdit')}</button></h3>
      <FK.FieldBlock label={tr('agents.nameField')} control={<FK.TextInput value={n.name} onChange={(v: string) => patchNode(n.key, { name: v })} ariaLabel={tr('agents.nameField')} />} />
      {marker ? <div className="hint">{tr(n.nodeRole === 'start' ? 'workflows.inspector.startDesc' : 'workflows.inspector.endDesc')}</div>
        : <FK.FieldBlock label={tr('workflows.inspector.typeLabel')} control={<FK.Segment value={n.kind} ariaLabel={tr('workflows.inspector.typeLabel')} onChange={(v: string) => changeKind(n, v)}
            options={[{ value: 'agent', label: tr('workflows.kind.agent'), icon: <KindAgentIco size={16} /> }, { value: 'human', label: tr('workflows.kind.human'), icon: <KindHumanIco size={16} /> }, { value: 'collab', label: tr('workflows.kind.collab'), icon: <KindCollabIco size={16} /> }]} />} />}
      {n.nodeRole === 'end' ? <Fld label={tr('workflows.inspector.outcomeField')}><FK.Select value={n.outcome || 'success'} onChange={(v: string) => patchNode(n.key, { outcome: v })} ariaLabel={tr('workflows.inspector.outcomeField')}><option value="success">success</option><option value="cancel">cancel</option><option value="abort">abort</option></FK.Select></Fld> : null}
      {!marker && (n.kind === 'agent' || n.kind === 'collab') ? <SessionField n={n} extraControl={!curSession
        ? (<AgentSelectField label={tr('workflows.inspector.assignField')} agent={isL1 ? l1Agent : assigned} fallback="L1"
            name={isL1 ? (l1Owner.name || tr('workflows.editor.currentL1')) : (assigned ? agentName(assigned) : (n.agentName || tr('workflows.inspector.assignedShared')))}
            desc={isL1 ? tr('canvas.l1Badge') : (assigned ? roleOf(assigned) : '')} placeholder={tr('workflows.inspector.assignField')} onOpen={() => onOpenPicker({ mode: 'agent', nodeKey: n.key })} />)
        : null} /> : null}
      {!marker && n.kind === 'human' ? <SessionField n={n} extraControl={!curSession
        ? (<AgentSelectField label={tr('workflows.inspector.assignHumanLabel')} agent={assigned} fallback="·" name={assigned ? agentName(assigned) : (n.agentName || '')} desc={assigned ? roleOf(assigned) : ''} placeholder={tr('workflows.inspector.humanPlaceholder')} onOpen={() => onOpenPicker({ mode: 'human', nodeKey: n.key })} />)
        : null} /> : null}
      {/* v0.4 M8 三槽位：提示词（省略值区，200px 大框） */}
      <FK.FieldBlock label={promptLabel} control={<div className="pl-fk-prompt"><PromptField value={n.prompt || ''} height={200} onChange={(v: string) => patchNode(n.key, { prompt: v })} ariaLabel={promptLabel} /></div>} />
      {/* v0.4 M10：Skills（独有项主题色边框且不显示无效 ×；引用项带可用 ×；模型已迁至会话管理）。 */}
      {marker || n.kind !== 'human' ? (
        <FK.FieldBlock label={tr('workflows.inspector.skillsLabel')}
          value={<FK.Chips items={(n.ownedSkills || []).map((o: UiRow) => ({ key: 'own:' + o.name, label: o.name, owned: true }))
            .concat(strListOf(n.skills).filter((sk: string) => !(n.ownedSkills || []).some((o: UiRow) => o.name === sk)).map((sk: string) => ({ key: sk, label: sk, onRemove: () => patchNode(n.key, { skills: strListOf(n.skills).filter((x: string) => x !== sk) }), removeLabel: tr('agents.removeSkill', { s: sk }) }))) } emptyText={tr('workflows.inspector.emptySkills')} />}
          control={<FK.AddAction label={tr('workflows.inspector.configSkill')} onClick={() => onOpenSkillConfig(n.key)} />} />
      ) : null}
      {/* v0.4 M8：出边合并为一块——value=边列表（无出边给空态），control=添加出边（默认 flow） */}
      {marker ? <div className="hint">{tr('workflows.inspector.markerRunsByL1')}</div> : (
        <FK.FieldBlock label={tr('workflows.inspector.outEdges')}
          value={outs.length ? <FK.RowList ariaLabel={tr('workflows.inspector.outEdges')}>{outs.map(({ e, i }: UiRow) => (
            <FK.Row key={i} keyId={i} primary={<button className="edge-row" onClick={() => onSelect({ kind: 'edge', index: i })}>{tr('workflows.inspector.outEdgeItem', { target: nodeName(e.toKey), kind: (e.kind || 'flow') === 'rework' ? tr('gate.rework') + (e.maxIterations ? ` ≤${e.maxIterations}` : '') : 'flow' })}</button>} />))}</FK.RowList>
            : <FK.ValueText primary={tr('workflows.inspector.noOutEdges')} />}
          control={<><FK.Select value={addTarget} onChange={(v: string) => setAddTarget(v)} ariaLabel={tr('workflows.inspector.addOutEdge')}><option value="">{tr('workflows.inspector.targetPlaceholder')}</option>{draft.nodes.filter((x: UiRow) => x.key !== n.key && x.nodeRole !== 'start').map((x: UiRow) => <option key={x.key} value={x.key}>{x.name || x.key}</option>)}</FK.Select>
            <FK.AddAction label={tr('common.add')} disabled={!addTarget} onClick={() => { if (addTarget) addEdge(n.key, addTarget, 'flow'); setAddTarget(''); }} /></>} />)}
      <FK.ButtonRow><button className="pl-mini" onClick={() => onSelect(null)}>{tr('workflows.inspector.clearSelection')}</button>{!marker ? <button className="pl-mini danger" onClick={removeSelection}>{tr('workflows.inspector.deleteNode')}</button> : null}</FK.ButtonRow></>);
  };

  const ownerAgent = list.find((a: UiRow) => a.id === draft.defaultL1AgentId) || null;
  /* v0.4 M6 排版契约：名称 → 描述 → 任务负责人 → 概览 pills → 会话 → 校验（添加节点入口移回画布工具条）。 */
  const renderGraph = () => (<>
    <FK.FieldBlock label={tr('agents.nameField')} control={<FK.TextInput value={draft.name} onChange={(v: string) => mutate((d: UiRow) => ({ ...d, name: v }))} ariaLabel={tr('agents.nameField')} />} />
    <FK.FieldBlock label={tr('tasks.descLabel')} control={<FK.TextArea value={draft.description} rows={8} className="pl-wf-desc" placeholder={tr('workflows.inspector.namePlaceholder')} onChange={(v: string) => mutate((d: UiRow) => ({ ...d, description: v }))} ariaLabel={tr('tasks.descLabel')} />} />
    <FK.FieldBlock label={tr('workflows.inspector.ownerLabel')}
      value={ownerAgent ? <FK.ValueEntity avatar={<Avatar agent={ownerAgent} size={22} />} name={agentName(ownerAgent)} slug={ownerAgent.name} /> : <FK.ValueText primary={tr('workflows.inspector.assignedShared')} />}
      control={<button className="pl-button pl-owner-change" onClick={() => onOpenPicker({ mode: 'owner' })}>{tr('workflows.inspector.changeOwner')}</button>} />
    <div className="stat" style={{ fontSize: 'var(--pl-font-micro)' }}><span className="pill">{tr('workflows.nodeCount', { n: draft.nodes.length })}</span><span className="pill">{tr('workflows.reworkCount', { n: draft.edges.filter((e: UiRow) => (e.kind || 'flow') === 'rework').length })}</span></div>
    {renderSessions()}
    <FK.FieldBlock label={tr('workflows.inspector.validationTitle')} value={<div className="check">{checks.map((c: UiRow) => <span key={c.key} className={c.ok ? 'ok' : 'bad'} title={c.reason}>{`${c.ok ? '✓' : '✗'} ${c.label}`}</span>)}</div>} />
  </>);
  /* v0.4 M10：Workflow Edit 会话区为只读样式表格（会话名 + 头像/Name/ID + 默认模型）+ 「管理会话」按钮开弹框。 */
  const renderSessions = () => {
    return (
      <FK.Section title={tr('workflows.sessionsTitle')} ariaLabel={tr('workflows.sessionsTitle')}
        actions={<button type="button" className="pl-mini pl-manage-sessions-btn" onClick={() => onManageSessions?.()}>{tr('workflows.manageSessions')}</button>}>
        <table className="pl-session-table" aria-label={tr('workflows.sessionsTitle')}>
          <thead>
            <tr>
              <th>{tr('workflows.sessionColSession')}</th>
              <th>{tr('workflows.sessionColModel')}</th>
            </tr>
          </thead>
          <tbody>
            {[...sessions].sort(sessionOrder).map((s: UiRow) => {
              const isL1 = s.kind === 'l1_owner' || s.key === 'l1';
              const isHuman = s.kind === 'human';
              const agent = displayAgentForSession(s, draft, list);
              const modelText = isHuman ? '—' : (s.model ? formatModelOption(s.model) : tr('workflows.sessionModelInherit'));
              return (
                <tr key={s.key} className="pl-session-tr" data-session-row={s.key}>
                  <td className="pl-session-td-main">
                    <div className="pl-session-tr-name" title={sessionLabel(s)}>
                      <span className="txt">{sessionLabel(s)}</span>
                      {isL1 ? <span className="pl-badge L1">L1</span> : null}
                    </div>
                    <SessionAgentInline agent={agent} size={16} />
                  </td>
                  <td className="pl-session-td-model" title={s.model || modelText}>
                    <span className={s.model ? 'pl-mono' : 'pl-muted'}>{modelText}</span>
                  </td>
                </tr>);
            })}
          </tbody>
        </table>
      </FK.Section>);
  };
  /* v0.4 M6：会话管理区只在 Workflow Edit 渲染；Node/Edge Edit 不出现。 */
  return <aside className="pl-wf-inspector" aria-label={tr('workflows.inspector.title')}>{selectedEdge ? renderEdge(selectedEdge, sel.index) : (selectedNode ? renderNode(selectedNode) : renderGraph())}</aside>;
}
