import React, { useState, useEffect, useRef, useMemo } from 'react';
import { tr, errText } from '../i18n';
import { scopeRectOf, promptScopeRect, OverlaySlot, nextOverlayKey } from '../bridge/overlay';
import { diffLines } from '../lib/task-logic';
import { renderMarkdown } from '../lib/text-utils';
import { useResize } from '../store/piline-store';

export const FOCUSABLE = 'input,textarea,select,button,[href],[tabindex]:not([tabindex="-1"])';
type Rect = { left: number; top: number; width: number; height: number };

export function useDialogFocus(panelRef: React.RefObject<HTMLElement | null>, onClose: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const panel: HTMLElement | null = panelRef.current, prev: Element | null = document.activeElement, focusIn = (el: Element | null | undefined) => { try { (el as HTMLElement | null)?.focus(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };
    focusIn(panel?.querySelector(FOCUSABLE));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !panel) return;
      const items: HTMLElement[] = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((x: HTMLElement) => !(x as HTMLButtonElement).disabled); if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); focusIn(last); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); focusIn(first); }
    }; window.addEventListener('keydown', onKey); return () => { window.removeEventListener('keydown', onKey); focusIn(prev); };
  }, [onClose, active]);
}

export function EscapeCatch({ onEscape }: { onEscape: () => void }) {
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onEscape(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [onEscape]);
  return null;
}

export function useScopeRect(ref: React.RefObject<HTMLElement | null>, scopeOf: (el: HTMLElement) => Rect | null, hostSelector: string, enabled = true) {
  const [rect, setRect] = useState<Rect | null>(null);
  useResize(ref, () => setRect(scopeOf(ref.current as HTMLElement)), [enabled], el => enabled ? [el, el.closest?.(hostSelector)] : []); return rect;
}

export const scopedStyle = (rect: Rect | null): React.CSSProperties => ({
  left: `${rect ? rect.left : 0}px`, top: `${rect ? rect.top : 0}px`, width: `${rect ? rect.width : 0}px`, height: `${rect ? rect.height : 0}px`, visibility: rect ? 'visible' : 'hidden',
});

export function Modal({ onClose, children, label, scope, wide }: { onClose: () => void; children?: React.ReactNode; label?: string; scope?: boolean; wide?: boolean }) {
  const panelRef = useRef<HTMLDivElement | null>(null), modalRef = useRef<HTMLDivElement | null>(null);
  const rect = useScopeRect(modalRef, scopeRectOf, '.pl-root, .pl-ov-scope', !!scope); useDialogFocus(panelRef, onClose);
  useEffect(() => { if (scope && rect && panelRef.current) try { (panelRef.current.querySelector<HTMLElement>(FOCUSABLE) || panelRef.current).focus(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } }, [scope, rect]);
  return (
    <div ref={modalRef} className={'pl-modal' + (scope ? ' pl-modal-scope' : '')} style={scope ? scopedStyle(rect) : undefined} onClick={onClose} role="presentation">
      <div className={'pl-modal-panel' + (wide ? ' pl-modal-wide' : '')} ref={panelRef} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={label}>{children}</div>
    </div>);
}

/* v0.7.0 T018：两个可选增强，不传时行为与此前逐项相同——
   icon：图标按钮用它代替文字子节点（armed 态仍靠 aria-label 表达「确认」）；
   nativeTitle：传 false 时不输出原生 title（调用方自带 CSS 悬停提示，避免同时弹两个气泡）；可访问名称仍由 aria-label 提供。 */
export function ConfirmButton({
  label, confirmLabel, onConfirm, disabled, title, armedTitle, className = 'pl-button', armedClassName = ' danger',
  resetMs, timeoutMs, role, ariaLabel, stopPropagation, type = 'button', icon, nativeTitle = true, ...rest
}: {
  label: string; confirmLabel: string; onConfirm: () => void; disabled?: boolean; title?: string; armedTitle?: string;
  className?: string; armedClassName?: string; resetMs?: number; timeoutMs?: number; role?: string; ariaLabel?: string;
  stopPropagation?: boolean; type?: 'button' | 'submit'; style?: React.CSSProperties; 'aria-haspopup'?: string; 'aria-expanded'?: boolean;
  icon?: React.ReactNode; nativeTitle?: boolean;
}) {
  const [armed, setArmed] = useState(false), ms = resetMs ?? timeoutMs ?? 3000;
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), ms); return () => clearTimeout(t); }, [armed, ms]);
  useEffect(() => { if (disabled) setArmed(false); }, [disabled]); const tip = armed ? (armedTitle || title) : title;
  const content = icon ?? (armed ? confirmLabel : label); /* 传了 icon 就以图标为子节点，见函数头说明。 */
  return (
    <button type={type} role={role as any} className={className + (armed ? armedClassName : '')} disabled={disabled} title={nativeTitle ? tip : undefined} aria-label={ariaLabel || tip} onClick={e => {
      if (stopPropagation) e.stopPropagation(); if (disabled) return;
      if (!armed) { setArmed(true); return; } setArmed(false); onConfirm(); }} {...rest}>{content}</button>);
}

