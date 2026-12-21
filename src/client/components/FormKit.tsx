/* FormKit：统一表单字段、基础件（Toast/LiveBadge/ThemeButton/FilterBar/EmptyState/SectionHead）与可搜索分组下拉。 */
import type { UiRow } from '../lib/types';
import React, { useState, useMemo, useRef } from 'react';
import { tr } from '../i18n';
import { useTick, refreshLoadedScopes, sseState, useOutsideClose } from '../store/piline-store';
import { usePluginTheme, cyclePluginTheme, PL_THEME_MODES } from '../store/theme';
import { ageText } from '../lib/format';
import { ThemeIcon } from './Icons';

/* 旧调用形状（id/label/children/className/style → pl-field）与 FieldBlock 形状（label/hint/error）由同一函数兼容。 */
export function Field({ id, label, hint, error, className, style, children }: UiRow) {
  const classic = className !== undefined || style !== undefined || (id !== undefined && hint === undefined && error === undefined);
  if (classic) return <div className={'pl-field' + (className ? ' ' + className : '')} style={style}><label htmlFor={id}>{label}</label>{children}</div>;
  return (
    <div className="pl-fk-field">
      <label className="pl-fk-label" _htmlFor={id}>{label}</label>{children}
      {hint && !error ? <div className="pl-fk-hint">{hint}</div> : null}{error ? <div className="pl-fk-error">{error}</div> : null}
    </div>);
}

export function TextInput({ value, onChange, placeholder, disabled, ariaLabel, id, maxLength }: UiRow) {
  return <input id={id} className="pl-fk-input" value={value ?? ''} placeholder={placeholder} disabled={disabled} maxLength={maxLength}
    aria-label={ariaLabel || placeholder} onChange={(e: React.ChangeEvent) => onChange?.(e.target.value)} />;
}

export function TextArea({ value, onChange, placeholder, rows = 3, disabled, ariaLabel, id, className }: UiRow) {
  return <textarea id={id} className={'pl-fk-area' + (className ? ' ' + className : '')} rows={rows} value={value ?? ''} placeholder={placeholder} disabled={disabled}
    aria-label={ariaLabel || placeholder} onChange={(e: React.ChangeEvent) => onChange?.(e.target.value)} />;
}

export function RadioRow({ value, options, onChange, ariaLabel }: UiRow) {
  return (
    <div className="pl-fk-radio" role="radiogroup" aria-label={ariaLabel}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault();
        const vs = options.map((o: UiRow) => o.value), i = vs.indexOf(value);
        const next = vs[(i + (e.key === 'ArrowLeft' ? vs.length - 1 : 1)) % vs.length];
        onChange?.(next); e.currentTarget.querySelector(`[data-value="${next}"]`)?.focus();
      }}>
      {options.map((o: UiRow) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} data-value={o.value} tabIndex={value === o.value ? 0 : -1}
          className={'pl-fk-radio-opt' + (value === o.value ? ' on' : '')} onClick={() => onChange?.(o.value)}>{o.icon || null}{o.label}</button>))}
    </div>);
}

export function Select({ value, onChange, children, ariaLabel, disabled, id }: UiRow) {
  return <select id={id} className="pl-fk-select" value={value ?? ''} disabled={disabled} aria-label={ariaLabel}
    onChange={(e: React.ChangeEvent) => onChange?.(e.target.value)}>{children}</select>;
}

const Caret = () => <svg className="pl-fk-caret" width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export function SearchPick({ onOpen, avatar, name, desc, placeholder, fallback, ariaLabel, compact }: UiRow) {
  if (compact) return (
    <button type="button" className="pl-fk-searchpick pl-fk-action" aria-haspopup="dialog" aria-label={ariaLabel || tr('common.change')} onClick={onOpen}>
      <span className="n">{tr('common.change')}</span><Caret /></button>);
  return (
    <button type="button" className="pl-fk-searchpick pl-wf-agentctl" aria-haspopup="dialog" aria-label={ariaLabel || name || placeholder || ''} onClick={onOpen}>
      {avatar || null}{name ? <span className="n">{name}</span> : <span className="ph">{placeholder || tr('common.unset')}</span>}
      {name && desc ? <span className="d">{desc}</span> : null}<Caret />
      {!name && fallback ? <span className="pl-avatar pl-avatar-fallback">{fallback}</span> : null}
    </button>);
}

