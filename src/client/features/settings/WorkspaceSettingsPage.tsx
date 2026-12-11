import React, { useState, useEffect, useMemo } from 'react';
import { tr, useLang, setLang, PL_LANGS, LANG_BUTTON_PARTS, errText, formatLocaleDateTime } from '../../i18n';
import { taskStatusText } from '../../lib/format';
import { queryAction } from '../../store/api';
import { usePluginTheme, setPluginTheme, PL_THEME_MODES } from '../../store/theme';
import { openWorkspaceResource, copyToClipboard } from '../../bridge/resource';
import { ConfirmButton } from '../../components/Modal';
import { ColumnOrderList } from '../../components/ColumnOrderEditor';
import { PromptField } from '../../components/PromptEditor';
import { renderMarkdown } from '../../markdown';
import { TASK_COLUMN_IDS } from '../../../shared/contracts';

const MAX_PROMPT_CHARS = 131072;
const WS_MENU_GROUPS = [
  { id: 'prompt', key: 'ws.nav.prompt' }, { id: 'preferences', key: 'ws.nav.preferences' },{ id: 'appearance', key: 'ws.nav.appearance' }, { id: 'overview', key: 'ws.nav.overview' },
] as const;
type GroupId = (typeof WS_MENU_GROUPS)[number]['id'];
// Resolved lazily so the toast follows the active language.
const copyToast = (setToast: any, ok: boolean) => { if (setToast) setToast(ok ? { text: tr('ws.toastCopied') } : { text: tr('ws.taskDirsCopyFailed'), kind: 'error' }); };

const Panel = ({ id, title, desc, headRight, children }: any) => (<div className="pl-card pl-ws-panel" id={id}>
    {headRight ? <div className="pl-ws-subhead"><h3 style={{ margin: 0 }}>{tr(title)}</h3>{headRight}</div> : <h3>{tr(title)}</h3>}<p className="pl-ws-desc">{tr(desc)}</p>{children}</div>);
const Stage = ({ label, children }: any) => <div className="pl-ws-stage" role="tabpanel" aria-label={label}>{children}</div>;
const KvList = ({ rows }: { rows: Array<[string, React.ReactNode]> }) => (<>{rows.map(([k, v]) => <div className="pl-kv" key={k}><span>{tr(k)}</span>{v}</div>)}</>);
const PathCode = ({ path }: any) => <code title={path}>{String(path || '—')}</code>;
const SegRow = ({ label, items, active, onSelect }: any) => (<div className="pl-ws-setting-row"><div className="pl-ws-setting-meta"><div className="lbl">{label}</div></div>
    <div className="pl-ws-setting-ctl"><div className="pl-seg" role="group" aria-label={label}>
        {items.map(([v, text]: [string, string]) => <button key={v} type="button" className={active === v ? 'on' : ''} aria-pressed={active === v} onClick={() => onSelect(v)}>{text}</button>)}</div>
    </div></div>);

