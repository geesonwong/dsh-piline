import React, { useState, useEffect, useRef, useMemo } from 'react';
import { tr } from '../i18n';
import { catalogModelOptions, formatModelOption, modelDisplayLabel } from '../lib/format';

const MAX_MODELS = 12;
const modelValueLabel = (v: any): string => formatModelOption(String(v || ''));
const modelTitleOf = (v: any, catalogOrOptions?: any): string => modelDisplayLabel(String(v || ''), catalogOrOptions);
export const modelDisplayName = modelTitleOf;

type ComboOption = { value: string; label: string; group?: string; sub?: string; keywords?: string; free?: boolean };

export function AgentCombo({ value, onChange, options, placeholder, onPick, ariaLabel, disabled }: {
  value: string; onChange: (v: string) => void; options: ComboOption[]; placeholder?: string; onPick: (o: ComboOption) => void; ariaLabel?: string; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false), [active, setActive] = useState(0), boxRef = useRef<HTMLDivElement | null>(null);
  const q = String(value || '').trim().toLowerCase();
  const filtered = useMemo(() => {
    const list = Array.isArray(options) ? options : [];
    return (q ? list.filter(o => String(o.keywords || `${o.label} ${o.sub || ''}`).toLowerCase().includes(q)) : list).slice(0, 80);
  }, [q, options]);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDoc); return () => document.removeEventListener('mousedown', onDoc);
  }, []);
  const pick = (o: ComboOption | null) => { if (o) { onPick(o); setOpen(false); setActive(0); } };
  const current = filtered[Math.min(active, Math.max(0, filtered.length - 1))], free = String(value || '').trim();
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
            const g = o.group || null, head = g && g !== prevGroup ? <div className="pl-combo-group" role="presentation">{g}</div> : null; prevGroup = g;
            return (<React.Fragment key={`${o.value}-${i}`}>{head}
              <button type="button" role="option" aria-selected={i === active} className={'pl-combo-option' + (i === active ? ' on' : '')} onMouseEnter={() => setActive(i)} onClick={() => pick(o)}>
                <span className="t">{o.label}</span>{o.sub ? <span className="s">{o.sub}</span> : null}</button></React.Fragment>);
          }) : free ? <button type="button" className="pl-combo-option" onClick={() => pick({ value: free, label: free, free: true })}>{tr('agents.addToken', { v: free })}</button>
            : <div className="pl-combo-empty">{tr('empty.noMatchItems')}</div>}
        </div>) : null}
    </div>);
}

export function AssetFields({
  models, skills, ownedSkills, catalog, readOnly, busy, emptyModelsText, emptySkillsText, modelPlaceholder, skillsLabel,
  wrapped = false, onChangeModels, onChangeSkills, onOpenSkillConfig, onError, modelSearchLabel, showModels = true, skillsFirst = false,
}: {
  models: string[]; skills: string[]; ownedSkills?: any[]; catalog: any; readOnly?: boolean; busy?: boolean; emptyModelsText?: string; emptySkillsText?: string;
  modelPlaceholder?: string; skillsLabel?: string; wrapped?: boolean; onChangeModels: (next: string[]) => void; onChangeSkills: (next: string[]) => void;
  onOpenSkillConfig?: () => void; onError?: (message: string) => void; modelSearchLabel?: string;
  /** 模型入口开关（2026-12-12 暂时关闭）：false 时不渲染模型字段，数据与回调原样保留。 */
  showModels?: boolean;
  /** v0.4 M6：字段顺序——true 时 Skill 在上、默认模型在下（工作流节点面板的排版契约）。 */
  skillsFirst?: boolean;
}) {
  const [modelInput, setModelInput] = useState(''), options = useMemo(() => catalogModelOptions(catalog), [catalog]);
  const pickModel = (o: ComboOption | null) => {
    const v = String(o?.value || '').trim(); setModelInput(''); if (!v || models.includes(v)) return;
    if (models.length >= MAX_MODELS) { onError?.(tr('agents.maxModels')); return; }
    onChangeModels([...models, v]);
  };
  const owned = Array.isArray(ownedSkills) ? ownedSkills : [], ownedNames = new Set(owned.map((i: any) => i.name)), refNames = skills.filter(name => !ownedNames.has(name));
  const modelsField = (<div className="field">
    <label>{tr('agents.modelField')}</label>
    <div className="pl-model-chips">
      {models.length ? models.map((m, i) => (
        <span key={m} className="pl-model-chip" title={modelTitleOf(m, options)}>
          {i === 0 ? <span className="def">{tr('agents.modelDefault')}</span> : null}<span className="txt">{modelValueLabel(m)}</span>
          {readOnly ? null : <button type="button" aria-label={tr('agents.removeModel', { m })} onClick={() => onChangeModels(models.filter(x => x !== m))}>×</button>}
        </span>)) : <span className="pl-agent-note">{emptyModelsText || tr('empty.models')}</span>}
    </div>
    {readOnly ? null : <AgentCombo value={modelInput} onChange={setModelInput} options={options} placeholder={modelPlaceholder || tr('agents.modelPlaceholder')} ariaLabel={modelSearchLabel || tr('agents.modelSearchLabel')} onPick={pickModel} />}
  </div>);
  const skillsField = (<div className="field">
    <div className="pl-field-head"><label>{skillsLabel || tr('agents.skillField')}</label>
      {readOnly || !onOpenSkillConfig ? null : <button type="button" className="pl-mini" disabled={busy} onClick={onOpenSkillConfig}>{tr('skills.configTitle')}</button>}</div>
    <div className="pl-chip-row">
      {refNames.length ? refNames.map(name => (
        <span key={name} className="pl-skill-chip">{name}
          {readOnly ? null : <button type="button" aria-label={tr('agents.removeSkill', { s: name })} onClick={() => onChangeSkills(skills.filter(x => x !== name))}>×</button>}
        </span>)) : <span className="pl-agent-note">{emptySkillsText || tr('empty.skills')}</span>}
    </div>
    {owned.length ? <div className="pl-agent-note">{tr('skills.ownNames', { names: owned.map((i: any) => i.name).join('、') })}</div> : null}
  </div>);
  const body = skillsFirst ? <>{skillsField}{showModels ? modelsField : null}</> : <>{showModels ? modelsField : null}{skillsField}</>;
  return wrapped ? <div className="pl-agent-form">{body}</div> : body;
}