type PromptFieldSpec = { key: string; label: string; type?: 'text' | 'textarea' | 'select'; value?: string; required?: boolean; placeholder?: string; options?: Array<{ value: string; label: string }> };

export function PromptDialog({ heading, fields, confirmText, busy, onClose, onSubmit }: {
  heading: string; fields: PromptFieldSpec[]; confirmText?: string; busy?: boolean; onClose: () => void; onSubmit: (values: Record<string, any>) => any;
}) {
  const [values, setValues] = useState<Record<string, any>>(() => Object.fromEntries(fields.map(f => [f.key, f.value ?? (f.type === 'select' ? (f.options?.[0]?.value ?? '') : '')])));
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    for (const f of fields) if (f.required && !String(values[f.key] ?? '').trim()) { setError(tr('validation.requiredField', { field: f.label })); return; }
    const res = await onSubmit(values); if (res && res.ok === false) setError(errText(res.error, res.code)); };
  return (
    <Modal onClose={onClose} label={heading}>
      <h2>{heading}</h2>
      {fields.map((f, i) => {
        const id = `pl-f-${f.key}-${i}`, props = { id, value: values[f.key], onChange: (e: React.ChangeEvent) => setValues(prev => ({ ...prev, [f.key]: e.target.value })) };
        return (
          <div className="pl-field" key={f.key}><label htmlFor={id}>{f.label}</label>
            {f.type === 'select' ? <select {...props} className="pl-select">{(f.options || []).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              : f.type === 'textarea' ? <textarea {...props} className="pl-textarea" placeholder={f.placeholder || ''} />
              : <input {...props} className="pl-input" placeholder={f.placeholder || ''} />}
          </div>);
      })}
      {error ? <div className="pl-error" style={{ marginBottom: 10 }}>{error}</div> : null}
      <div className="pl-edit-actions"><span className="pl-spacer" />
        <button type="button" className="pl-button" onClick={onClose}>{tr('common.cancel')}</button>
        <button type="button" className="pl-button primary" disabled={busy} onClick={submit}>{confirmText || tr('common.confirm')}</button></div>
    </Modal>);
}

/* ===== 提示词编辑器（原 PromptEditor.tsx） ===== */

