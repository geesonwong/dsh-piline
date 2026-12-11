import React, { useState, useEffect, useRef } from 'react';
import { tr } from '../../i18n';
import { formatBytes, friendlyTimeText, timeTitle } from '../../lib/format';
import { queryAction } from '../../store/api';
import { WS_TREE_CACHE } from '../../store/piline-store';
import { loadWsSort, saveWsSort } from '../../store/prefs';
import { openWorkspaceResource, copyToClipboard } from '../../bridge/resource';
import { insertPathReference } from '../../bridge/composer';
import { FolderGlyph, WsChevron } from '../../components/Icons';
import { fileIconSvg } from '../../file-icons';

type SortKey = 'name' | 'size' | 'time';
const HEAD_COLS: Array<[SortKey, string, string, string]> = [
  ['name', '', 'tasks.detail.sortByName', 'tasks.detail.sortName'],
  ['size', 'pl-ws-hsize', 'tasks.file.sizeCol', 'tasks.file.sizeCol'],
  ['time', 'pl-ws-htime', 'tasks.detail.sortByTime', 'tasks.file.timeCol'],];
const topDirs = (d: any) => new Set<string>((Array.isArray(d?.entries) ? d.entries : []).filter((e: any) => e.kind === 'dir').map((e: any) => String(e.name)));
const wsRel = (base: string, abs: string) => (base && abs.startsWith(base + '/') ? abs.slice(base.length + 1) : abs);
const dirSize = (e: any) => (e.kind === 'dir' ? (e.children?.length || 0) : (Number(e.size) || 0));

