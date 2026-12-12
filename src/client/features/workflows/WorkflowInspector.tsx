import React, { useState, useEffect, useMemo } from 'react';
import { tr } from '../../i18n';
import { strListOf, wfGuardText, wfGuardJson, isShared } from '../../lib/format';
import { catalogModelOptions } from '../../lib/format';
import * as FK from '../../components/FormKit';
import { Avatar } from '../../components/Avatar';
import { AgentCombo } from '../../components/AssetFields';
import { KindAgentIco, KindCollabIco, KindHumanIco } from '../../components/Icons';
import { PromptField } from '../../components/PromptEditor';
import { l1OwnerOf } from '../../../shared/l1-owner';

/* v0.4 M7：Fld 改为 FormKit.Field 别名（label/hint/error 位统一），调用语法保持不变。 */
const Fld = ({ label, children, hint, error }: any) => <FK.Field label={label} hint={hint} error={error}>{children}</FK.Field>;
const AgentSelectField = ({ label, agent, fallback, name, desc, placeholder, onOpen, compact }: any) => (
  compact
    ? <FK.SearchPick compact onOpen={onOpen} ariaLabel={label} />
    : <Fld label={label}><FK.SearchPick onOpen={onOpen} name={name || ''} desc={desc || ''} placeholder={placeholder || ''}
        ariaLabel={label} avatar={agent ? <Avatar agent={agent} size={18} /> : null} fallback={fallback || '·'} /></Fld>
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
    <FK.FieldBlock label={tr('canvas.edgeFrom')} control={<FK.Select value={e.fromKey} onChange={(v: string) => patchEdge(index, { fromKey: v })} ariaLabel={tr('canvas.edgeFrom')}>{draft.nodes.filter((n: any) => n.nodeRole !== 'end').map((n: any) => <option key={n.key} value={n.key}>{n.name || n.key}</option>)}</FK.Select>} />
    <FK.FieldBlock label={tr('canvas.edgeTo')} control={<FK.Select value={e.toKey} onChange={(v: string) => patchEdge(index, { toKey: v })} ariaLabel={tr('canvas.edgeTo')}>{draft.nodes.filter((n: any) => n.nodeRole !== 'start').map((n: any) => <option key={n.key} value={n.key}>{n.name || n.key}</option>)}</FK.Select>} />
    <FK.FieldBlock label={tr('workflows.inspector.typeLabel')} control={<FK.Select value={e.kind || 'flow'} onChange={(v: string) => patchEdge(index, v === 'rework' ? { kind: 'rework', maxIterations: Number(e.maxIterations) || 1 } : { kind: 'flow', guardJson: '', maxIterations: 0 })}><option value="flow">{tr('workflows.inspector.kindFlow')}</option><option value="rework">{tr('workflows.inspector.kindRework')}</option></FK.Select>} />
    {(e.kind || 'flow') === 'rework' ? (<>
      <FK.FieldBlock label={tr('workflows.inspector.guardField')} control={<FK.TextInput value={wfGuardText(e.guardJson)} placeholder={tr('workflows.inspector.guardPlaceholder')} onChange={(v: string) => patchEdge(index, { guardJson: wfGuardJson(v) })} ariaLabel={tr('workflows.inspector.guardField')} />} />
      <FK.FieldBlock label={tr('workflows.inspector.maxIterField')} control={<FK.TextInput value={e.maxIterations || 1} onChange={(v: string) => patchEdge(index, { maxIterations: Math.max(1, Number(v) || 1) })} ariaLabel={tr('workflows.inspector.maxIterField')} />} />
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
  const SessionField = ({ n, extraControl }: { n: any; extraControl?: any }) => {
    const cur = sessionOf(n), isHuman = n.kind === 'human';
    const dangling = !cur && n.agentId && !list.find((a: any) => a.id === n.agentId);
    return (
      <FK.FieldBlock label={tr('workflows.sessionField')}
        value={cur ? renderBoundAgent(cur, cur.kind === 'l1_owner') : undefined}
        control={<>
          <FK.Select value={n.sessionKey || ''} ariaLabel={tr('workflows.sessionField')}
            onChange={(v: string) => { if (v === '__new') { onNewSession?.(n.key); return; } const s = sessions.find((x: any) => x.key === v); if (s) bindSession(n, s); }}>
            <option value="">{tr('workflows.sessionUnassigned')}</option>
            {cur ? <option value={cur.key}>{sessionLabel(cur)}</option> : null}
            {isHuman ? humanSessions().sort(sessionOrder).filter((s: any) => s.key !== cur?.key).map((s: any) => <option key={s.key} value={s.key}>{sessionLabel(s)}</option>)
              : <>{agentSessions().sort(sessionOrder).filter((s: any) => s.key !== cur?.key).map((s: any) => <option key={s.key} value={s.key}>{sessionLabel(s)}</option>)}
                <option value="__new">{tr('workflows.sessionNew')}</option></>}
          </FK.Select>
          {extraControl || null}
        </>}
        hint={cur ? tr('workflows.sessionReuse', { name: sessionLabel(cur) }) : undefined}
        error={dangling ? tr('workflows.sessionAgentDeleted') : undefined} />);
  };

  function ModelCombo({ n, catalog, onError }: any) {
  const [modelInput, setModelInput] = React.useState('');
  const models = strListOf(n.models);
  const pick = (o: any) => { const v = String(o?.value || '').trim(); setModelInput(''); if (!v || models.includes(v)) return; patchNode(n.key, { models: [...models, v] }); };
  return <AgentCombo value={modelInput} onChange={setModelInput} options={catalogModelOptions(catalog)} placeholder={tr('workflows.inspector.modelPlaceholder')} ariaLabel={tr('agents.modelSearchLabel')} onPick={pick} />;
}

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
      {/* v0.4 M8：Skill（ValueChips 分组：环节独有在前 → 引用在后；control=添加入口开配置弹框）与模型（空态=沿用 L1） */}
      {marker || n.kind !== 'human' ? (<>
        <FK.FieldBlock label={tr('workflows.inspector.skillsLabel')} value={<FK.ValueChips groups={[
          { label: tr('workflows.inspector.ownedGroup'), items: (n.ownedSkills || []).map((o: any) => ({ key: o.name, label: o.name })) },
          { label: tr('workflows.inspector.refGroup'), items: strListOf(n.skills).filter((sk: string) => !(n.ownedSkills || []).some((o: any) => o.name === sk)).map((sk: string) => ({ key: sk, label: sk, onRemove: () => patchNode(n.key, { skills: strListOf(n.skills).filter((x: string) => x !== sk) }), removeLabel: tr('agents.removeSkill', { s: sk }) })) },
        ]} emptyText={tr('workflows.inspector.emptySkills')} />} control={<FK.AddAction label={tr('workflows.inspector.addSkill')} onClick={() => onOpenSkillConfig(n.key)} />} />
        <FK.FieldBlock label={tr('agents.modelField')} value={strListOf(n.models).length
          ? <FK.ValueChips groups={[{ items: strListOf(n.models).map((m: string, i: number) => ({ key: m, label: m, def: i === 0 ? tr('agents.modelDefault') : undefined, onRemove: () => patchNode(n.key, { models: strListOf(n.models).filter((x: string) => x !== m) }), removeLabel: tr('agents.removeModel', { m }) })) }]} />
          : <FK.ValueText primary={tr('workflows.inspector.modelInherit')} />}
          control={<ModelCombo n={n} catalog={catalog} onError={onError} />} />
      </>) : null}
      {/* v0.4 M8：出边合并为一块——value=边列表（无出边给空态），control=添加出边（默认 flow） */}
      {marker ? <div className="hint">{tr('workflows.inspector.markerRunsByL1')}</div> : (
        <FK.FieldBlock label={tr('workflows.inspector.outEdges')}
          value={outs.length ? <FK.RowList ariaLabel={tr('workflows.inspector.outEdges')}>{outs.map(({ e, i }: any) => (
            <FK.Row key={i} keyId={i} primary={<button className="edge-row" onClick={() => onSelect({ kind: 'edge', index: i })}>{tr('workflows.inspector.outEdgeItem', { target: nodeName(e.toKey), kind: (e.kind || 'flow') === 'rework' ? tr('gate.rework') + (e.maxIterations ? ` ≤${e.maxIterations}` : '') : 'flow' })}</button>} />))}</FK.RowList>
            : <FK.ValueText primary={tr('workflows.inspector.noOutEdges')} />}
          control={<><FK.Select value={addTarget} onChange={(v: string) => setAddTarget(v)} ariaLabel={tr('workflows.inspector.addOutEdge')}><option value="">{tr('workflows.inspector.targetPlaceholder')}</option>{draft.nodes.filter((x: any) => x.key !== n.key && x.nodeRole !== 'start').map((x: any) => <option key={x.key} value={x.key}>{x.name || x.key}</option>)}</FK.Select>
            <FK.AddAction label={tr('common.add')} disabled={!addTarget} onClick={() => { if (addTarget) addEdge(n.key, addTarget, 'flow'); setAddTarget(''); }} /></>} />)}
      <FK.ButtonRow><button className="pl-mini" onClick={() => onSelect(null)}>{tr('workflows.inspector.clearSelection')}</button>{!marker ? <button className="pl-mini danger" onClick={removeSelection}>{tr('workflows.inspector.deleteNode')}</button> : null}</FK.ButtonRow></>);
  };

  const ownerAgent = list.find((a: any) => a.id === draft.defaultL1AgentId) || null;
  /* v0.4 M6 排版契约：名称 → 描述 → 任务负责人 → 概览 pills → 会话 → 校验（添加节点入口移回画布工具条）。 */
  const renderGraph = () => (<>
    <FK.FieldBlock label={tr('agents.nameField')} control={<FK.TextInput value={draft.name} onChange={(v: string) => mutate((d: any) => ({ ...d, name: v }))} ariaLabel={tr('agents.nameField')} />} />
    <FK.FieldBlock label={tr('tasks.descLabel')} control={<FK.TextArea value={draft.description} rows={4} placeholder={tr('workflows.inspector.namePlaceholder')} onChange={(v: string) => mutate((d: any) => ({ ...d, description: v }))} ariaLabel={tr('tasks.descLabel')} />} />
    <FK.FieldBlock label={tr('workflows.inspector.ownerLabel')}
      value={ownerAgent ? <FK.ValueEntity avatar={<Avatar agent={ownerAgent} size={22} />} name={agentName(ownerAgent)} slug={ownerAgent.name} /> : <FK.ValueText primary={tr('workflows.inspector.assignedShared')} />}
      control={<AgentSelectField compact label={tr('workflows.inspector.ownerLabel')} agent={ownerAgent} name={ownerAgent ? agentName(ownerAgent) : (draft.defaultL1AgentId ? (draft.defaultL1Name || tr('workflows.inspector.assignedShared')) : '')} desc={ownerAgent ? roleOf(ownerAgent) : ''} placeholder={tr('workflows.inspector.pickAgent')} onOpen={() => onOpenPicker({ mode: 'owner' })} />} />
    <div className="stat" style={{ fontSize: 'var(--pl-font-micro)' }}><span className="pill">{tr('workflows.nodeCount', { n: draft.nodes.length })}</span><span className="pill">{tr('workflows.reworkCount', { n: draft.edges.filter((e: any) => (e.kind || 'flow') === 'rework').length })}</span></div>
    {renderSessions()}
    <FK.FieldBlock label={tr('workflows.inspector.validationTitle')} value={<div className="check">{checks.map((c: any) => <span key={c.key} className={c.ok ? 'ok' : 'bad'} title={c.reason}>{`${c.ok ? '✓' : '✗'} ${c.label}`}</span>)}</div>} />
  </>);
  /* v0.4 M3：会话管理区——改名即时同步所有引用节点；被引用不可删（先解绑 N 个节点）；l1 固定不可删。 */
  const renderSessions = () => {
    const usageOf = (key: string) => draft.nodes.filter((n: any) => n.sessionKey === key).length;
    return (
      <FK.Section title={tr('workflows.sessionsTitle')} ariaLabel={tr('workflows.sessionsTitle')}>
        <FK.RowList ariaLabel={tr('workflows.sessionsTitle')}>
          {[...sessions].sort(sessionOrder).map((s: any) => {
            const used = usageOf(s.key), fixed = s.kind === 'l1_owner' || s.key === 'l1', agent = list.find((a: any) => a.id === s.agentId) || null;
            return (
              <FK.Row key={s.key} keyId={s.key}
                primary={<SessionName name={sessionLabel(s)} editable={true} onCommit={(v: string) => renameSession(s.key, v)} />}
                secondary={<>
                  {(() => {
                    /* 每种会话都要能看出「它属于哪个 Agent」：agent 会话看自己的 Agent，
                       l1 会话看任务负责人，真人会话看真人。 */
                    const shown = agent || (fixed ? l1Owner.agent : null) || (s.kind === 'human' ? (list.find((a: any) => a.kind === 'human' && !isShared(a.id)) || null) : null);
                    return <>
                      {shown ? <><Avatar agent={shown} size={16} /><span>{agentName(shown)}</span><span className="pl-mono">{shown.name}</span></> : null}
                      {fixed ? <span className="pl-badge L1">{tr('canvas.l1Badge')}</span> : null}
                      {s.kind === 'human' && !shown ? <span>{tr('agents.kindHuman')}</span> : null}
                    </>;
                  })()}
                  <span>{tr('workflows.sessionUsedBy', { n: used })}</span></>}
                trailing={<button className="pl-mini danger" disabled={fixed || used > 0} title={fixed ? tr('workflows.sessionL1Fixed') : (used > 0 ? tr('workflows.sessionDeleteBlocked', { n: used }) : tr('common.delete'))}
                  onClick={() => removeSession(s.key)} aria-label={tr('common.delete')}>{tr('common.delete')}</button>} />);
          })}
        </FK.RowList>
      </FK.Section>);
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
