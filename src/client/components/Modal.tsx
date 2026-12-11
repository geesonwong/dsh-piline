import React, { useState, useEffect, useRef } from 'react';
import { tr, errText } from '../i18n';
import { scopeRectOf } from '../bridge/overlay';

export const FOCUSABLE = 'input,textarea,select,button,[href],[tabindex]:not([tabindex="-1"])';
type Rect = { left: number; top: number; width: number; height: number };

/** 焦点陷阱：打开聚焦首个可聚焦元素，Tab 循环，Escape 关闭，关闭后归还焦点。 */
export function useDialogFocus(panelRef: any, onClose: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const panel: any = panelRef.current;
    const prev: any = document.activeElement;
    const focusIn = (el: any) => { try { el && el.focus(); } catch {} };
    focusIn(panel && panel.querySelector(FOCUSABLE));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !panel) return;
      const items: any[] = Array.from(panel.querySelectorAll(FOCUSABLE)).filter((x: any) => !x.disabled);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); focusIn(last); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); focusIn(first); }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); focusIn(prev); };
  }, [onClose, active]);
}

/** 不可见助手：Escape 关闭瞬态浮层（⋯ 菜单、列配置浮层）。 */
export function EscapeCatch({ onEscape }: { onEscape: () => void }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onEscape(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [onEscape]);
  return null;
}

/** 监听元素所属面板的可见矩形（scope 模态/弹框定位用），window resize 与面板尺寸变化时重算。 */
export function useScopeRect(ref: React.RefObject<any>, scopeOf: (el: any) => Rect, hostSelector: string, enabled = true) {
  const [rect, setRect] = useState<Rect | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const apply = () => setRect(scopeOf(ref.current));
    apply();
    window.addEventListener('resize', apply);
    let ro: ResizeObserver | null = null;
    const host = ref.current && ref.current.closest ? ref.current.closest(hostSelector) : null;
    if (typeof ResizeObserver !== 'undefined' && host) { ro = new ResizeObserver(apply); ro.observe(host); }
    return () => { window.removeEventListener('resize', apply); if (ro) ro.disconnect(); };
  }, [enabled]);
  return rect;
}

export const scopedStyle = (rect: Rect | null): React.CSSProperties => ({
  left: `${rect ? rect.left : 0}px`, top: `${rect ? rect.top : 0}px`,
  width: `${rect ? rect.width : 0}px`, height: `${rect ? rect.height : 0}px`,
  visibility: rect ? 'visible' : 'hidden',
});

export function Modal({ onClose, children, label, scope, wide }: {
  onClose: () => void; children?: React.ReactNode; label?: string; scope?: boolean; wide?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const rect = useScopeRect(modalRef, scopeRectOf, '.pl-root', !!scope);
  useDialogFocus(panelRef, onClose);
  /* 可见矩形就绪后补一次首焦点：首帧 visibility:hidden 时焦点陷阱落不到面板。 */
  useEffect(() => {
    if (!scope || !rect || !panelRef.current) return;
    const first = panelRef.current.querySelector<HTMLElement>(FOCUSABLE);
    try { (first || panelRef.current).focus(); } catch {}
  }, [scope, rect]);
  return (
    <div ref={modalRef} className={'pl-modal' + (scope ? ' pl-modal-scope' : '')} style={scope ? scopedStyle(rect) : undefined} onClick={onClose} role="presentation">
      <div className={'pl-modal-panel' + (wide ? ' pl-modal-wide' : '')} ref={panelRef} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

/** 二段危险确认：点一次武装，resetMs 内无操作自动复位，再点才真正执行。 */
export function ConfirmButton({ label, confirmLabel, onConfirm, disabled, title, armedTitle, className = 'pl-button', armedClassName = ' danger',
  resetMs, timeoutMs, role, ariaLabel, stopPropagation, type = 'button', ...rest }: {
  label: string; confirmLabel: string; onConfirm: () => void; disabled?: boolean; title?: string; armedTitle?: string;
  className?: string; armedClassName?: string; resetMs?: number; timeoutMs?: number; role?: string; ariaLabel?: string;
  stopPropagation?: boolean; type?: 'button' | 'submit'; style?: React.CSSProperties;
  'aria-haspopup'?: string; 'aria-expanded'?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const ms = resetMs ?? timeoutMs ?? 3000;
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), ms);
    return () => clearTimeout(t);
  }, [armed, ms]);
  useEffect(() => { if (disabled) setArmed(false); }, [disabled]);
  const tip = armed ? (armedTitle || title) : title;
  return (
    <button type={type} role={role as any} className={className + (armed ? armedClassName : '')} disabled={disabled}
      title={tip} aria-label={ariaLabel || tip} onClick={e => {
        if (stopPropagation) e.stopPropagation();
        if (disabled) return;
        if (!armed) { setArmed(true); return; }
        setArmed(false); onConfirm();
      }} {...rest}>
      {armed ? confirmLabel : label}
    </button>
  );
}

export interface PromptFieldSpec { key: string; label: string; type?: 'text' | 'textarea' | 'select'; value?: any; required?: boolean; placeholder?: string; options?: Array<{ value: string; label: string }> }

/** 通用配置表单弹窗：必填校验 + Host 错误码本地化。 */
export function PromptDialog({ heading, fields, confirmText, busy, onClose, onSubmit }: {
  heading: string; fields: PromptFieldSpec[]; confirmText?: string; busy?: boolean;
  onClose: () => void; onSubmit: (values: Record<string, any>) => any;
}) {
  const [values, setValues] = useState<Record<string, any>>(() =>
    Object.fromEntries(fields.map(f => [f.key, f.value ?? (f.type === 'select' ? (f.options?.[0]?.value ?? '') : '')])));
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    for (const f of fields) {
      if (f.required && !String(values[f.key] ?? '').trim()) { setError(tr('validation.requiredField', { field: f.label })); return; }
    }
    const result = await onSubmit(values);
    if (result && result.ok === false) setError(errText(result.error, result.code));
  };
  return (
    <Modal onClose={onClose} label={heading}>
      <h2>{heading}</h2>
      {fields.map((f, i) => {
        const id = `pl-f-${f.key}-${i}`;
        const props = { id, value: values[f.key], onChange: (e: any) => setValues(prev => ({ ...prev, [f.key]: e.target.value })) };
        return (
          <div className="pl-field" key={f.key}>
            <label htmlFor={id}>{f.label}</label>
            {f.type === 'select'
              ? <select {...props} className="pl-select">{(f.options || []).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              : f.type === 'textarea'
                ? <textarea {...props} className="pl-textarea" placeholder={f.placeholder || ''} />
                : <input {...props} className="pl-input" placeholder={f.placeholder || ''} />}
          </div>
        );
      })}
      {error ? <div className="pl-error" style={{ marginBottom: 10 }}>{error}</div> : null}
      <div className="pl-edit-actions">
        <span className="pl-spacer" />
        <button type="button" className="pl-button" onClick={onClose}>{tr('common.cancel')}</button>
        <button type="button" className="pl-button primary" disabled={busy} onClick={submit}>{confirmText || tr('common.confirm')}</button>
      </div>
    </Modal>
  );
}
