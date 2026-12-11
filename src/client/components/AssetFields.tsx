import React, { useState, useEffect, useRef, useMemo } from 'react';
import { tr } from '../i18n';
import { normalizeModelName, catalogModelOptions, formatModelOption, modelDisplayLabel } from '../lib/format';

export const MAX_MODELS = 12;
/** chip 文本 `provider/modelId`（保留原始 id 便于回传）。 */
export const modelValueLabel = (v: any): string => formatModelOption(String(v || ''));
/** 友好模型名：转调核心层，兼容 options 数组或 catalog 对象；导出名保留给 AgentCard / 节点属性沿用。 */
export const modelTitleOf = (v: any, catalogOrOptions?: any): string => modelDisplayLabel(String(v || ''), catalogOrOptions);
export const modelDisplayName = modelTitleOf;

export interface ComboOption { value: string; label: string; group?: string; sub?: string; keywords?: string; free?: boolean }

/** 带候选下拉的组合框：Provider 分组（组标题不占键盘索引）+ 上下键选择 + 回车自由输入。 */
export const AgentCombo = function AgentComboBox({ value, onChange, options, placeholder, onPick, ariaLabel, disabled }: {
  value: string; onChange: (v: string) => void; options: ComboOption[]; placeholder?: string;
  onPick: (o: ComboOption) => void; ariaLabel?: string; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const q = String(value || '').trim().toLowerCase();
  const filtered = useMemo(() => {
    const list = Array.isArray(options) ? options : [];
    return q ? list.filter(o => String(o.keywords || `${o.label} ${o.sub || ''}`).toLowerCase().includes(q)).slice(0, 80) : list.slice(0, 80);
  }, [q, options]);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);
  const pick = (o: ComboOption | null) => { if (o) { onPick(o); setOpen(false); setActive(0); } };
  const current = filtered[Math.min(active, Math.max(0, filtered.length - 1))];
  const free = String(value || '').trim();
  let prevGroup: string | null = null;
  return (
    <div className="pl-combo" ref={boxRef}>
      <input className="pl-combo-input" value={value} placeholder={placeholder} aria-label={ariaLabel} disabled={disabled}
        onFocus={() => setOpen(true)} onChange={e => { onChange(e.target.value); setOpen(true); setActive(0); }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(a => Math.min(a + 1, Math.max(0, filtered.length - 1))); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); setActive(a => Math.max(a - 1, 0)); }
          else if (e.key === 'Enter') { e.preventDefault(); pick(open && current ? current : free ? { value: free, label: free, free: true } : null); }
          else if (e.key === 'Escape') setOpen(false);
        }} />
      {open ? (
        <div className="pl-combo-menu" role="listbox">
          {filtered.length ? filtered.map((o, i) => {
            const g = o.group || null;
            const head = g && g !== prevGroup ? <div className="pl-combo-group" role="presentation">{g}</div> : null;
            prevGroup = g;
            return (
              <React.Fragment key={`${o.value}-${i}`}>
                {head}
                <button type="button" role="option" aria-selected={i === active} className={'pl-combo-option' + (i === active ? ' on' : '')}
                  onMouseEnter={() => setActive(i)} onClick={() => pick(o)}>
                  <span className="t">{o.label}</span>{o.sub ? <span className="s">{o.sub}</span> : null}
                </button>
              </React.Fragment>
            );
          }) : free ? (
            <button type="button" className="pl-combo-option" onClick={() => pick({ value: free, label: free, free: true })}>{tr('agents.addToken', { v: free })}</button>
          ) : <div className="pl-combo-empty">{tr('empty.noMatchItems')}</div>}
        </div>
      ) : null}
    </div>
  );
};

/** 模型 Chip + Skill Chip 资产表单（Agent 编辑页与工作流节点属性共用同一份）。 */
export function AssetFields({ models, skills, ownedSkills, catalog, readOnly, busy, emptyModelsText, emptySkillsText,
  modelPlaceholder, skillsLabel, wrapped = false, onChangeModels, onChangeSkills, onOpenSkillConfig, onError, modelSearchLabel }: {
  models: string[]; skills: string[]; ownedSkills?: any[]; catalog: any; readOnly?: boolean; busy?: boolean;
  emptyModelsText?: string; emptySkillsText?: string; modelPlaceholder?: string; skillsLabel?: string;
  /** true＝外包 .pl-agent-form 容器；false＝返回 Fragment（调用方已有表单容器）。 */
  wrapped?: boolean; onChangeModels: (next: string[]) => void; onChangeSkills: (next: string[]) => void;
  onOpenSkillConfig?: () => void; onError?: (message: string) => void; modelSearchLabel?: string;
}) {
  const [modelInput, setModelInput] = useState('');
  const options = useMemo(() => catalogModelOptions(catalog), [catalog]);
  const pickModel = (o: ComboOption | null) => {
    const v = String(o?.value || '').trim();
    setModelInput('');
    if (!v || models.includes(v)) return;
    if (models.length >= MAX_MODELS) { onError?.(tr('agents.maxModels')); return; }
    onChangeModels([...models, v]);
  };
  const owned = Array.isArray(ownedSkills) ? ownedSkills : [];
  const ownedNames = new Set(owned.map((item: any) => item.name));
  const refNames = skills.filter(name => !ownedNames.has(name));
  const body = (
    <>
      <div className="field">
        <label>{tr('agents.modelField')}</label>
        <div className="pl-model-chips">
          {models.length ? models.map((m, i) => (
            <span key={m} className="pl-model-chip" title={modelTitleOf(m, options)}>
              {i === 0 ? <span className="def">{tr('agents.modelDefault')}</span> : null}
              <span className="txt">{modelValueLabel(m)}</span>
              {readOnly ? null : <button type="button" aria-label={tr('agents.removeModel', { m })} onClick={() => onChangeModels(models.filter(x => x !== m))}>×</button>}
            </span>
          )) : <span className="pl-agent-note">{emptyModelsText || tr('empty.models')}</span>}
        </div>
        {readOnly ? null : (
          <AgentCombo value={modelInput} onChange={setModelInput} options={options} placeholder={modelPlaceholder || tr('agents.modelPlaceholder')}
            ariaLabel={modelSearchLabel || tr('agents.modelSearchLabel')} onPick={pickModel} />
        )}
      </div>
      <div className="field">
        <div className="pl-field-head">
          <label>{skillsLabel || tr('agents.skillField')}</label>
          {readOnly || !onOpenSkillConfig ? null : (
            <button type="button" className="pl-mini" disabled={busy} onClick={onOpenSkillConfig}>{tr('skills.configTitle')}</button>
          )}
        </div>
        <div className="pl-chip-row">
          {refNames.length ? refNames.map(name => (
            <span key={name} className="pl-skill-chip">
              {name}
              {readOnly ? null : <button type="button" aria-label={tr('agents.removeSkill', { s: name })} onClick={() => onChangeSkills(skills.filter(x => x !== name))}>×</button>}
            </span>
          )) : <span className="pl-agent-note">{emptySkillsText || tr('empty.skills')}</span>}
        </div>
        {owned.length ? <div className="pl-agent-note">{tr('skills.ownNames', { names: owned.map((item: any) => item.name).join('、') })}</div> : null}
      </div>
    </>
  );
  return wrapped ? <div className="pl-agent-form">{body}</div> : body;
}

export { normalizeModelName };

