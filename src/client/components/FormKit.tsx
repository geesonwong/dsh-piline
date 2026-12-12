/* FormKit：v0.4 M7 表单规范化。所有编辑面字段类型的统一实现——
   同一套 pl-fk-* 类名与 --pl-* / --dsw-alias-* 令牌，自带 label / hint / error 位。
   组件清单：
   Field        字段外壳（label 上方次要色 + 控件 + hint/error 行）
   TextInput    单行文本（名称）
   TextArea     多行文本（rows 默认 3；描述）
   PromptTextArea 提示词（包装现有 PromptField，保留其高级编辑能力）
   RadioRow     2–4 项平铺单选（分段样式，role=radiogroup/radio + aria-checked）
   Select       唯一下拉实现（箭头右内 28px、宽度 100%、高 30）
   SearchPick   点击打开选择器的取值控件（当前值 + 更换 / 空态）
   Chips        已选多项上屏、逐个删除（Skill / 模型）
   ReadonlyCard 只读实体卡（头像 + Name + Slug + 徽标 + 副行）
   RowList/Row  可增删行列表（出边、会话管理）
   Section      分组容器（标题 + 可选右侧动作）
   ButtonRow    按钮区（统一右对齐） */
import React from 'react';
import { tr } from '../i18n';
import { PromptField } from './PromptEditor';

export function Field({ label, hint, error, htmlFor, children }: any) {
  return (
    <div className="pl-fk-field">
      <label className="pl-fk-label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && !error ? <div className="pl-fk-hint">{hint}</div> : null}
      {error ? <div className="pl-fk-error">{error}</div> : null}
    </div>);
}

export function TextInput({ value, onChange, placeholder, disabled, ariaLabel, id, maxLength }: any) {
  return <input id={id} className="pl-fk-input" value={value ?? ''} placeholder={placeholder} disabled={disabled}
    maxLength={maxLength} aria-label={ariaLabel || placeholder} onChange={(e: any) => onChange?.(e.target.value)} />;
}

export function TextArea({ value, onChange, placeholder, rows = 3, disabled, ariaLabel, id }: any) {
  return <textarea id={id} className="pl-fk-area" rows={rows} value={value ?? ''} placeholder={placeholder} disabled={disabled}
    aria-label={ariaLabel || placeholder} onChange={(e: any) => onChange?.(e.target.value)} />;
}

export function PromptTextArea({ value, onChange, ariaLabel, height = 160 }: any) {
  return <PromptField value={value ?? ''} onChange={onChange} height={height} ariaLabel={ariaLabel} />;
}

export function RadioRow({ value, options, onChange, ariaLabel }: any) {
  return (
    <div className="pl-fk-radio" role="radiogroup" aria-label={ariaLabel}
      onKeyDown={(e: any) => {
        const keys = ['ArrowLeft', 'ArrowRight'];
        if (!keys.includes(e.key)) return;
        e.preventDefault();
        const vs = options.map((o: any) => o.value), i = vs.indexOf(value);
        const next = vs[(i + (e.key === 'ArrowLeft' ? vs.length - 1 : 1)) % vs.length];
        onChange?.(next); e.currentTarget.querySelector(`[data-value="${next}"]`)?.focus();
      }}>
      {options.map((o: any) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} data-value={o.value} tabIndex={value === o.value ? 0 : -1}
          className={'pl-fk-radio-opt' + (value === o.value ? ' on' : '')}
          onClick={() => onChange?.(o.value)}>{o.label}</button>))}
    </div>);
}

export function Select({ value, onChange, children, ariaLabel, disabled, id }: any) {
  return (
    <select id={id} className="pl-fk-select" value={value ?? ''} disabled={disabled} aria-label={ariaLabel}
      onChange={(e: any) => onChange?.(e.target.value)}>{children}</select>);
}

export function SearchPick({ onOpen, avatar, name, desc, placeholder, fallback, ariaLabel }: any) {
  return (
    <button type="button" className="pl-fk-searchpick pl-wf-agentctl" aria-haspopup="dialog" aria-label={ariaLabel || name || placeholder || ''} onClick={onOpen}>
      {avatar || null}
      {name ? <span className="n">{name}</span> : <span className="ph">{placeholder || tr('common.unset')}</span>}
      {name && desc ? <span className="d">{desc}</span> : null}
      <span className="caret" aria-hidden="true">▾</span>
      {!name && fallback ? <span className="pl-avatar pl-avatar-fallback">{fallback}</span> : null}
    </button>);
}

export function Chips({ items, emptyText }: any) {
  return (
    <div className="pl-fk-chips">
      {items.length ? items.map((it: any) => (
        <span key={it.key} className="pl-fk-chip" title={it.title || ''}>
          {it.def ? <span className="def">{it.def}</span> : null}
          <span className="txt">{it.label}</span>
          {it.onRemove ? <button type="button" aria-label={it.removeLabel || tr('common.delete')} onClick={it.onRemove}>×</button> : null}
        </span>)) : <span className="pl-fk-hint">{emptyText || tr('common.unset')}</span>}
    </div>);
}

export function ReadonlyCard({ avatar, name, slug, badge, subline }: any) {
  return (
    <div className="pl-fk-card">
      <div className="pl-fk-card-row">
        {avatar || null}
        <span className="pl-fk-card-name">{name}</span>
        {slug ? <span className="pl-fk-card-slug">{slug}</span> : null}
        {badge || null}
      </div>
      {subline ? <div className="pl-fk-hint">{subline}</div> : null}
    </div>);
}

export function RowList({ children, ariaLabel }: any) {
  return <div className="pl-fk-rows" role="list" aria-label={ariaLabel}>{children}</div>;
}

export function Row({ keyId, primary, secondary, trailing }: any) {
  return (
    <div className="pl-fk-row" role="listitem" data-row={keyId}>
      <div className="pl-fk-row-main">{primary}</div>
      {secondary ? <div className="pl-fk-row-sec">{secondary}</div> : null}
      {trailing ? <div className="pl-fk-row-actions">{trailing}</div> : null}
    </div>);
}

export function Section({ title, actions, children, ariaLabel }: any) {
  return (
    <section className="pl-fk-section" aria-label={ariaLabel || title}>
      {title !== undefined ? <div className="pl-fk-section-head"><h4>{title}</h4>{actions || null}</div> : null}
      {children}
    </section>);
}

export function ButtonRow({ children }: any) {
  return <div className="pl-fk-btnrow">{children}</div>;
}