/* Read-only task workspace file browser (§6.15 B). Uses queryAction so reads never touch store state. */
export function WorkspaceFiles({ task, setToast, sessionId, ctx, workspacePath }: any) {
  const [data, setData] = useState<any>(() => WS_TREE_CACHE.get(task.id) || null);
  const [loading, setLoading] = useState(false), [error, setError] = useState<string | null>(null), [sortBy, setSortBy] = useState<SortKey>(loadWsSort);
  const [selected, setSelected] = useState<string | null>(null), [menu, setMenu] = useState<any>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => topDirs(data));
  const seqRef = useRef(0), autoTaskRef = useRef<string | null>(data ? task.id : null);

  const load = async (force: boolean) => {
    if (!force && WS_TREE_CACHE.has(task.id)) { setData(WS_TREE_CACHE.get(task.id)); return; }
    const seq = ++seqRef.current;
    setLoading(true); setError(null);
    const r: any = await queryAction('workspace', 'task.dir', { taskId: task.id }, sessionId);
    if (seq !== seqRef.current) return;
    setLoading(false);
    if (!r.ok) { setError(r.error); return; }
    const next = r.data || null;
    if (next) WS_TREE_CACHE.set(task.id, next);
    setData(next); };

  useEffect(() => {
    setData(WS_TREE_CACHE.get(task.id) || null);
    setError(null); setSelected(null); setMenu(null); autoTaskRef.current = null;
    load(false);
    return () => { seqRef.current += 1; };
  }, [task.id]);
  useEffect(() => {
    if (!data || autoTaskRef.current === task.id) return;
    autoTaskRef.current = task.id;
    setExpanded(topDirs(data));
  }, [data, task.id]);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null), onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); };
    for (const ev of ['click', 'resize']) window.addEventListener(ev, close);
    window.addEventListener('keydown', onKey);
    return () => { for (const ev of ['click', 'resize']) window.removeEventListener(ev, close); window.removeEventListener('keydown', onKey); };
  }, [menu]);

  const toggle = (rel: string) => setExpanded(p => { const n = new Set(p); n.has(rel) ? n.delete(rel) : n.add(rel); return n; });
  const setSort = (v: SortKey) => { setSortBy(v); saveWsSort(v); };
  const base = String(workspacePath || '').replace(/\/+$/, ''), absRoot = String(task.tempDir || data?.root || ''), relRoot = wsRel(base, absRoot);

  const copyText = async (text: string) => {
    const ok = await copyToClipboard(text);
    if (setToast) setToast(ok ? { text: tr('toast.taskPathCopied') } : { text: tr('toast.taskPathCopyFailed'), kind: 'error' }); };
  const addToInput = (info: { rel: string; abs: string; label: string; kind: string }) => {
    const r: any = insertPathReference(ctx, sessionId, info);
    if (setToast) setToast(r.ok ? { text: tr('toast.pathAddedToInput') } : { text: tr(r.reason === 'no-session' ? 'toast.pathNoSession' : 'toast.pathAddFailed'), kind: 'error' }); };
  const openWithSystem = async (abs: string) => {
    const r: any = await queryAction('workspace', 'file.open', { taskId: task.id, path: abs, mode: 'system' }, sessionId);
    if (setToast && !r.ok) setToast({ text: tr('tasks.file.openFailed'), kind: 'error' }); };
  const openAuto = async (abs: string) => { if (!openWorkspaceResource(ctx, abs)) await openWithSystem(abs); };
  const openMenu = (e: React.MouseEvent, info: any) => { e.preventDefault(); e.stopPropagation(); setMenu({ x: e.clientX + 2, y: e.clientY + 2, ...info }); };

  const entries = Array.isArray(data?.entries) ? data.entries : [], reason = typeof data?.reason === 'string' ? data.reason : '';
  const sortEntries = (list: any[]) => [...(list || [])].sort((a, b) => {
    if ((a.kind === 'dir') !== (b.kind === 'dir')) return a.kind === 'dir' ? -1 : 1;
    if (sortBy === 'size') {
      const diff = dirSize(b) - dirSize(a);
      if (diff) return diff;
    } else if (sortBy === 'time') {
      const t = String(b.mtime || '').localeCompare(String(a.mtime || ''));
      if (t) return t; }
    return String(a.name).localeCompare(String(b.name), undefined, { numeric: true }); });

  const rows: React.ReactNode[] = [];
  const walk = (list: any[], depth: number, prefix: string, parentAbs: string) => {
    sortEntries(list).forEach(entry => {
      const rel = prefix ? `${prefix}/${entry.name}` : String(entry.name), abs = `${parentAbs || absRoot}/${entry.name}`;
      const isDir = entry.kind === 'dir', open = isDir && expanded.has(rel), kids = isDir && Array.isArray(entry.children) ? entry.children : [];
      const info = { rel: wsRel(base, abs), abs, label: String(entry.name), kind: entry.kind };
      const size = isDir ? (kids.length ? tr(kids.length === 1 ? 'tasks.detail.dirCountOne' : 'tasks.detail.dirCount', kids.length === 1 ? undefined : { n: kids.length }) : '') : formatBytes(entry.size);
      rows.push(<div key={rel} className={'pl-ws-row' + (isDir ? ' dir' : '') + (selected === rel ? ' sel' : '')} style={{ paddingLeft: `${8 + depth * 14}px` }} title={rel}
          onClick={() => (isDir ? toggle(rel) : setSelected(rel))} onDoubleClick={e => { e.preventDefault(); openAuto(abs); }} onContextMenu={e => openMenu(e, info)}>
          <span className="pl-ws-chev" aria-hidden="true">{isDir ? <WsChevron open={open} /> : null}</span>
          {isDir ? <span className="pl-ws-ico folder"><FolderGlyph open={open} /></span> : <span className="pl-ws-ico file" aria-hidden="true" dangerouslySetInnerHTML={{ __html: fileIconSvg(entry.name, entry.kind) }} />}
          <span className="pl-ws-name">{entry.name}</span><span className="pl-ws-size">{size}</span><span className="pl-ws-time" title={timeTitle(entry.mtime)}>{friendlyTimeText(entry.mtime)}</span>
        </div>);
      if (open) walk(kids, depth + 1, rel, abs); }); };
  walk(entries, 0, '', absRoot);

  const stateMsg = loading ? tr('tasks.detail.filesLoading') : error || reason || (!entries.length ? tr('tasks.detail.filesEmpty') : '');
  const menuActions: Array<[string, () => void]> = menu ? [
    ['tasks.file.openDsh', () => openAuto(menu.abs)], ['tasks.file.openFinder', () => openWithSystem(menu.abs)],
    ['tasks.detail.copyRelPath', () => copyText(menu.rel)], ['tasks.detail.copyAbsPath', () => copyText(menu.abs)],
    ['tasks.detail.addToInput', () => addToInput({ rel: menu.rel, abs: menu.abs, label: menu.label, kind: menu.kind })],
  ] : [];

  return (<div className="pl-ws"><div className="pl-ws-pathrow">
        <code className="pl-ws-path" title={absRoot || ''} onContextMenu={e => openMenu(e, { rel: relRoot, abs: absRoot, label: String(relRoot || '').split('/').pop() || '', kind: 'dir' })}>{relRoot || tr('tasks.emptyValue')}</code>
        <button className="pl-iconbtn" type="button" onClick={() => load(true)} title={tr('tasks.detail.filesRefresh')} aria-label={tr('tasks.detail.filesRefresh')}>⟳</button></div>
      {stateMsg ? <div className="pl-ws-state">{stateMsg}</div> : (<div className="pl-ws-tree" aria-label={tr('tasks.detail.workspaceLabel')}><div className="pl-ws-head">
            {HEAD_COLS.map(([k, cls, tip, lbl]) => <button key={k} type="button" className={[cls, sortBy === k && 'on'].filter(Boolean).join(' ')} title={tr(tip)} onClick={() => setSort(k)}>{tr(lbl)}</button>)}
          </div>{data?.truncated ? <div className="pl-ws-banner">{tr('tasks.detail.filesTruncated')}</div> : null}{rows}</div>)}
      {menu ? (<div className="pl-ctxmenu" style={{ left: Math.min(menu.x, Math.max(8, (window.innerWidth || 1200) - 190)), top: menu.y }} role="menu" onClick={e => e.stopPropagation()}>
          {menuActions.map(([k, fn]) => <button key={k} role="menuitem" onClick={() => { fn(); setMenu(null); }}>{tr(k)}</button>)}</div>) : null}</div>); }