export function Chips({ items, emptyText }: UiRow) {
  return (
    <div className="pl-fk-chips">
      {items.length ? items.map((it: UiRow) => (
        <span key={it.key} className={'pl-fk-chip' + (it.owned ? ' owned' : '')} title={it.title || ''}>
          {it.def ? <span className="def">{it.def}</span> : null}<span className="txt">{it.label}</span>
          {it.onRemove ? <button type="button" aria-label={it.removeLabel || tr('common.delete')} onClick={it.onRemove}>×</button> : null}
        </span>)) : <span className="pl-fk-hint">{emptyText || tr('common.unset')}</span>}
    </div>);
}

export const RowList = ({ children, ariaLabel }: UiRow) => <div className="pl-fk-rows" role="list" aria-label={ariaLabel}>{children}</div>;

export function Row({ keyId, primary, secondary, trailing, className }: UiRow) {
  return (
    <div className={'pl-fk-row' + (className ? ' ' + className : '')} role="listitem" data-row={keyId}>
      <div className="pl-fk-row-main">{primary}</div>
      {secondary ? <div className="pl-fk-row-sec">{secondary}</div> : null}
      {trailing ? <div className="pl-fk-row-actions">{trailing}</div> : null}
    </div>);
}

export function Section({ title, actions, children, ariaLabel }: UiRow) {
  return (
    <section className="pl-fk-section" aria-label={ariaLabel || title}>
      {title !== undefined ? <div className="pl-fk-section-head"><h4>{title}</h4>{actions || null}</div> : null}{children}
    </section>);
}

export const ButtonRow = ({ children }: UiRow) => <div className="pl-fk-btnrow">{children}</div>;

/* 字段三槽位：label → value → control，块内间距 6px、块间 20px。 */
export function FieldBlock({ label, required, value, control, hint, error }: UiRow) {
  if (label === undefined || label === null) throw new Error('FieldBlock requires a label');
  if (value === undefined && control === undefined) throw new Error('FieldBlock requires value or control');
  return (
    <div className="pl-fk-block" data-field={typeof label === 'string' ? label : undefined}>
      <div className="pl-fk-label">{label}{required ? <span className="pl-fk-required" aria-hidden="true">*</span> : null}</div>
      {value !== undefined ? <div className="pl-fk-value">{value}</div> : null}
      {control !== undefined ? <div className="pl-fk-control">{control}</div> : null}
      {hint && !error ? <div className="pl-fk-hint">{hint}</div> : null}{error ? <div className="pl-fk-error">{error}</div> : null}
    </div>);
}

export function ValueText({ primary, secondary }: UiRow) {
  return <div className="pl-fk-valuetext"><span className="pl-fk-valuetext-primary">{primary}</span>{secondary ? <span className="pl-fk-valuetext-sec">{secondary}</span> : null}</div>;
}

export function ValueEntity({ avatar, name, slug, badge, subline }: UiRow) {
  return (
    <div className="pl-fk-valueentity">
      <div className="pl-fk-card-row">{avatar || null}<span className="pl-fk-card-name">{name}</span>
        {slug ? <span className="pl-fk-card-slug">{slug}</span> : null}{badge || null}</div>
      {subline ? <div className="pl-fk-hint">{subline}</div> : null}
    </div>);
}

export const Segment = RadioRow;

export function AddAction({ label, onClick, disabled, ariaLabel }: UiRow) {
  return <button type="button" className="pl-fk-addaction" disabled={disabled} aria-label={ariaLabel || label} onClick={onClick}>{label}</button>;
}

/* ===== 共享基础件 ===== */
export const Toast = ({ text, kind }: { text: React.ReactNode; kind?: string }) =>
  <div data-testid="pl-toast" className={'pl-toast' + (kind === 'error' ? ' error' : '')} role={kind === 'error' ? 'alert' : 'status'}>{text}</div>;

export function LiveBadge({ updatedAt, onRefresh }: { updatedAt?: string | null; onRefresh?: () => void }) {
  useTick(1000);
  const phase = sseState?.phase || 'idle', live = phase === 'open', waiting = phase === 'reconnecting', age = updatedAt ? ageText(updatedAt) : null;
  const text = live ? (age ? tr('live.badge.live', { age }) : tr('live.plain.live')) : waiting
    ? tr('live.badge.reconnect', { age: age || '—' }) : (age ? tr('live.badge.offline', { age }) : tr('live.plain.offline'));
  const title = live ? tr('live.tooltip.live') : waiting ? tr('live.tooltip.reconnect') : tr('live.tooltip.offline');
  return (
    <button type="button" className={'pl-live' + (live ? ' on' : '') + (waiting ? ' wait' : '')} title={title} aria-label={title} onClick={() => (onRefresh ? onRefresh() : refreshLoadedScopes())}>
      <span className="dot" aria-hidden="true" /><span>{text}</span></button>);
}