function PromptEditorDialog({ title, original, value, onApply, onClose }: { title: string; original: string; value: string; onApply: (next: string) => void; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement | null>(null), inputRef = useRef<HTMLTextAreaElement | null>(null);
  const maskRef = useRef<HTMLDivElement | null>(null), backdropRef = useRef<HTMLDivElement | null>(null);
  const [draft, setDraft] = useState(value);
  const rect = useScopeRect(maskRef, promptScopeRect, '.pl-root, .pl-ov-scope, .pl-modal-scope, .pl-wf-editor.fs');
  useDialogFocus(panelRef, onClose); const applyNow = () => { onApply(draft); onClose(); };
  const diff = useMemo(() => diffLines(original, draft), [original, draft]);
  const syncBackdrop = (e: { currentTarget: HTMLElement }) => { if (backdropRef.current) backdropRef.current.style.transform = `translateY(${-e.currentTarget.scrollTop}px)`; };
  return (
    <div ref={maskRef} className="pl-pe-mask" style={scopedStyle(rect)} onClick={onClose} role="presentation">
      <div className="pl-pe-panel" ref={panelRef} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="pl-pe-head">
          <h2>{title}</h2>
          <div className="pl-pe-head-acts">
            <span className="pl-muted pl-mono pl-pe-diffstat">{tr('prompt.diffSummary', { added: diff.added, removed: diff.removed })}</span>
            <span className="pl-muted pl-mono">{tr('prompt.chars', { used: [...draft].length })}</span>
            <button type="button" className="pl-button" onClick={onClose}>{tr('common.cancel')}</button>
            <button type="button" className="pl-button primary" onClick={applyNow}>{tr('prompt.apply')}</button>
          </div>
        </div>
        <div className="pl-pe-body">
          <div className="pl-pe-pane">
            <div className="pl-pe-pane-head">{tr('prompt.original')}</div>
            {String(original ?? '').trim() === '' ? <div className="pl-pe-empty pl-muted">{tr('canvas.noPrompt')}</div> : (
              <div className="pl-pe-rawlane">{diff.left.map((line, i) => <div key={i} className={'pl-diff-row' + (line.kind === 'del' ? ' del' : '')}>{line.text}</div>)}</div>
            )}
          </div>
          <div className="pl-pe-pane">
            <div className="pl-pe-pane-head">{tr('prompt.editing')}</div>
            <div className="pl-pe-edit">
              <div className="pl-pe-lines" aria-hidden="true">
                <div className="pl-pe-lines-inner" ref={backdropRef}>{diff.right.map((line, i) => <div key={i} className={'pl-diff-row' + (line.kind === 'add' ? ' add' : '')} />)}</div>
              </div>
              <textarea ref={inputRef} className="pl-pe-input" value={draft} spellCheck={false} wrap="off" onChange={e => setDraft(e.target.value)} onScroll={syncBackdrop}
                onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); applyNow(); } }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PromptField({ value, onChange, disabled, height, ariaLabel }: { value: string; onChange: (next: string) => void; disabled?: boolean; height?: number; ariaLabel?: string }) {
  const [snapshot, setSnapshot] = useState<string | null>(null), slotId = useRef<string | null>(null);
  if (slotId.current == null) slotId.current = nextOverlayKey(); const editLabel = ariaLabel || tr('common.edit');
  const html = useMemo(() => (String(value ?? '').trim() === '' ? '' : renderMarkdown(value)), [value]);
  return (
    <div className="pl-pf">
      <div className="pl-pf-preview" style={{ height: height || 140 }}>
        {html === '' ? <span className="pl-muted">{tr('canvas.noPrompt')}</span> : <div className="pl-md" dangerouslySetInnerHTML={{ __html: html }} />}
      </div>
      <div className="pl-pf-bar">
        <span className="pl-muted pl-mono">{tr('prompt.chars', { used: [...(value ?? '')].length })}</span>
        <button type="button" className="pl-button" disabled={disabled} aria-label={editLabel} onClick={() => setSnapshot(value ?? '')}>{tr('common.edit')}</button>
      </div>
      <OverlaySlot id={slotId.current}>
        {snapshot != null ? <PromptEditorDialog title={editLabel} original={snapshot} value={snapshot} onApply={onChange} onClose={() => setSnapshot(null)} /> : null}
      </OverlaySlot>
    </div>
  );
}


/** 模板选择弹框外壳（工作流模板 / Agent 模板共用）：标题 + 说明 + 主体 + 底部操作条。 */
export function TemplateModal({ label, desc, footer, onClose, children }: {
  label: string; desc?: string; footer?: React.ReactNode; onClose: () => void; children?: React.ReactNode;
}) {
  return (
    <Modal onClose={onClose} label={label} scope wide>
      <div className="pl-modal-col">
        <h2>{label}</h2>
        <div className="pl-modal-body">{desc ? <p className="pl-ws-desc" style={{ marginTop: 0 }}>{desc}</p> : null}{children}</div>
        <div className="pl-modal-actions">{footer}</div>
      </div>
    </Modal>);
}
