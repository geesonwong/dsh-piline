import React, { useState, useEffect, useMemo } from 'react';
import { tr, useLang, setLang, PL_LANGS, LANG_BUTTON_PARTS, formatLocaleDateTime } from '../../i18n';
import { taskStatusText } from '../../lib/format';
import { queryAction } from '../../store/api';
import { usePanel, useAsyncAction } from '../../store/panel-context';
import { usePluginTheme, setPluginTheme, PL_THEME_MODES } from '../../store/theme';
import { openWorkspaceResource } from '../../bridge/resource';
import { ConfirmButton } from '../../components/Modal';
import { ColumnOrderList } from '../../components/ColumnOrderEditor';
import { copyToast } from '../shells/PanelShell';
import { TASK_COLUMN_IDS } from '../../../shared/contracts';
import type { UiRow } from '../../lib/types';

const WS_MENU_GROUPS = [{ id: 'preferences', key: 'ws.nav.preferences' }, { id: 'appearance', key: 'ws.nav.appearance' }, { id: 'overview', key: 'ws.nav.overview' }] as const;
type GroupId = (typeof WS_MENU_GROUPS)[number]['id'];
const Panel = ({ id, title, desc, headRight, children }: UiRow) => <div className="pl-card pl-ws-panel" id={id}>{headRight ? <div className="pl-ws-subhead"><h3 style={{ margin: 0 }}>{tr(title)}</h3>{headRight}</div> : <h3>{tr(title)}</h3>}<p className="pl-ws-desc">{tr(desc)}</p>{children}</div>;
const Stage = ({ label, children }: UiRow) => <div className="pl-ws-stage" role="tabpanel" aria-label={label}>{children}</div>;
const KvList = ({ rows }: { rows: Array<[string, React.ReactNode]> }) => <>{rows.map(([k, v]) => <div className="pl-kv" key={k}><span>{tr(k)}</span>{v}</div>)}</>;
const PathCode = ({ path }: UiRow) => <code title={path}>{String(path || '—')}</code>;
const SegRow = ({ label, items, active, onSelect }: UiRow) => (
  <div className="pl-ws-setting-row"><div className="pl-ws-setting-meta"><div className="lbl">{label}</div></div>
    <div className="pl-ws-setting-ctl"><div className="pl-seg" role="group" aria-label={label}>{items.map(([v, text]: [string, string]) => <button key={v} type="button" className={active === v ? 'on' : ''} aria-pressed={active === v} onClick={() => onSelect(v)}>{text}</button>)}</div></div></div>
);

function PreferencesSection({ state, act, busy, agents, agentLabel }: UiRow) {
  const savedOwner = String(state?.workspaceSettings?.defaultL1Agent || ''), [ownerDraft, setOwnerDraft] = useState(savedOwner);
  useEffect(() => { setOwnerDraft(savedOwner); }, [savedOwner]);
  const serverColumns = useMemo(() => {
    const raw = Array.isArray(state?.taskColumns) ? state.taskColumns.filter((id: any) => (TASK_COLUMN_IDS as readonly string[]).includes(id)) : [];
    return raw.length ? raw : [...TASK_COLUMN_IDS];
  }, [state?.taskColumns]);
  return (<Stage label={tr('ws.nav.preferences')}>
    <Panel id="pl-ws-sec-owner" title="ws.defaultOwnerTitle" desc="ws.defaultOwnerHint"><div className="pl-ws-owner-bar">
      <select id="pl-ws-default-owner" className="pl-select" aria-label={tr('ws.defaultOwnerTitle')} value={ownerDraft} onChange={e => setOwnerDraft(e.target.value)}>
        <option value="">{tr('ws.defaultOwnerUnset')}</option>{agents.map((a: UiRow) => <option key={a.id} value={a.id}>{agentLabel(a)}</option>)}</select>
      <button className="pl-button primary" disabled={busy || ownerDraft === savedOwner} onClick={() => act('workspace.defaultL1Agent.set', { agentId: ownerDraft }, tr('ws.toastSaved'))}>{tr('common.save')}</button></div></Panel>
    <Panel id="pl-ws-sec-columns" title="ws.columnsTitle" desc="ws.columnsDesc" headRight={<span className="pl-muted" style={{ fontSize: 'var(--pl-font-xs)', fontWeight: 400 }}>{tr('tasks.colDragHint')}</span>}>
      <ColumnOrderList columns={serverColumns} onApply={async next => (await act('task.columns.set', { columns: next }, tr('ws.toastSaved'))).ok} variant="inline" /></Panel></Stage>);
}

