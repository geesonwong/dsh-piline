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

export function TextArea({ value, onChange, placeholder, rows = 3, disabled, ariaLabel, id, className }: any) {
  return <textarea id={id} className={'pl-fk-area' + (className ? ' ' + className : '')} rows={rows} value={value ?? ''} placeholder={placeholder} disabled={disabled}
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
          onClick={() => onChange?.(o.value)}>{o.icon || null}{o.label}</button>))}
    </div>);
}

export function Select({ value, onChange, children, ariaLabel, disabled, id }: any) {
  return (
    <select id={id} className="pl-fk-select" value={value ?? ''} disabled={disabled} aria-label={ariaLabel}
      onChange={(e: any) => onChange?.(e.target.value)}>{children}</select>);
}

/* 箭头统一用 SVG（不再用 ▾ 字符，避免字体缺字或错位）。 */
const Caret = () => <svg className="pl-fk-caret" width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export function SearchPick({ onOpen, avatar, name, desc, placeholder, fallback, ariaLabel, compact }: any) {
  /* compact：值区已经展示过当前实体（ValueEntity）时，控件区只留一个「更换」动作，
     不再重复一遍同样的头像/名字，符合「先值后控件、同一语义只出现一次」。 */
  if (compact) return (
    <button type="button" className="pl-fk-searchpick pl-fk-action" aria-haspopup="dialog" aria-label={ariaLabel || tr('common.change')} onClick={onOpen}>
      <span className="n">{tr('common.change')}</span><Caret />
    </button>);
  return (
    <button type="button" className="pl-fk-searchpick pl-wf-agentctl" aria-haspopup="dialog" aria-label={ariaLabel || name || placeholder || ''} onClick={onOpen}>
      {avatar || null}
      {name ? <span className="n">{name}</span> : <span className="ph">{placeholder || tr('common.unset')}</span>}
      {name && desc ? <span className="d">{desc}</span> : null}
      <Caret />
      {!name && fallback ? <span className="pl-avatar pl-avatar-fallback">{fallback}</span> : null}
    </button>);
}

export function Chips({ items, emptyText }: any) {
  return (
    <div className="pl-fk-chips">
      {items.length ? items.map((it: any) => (
        <span key={it.key} className={'pl-fk-chip' + (it.owned ? ' owned' : '')} title={it.title || ''}>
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

export function Row({ keyId, primary, secondary, trailing, className }: any) {
  return (
    <div className={'pl-fk-row' + (className ? ' ' + className : '')} role="listitem" data-row={keyId}>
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

/* ===== v0.4 M8 字段三槽位：label → value → control，永不倒置 =====
   块内间距 6px；块间间距 20px（由 .pl-fk-section margin 承担，块与块之间不加任何分隔线）。
   label 必填；value / control 至少其一；空态是 value 的一种形态（统一空态样式）。 */
export function FieldBlock({ label, required, htmlFor, value, control, hint, error }: any) {
  if (label === undefined || label === null) throw new Error('FieldBlock requires a label');
  if (value === undefined && control === undefined) throw new Error('FieldBlock requires value or control');
  return (
    <div className="pl-fk-block" data-field={typeof label === 'string' ? label : undefined}>
      <div className="pl-fk-label">{label}{required ? <span className="pl-fk-required" aria-hidden="true">*</span> : null}</div>
      {value !== undefined ? <div className="pl-fk-value">{value}</div> : null}
      {control !== undefined ? <div className="pl-fk-control">{control}</div> : null}
      {hint && !error ? <div className="pl-fk-hint">{hint}</div> : null}
      {error ? <div className="pl-fk-error">{error}</div> : null}
    </div>);
}

/* 值区原子一：一段文字（主文本 + 可选次要说明）。 */
export function ValueText({ primary, secondary }: any) {
  return (
    <div className="pl-fk-valuetext">
      <span className="pl-fk-valuetext-primary">{primary}</span>
      {secondary ? <span className="pl-fk-valuetext-sec">{secondary}</span> : null}
    </div>);
}

/* 值区原子二：单个实体（头像 + Name + ID(mono 次要) + 可选徽标 + 可选副行）。 */
export function ValueEntity({ avatar, name, slug, badge, subline }: any) {
  return (
    <div className="pl-fk-valueentity">
      <div className="pl-fk-card-row">
        {avatar || null}
        <span className="pl-fk-card-name">{name}</span>
        {slug ? <span className="pl-fk-card-slug">{slug}</span> : null}
        {badge || null}
      </div>
      {subline ? <div className="pl-fk-hint">{subline}</div> : null}
    </div>);
}

/* 值区原子三：多值芯片，支持分组（groups: [{label?, items}]，组间换行）；
   chip 可带前缀徽标（def）与删除按钮（onRemove）。 */
export function ValueChips({ groups, emptyText }: any) {
  const list = (groups || []).filter((g: any) => (g?.items || []).length || g?.label);
  if (!list.length) return <span className="pl-fk-hint">{emptyText || tr('common.unset')}</span>;
  return (
    <div className="pl-fk-valuechips">
      {list.map((g: any, gi: number) => (
        <div className="pl-fk-chipgroup" key={g.label || gi}>
          {g.label ? <div className="pl-fk-chipgroup-label">{g.label}</div> : null}
          <div className="pl-fk-chips">
            {(g.items || []).map((it: any) => (
              <span key={it.key} className={'pl-fk-chip' + (it.owned ? ' owned' : '')} title={it.title || ''}>
                {it.def ? <span className="def">{it.def}</span> : null}
                <span className="txt">{it.label}</span>
                {it.onRemove ? <button type="button" aria-label={it.removeLabel || tr('common.delete')} onClick={it.onRemove}>×</button> : null}
              </span>))}
          </div>
        </div>))}
    </div>);
}

/* 平铺单选带图标版（选项可带 icon: 16px inline SVG，currentColor 跟随主题）。 */
export function Segment({ value, options, onChange, ariaLabel }: any) {
  return <RadioRow value={value} options={options} onChange={onChange} ariaLabel={ariaLabel} />;
}

/* control 区的添加入口（小号、非主色，避免与提交类主按钮混淆）。 */
export function AddAction({ label, onClick, disabled, ariaLabel }: any) {
  return <button type="button" className="pl-fk-addaction" disabled={disabled} aria-label={ariaLabel || label} onClick={onClick}>{label}</button>;
}
