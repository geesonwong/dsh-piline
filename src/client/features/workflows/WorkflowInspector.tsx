import React, { useState, useEffect, useMemo } from 'react';
import { tr } from '../../i18n';
import { strListOf, wfGuardText, wfGuardJson } from '../../lib/format';
import { Avatar } from '../../components/Avatar';
import { AssetFields } from '../../components/AssetFields';
import { PromptField } from '../../components/PromptEditor';
import { l1OwnerOf } from '../../../shared/l1-owner';

const Fld = ({ label, children }: any) => <div className="field"><label>{label}</label>{children}</div>; const AgentSelectField = ({ label, agent, fallback, name, desc, placeholder, onOpen }: any) => (<Fld label={label}>
    <button type="button" className="pl-wf-agentctl" aria-haspopup="dialog" aria-label={label} title={name || placeholder || ''} onClick={onOpen}>
      {agent ? <Avatar agent={agent} size={18} /> : (name ? <span className="pl-avatar pl-avatar-fallback">{fallback || '·'}</span> : null)}
      {name ? <span className="n">{name}</span> : <span className="ph">{placeholder || ''}</span>}
      {name && desc ? <span className="d">{desc}</span> : null}
      <span className="caret" aria-hidden="true">▾</span>
    </button>
  </Fld>);