export function ThemeButton({ className }: { className?: string }) {
  const mode = usePluginTheme().mode || 'auto', tip = tr('theme.ariaCycle', { mode: tr('theme.' + mode) });
  return (
    <button type="button" className={'pl-theme-btn' + (mode === 'auto' ? '' : ' on') + (className ? ' ' + className : '')} title={tip} aria-label={tip} onClick={() => cyclePluginTheme()}>
      <ThemeIcon mode={mode} /><span className="t">{tr('theme.' + (PL_THEME_MODES.includes(mode) ? mode : 'auto'))}</span></button>);
}

type FilterSegment = { key: string; label: string; count?: number; disabled?: boolean; title?: string };

export function FilterBar({
  className = 'pl-toolbar', search, onSearchChange, searchPlaceholder, searchAriaLabel, searchClassName, searchDisabled, searchType = 'search', searchRef,
  segments, activeSegment, onSegmentChange, segmentAriaLabel, segmentDisabled, segmentClassName, extraLeft, countText, right, children, style,
}: {
  className?: string; search?: string; onSearchChange?: (v: string) => void; searchPlaceholder?: string; searchAriaLabel?: string; searchClassName?: string;
  searchDisabled?: boolean; searchType?: string; searchRef?: React.Ref<any>; segments?: FilterSegment[]; activeSegment?: string; onSegmentChange?: (k: string) => void;
  segmentAriaLabel?: string; segmentDisabled?: boolean; segmentClassName?: string; extraLeft?: React.ReactNode; countText?: React.ReactNode;
  right?: React.ReactNode; children?: React.ReactNode; style?: React.CSSProperties;
}) {
  return (
    <div className={className} style={style}>
      {search !== undefined && onSearchChange ? <input ref={searchRef as any} className={searchClassName || 'pl-input'} type={searchType} value={search} disabled={searchDisabled} placeholder={searchPlaceholder} aria-label={searchAriaLabel || searchPlaceholder} onChange={e => onSearchChange(e.target.value)} /> : null}
      {extraLeft}
      {segments?.length ? (
        <span className={'pl-seg' + (segmentClassName ? ' ' + segmentClassName : '')} role="group" aria-label={segmentAriaLabel}>
          {segments.map(seg => {
            const on = activeSegment === seg.key;
            return <button key={seg.key} type="button" className={on ? 'on' : ''} aria-pressed={on} disabled={segmentDisabled || seg.disabled} title={seg.title} onClick={() => onSegmentChange?.(seg.key)}>{seg.label}{seg.count != null ? <span className="cnt">{seg.count}</span> : null}</button>;
          })}
        </span>) : null}
      {right}<span className="pl-spacer" />{countText}{children}
    </div>);
}

export const EmptyState = ({ title, hint, description, actions, className = 'pl-empty', style, children }: {
  title?: React.ReactNode; hint?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; className?: string; style?: React.CSSProperties; children?: React.ReactNode;
}) => (
  <div className={className} style={style}>
    {title != null ? <strong>{title}</strong> : null}{hint ?? description}
    {actions ? <div className={className === 'pl-agent-empty' ? 'pl-agent-empty-actions' : 'pl-empty-actions'}>{actions}</div> : null}{children}
  </div>);

export const SectionHead = ({ title, count, note, actions, className = 'pl-agent-section-head', as: Tag = 'div', children }: {
  title: React.ReactNode; count?: React.ReactNode; note?: React.ReactNode; actions?: React.ReactNode; className?: string; as?: 'div' | 'span'; children?: React.ReactNode;
}) => (
  <Tag className={className}><h3>{title}</h3>{count != null ? <span className="count">{count}</span> : null}{note != null ? <span className="note">{note}</span> : null}{actions ? <span className="pl-spacer" /> : null}{actions}{children}</Tag>
);

/* ===== 唯一可搜索分组下拉：自动向上避障 + 键盘导航 ===== */
export type ComboOption = { value: string; label: string; group?: string; sub?: string; keywords?: string };