function AppearanceSection() {
  const theme = usePluginTheme(), lang = useLang(), langLabel = (l: string) => (l === 'zh' ? (LANG_BUTTON_PARTS[0] || '中文') : (LANG_BUTTON_PARTS[1] || 'EN'));
  return (<Stage label={tr('ws.nav.appearance')}><Panel id="pl-ws-sec-appearance" title="ws.appearanceTitle" desc="ws.appearanceDesc">
    <SegRow label={tr('ws.appearanceThemeLabel')} active={theme.mode} onSelect={setPluginTheme} items={PL_THEME_MODES.map((m: string) => [m, tr('theme.' + m)])} />
    <SegRow label={tr('ws.appearanceLangLabel')} active={lang} onSelect={setLang} items={PL_LANGS.map((l: string) => [l, langLabel(l)])} /></Panel></Stage>);
}

function OverviewSection({ state, act, busy, setToast, ctx, sessionId }: UiRow) {
  const info = state?.workspaceInfo || {}, [dirsData, setDirsData] = useState<{ root: string; tasks: UiRow[] } | null>(null), [dirsFailed, setDirsFailed] = useState(false);
  const [cfg, setCfg] = useState<any>(() => state?.configFiles ?? null);
  useEffect(() => { if (state?.configFiles) setCfg(state.configFiles); }, [state?.configFiles]);
  const { run } = useAsyncAction();
  const refreshCfg = async () => { const r: any = await run(() => queryAction('workspace', 'config.status', {}, sessionId)); if (r?.ok && r.data) setCfg(r.data); };
  useEffect(() => {
    let dead = false;
    Promise.all([queryAction('workspace', 'workspace.taskDirs.get', {}, sessionId), queryAction('workspace', 'config.status', {}, sessionId)]).then(([dirsRes, cfgRes]: UiRow[]) => {
      if (dead) return;
      if (dirsRes.ok) { setDirsData({ root: String(dirsRes.data?.root || ''), tasks: Array.isArray(dirsRes.data?.tasks) ? dirsRes.data.tasks : [] }); setDirsFailed(false); } else setDirsFailed(true);
      if (cfgRes.ok && cfgRes.data) setCfg(cfgRes.data);
    });
    return () => { dead = true; };
  }, [sessionId]);
  const openDir = async (dir: string) => { if (openWorkspaceResource(ctx, dir)) return; copyToast(dir, setToast, tr('ws.toastCopied'), tr('ws.taskDirsCopyFailed')); };
  const cfgTs = (v: UiRow) => (v ? <code title={String(v)}>{formatLocaleDateTime(v)}</code> : <span>{tr('ws.configNever')}</span>);
  const runCfg = async (verb: string, payload: UiRow, toast: string) => { await act(verb, payload, toast); await refreshCfg(); };
  return (<Stage label={tr('ws.nav.overview')}>
    <div className="pl-ws-stats" id="pl-ws-sec-stats">
      {([[info.taskCount, 'ws.statTasks'], [info.graphCount, 'ws.statWorkflows'], [info.agentCount, 'ws.statAgents'], [info.humanCount, 'ws.statHumans']] as const).map(([val, k]) => (
        <div className="pl-ws-stat" key={k}><span className="v">{String(val ?? '—')}</span><span className="k">{tr(k)}</span></div>))}</div>
    <Panel id="pl-ws-sec-info" title="ws.envPathsTitle" desc="ws.infoDesc"><KvList rows={[
      ['ws.infoWorkspacePath', <PathCode path={info.workspacePath} />], ['ws.infoDbPath', <PathCode path={info.dbPath} />],
      ['ws.taskDirsRootLabel', <PathCode path={dirsData?.root || ''} />], ['ws.infoSchemaVersion', <strong>{info.schemaVersion == null ? '—' : `v${info.schemaVersion}`}</strong>],
    ]} /></Panel>
    <Panel id="pl-ws-sec-dirs" title="ws.taskDirsTitle" desc="ws.taskDirsDesc">
      {dirsFailed ? <p className="pl-muted" role="alert">{tr('ws.taskDirsLoadFailed')}</p> : (<>
        <p className="pl-muted" style={{ margin: '0 0 6px', fontSize: 'var(--pl-font-xs)' }}>{tr('ws.taskDirsNaming')}</p>
        {!dirsData || !dirsData.tasks.length ? <p className="pl-muted">{tr('ws.taskDirsEmpty')}</p> : <div className="pl-taskdirs-list">
          {dirsData.tasks.map((item: UiRow, i: number) => <div className="pl-taskdirs-row" key={item.taskId || i}><span className="pl-id">{item.displayId || ''}</span><span className="pl-taskdirs-title" title={item.title}>{item.title || ''}</span><span className="pl-taskdirs-status">{taskStatusText(item.status)}</span>
            {item.exists ? <button type="button" className="pl-taskdirs-path" title={item.dir} aria-label={tr('ws.taskDirsOpen')} onClick={() => openDir(item.dir)}>{item.dir}</button> : <span className="pl-taskdirs-path pl-taskdirs-missing">{tr('ws.taskDirsMissing')}</span>}</div>)}</div>}</>)}</Panel>
    <Panel id="pl-ws-sec-config" title="ws.configTitle" desc="ws.configDesc">
      {cfg == null ? <p className="pl-muted" role="alert">{tr('ws.taskDirsLoadFailed')}</p> : (<><KvList rows={[
        ['ws.configDirLabel', <PathCode path={cfg.dir} />], ['ws.configAgentFiles', String(cfg.agentCount ?? 0)], ['ws.configWorkflowFiles', String(cfg.workflowCount ?? 0)],
        ['ws.configLastExport', cfgTs(cfg.lastExportAt)], ['ws.configLastImport', cfgTs(cfg.lastImportAt)],
      ]} />{cfg.lastError ? <p className="pl-muted" role="alert" style={{ margin: '6px 0 0' }}>{`${tr('ws.configExportError')} · ${cfg.lastError.message || ''}`}</p> : null}
        <div className="pl-ws-owner-bar" style={{ marginTop: 10 }}>
          <button className="pl-button" disabled={busy} onClick={() => runCfg('config.export', {}, 'toast.configExported')}>{tr('ws.configExportBtn')}</button>
          <ConfirmButton className="pl-button" label={tr('ws.configImportBtn')} confirmLabel={tr('ws.configImportConfirmBtn')} armedTitle={tr('ws.configImportConfirm')} disabled={busy} onConfirm={() => runCfg('config.import', { overwrite: false }, 'toast.configImported')} /></div></>)}</Panel></Stage>);
}

