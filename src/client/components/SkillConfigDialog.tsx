import React, { useState, useMemo, useRef } from 'react';
import { tr } from '../i18n';
import { Modal } from './Modal';
import { parseOwnedSkills, validateOwnedSkills, mergeSkillSelection, skillFromUpload, skillDescriptionOf, skillFilePathError, RESERVED_SKILL_SOURCES } from '../../shared/owned-skills';

type Owned = { name: string; files?: Record<string, string> };
type Editing = { originalName: string; name: string; files: Record<string, string> };
const BASE_SOURCES = RESERVED_SKILL_SOURCES.filter(s => s !== 'runtime');
const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name);
const wsIndex = (data: any) => (data?.skills || []).map((i: any) => ({ name: String(i.name || ''), description: String(i.description || '') }));

function skillBaseList(catalog: any) {
  const seen = new Set<string>(), out: Array<{ name: string; description: string; source: string }> = [];
  for (const i of catalog?.skills || []) {
    const name = String(i?.name || '').trim(), source = String(i?.source || '');
    if (name && !seen.has(name) && BASE_SOURCES.includes(source)) { seen.add(name); out.push({ name, description: String(i.description || '').trim(), source }); }
  }
  return out.sort(byName);
}

const skillReservedNames = (catalog: any): string[] =>
  [...new Set<string>((catalog?.skills || []).filter((i: any) => String(i?.name || '').trim() && RESERVED_SKILL_SOURCES.includes(String(i?.source || ''))).map((i: any) => String(i.name).trim()))];