export function SearchableCombo({
  value, options, onSelect, formatValue = v => v, placeholder, ariaLabel, disabled, invalid, errorText,
  inheritLabel, clearLabel, className = 'pl-session-model-picker',
}: {
  value: string; options: ComboOption[]; onSelect: (raw: string) => void; formatValue?: (v: string) => string;
  placeholder?: string; ariaLabel?: string; disabled?: boolean; invalid?: boolean; errorText?: string;
  inheritLabel?: string; clearLabel?: string; className?: string;
}) {
  const [open, setOpen] = useState(false), [query, setQuery] = useState(''), [active, setActive] = useState(0);
  const [dropUp, setDropUp] = useState(false), [maxMenuH, setMaxMenuH] = useState(220);
  const boxRef = useRef<HTMLDivElement | null>(null); const currentVal = String(value || '').trim(), q = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    const list = Array.isArray(options) ? options : [];
    const matched = q ? list.filter(o => String(o.keywords || `${o.label} ${o.sub || ''} ${o.value}`).toLowerCase().includes(q)) : list;
    const inheritOpt = inheritLabel ? { value: '', label: inheritLabel, sub: '', group: '' } : null;
    const showInherit = inheritOpt && (!q || inheritLabel!.toLowerCase().includes(q) || 'default'.includes(q) || 'inherit'.includes(q));
    return (showInherit ? [inheritOpt!, ...matched] : matched).slice(0, 80); }, [q, options, inheritLabel]);
  useOutsideClose(boxRef, () => { setOpen(false); setQuery(''); });
  const place = () => {
    const box = boxRef.current; if (!box) return; const r = box.getBoundingClientRect();
    let clipTop = 0, clipBottom = window.innerHeight, el: HTMLElement | null = box.parentElement;
    while (el) {
      const cy = getComputedStyle(el).overflowY;
      if (cy === 'auto' || cy === 'scroll' || cy === 'hidden') {
        const cr = el.getBoundingClientRect(); clipTop = Math.max(clipTop, cr.top); clipBottom = Math.min(clipBottom, cr.bottom); break;
      }
      el = el.parentElement;
    }
    const below = clipBottom - r.bottom - 8, above = r.top - clipTop - 8, up = below < 220 && above > below;
    setDropUp(up); setMaxMenuH(Math.max(96, Math.min(220, up ? above : below))); };
  const commit = (raw: string) => { onSelect(formatValue(String(raw || '').trim())); setOpen(false); setQuery(''); setActive(0); };
  const openMenu = () => { place(); setOpen(true); setQuery(''); setActive(0); };
  if (disabled) return <span className="pl-muted">—</span>;
  const current = filtered[Math.min(active, Math.max(0, filtered.length - 1))], shown = open ? query : (currentVal ? formatValue(currentVal) : '');
  let prevGroup: string | null = null;
  return (
    <div className={className} ref={boxRef}>
      <div className="pl-session-model-wrap">
        <input className={'pl-combo-input pl-session-model-input' + (invalid ? ' invalid' : '')} value={shown} placeholder={placeholder} aria-label={ariaLabel} disabled={disabled}
          onFocus={openMenu}
          onChange={e => { setQuery(e.target.value); if (!open) place(); setOpen(true); setActive(0); }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) place(); setOpen(true); setActive(a => Math.min(a + 1, Math.max(0, filtered.length - 1))); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); if (!open) place(); setOpen(true); setActive(a => Math.max(a - 1, 0)); }
            else if (e.key === 'Enter') { e.preventDefault(); if (open && current) commit(current.value); else if (q) commit(query); }
            else if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); setQuery(''); }
          }}
          onClick={() => { if (!open) openMenu(); }} />
        {currentVal ? <button type="button" className="pl-session-model-clear" aria-label={clearLabel} title={clearLabel} onClick={() => commit('')}>×</button> : null}
      </div>
      {invalid ? <div className="pl-fk-error">{errorText}</div> : null}
      {open ? (
        <div className={'pl-combo-menu' + (dropUp ? ' up' : '')} role="listbox" style={{ maxHeight: maxMenuH }}>
          {filtered.length ? filtered.map((o, i) => {
            const g = o.group || null, head = g && g !== prevGroup ? <div className="pl-combo-group" role="presentation">{g}</div> : null;
            prevGroup = g;
            return (
              <React.Fragment key={`${o.value || '__inherit'}-${i}`}>{head}
                <button type="button" role="option" aria-selected={o.value === currentVal} className={'pl-combo-option' + (i === active ? ' on' : '')}
                  onMouseEnter={() => setActive(i)} onClick={() => commit(o.value)}>
                  <span className="t">{o.label}</span>{o.sub ? <span className="s pl-mono">{o.sub}</span> : null}</button>
              </React.Fragment>);
          }) : q ? (
            <button type="button" className="pl-combo-option" onClick={() => commit(query)}>{tr('agents.addToken', { v: query.trim() })}</button>
          ) : <div className="pl-combo-empty">{tr('empty.noMatchItems')}</div>}
        </div>
      ) : null}
    </div>);
}