/* Workspace settings page (§6.30): left menu + 4 sections (Prompt / Preferences / Appearance / Overview). */
export function WorkspaceSettingsPage(props: UiRow) {
  const panel = usePanel();
  const state = props.state ?? panel?.state, act = props.act ?? panel?.act, busy = props.busy ?? panel?.busy ?? false;
  const setToast = props.setToast ?? panel?.setToast, ctx = props.ctx ?? panel?.ctx, sessionId = props.sessionId ?? panel?.sessionId;
  const [activeGroup, setActiveGroup] = useState<GroupId>('preferences');
  const selectableAgents = useMemo(() => (state?.agents || []).filter((a: UiRow) => a.kind === 'agent' && !/^(clone|shared):/.test(String(a.id || ''))), [state?.agents]);
  const agentLabel = (a: UiRow) => { const d = String(a.displayName || a.name || ''), n = String(a.name || ''); return selectableAgents.filter((x: UiRow) => String(x.displayName || x.name || '') === d).length > 1 && d !== n ? `${d} (${n})` : d; };
  const common = { state, act, busy };
  return (<div className="pl-ws-shell"><nav className="pl-ws-menu" role="tablist" aria-label={tr('ws.sectionNavAria')}>
    {WS_MENU_GROUPS.map(g => <button key={g.id} type="button" role="tab" className={activeGroup === g.id ? 'on' : ''} aria-selected={activeGroup === g.id} onClick={() => setActiveGroup(g.id)}>{tr(g.key)}</button>)}</nav>
    {activeGroup === 'preferences' ? <PreferencesSection {...common} agents={selectableAgents} agentLabel={agentLabel} />
      : activeGroup === 'appearance' ? <AppearanceSection />
      : <OverviewSection {...common} setToast={setToast} ctx={ctx} sessionId={sessionId} />}</div>);
}