export function SkillConfigDialog({ scope, skills, ownedSkills, catalog, getWorkspaceSkill, saveWorkspaceSkill, deleteWorkspaceSkill, onApply, onClose }: {
  scope: string; skills: string[]; ownedSkills: any[]; catalog: any; ownerRef?: any;
  getWorkspaceSkill?: (name: string) => Promise<any>; saveWorkspaceSkill?: (payload: any) => Promise<any>; deleteWorkspaceSkill?: (name: string) => Promise<any>;
  onApply: (r: { skills: string[]; ownedSkills: any[] }) => void; onClose: () => void;
}) {
  const baseSkills = useMemo(() => skillBaseList(catalog), [catalog]);
  const baseNames = useMemo(() => baseSkills.map(i => i.name), [baseSkills]);
  const reservedNames = useMemo(() => skillReservedNames(catalog), [catalog]);
  const workspace = scope !== 'global', dirRef = useRef<HTMLInputElement | null>(null);
  const [refs, setRefs] = useState<Set<string>>(() => new Set((skills || []).filter(n => baseNames.includes(n))));
  const [wsSkills, setWsSkills] = useState(() => (catalog?.ownedSkills || []).map((i: any) => ({ name: String(i.name || ''), description: String(i.description || '') })));
  const [owned, setOwned] = useState<Owned[]>(() => parseOwnedSkills(ownedSkills).map(s => (workspace ? { name: s.name } : { name: s.name, files: { ...s.files } })).sort(byName));
  const [editing, setEditing] = useState<Editing | null>(null), [skillQuery, setSkillQuery] = useState('');
  /* v0.4 M9：配置弹框搜索——按 name/description 不区分大小写筛选，命中片段高亮。 */
  const q = skillQuery.trim().toLowerCase();
  const matches = (item: any) => !q || String(item.name || '').toLowerCase().includes(q) || String(item.description || '').toLowerCase().includes(q);
  const hl = (text: any) => {
    const raw = String(text || '');
    if (!q || !raw.toLowerCase().includes(q)) return raw;
    const i = raw.toLowerCase().indexOf(q);
    return <>{raw.slice(0, i)}<mark className="pl-fk-hl">{raw.slice(i, i + q.length)}</mark>{raw.slice(i + q.length)}</>;
  };

  const [filePath, setFilePath] = useState(''), [confirmName, setConfirmName] = useState(''), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);

  const descOf = (name: string, files?: Record<string, string>) => files?.['SKILL.md'] ? skillDescriptionOf(files) : (wsSkills.find((i: any) => i.name === name)?.description || '');
  const toggleRef = (name: string, on: boolean) => setRefs(p => { const n = new Set(p); on ? n.add(name) : n.delete(name); return n; });
  const closeEditor = () => { setEditing(null); setFilePath(''); setError(null); };
  const replaceOwned = (name: string, skill: Owned) => setOwned(p => [...p.filter(i => i.name !== name && i.name !== skill.name), skill].sort(byName));
  const runApi = async (fn: ((arg: any) => Promise<any>) | undefined, arg: any) => {
    if (!fn) { setError(tr('skills.unavailable')); return null; }
    setBusy(true); const r = await fn(arg); setBusy(false);
    if (!r.ok) { setError(r.error); return null; }
    return r.data;
  };

  const openEditor = async (name: string) => {
    setError(null); const current = owned.find(s => s.name === name); if (!current) return;
    if (!workspace) { setEditing({ originalName: name, name, files: { ...(current.files || {}) } }); return; }
    const data = await runApi(getWorkspaceSkill, name); if (!data) return;
    const skill = data.skill || {}; setEditing({ originalName: name, name: String(skill.name || name), files: { ...(skill.files || {}) } });
  };

  const onDirPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target, files = Array.from(input?.files || []) as File[];
    if (input) input.value = ''; if (!files.length) return;
    setBusy(true);
    try {
      const built = skillFromUpload(await Promise.all(files.map(async f => ({ path: f.webkitRelativePath || f.name, content: await f.text() }))));
      if (!built.ok) { setError(built.errors.join('；')); return; }
      setEditing({ originalName: '', name: built.name, files: built.files }); setError(null);
    } catch (err: any) { setError(String(err?.message || err)); } finally { setBusy(false); }
  };

  const setFileContent = (path: string, value: string) => setEditing(p => p ? { ...p, files: { ...p.files, [path]: value } } : p);
  const removeFile = (path: string) => setEditing(p => { if (!p || path === 'SKILL.md') return p; const files = { ...p.files }; delete files[path]; return { ...p, files }; });
  const addFile = () => {
    const path = filePath.trim(), pathErr = skillFilePathError(path);
    if (pathErr) { setError(pathErr); return; }
    if (editing && Object.prototype.hasOwnProperty.call(editing.files, path)) { setError(tr('skills.fileExists')); return; }
    setEditing(p => p ? { ...p, files: { ...p.files, [path]: '' } } : p); setFilePath(''); setError(null);
  };

  const saveEditing = async () => {
    if (!editing) return;
    const checked = validateOwnedSkills([{ name: editing.name || 'skill', files: editing.files }], { reservedNames: reservedNames.filter(n => n !== editing.originalName) });
    if (!checked.ok) { setError(checked.errors.join('；')); return; }
    const skill = checked.skills[0];
    if (workspace) {
      if (editing.originalName && editing.originalName !== skill.name && deleteWorkspaceSkill && !(await runApi(deleteWorkspaceSkill, editing.originalName))) return;
      const data = await runApi(saveWorkspaceSkill, { name: skill.name, files: skill.files }); if (!data) return;
      setWsSkills(wsIndex(data)); replaceOwned(editing.originalName, { name: skill.name });
    } else replaceOwned(editing.originalName, { name: skill.name, files: skill.files });
    closeEditor();
  };

  const disownOwned = (name: string) => { setOwned(p => p.filter(i => i.name !== name)); setConfirmName(''); setError(null); };
  const removeOwned = async (name: string) => {
    if (confirmName !== name) { setConfirmName(name); return; }
    setConfirmName('');
    if (workspace) { const data = await runApi(deleteWorkspaceSkill, name); if (!data) return; setWsSkills(wsIndex(data)); }
    setOwned(p => p.filter(i => i.name !== name)); setError(null);
  };

  const apply = () => {
    onApply({
      skills: mergeSkillSelection({ skills, selectedBase: [...refs], ownedNames: owned.map(i => i.name), baseNames, previousOwnedNames: parseOwnedSkills(ownedSkills).map(i => i.name) }),
      ownedSkills: workspace ? owned.map(i => ({ name: i.name })) : owned,
    });
    onClose();
  };

  return (
    <Modal onClose={onClose} label={tr('skills.configTitle')} scope wide>
      <h2>{tr('skills.configTitle')}</h2>
      {error ? <div className="pl-error" style={{ marginBottom: 8 }}>{error}</div> : null}
      {editing ? (
        <div className="pl-skill-editor">
          <div className="pl-skill-editor-head">
            <h3>{tr(editing.originalName ? 'skills.editingExisting' : 'skills.editingNew')}</h3>
            <button type="button" className="pl-mini" onClick={closeEditor}>{tr('skills.back')}</button></div>
          <div className="pl-skill-meta">
            <div className="pl-skill-kv"><span>{tr('skills.nameLabel')}</span><strong>{editing.name || '—'}</strong></div>
            <div className="pl-skill-kv"><span>{tr('skills.descLabel')}</span><span>{descOf(editing.name, editing.files) || '—'}</span></div></div>
          <div className="pl-skill-files">{Object.keys(editing.files).sort().map(path => (
            <div className="pl-skill-file" key={path}>
              <div className="pl-skill-file-head"><code>{path}</code>{path === 'SKILL.md' ? null : <button type="button" className="pl-mini" onClick={() => removeFile(path)}>{tr('skills.fileRemove')}</button>}</div>
              <textarea className="pl-textarea pl-skill-file-body" value={editing.files[path]} spellCheck={false} aria-label={path} onChange={e => setFileContent(path, e.target.value)} />
            </div>))}</div>
          <div className="pl-skill-addfile">
            <input className="pl-input" value={filePath} placeholder={tr('skills.fileAddPlaceholder')} aria-label={tr('skills.fileAddPlaceholder')} onChange={e => setFilePath(e.target.value)} />
            <button type="button" className="pl-mini" disabled={!filePath.trim()} onClick={addFile}>{tr('skills.fileAdd')}</button></div>
          <div className="pl-edit-actions"><span className="pl-spacer" />
            <button type="button" className="pl-button" onClick={closeEditor}>{tr('common.cancel')}</button>
            <button type="button" className="pl-button primary" disabled={busy} onClick={saveEditing}>{tr('skills.save')}</button></div>
        </div>
      ) : (
        <div className="pl-skill-cols">
          <input className="pl-input pl-skill-search" value={skillQuery} placeholder={tr('skills.configSearchPlaceholder')} aria-label={tr('skills.configSearchPlaceholder')}
            onKeyDown={e => { if (e.key === 'Escape') { setSkillQuery(''); } }} onChange={e => setSkillQuery(e.target.value)} />
          <section className="pl-skill-col">
            <div className="pl-skill-col-head"><h3>{tr('skills.refTitle')}</h3></div>
            <span className="pl-muted">{tr('skills.refHint')}</span>
            <div className="pl-skill-list">{baseSkills.filter(matches).length ? baseSkills.filter(matches).map(item => (
              <label className="pl-skill-row" key={item.name}>
                <input type="checkbox" checked={refs.has(item.name)} onChange={e => toggleRef(item.name, e.target.checked)} aria-label={item.name} />
                <div className="pl-skill-row-main">
                  <div className="pl-skill-name">{hl(item.name)}<span className="pl-skill-tag">{tr('skills.tagRef')}</span></div>
                  {item.description ? <div className="pl-skill-desc">{hl(item.description)}</div> : null}</div>
              </label>)) : <div className="pl-agent-note">{tr('skills.emptyRef')}</div>}</div>
          </section>
          <section className="pl-skill-col">
            <div className="pl-skill-col-head"><h3>{tr('skills.ownTitle')}</h3><button type="button" className="pl-mini" disabled={busy} onClick={() => dirRef.current?.click()}>{tr('skills.upload')}</button></div>
            <span className="pl-muted">{tr(workspace ? 'skills.ownHintWorkspace' : 'skills.ownHintGlobal')}</span>
            <div className="pl-skill-list">{owned.length ? owned.map(item => {
              const desc = descOf(item.name, item.files);
              return (
                <div className="pl-skill-row own" key={item.name}>
                  <div className="pl-skill-row-main">
                    <div className="pl-skill-name">{item.name}<span className="pl-skill-tag own">{tr('skills.tagOwn')}</span></div>
                    {desc ? <div className="pl-skill-desc">{desc}</div> : null}</div>
                  <div className="pl-skill-row-acts">
                    <button type="button" className="pl-mini" disabled={busy} onClick={() => openEditor(item.name)}>{tr('common.edit')}</button>
                    <button type="button" className="pl-mini" disabled={busy} onClick={() => disownOwned(item.name)}>{tr('skills.disown')}</button>
                    <button type="button" className="pl-mini" disabled={busy} onClick={() => removeOwned(item.name)}>{tr(confirmName === item.name ? (workspace ? 'skills.confirmDeleteOwn' : 'skills.confirmDelete') : 'common.delete')}</button>
                  </div>
                </div>);
            }) : <div className="pl-agent-note">{tr('skills.emptyOwn')}</div>}</div>
            <input type="file" ref={dirRef} multiple webkitdirectory="" style={{ display: 'none' }} aria-label={tr('skills.uploadAria')} onChange={onDirPick} />
          </section>
        </div>
      )}
      <div className="pl-edit-actions"><span className="pl-spacer" />
        <button type="button" className="pl-button" onClick={onClose}>{tr('common.cancel')}</button>
        {editing ? null : <button type="button" className="pl-button primary" onClick={apply}>{tr('common.confirm')}</button>}</div>
    </Modal>
  );
}