export function WorkflowInspector({draft, agents, catalog, checks, sel, onSelect, mutate, patchNode, patchEdge, addNode, addEdge, removeSelection, onOpenPicker, onOpenSkillConfig, onError, }: any) {
  const [addTarget, setAddTarget] = useState(''); useEffect(() => { setAddTarget(''); }, [sel]);

  const list = agents || [], l1Owner = useMemo(() => l1OwnerOf(draft, list), [draft, list]); const agentName = (a: any) => a ? (a.displayName || a.name) : '';
  const roleOf = (a: any) => String(a?.role || '').trim() || tr('workflows.inspector.noRole'); const currentAgent = (n: any) => list.find((a: any) => a.id === n.agentId) || null;
  const nodeName = (key: string) => (draft.nodes.find((n: any) => n.key === key) || {}).name || key; const selectedNode = sel?.kind === 'node' ? draft.nodes.find((n: any) => n.key === sel.key) : null;
  const selectedEdge = sel?.kind === 'edge' ? draft.edges[sel.index] : null;

  const changeKind = (n: any, kind: string) => {if (kind !== 'agent' && kind !== 'human' && kind !== 'collab') return; const cur = currentAgent(n), patch: any = { kind };
    if (kind === 'human') { patch.assigneeKind = 'human'; if (cur && cur.kind !== 'human') patch.agentId = null; }
    else { patch.assigneeKind = (kind === 'agent' && n.assigneeKind === 'l1_owner') ? 'l1_owner' : 'agent'; if (cur && cur.kind === 'human') patch.agentId = null; }
    patchNode(n.key, patch); };

  const renderEdge = (e: any, index: number) => (<>
      <h3>{tr('workflows.inspector.edgeProps')}</h3>
      <Fld label={tr('canvas.edgeFrom')}><select value={e.fromKey} onChange={ev => patchEdge(index, { fromKey: ev.target.value })}>{draft.nodes.filter((n: any) => n.nodeRole !== 'end').map((n: any) => <option key={n.key} value={n.key}>{n.name || n.key}</option>)}</select></Fld>
      <Fld label={tr('canvas.edgeTo')}><select value={e.toKey} onChange={ev => patchEdge(index, { toKey: ev.target.value })}>{draft.nodes.filter((n: any) => n.nodeRole !== 'start').map((n: any) => <option key={n.key} value={n.key}>{n.name || n.key}</option>)}</select></Fld>
      <Fld label={tr('workflows.inspector.typeLabel')}>
        <select value={e.kind || 'flow'} onChange={ev => patchEdge(index, ev.target.value === 'rework' ? { kind: 'rework', maxIterations: Number(e.maxIterations) || 1 } : { kind: 'flow', guardJson: '', maxIterations: 0 })}>
          <option value="flow">{tr('workflows.inspector.kindFlow')}</option><option value="rework">{tr('workflows.inspector.kindRework')}</option>
        </select>
      </Fld>
      {(e.kind || 'flow') === 'rework' ? (<>
          <Fld label={tr('workflows.inspector.guardField')}><input value={wfGuardText(e.guardJson)} placeholder={tr('workflows.inspector.guardPlaceholder')} onChange={ev => patchEdge(index, { guardJson: wfGuardJson(ev.target.value) })} /></Fld>
          <Fld label={tr('workflows.inspector.maxIterField')}><input type="number" min={1} value={e.maxIterations || 1} onChange={ev => patchEdge(index, { maxIterations: Math.max(1, Number(ev.target.value) || 1) })} /></Fld>
          <div className="hint">{tr('workflows.inspector.reworkHint')}</div>
        </>) : null}
      <Fld label={tr('workflows.inspector.labelField')}><input value={e.label || ''} onChange={ev => patchEdge(index, { label: ev.target.value })} /></Fld>
      <div className="acts" style={{ marginTop: 4 }}><button className="pl-mini" onClick={() => onSelect(null)}>{tr('workflows.inspector.clearSelection')}</button><button className="pl-mini" onClick={removeSelection}>{tr('workflows.inspector.deleteEdge')}</button></div>
    </>);

  const renderNode = (n: any) => {const marker = n.nodeRole === 'start' || n.nodeRole === 'end'; const outs = draft.edges.map((e: any, i: number) => ({ e, i })).filter((x: any) => x.e.fromKey === n.key);
    const isL1 = n.assigneeKind === 'l1_owner' || !n.agentId, assigned = currentAgent(n); const l1Agent = isL1 ? l1Owner.agent : null;
    const promptLabel = tr(!marker && n.kind === 'human' ? 'workflows.inspector.noteField' : 'workflows.inspector.promptField');
    return (<>
        <h3>{marker ? tr(n.nodeRole === 'start' ? 'workflows.inspector.startNode' : 'workflows.inspector.endNode') : tr('workflows.inspector.nodeProps')}</h3>
        <Fld label={tr('agents.nameField')}><input value={n.name} onChange={e => patchNode(n.key, { name: e.target.value })} /></Fld>
        {marker ? <div className="hint">{tr(n.nodeRole === 'start' ? 'workflows.inspector.startDesc' : 'workflows.inspector.endDesc')}</div> : (<Fld label={tr('workflows.inspector.typeLabel')}>
            <select value={n.kind} aria-label={tr('workflows.inspector.typeLabel')} onChange={e => changeKind(n, e.target.value)}>
              <option value="agent">{tr('workflows.kind.agent')}</option><option value="human">{tr('workflows.kind.human')}</option><option value="collab">{tr('workflows.kind.collab')}</option>
            </select>
          </Fld>)}
        {n.nodeRole === 'end' ? <Fld label={tr('workflows.inspector.outcomeField')}><select value={n.outcome || 'success'} onChange={e => patchNode(n.key, { outcome: e.target.value })}><option value="success">success</option><option value="cancel">cancel</option><option value="abort">abort</option></select></Fld> : null}
        {!marker && (n.kind === 'agent' || n.kind === 'collab') ? (<AgentSelectField label={tr('workflows.inspector.assignField')} agent={isL1 ? l1Agent : assigned} fallback="L1" name={isL1 ? (l1Owner.name || tr('workflows.editor.currentL1')) : (assigned ? agentName(assigned) : (n.agentName || tr('workflows.inspector.assignedShared')))} desc={isL1 ? tr('canvas.l1Badge') : (assigned ? roleOf(assigned) : '')} placeholder={tr('workflows.inspector.assignField')} onOpen={() => onOpenPicker({ mode: 'agent', nodeKey: n.key })} />
        ) : null}
        {!marker && n.kind === 'human' ? (<AgentSelectField label={tr('workflows.inspector.assignHumanLabel')} agent={assigned} fallback="·" name={assigned ? agentName(assigned) : (n.agentName || '')} desc={assigned ? roleOf(assigned) : ''} placeholder={tr('workflows.inspector.humanPlaceholder')} onOpen={() => onOpenPicker({ mode: 'human', nodeKey: n.key })} />
        ) : null}
        {marker || n.kind !== 'human' ? (<React.Fragment key={n.key}>
            <AssetFields wrapped={true} models={strListOf(n.models)} skills={strListOf(n.skills)} ownedSkills={n.ownedSkills || []} catalog={catalog} emptyModelsText={tr('workflows.inspector.emptyModels')} emptySkillsText={tr('workflows.inspector.emptySkills')} modelPlaceholder={tr('workflows.inspector.modelPlaceholder')} skillsLabel={tr('workflows.inspector.skillsLabel')} onChangeModels={(models: string[]) => patchNode(n.key, { models })} onChangeSkills={(skills: string[]) => patchNode(n.key, { skills })} onOpenSkillConfig={() => onOpenSkillConfig(n.key)} onError={onError} />
          </React.Fragment>) : null}
        <Fld label={promptLabel}><PromptField value={n.prompt || ''} height={160} onChange={(v: string) => patchNode(n.key, { prompt: v })} ariaLabel={promptLabel} /></Fld>
        {marker ? <div className="hint">{tr('workflows.inspector.markerRunsByL1')}</div> : (<>
            <div className="sec">{tr('workflows.inspector.outEdges')}</div>
            <div style={{ display: 'grid', gap: 4 }}>
              {outs.length ? outs.map(({ e, i }: any) => (<button key={i} className="edge-row" onClick={() => onSelect({ kind: 'edge', index: i })}>
                  {tr('workflows.inspector.outEdgeItem', { target: nodeName(e.toKey), kind: (e.kind || 'flow') === 'rework' ? tr('gate.rework') + (e.maxIterations ? ` ≤${e.maxIterations}` : '') : 'flow' })}
                </button>)) : <span className="hint">{tr('workflows.inspector.noOutEdges')}</span>}
            </div>
            <Fld label={tr('workflows.inspector.addOutEdge')}>
              <div className="pl-wf-inline">
                <select value={addTarget} onChange={e => setAddTarget(e.target.value)}>
                  <option value="">{tr('workflows.inspector.targetPlaceholder')}</option>
                  {draft.nodes.filter((x: any) => x.key !== n.key && x.nodeRole !== 'start').map((x: any) => <option key={x.key} value={x.key}>{x.name || x.key}</option>)}
                </select>
                <button className="pl-mini" disabled={!addTarget} onClick={() => { if (addTarget) addEdge(n.key, addTarget, 'flow'); setAddTarget(''); }}>{tr('common.add')}</button>
              </div>
            </Fld>
          </>)}
        <div className="acts" style={{ marginTop: 4 }}><button className="pl-mini" onClick={() => onSelect(null)}>{tr('workflows.inspector.clearSelection')}</button>{!marker ? <button className="pl-mini" onClick={removeSelection}>{tr('workflows.inspector.deleteNode')}</button> : null}</div>
      </>); };

  const ownerAgent = list.find((a: any) => a.id === draft.defaultL1AgentId) || null; const renderGraph = () => (<>
      <Fld label={tr('agents.nameField')}><input value={draft.name} onChange={e => mutate((d: any) => ({ ...d, name: e.target.value }))} /></Fld>
      <Fld label={tr('tasks.descLabel')}><textarea value={draft.description} placeholder={tr('workflows.inspector.namePlaceholder')} onChange={e => mutate((d: any) => ({ ...d, description: e.target.value }))} /></Fld>
      <AgentSelectField label={tr('workflows.inspector.ownerLabel')} agent={ownerAgent} name={ownerAgent ? agentName(ownerAgent) : (draft.defaultL1AgentId ? (draft.defaultL1Name || tr('workflows.inspector.assignedShared')) : '')} desc={ownerAgent ? roleOf(ownerAgent) : ''} placeholder={tr('workflows.inspector.pickAgent')} onOpen={() => onOpenPicker({ mode: 'owner' })} />
      <div className="stat"><span className="pill">{tr('workflows.nodeCount', { n: draft.nodes.length })}</span><span className="pill">{tr('workflows.reworkCount', { n: draft.edges.filter((e: any) => (e.kind || 'flow') === 'rework').length })}</span></div>
      <div className="sec">{tr('workflows.inspector.validationTitle')}</div>
      <div className="check">{checks.map((c: any) => <span key={c.key} className={c.ok ? 'ok' : 'bad'} title={c.reason}>{`${c.ok ? '✓' : '✗'} ${c.label}`}</span>)}</div>
      <div className="sec">{tr('workflows.inspector.addNode')}</div>
      <div className="acts"><button className="pl-button" onClick={() => addNode('agent')}>{tr('workflows.inspector.addAgentNode')}</button><button className="pl-button" onClick={() => addNode('human')}>{tr('workflows.inspector.addHumanNode')}</button></div>
      <div className="hint">{tr('workflows.inspector.startEndFixed')}</div>
    </>);

  return <aside className="pl-wf-inspector" aria-label={tr('workflows.inspector.title')}>{selectedEdge ? renderEdge(selectedEdge, sel.index) : (selectedNode ? renderNode(selectedNode) : renderGraph())}</aside>; }
