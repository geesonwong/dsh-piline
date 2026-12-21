import React, { useState, useEffect, useRef, useCallback } from 'react';
import { tr, errText, useLang, setLang, LANG_BUTTON_PARTS } from '../../i18n';
import { postAction } from '../../store/api';
import { PanelProvider } from '../../store/panel-context';
import type { PanelContextValue } from '../../store/panel-context';
import { useStoreTick, useResize } from '../../store/piline-store';
import { PlRoot } from '../../store/theme';
import { nextOverlayKey, OverlaySlot } from '../../bridge/overlay';
import { copyToClipboard, registerLinkHost } from '../../bridge/resource';
import { Icon, LangIcon } from '../../components/Icons';
import { EscapeCatch } from '../../components/Modal';
import { LiveBadge, ThemeButton, Toast } from '../../components/FormKit';

export const Skel = ({ label = tr('common.loading') }: { label?: string }) => <div className="pl-skel" aria-label={label}>{[0, 1, 2].map(i => <div key={i} className="pl-skel-row" />)}</div>;

export const toastError = (setToast: any, error: any, code?: any) => setToast({ text: errText(error, code), kind: 'error' });
export async function copyToast(text: string, setToast: any, okText: string, failText: string) {
  const ok = text ? await copyToClipboard(text) : false; setToast?.(ok ? { text: okText } : { text: failText, kind: 'error' });
  return ok;
}

export function usePanelAct(scope: 'workspace' | 'global', setToast: any, sessionId?: string) {
  const [busy, setBusy] = useState(false);
  const act = useCallback(async (type: string, payload?: any, doneMsg?: any) => {
    setBusy(true); const r: any = await postAction(scope, type, payload, sessionId); setBusy(false);
    if (r.ok) { if (doneMsg !== false) setToast({ text: doneMsg || tr('toast.updated') }); return { ok: true, data: r.data }; }
    toastError(setToast, r.error, r.code); return r; }, [scope, sessionId]);
  return { busy, setBusy, act };
}

export const TabButton = ({ on, onClick, children }: { on: boolean; onClick: () => void; children?: React.ReactNode }) => <button role="tab" aria-selected={on} className={on ? 'on' : ''} onClick={onClick}>{children}</button>;
function LangButton() {
  const lang = useLang();
  const seg = (part: string, on: boolean) => <span className={'seg ' + part + (on ? ' on' : '')} aria-hidden={true}>{part === 'zh' ? (LANG_BUTTON_PARTS[0] || '') : (LANG_BUTTON_PARTS[1] || '')}</span>;
  return <button type="button" className="pl-lang-btn" data-lang={lang} title={tr('lang.switchAria')} aria-label={tr('lang.switchAria')} onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}><LangIcon />{seg('zh', lang === 'zh')}<span className="sep" aria-hidden={true}>/</span>{seg('en', lang === 'en')}</button>;
}

export function PanelShell({
  className = 'pl-root', subtitle, tabsAriaLabel, tabsContent, updatedAt, hasState, error, errorMessage, onReload, draftOpen = false,
  dataMovedText, onRefreshData, collapsibleTools = false, extraToolsBefore = null, extraToolsAfter = null, topSlot = null, toast, setToast, overlays = null, panel, children,
}: any) {
  const rootRef = useRef<HTMLDivElement>(null), overlayKeyRef = useRef<string | null>(null);
  if (!overlayKeyRef.current) overlayKeyRef.current = nextOverlayKey();
  const [moreOpen, setMoreOpen] = useState(false), [headNarrow, setHeadNarrow] = useState(false);
  useResize(rootRef, () => { if (collapsibleTools) setHeadNarrow((rootRef.current?.clientWidth || 0) < 620); }, [collapsibleTools]);
  useEffect(() => {
    if (!toast || toast.sticky) return; const t = setTimeout(() => setToast(null), toast.kind === 'error' ? 6000 : 3000);
    return () => clearTimeout(t); }, [toast, setToast]);
  /* Markdown 链接统一点击处理（T020）：面板壳登记自己的宿主 ctx / 工作区路径 / setToast，供文档级委托取用。 */
  const linkCtx = panel?.ctx, linkWs = panel?.state?.workspace?.path, setToastFn = setToast;
  useEffect(() => { registerLinkHost(rootRef.current, { ctx: linkCtx, workspacePath: linkWs, setToast: setToastFn }); }, [linkCtx, linkWs, setToastFn]);
  const tick = useStoreTick(), tickAtEdit = useRef<number | null>(null);
  useEffect(() => { tickAtEdit.current = draftOpen ? (tickAtEdit.current ?? tick) : null; }, [draftOpen, tick]);
  const dataMoved = draftOpen && tickAtEdit.current !== null && tick > tickAtEdit.current;

  if (error && !hasState) return <PlRoot className={className}><div className="pl-error">{errorMessage || error}<div style={{ marginTop: 8 }}><button className="pl-button primary" onClick={onReload}>{tr('common.retry')}</button></div></div></PlRoot>;
  if (!hasState) return <PlRoot className={className}><Skel /></PlRoot>;

  const tools = headNarrow ? (
    <div className="pl-addwrap">
      <button className="pl-button" aria-haspopup="menu" aria-expanded={moreOpen} onClick={() => setMoreOpen(v => !v)} aria-label={tr('tasks.moreTools')} title={tr('tasks.moreTools')}>⋯</button>
      {moreOpen ? <div className="pl-menu" role="menu" aria-label={tr('tasks.moreTools')}><ThemeButton /><LangButton /></div> : null}
    </div>
  ) : <><ThemeButton /><LangButton /></>;

  const content = (
    <PlRoot domRef={rootRef} className={className}>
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
    </PlRoot>
  ); return panel ? <PanelProvider value={panel as PanelContextValue}>{content}</PanelProvider> : content;
}
