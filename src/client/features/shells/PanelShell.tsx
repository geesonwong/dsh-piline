import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { tr, errText, LangButton } from '../../i18n';
import { fetchCatalog, postAction, skillAction } from '../../store/api';
import { useStoreTick } from '../../store/piline-store';
import { PlRoot } from '../../store/theme';
import { nextOverlayKey, OverlaySlot } from '../../bridge/overlay';
import { copyToClipboard } from '../../bridge/resource';
import { Icon } from '../../components/Icons';
import { EscapeCatch } from '../../components/Modal';
import { LiveBadge, ThemeButton, Toast } from '../../components/FormPrimitives';

export const Skel = ({ label = tr('common.loading') }: { label?: string }) => <div className="pl-skel" aria-label={label}>{[0, 1, 2].map(i => <div key={i} className="pl-skel-row" />)}</div>;

export const toggleSet = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, key: string) => setter(p => { const n = new Set(p); n.has(key) ? n.delete(key) : n.add(key); return n; });

/** 统一错误 toast：面板 action、导入导出与模板复制共用同一落点。 */
export const toastError = (setToast: any, error: any, code?: any) => setToast({ text: errText(error, code), kind: 'error' });

export async function copyToast(text: string, setToast: any, okKey: string, failKey: string, okVars?: any) {const ok = text ? await copyToClipboard(text) : false;
  setToast?.(ok ? { text: tr(okKey, okVars) } : { text: tr(failKey), kind: 'error' }); return ok; }

export function useResize(ref: React.RefObject<any>, onMeasure: (el: HTMLElement) => void, deps: any[] = [], rootToo = false) {useLayoutEffect(() => {const el = ref.current; if (!el) return;
    const apply = () => onMeasure(el); apply(); const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    if (ro) { ro.observe(el); if (rootToo) { const r = el.closest?.('.pl-root'); if (r) ro.observe(r); } }
    window.addEventListener('resize', apply); return () => { ro?.disconnect(); window.removeEventListener('resize', apply); }; }, deps); }

export function useCatalog(sessionId?: string) {const [catalog, setCatalog] = useState<{ providers: any[]; skills: any[] }>({ providers: [], skills: [] });
  useEffect(() => { let alive = true; fetchCatalog(sessionId).then(d => { if (alive && d) setCatalog(d); }).catch(() => {}); return () => { alive = false; }; }, [sessionId]);
  return catalog; }

export function usePanelAct(scope: 'workspace' | 'global', setToast: any, sessionId?: string) {const [busy, setBusy] = useState(false);
  const act = useCallback(async (type: string, payload?: any, doneMsg?: any) => {setBusy(true); const r: any = await postAction(scope, type, payload, sessionId);
    setBusy(false);
    if (r.ok) { if (doneMsg !== false) setToast({ text: doneMsg || tr('toast.updated') }); return { ok: true, data: r.data }; }
    toastError(setToast, r.error, r.code); return r; }, [scope, sessionId]);
  return { busy, setBusy, act }; }

export const wsSkillProps = (scope: string, owner: any, sessionId?: string) => (scope === 'workspace' ? {ownerRef: owner || null,
  getWorkspaceSkill: (name: string) => skillAction('workspace', 'skill.get', { name }, sessionId), saveWorkspaceSkill: (payload: any) => skillAction('workspace', 'skill.save', payload, sessionId),
  deleteWorkspaceSkill: owner ? (name: string) => skillAction('workspace', 'skill.delete', { name, owner }, sessionId) : null,
} : { ownerRef: null, getWorkspaceSkill: null, saveWorkspaceSkill: null, deleteWorkspaceSkill: null });

/** 面板页签按钮：工作区面板与全局面板共用同一结构与选中态。 */
export const TabButton = ({ on, onClick, children }: { on: boolean; onClick: () => void; children?: React.ReactNode }) => (<button role="tab" aria-selected={on} className={on ? 'on' : ''} onClick={onClick}>{children}</button>);

export function PanelShell({className = 'pl-root', subtitle, tabsAriaLabel, tabsContent, updatedAt, hasState, error, errorMessage, onReload, draftOpen = false, dataMovedText, onRefreshData,
  collapsibleTools = false, extraToolsBefore = null, extraToolsAfter = null, topSlot = null, toast, setToast, overlays = null, children, }: any) {
  const rootRef = useRef<HTMLDivElement>(null), overlayKeyRef = useRef<string | null>(null);
  if (!overlayKeyRef.current) overlayKeyRef.current = nextOverlayKey();
  const [moreOpen, setMoreOpen] = useState(false), [headNarrow, setHeadNarrow] = useState(false);
  useResize(rootRef, el => { if (collapsibleTools) setHeadNarrow(el.clientWidth < 620); }, [collapsibleTools]);

  useEffect(() => {if (!toast || toast.sticky) return;
    const t = setTimeout(() => setToast(null), toast.kind === 'error' ? 6000 : 2600); return () => clearTimeout(t); }, [toast, setToast]);

  const tick = useStoreTick(), tickAtEdit = useRef<number | null>(null);
  useEffect(() => { tickAtEdit.current = draftOpen ? (tickAtEdit.current ?? tick) : null; }, [draftOpen, tick]);
  const dataMoved = draftOpen && tickAtEdit.current !== null && tick > tickAtEdit.current;

  if (error && !hasState) return (<PlRoot className={className}>
      <div className="pl-error">{errorMessage || error}<div style={{ marginTop: 8 }}><button className="pl-button primary" onClick={onReload}>{tr('common.retry')}</button></div></div>
    </PlRoot>);
  if (!hasState) return <PlRoot className={className}><Skel /></PlRoot>;

  const tools = headNarrow ? (<div className="pl-addwrap">
      <button className="pl-button" aria-haspopup="menu" aria-expanded={moreOpen} onClick={() => setMoreOpen(v => !v)} aria-label={tr('tasks.moreTools')} title={tr('tasks.moreTools')}>⋯</button>
      {moreOpen ? <div className="pl-menu" role="menu" aria-label={tr('tasks.moreTools')}><ThemeButton /><LangButton /></div> : null}
    </div>) : <><ThemeButton /><LangButton /></>;

  return (<PlRoot domRef={rootRef} className={className}>
      {topSlot}
      <div className="pl-head">
        <div className="pl-brand"><Icon size={16} /><div><h1>PiLine</h1><p>{subtitle}</p></div></div>
        <div className="pl-tabs" role="tablist" aria-label={tabsAriaLabel}>{tabsContent}</div>
        <div className="pl-spacer" />
        {collapsibleTools ? <div className="pl-tools">{extraToolsBefore}<LiveBadge updatedAt={updatedAt} /><span className="pl-vdiv" aria-hidden="true" />{tools}{extraToolsAfter}</div>
          : <>{extraToolsBefore}<LiveBadge updatedAt={updatedAt} /><ThemeButton /><LangButton />{extraToolsAfter}</>}
      </div>
      {moreOpen ? <EscapeCatch onEscape={() => setMoreOpen(false)} /> : null}
      {dataMoved ? <div className="pl-fresh"><span>{dataMovedText || tr('common.dataMoved')}</span><button className="pl-mini" onClick={onRefreshData || onReload}>{tr('common.viewLatest')}</button></div> : null}
      {children}
      <OverlaySlot id={overlayKeyRef.current}>{overlays}</OverlaySlot>
      {toast ? <Toast text={toast.text ?? toast} kind={toast.kind} /> : null}
    </PlRoot>); }
