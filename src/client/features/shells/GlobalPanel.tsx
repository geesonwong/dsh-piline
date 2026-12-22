import React, { useEffect, useState } from 'react';
import { tr, useLang } from '../../i18n';
import { postAction, queryAction } from '../../store/api';
import { usePiline, load, latestWorkspaceSessionId, sseState } from '../../store/piline-store';
import { openAgentSession } from '../../bridge/resource';
import { loadLocalMapping, saveLocalMapping } from '../../store/prefs';
import { ADDRESS_MANUAL, addressState, type AddressCandidate } from './localAddress';
import { Modal, PromptDialog } from '../../components/Modal';
import { WorkflowWorkspace } from '../workflows/WorkflowWorkspace';
import { AgentPage } from '../agents/AgentPage';
import { SkillsPage } from '../skills/SkillsPage';
import { PanelShell, Skel, TabButton, toastError, usePanelAct } from './PanelShell';
import type { UiRow } from '../../lib/types';

const kv = (label: string, value: UiRow) => <div className="pl-kv" key={label}><span>{label}</span>{value}</div>;

export function GlobalPanel({ ctx }: UiRow) {
  useLang();
  const { state, error, reload, updatedAt }: UiRow = usePiline('global'), design: UiRow = usePiline('globalDesign');
  const [tab, setTab] = useState('workflows'), [toast, setToast] = useState<any>(null), [selectedGraph, setSelectedGraph] = useState<string | null>(null);
  const [dialog, setDialog] = useState<any>(null), [copyResult, setCopyResult] = useState<{ type: string; result: UiRow } | null>(null);
  /* 本机地址映射（T020/T024 M5）：与工作区无关，存浏览器本机；「本机地址映射」改为下拉（选中即生效，不再有保存按钮）；
   候选由只读全局 action host.addresses 提供；旧手填值不在候选里时显示「手动填写」并保留原值。 */
  const [mapping, setMapping] = useState<string>(() => loadLocalMapping());
  const [candidates, setCandidates] = useState<AddressCandidate[] | null>(null);
  const [addrError, setAddrError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    queryAction('global', 'host.addresses', {}).then((r: UiRow) => { if (!alive) return; if (r.ok) setCandidates(Array.isArray(r.data) ? r.data : []); else setAddrError(String(r.error?.message || r.code || 'error')); }).catch((e: unknown) => { if (alive) setAddrError(String((e as Error)?.message || e)); });
    return () => { alive = false; };
  }, []);
  const addr = addressState(candidates, mapping);
  /* 「手动填写…」选中即进入手填态（需求 §9：选中它应出现输入框）；输入与选地址一样即时生效。 */
  const [manualUI, setManualUI] = useState(false);
  const showManual = manualUI || addr.manualMode;
  const setMappingNow = (v: string) => { setMapping(v); saveLocalMapping(v); };
  const addrLabel = (kind: string, value: string) => kind === 'none' ? tr('settings.localAddressNone') : kind === 'lan' ? tr('settings.localAddressLan', { addr: value }) : kind === 'tailscale' ? tr('settings.localAddressTailscale', { addr: value }) : tr('settings.localAddressManual');
  const { busy, setBusy, act } = usePanelAct('global', setToast);

  const copyToWorkspace = async (type: string, payload: UiRow) => {
    const sid = latestWorkspaceSessionId(); if (!sid) { setToast({ text: tr('workflows.templateNeedWorkspace'), kind: 'error' }); return { ok: false }; }
    setBusy(true); const r: UiRow = await postAction('workspace', type, payload, sid); setBusy(false);
    if (r.ok) { setCopyResult({ type, result: r.data?.result || {} }); return { ok: true }; }
    toastError(setToast, r.error, r.code); return r;
  };
  const refreshAll = () => { reload(); load('globalDesign'); }, boundSid = latestWorkspaceSessionId(), g = state?.global || {}, meta = g.meta || {};
  /* v29：共享 Agent 的直接对话落在某个项目工作区；「最近对话」与模型记忆读该工作区状态（未绑定工作区时为空）。 */
  const wsState: UiRow | null = usePiline('workspace', boundSid).state;
  const graphs = design.state?.graphs || [], agents = design.state?.agents || [];
  const panel = { scope: 'global' as const, sessionId: boundSid, act, busy, setToast, ctx, state: design.state || undefined, agents };

  const copyModal = copyResult ? (() => {
    const r = copyResult.result || {}, title = tr(copyResult.type === 'agent.instantiate' ? 'instantiate.titleAgent' : 'instantiate.titleWorkflow');
    const rows: Array<[string, string]> = [
      ...(r.graphName ? [[tr('instantiate.workflowCreated'), r.graphName] as [string, string]] : []),
      ...(r.agents || []).map((a: UiRow) => [tr(a.reused ? 'instantiate.agentReused' : 'instantiate.agentCreated'), a.name || a.agentId] as [string, string]),
      ...(r.skills?.length ? [[tr('instantiate.skills'), r.skills.join('、')] as [string, string]] : []), ...(r.skipped?.length ? [[tr('instantiate.skipped'), r.skipped.join('、')] as [string, string]] : []),
      ...(r.warnings || []).map((w: string) => [tr('instantiate.warnings'), w] as [string, string]),
    ];
    return (<Modal onClose={() => setCopyResult(null)} label={title}><h2>{title}</h2>
      {rows.map(([k, v], i) => <div className="pl-kv" key={i}><span>{k}</span><strong>{v}</strong></div>)}
      <div className="pl-newtask-actions"><button className="pl-button" onClick={() => setCopyResult(null)}>{tr('common.close')}</button><button className="pl-button primary" onClick={() => { setCopyResult(null); openAgentSession(ctx, latestWorkspaceSessionId()); }}>{tr('instantiate.open')}</button></div></Modal>);
  })() : null;

  return (<PanelShell panel={panel} className="pl-root pl-page-global" subtitle={tr('nav.pageGlobal')} tabsAriaLabel={tr('nav.viewGlobal')}
    tabsContent={[['workflows', 'nav.tabWorkflows'], ['agents', 'nav.tabAgents'], ['skills', 'nav.tabSkills'], ['settings', 'nav.tabSettings']].map(([key, i18n]) => <TabButton key={key} on={tab === key} onClick={() => { setTab(key); setDialog(null); }}>{tr(i18n)}</TabButton>)}
    updatedAt={design.updatedAt || updatedAt} hasState={Boolean(state)} error={error} errorMessage={tr('toast.loadErrorGlobal', { error })} onReload={reload} draftOpen={Boolean(dialog)} dataMovedText={tr('common.dataMoved')} onRefreshData={refreshAll}
    extraToolsBefore={boundSid ? <button className="pl-button ghost" title={boundSid} onClick={() => openAgentSession(ctx, boundSid)}>{tr('nav.backSession')}</button> : null}
    extraToolsAfter={(error || sseState.phase !== 'open') ? <button className="pl-button ghost" onClick={refreshAll}>{tr('common.refresh')}</button> : null}
    toast={toast} setToast={setToast} overlays={(dialog || copyModal) ? <>{dialog ? <PromptDialog {...dialog} busy={busy} onClose={() => setDialog(null)} /> : null}{copyModal}</> : null}>
    {tab === 'workflows' ? <div className="pl-page pl-page-workflows">{design.state ? <WorkflowWorkspace graphs={graphs} agents={agents} setDialog={setDialog} selectedId={selectedGraph} onSelect={setSelectedGraph} copyToWorkspace={copyToWorkspace} surface="main" /> : <Skel label={tr('common.loadingWorkflow')} />}</div>
      : tab === 'agents' ? <div className="pl-page pl-page-agents"><AgentPage agents={agents} graphs={graphs} chats={wsState?.agentChats || []} models={wsState?.agentChatModels || {}} efforts={wsState?.agentChatEfforts || {}} copyAgent={(a: UiRow) => copyToWorkspace('agent.instantiate', { agentId: a.sourceId || a.id })} /></div>
      : tab === 'skills' ? <div className="pl-page pl-page-skills"><SkillsPage scope="global" /></div>
      : (<div className="pl-page pl-page-settings"><div className="pl-global-grid">
        <div className="pl-card pl-global-card"><h3>{tr('settings.instanceSection')}</h3>
          {kv(tr('settings.pluginVersion'), <strong>{meta.pluginVersion || '—'}</strong>)}{kv(tr('settings.globalSchema'), <strong>{`v${meta.schemaVersion || '—'}`}</strong>)}
          {kv(tr('settings.instanceId'), <code>{meta.instanceId || '—'}</code>)}{kv(tr('settings.globalLibrary'), <code title={g.dbPath}>{g.dbPath || '—'}</code>)}</div>
        <div className="pl-card pl-global-card"><h3>{tr('settings.globalSettingsTitle')}</h3>
          {g.settings?.length ? g.settings.map((x: UiRow, i: number) => <div className="pl-kv" key={x.key || i}><span>{x.key}</span><strong>{x.value}</strong></div>) : <div className="pl-empty" style={{ padding: '18px 0' }}>{tr('empty.globalSettings')}</div>}</div>
        <div className="pl-card pl-global-card"><h3>{tr('settings.workspacesTitle')}</h3>
          {state?.workspaces?.length ? state.workspaces.map((w: UiRow) => <div className="pl-global-ws-row" key={w.id}><div><strong>{w.title || w.path}</strong><div className="pl-muted pl-mono" title={w.path}>{w.path}</div></div><span className="pl-muted">{tr('settings.sessionCount', { n: w.sessions })}</span></div>)
            : <div className="pl-empty" style={{ padding: '18px 0' }}>{tr('empty.workspaces')}</div>}</div>
        <div className="pl-card pl-global-card"><h3>{tr('settings.localMappingLabel')}</h3>
          <div className="pl-muted">{tr('settings.localMappingHint')}</div>
          <div className="pl-setting-inline">
            <select className="pl-input" data-testid="settings-local-address-select" aria-label={tr('settings.localMappingLabel')} disabled={!!addrError}
              value={showManual ? ADDRESS_MANUAL : mapping}
              onChange={e => { const v = e.target.value; if (v === ADDRESS_MANUAL) { setManualUI(true); } else { setManualUI(false); setMappingNow(v); } }}>
              {addr.options.map((o) => <option key={o.kind + o.value} value={o.value} data-testid={'settings-local-address-option-' + o.kind}>{addrLabel(o.kind, o.value)}</option>)}
            </select>
            {showManual ? <input className="pl-input" type="text" data-testid="settings-local-address-manual-input" aria-label={tr('settings.localMappingLabel')} placeholder={tr('settings.localMappingPlaceholder')} value={mapping}
              onChange={e => setMappingNow(e.target.value)} /> : null}
          </div>
          {addr.empty && !addrError ? <div className="pl-muted" data-testid="settings-local-address-empty">{tr('settings.localAddressEmpty')}</div> : null}
          {addrError ? <div className="pl-muted" data-testid="settings-local-address-error">{tr('settings.localAddressError', { msg: addrError })}</div> : null}
        </div>
      </div><div className="pl-global-note">{tr('settings.workspaceHint')}</div></div>)}</PanelShell>);
}