function PromptSection({ state, act, busy, setToast, sessionId, agents, agentLabel }: any) {
  const saved = String(state?.workspaceSettings?.projectPrompt || '');
  const [draft, setDraft] = useState(saved);
  useEffect(() => { setDraft(saved); }, [saved]);

  const chars = [...draft].length;
  const nodeOptions = useMemo(() => {
    const out: Array<{ id: string; label: string }> = [];
    for (const g of (state?.graphs || []).filter((x: any) => x.versionStatus === 'published')) {
      for (const n of (g.nodes || [])) if (String(n.prompt || '').trim()) out.push({ id: n.id, label: `${g.name} · ${n.name}` });
    }
    return out;
  }, [state?.graphs]);

  const [agentId, setAgentId] = useState(''), [nodeId, setNodeId] = useState('');
  const [preview, setPreview] = useState<string | null>(null), [previewError, setPreviewError] = useState(''), [previewBusy, setPreviewBusy] = useState(false);
  const resetPreview = () => { setPreview(null); setPreviewError(''); };

  const generate = async () => {
    if (!agentId || previewBusy) return;
    setPreviewBusy(true);
    const r: any = await queryAction('workspace', 'workspace.prompt.preview', { agentId, nodeId: nodeId || undefined }, sessionId);
    setPreviewBusy(false);
    if (r.ok) { setPreview(String(r.data?.text ?? '')); setPreviewError(''); }
    else { setPreview(null); setPreviewError(r.error ? `${tr('ws.previewFailed')} · ${errText(r.error, r.code)}` : tr('ws.previewFailed')); }
  };
  const copyPreview = async () => copyToast(setToast, await copyToClipboard(String(preview ?? '')));
  const option = (a: any) => <option key={a.id} value={a.id}>{agentLabel(a)}</option>;

  return (<Stage label={tr('ws.nav.prompt')}><Panel id="pl-ws-sec-prompt" title="ws.projectPromptTitle" desc="ws.projectPromptDesc">
        {saved === '' ? <div className="pl-ws-hint-banner">{tr('ws.projectPromptEmptyHint')}</div> : null}
        <div className="pl-field" style={{ marginBottom: 0 }}><PromptField value={draft} onChange={setDraft} height={260} ariaLabel={tr('ws.projectPromptTitle')} /></div>
        <div className="pl-ws-meta-row"><span className="pl-muted pl-mono">{tr('ws.projectPromptChars', { used: chars, max: MAX_PROMPT_CHARS })}</span>
          <button className="pl-button primary" disabled={busy || draft === saved || chars > MAX_PROMPT_CHARS} onClick={() => act('workspace.prompt.save', { prompt: draft }, tr('ws.toastSaved'))}>{tr('common.save')}</button>
        </div></Panel><Panel id="pl-ws-sec-preview" title="ws.previewTitle" desc="ws.previewNote"><div className="pl-ws-preview-bar"><div className="pl-field">
            <label htmlFor="pl-ws-preview-agent">{tr('ws.previewAgentLabel')}</label>
            <select id="pl-ws-preview-agent" className="pl-select" value={agentId} onChange={e => { setAgentId(e.target.value); resetPreview(); }}>
              <option value="">{tr('ws.previewAgentPlaceholder')}</option>{agents.map(option)}</select></div><div className="pl-field">
            <label htmlFor="pl-ws-preview-node">{tr('ws.previewNodeLabel')}</label>
            <select id="pl-ws-preview-node" className="pl-select" value={nodeId} onChange={e => { setNodeId(e.target.value); resetPreview(); }}>
              <option value="">{tr('ws.previewNodeNone')}</option>{nodeOptions.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select></div>
          <button className="pl-button primary" style={{ height: 30 }} disabled={busy || previewBusy || !agentId} onClick={generate}>{tr('ws.previewGenerate')}</button></div>
        {previewError ? <p className="pl-muted" role="alert" style={{ marginTop: 10 }}>{previewError}</p> : null}
        {preview != null && !previewError ? (<div className="pl-ws-pre-wrap"><div className="pl-ws-pre-head"><span className="pl-mono">{tr('prompt.chars', { used: [...preview].length })}</span>
              <button className="pl-mini" type="button" onClick={copyPreview}>{tr('ws.previewCopy')}</button></div>
            <div className="pl-md pl-ws-preview-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(preview) }} /></div>
        ) : <div className="pl-ws-pre-empty">{tr('ws.previewEmpty')}</div>}</Panel></Stage>); }

function PreferencesSection({ state, act, busy, agents, agentLabel }: any) {
  const savedOwner = String(state?.workspaceSettings?.defaultL1Agent || '');
  const [ownerDraft, setOwnerDraft] = useState(savedOwner);
  useEffect(() => { setOwnerDraft(savedOwner); }, [savedOwner]);

  const serverColumns = useMemo(() => {
    const raw = Array.isArray(state?.taskColumns) ? state.taskColumns.filter((id: any) => (TASK_COLUMN_IDS as readonly string[]).includes(id)) : [];
    return raw.length ? raw : [...TASK_COLUMN_IDS];
  }, [state?.taskColumns]);

  return (<Stage label={tr('ws.nav.preferences')}><Panel id="pl-ws-sec-owner" title="ws.defaultOwnerTitle" desc="ws.defaultOwnerHint"><div className="pl-ws-owner-bar">
          <select id="pl-ws-default-owner" className="pl-select" aria-label={tr('ws.defaultOwnerTitle')} value={ownerDraft} onChange={e => setOwnerDraft(e.target.value)}>
            <option value="">{tr('ws.defaultOwnerUnset')}</option>{agents.map((a: any) => <option key={a.id} value={a.id}>{agentLabel(a)}</option>)}</select>
          <button className="pl-button primary" disabled={busy || ownerDraft === savedOwner} onClick={() => act('workspace.defaultL1Agent.set', { agentId: ownerDraft }, tr('ws.toastSaved'))}>{tr('common.save')}</button>
        </div></Panel>
      <Panel id="pl-ws-sec-columns" title="ws.columnsTitle" desc="ws.columnsDesc" headRight={<span className="pl-muted" style={{ fontSize: 'var(--pl-font-xs)', fontWeight: 400 }}>{tr('tasks.colDragHint')}</span>}>
        <ColumnOrderList columns={serverColumns} onApply={async next => (await act('task.columns.set', { columns: next }, tr('ws.toastSaved'))).ok} variant="inline" /></Panel></Stage>); }

function AppearanceSection() {
  const theme = usePluginTheme(), lang = useLang();
  const langLabel = (l: string) => (l === 'zh' ? (LANG_BUTTON_PARTS[0] || '中文') : (LANG_BUTTON_PARTS[1] || 'EN'));
  return (<Stage label={tr('ws.nav.appearance')}><Panel id="pl-ws-sec-appearance" title="ws.appearanceTitle" desc="ws.appearanceDesc">
        <SegRow label={tr('ws.appearanceThemeLabel')} active={theme.mode} onSelect={setPluginTheme} items={PL_THEME_MODES.map((m: string) => [m, tr('theme.' + m)])} />
        <SegRow label={tr('ws.appearanceLangLabel')} active={lang} onSelect={setLang} items={PL_LANGS.map((l: string) => [l, langLabel(l)])} /></Panel></Stage>); }

function OverviewSection({ state, act, busy, setToast, ctx, sessionId }: any) {
  const info = state?.workspaceInfo || {};
  const [dirsData, setDirsData] = useState<{ root: string; tasks: any[] } | null>(null), [dirsFailed, setDirsFailed] = useState(false);
  const [cfg, setCfg] = useState<any>(() => state?.configFiles ?? null);
  useEffect(() => { if (state?.configFiles) setCfg(state.configFiles); }, [state?.configFiles]);

  const refreshCfg = async () => { const r: any = await queryAction('workspace', 'config.status', {}, sessionId); if (r.ok && r.data) setCfg(r.data); };
  useEffect(() => {
    let dead = false;
    (async () => {
      const [dirsRes, cfgRes]: any[] = await Promise.all([
        queryAction('workspace', 'workspace.taskDirs.get', {}, sessionId),
        queryAction('workspace', 'config.status', {}, sessionId),]);
      if (dead) return;
      if (dirsRes.ok) { setDirsData({ root: String(dirsRes.data?.root || ''), tasks: Array.isArray(dirsRes.data?.tasks) ? dirsRes.data.tasks : [] }); setDirsFailed(false); }
      else setDirsFailed(true);
      if (cfgRes.ok && cfgRes.data) setCfg(cfgRes.data);
    })();
    return () => { dead = true; };
  }, [sessionId]);

  const openDir = async (dir: string) => {
    if (openWorkspaceResource(ctx, dir)) return;
    copyToast(setToast, await copyToClipboard(dir)); };
  const cfgTs = (v: any) => (v ? <code title={String(v)}>{formatLocaleDateTime(v)}</code> : <span>{tr('ws.configNever')}</span>);
  const runCfg = async (verb: string, payload: any, toast: string) => { await act(verb, payload, toast); await refreshCfg(); };

  return (<Stage label={tr('ws.nav.overview')}><div className="pl-ws-stats" id="pl-ws-sec-stats">
        {([[info.taskCount, 'ws.statTasks'], [info.graphCount, 'ws.statWorkflows'], [info.agentCount, 'ws.statAgents'], [info.humanCount, 'ws.statHumans']] as const).map(([val, k]) => (
          <div className="pl-ws-stat" key={k}><span className="v">{String(val ?? '—')}</span><span className="k">{tr(k)}</span></div>))}</div>
      <Panel id="pl-ws-sec-info" title="ws.envPathsTitle" desc="ws.infoDesc"><KvList rows={[
          ['ws.infoWorkspacePath', <PathCode path={info.workspacePath} />],
          ['ws.infoDbPath', <PathCode path={info.dbPath} />],
          ['ws.taskDirsRootLabel', <PathCode path={dirsData?.root || ''} />],
          ['ws.infoSchemaVersion', <strong>{info.schemaVersion == null ? '—' : `v${info.schemaVersion}`}</strong>],
        ]} /></Panel><Panel id="pl-ws-sec-dirs" title="ws.taskDirsTitle" desc="ws.taskDirsDesc">
        {dirsFailed ? <p className="pl-muted" role="alert">{tr('ws.taskDirsLoadFailed')}</p> : (<>
            <p className="pl-muted" style={{ margin: '0 0 6px', fontSize: 'var(--pl-font-xs)' }}>{tr('ws.taskDirsNaming')}</p>
            {!dirsData || !dirsData.tasks.length ? <p className="pl-muted">{tr('ws.taskDirsEmpty')}</p> : (<div className="pl-taskdirs-list">
                {dirsData.tasks.map((item: any, i: number) => (<div className="pl-taskdirs-row" key={item.taskId || i}><span className="pl-id">{item.displayId || ''}</span>
                    <span className="pl-taskdirs-title" title={item.title}>{item.title || ''}</span><span className="pl-taskdirs-status">{taskStatusText(item.status)}</span>
                    {item.exists
                      ? <button type="button" className="pl-taskdirs-path" title={item.dir} aria-label={tr('ws.taskDirsOpen')} onClick={() => openDir(item.dir)}>{item.dir}</button>
                      : <span className="pl-taskdirs-path pl-taskdirs-missing">{tr('ws.taskDirsMissing')}</span>}</div>))}</div>)}</>)}</Panel>
      <Panel id="pl-ws-sec-config" title="ws.configTitle" desc="ws.configDesc">
        {cfg == null ? <p className="pl-muted" role="alert">{tr('ws.taskDirsLoadFailed')}</p> : (<><KvList rows={[
              ['ws.configDirLabel', <PathCode path={cfg.dir} />],
              ['ws.configAgentFiles', String(cfg.agentCount ?? 0)],
              ['ws.configWorkflowFiles', String(cfg.workflowCount ?? 0)],
              ['ws.configLastExport', cfgTs(cfg.lastExportAt)],
              ['ws.configLastImport', cfgTs(cfg.lastImportAt)],
            ]} />{cfg.lastError ? <p className="pl-muted" role="alert" style={{ margin: '6px 0 0' }}>{`${tr('ws.configExportError')} · ${cfg.lastError.message || ''}`}</p> : null}
            <div className="pl-ws-owner-bar" style={{ marginTop: 10 }}>
              <button className="pl-button" disabled={busy} onClick={() => runCfg('config.export', {}, 'toast.configExported')}>{tr('ws.configExportBtn')}</button>
              <ConfirmButton className="pl-button" label={tr('ws.configImportBtn')} confirmLabel={tr('ws.configImportConfirmBtn')} armedTitle={tr('ws.configImportConfirm')} disabled={busy} onConfirm={() => runCfg('config.import', { overwrite: false }, 'toast.configImported')} />
            </div></>)}</Panel></Stage>); }

/* Workspace settings page (§6.30): left menu + 4 sections (Prompt / Preferences / Appearance / Overview). */
export function WorkspaceSettingsPage({ state, act, busy, setToast, ctx, sessionId }: any) {
  const [activeGroup, setActiveGroup] = useState<GroupId>('prompt');
  const selectableAgents = useMemo(() => (state?.agents || []).filter((a: any) => a.kind === 'agent' && !/^(clone|shared):/.test(String(a.id || ''))), [state?.agents]);
  const agentLabel = (a: any) => {
    const display = String(a.displayName || a.name || ''), name = String(a.name || '');
    return selectableAgents.filter((x: any) => String(x.displayName || x.name || '') === display).length > 1 && display !== name ? `${display} (${name})` : display;
  };
  const common = { state, act, busy };

  return (<div className="pl-ws-shell"><nav className="pl-ws-menu" role="tablist" aria-label={tr('ws.sectionNavAria')}>
        {WS_MENU_GROUPS.map(g => <button key={g.id} type="button" role="tab" className={activeGroup === g.id ? 'on' : ''} aria-selected={activeGroup === g.id} onClick={() => setActiveGroup(g.id)}>{tr(g.key)}</button>)}
      </nav>
      {activeGroup === 'prompt' ? <PromptSection {...common} setToast={setToast} sessionId={sessionId} agents={selectableAgents} agentLabel={agentLabel} />
        : activeGroup === 'preferences' ? <PreferencesSection {...common} agents={selectableAgents} agentLabel={agentLabel} />
        : activeGroup === 'appearance' ? <AppearanceSection />
        : <OverviewSection {...common} setToast={setToast} ctx={ctx} sessionId={sessionId} />}</div>); }
