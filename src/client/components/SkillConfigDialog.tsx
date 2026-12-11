import React, { useState, useMemo, useRef } from 'react';
import { tr } from '../i18n';
import { Modal } from './Modal';
import { parseOwnedSkills, validateOwnedSkills, mergeSkillSelection, skillFromUpload, skillDescriptionOf, skillFilePathError, RESERVED_SKILL_SOURCES } from '../../shared/owned-skills';

type Owned = { name: string; files?: Record<string, string> };
type Editing = { originalName: string; name: string; files: Record<string, string> };
type SkillApi = (name: string) => Promise<any>;
type SaveApi = (payload: any) => Promise<any>;
type ActionResult = { ok: boolean; data?: any; error?: string };

/** 可引用的底座来源（运行时注册的协议技能不进引用栏）。 */
const BASE_SOURCES = RESERVED_SKILL_SOURCES.filter(s => s !== 'runtime');
const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name);
const wsIndex = (data: any) => ((data && data.skills) || []).map((item: any) => ({ name: String(item.name || ''), description: String(item.description || '') }));

/** 底座技能清单（去重、按名排序）。 */
export function skillBaseList(catalog: any) {
  const seen = new Set<string>();
  const out: Array<{ name: string; description: string; source: string }> = [];
  for (const item of (catalog && catalog.skills) || []) {
    const name = String(item?.name || '').trim(), source = String(item?.source || '');
    if (!name || seen.has(name) || !BASE_SOURCES.includes(source)) continue;
    seen.add(name);
    out.push({ name, description: String(item.description || '').trim(), source });
  }
  return out.sort(byName);
}

/** 宿主已占用的技能名（归属技能不得与之同名，避免静默覆盖）。 */
export function skillReservedNames(catalog: any): string[] {
  const names: string[] = [];
  for (const item of (catalog && catalog.skills) || []) {
    const name = String(item?.name || '').trim();
    if (name && RESERVED_SKILL_SOURCES.includes(String(item?.source || ''))) names.push(name);
  }
  return [...new Set(names)];
}

/**
 * 配置技能弹框（Agent 编辑页与工作流节点属性共用）：左＝引用系统底座技能（勾选）；
 * 右＝本主人的归属技能（global 内存全文 / workspace 实时 skill.get/save/delete）。
 * ownerRef 标识当前主人（agent / node），供调用方删除时判定「引用者只有当前主人自己」。
 */
export function SkillConfigDialog({ scope, skills, ownedSkills, catalog, ownerRef, getWorkspaceSkill, saveWorkspaceSkill, deleteWorkspaceSkill, onApply, onClose }: {
  scope: string; skills: string[]; ownedSkills: any[]; catalog: any; ownerRef?: any;
  getWorkspaceSkill?: SkillApi; saveWorkspaceSkill?: SaveApi; deleteWorkspaceSkill?: SkillApi;
  onApply: (r: { skills: string[]; ownedSkills: any[] }) => void; onClose: () => void;
}) {
  const baseSkills = useMemo(() => skillBaseList(catalog), [catalog]);
  const baseNames = useMemo(() => baseSkills.map(i => i.name), [baseSkills]);
  const reservedNames = useMemo(() => skillReservedNames(catalog), [catalog]);
  const workspace = scope !== 'global';
  const [refs, setRefs] = useState<Set<string>>(() => new Set((skills || []).filter(n => baseNames.includes(n))));
  const [wsSkills, setWsSkills] = useState(() => (catalog?.ownedSkills || []).map((i: any) => ({ name: String(i.name || ''), description: String(i.description || '') })));
  const [owned, setOwned] = useState<Owned[]>(() => parseOwnedSkills(ownedSkills)
    .map(s => (workspace ? { name: s.name } : { name: s.name, files: { ...s.files } })).sort(byName));
  const [editing, setEditing] = useState<Editing | null>(null);
  const [filePath, setFilePath] = useState('');
  const [confirmName, setConfirmName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dirRef = useRef<HTMLInputElement | null>(null);

  const descriptionOf = (name: string, files?: Record<string, string>) =>
    files?.['SKILL.md'] ? skillDescriptionOf(files) : (wsSkills.find(i => i.name === name)?.description || '');
  const toggleRef = (name: string, on: boolean) => setRefs(prev => { const n = new Set(prev); on ? n.add(name) : n.delete(name); return n; });
  const closeEditor = () => { setEditing(null); setFilePath(''); setError(null); };
  const replaceOwned = (name: string, skill: Owned) =>
    setOwned(prev => [...prev.filter(i => i.name !== name && i.name !== skill.name), skill].sort(byName));

  const openEditor = async (name: string) => {
    setError(null);
    const current = owned.find(s => s.name === name);
    if (!current) return;
    if (!workspace) { setEditing({ originalName: name, name, files: { ...(current.files || {}) } }); return; }
    if (!getWorkspaceSkill) { setError(tr('skills.unavailable')); return; }
    setBusy(true);
    const r = await getWorkspaceSkill(name);
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    const skill = r.data?.skill || {};
    setEditing({ originalName: name, name: String(skill.name || name), files: { ...(skill.files || {}) } });
  };

  const onDirPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target, files = Array.from(input?.files || []) as File[];
    if (input) input.value = '';
    if (!files.length) return;
    setBusy(true);
    try {
      const entries = await Promise.all(files.map(async f => ({ path: f.webkitRelativePath || f.name, content: await f.text() })));
      const built = skillFromUpload(entries);
      if (!built.ok) { setError(built.errors.join('；')); return; }
      setEditing({ originalName: '', name: built.name, files: built.files });
      setError(null);
    } catch (err: any) { setError(String(err?.message || err)); } finally { setBusy(false); }
  };

  const setFileContent = (path: string, value: string) => setEditing(p => p ? { ...p, files: { ...p.files, [path]: value } } : p);
  const removeFile = (path: string) => setEditing(p => {
    if (!p || path === 'SKILL.md') return p;
    const files = { ...p.files }; delete files[path];
    return { ...p, files };
  });
  const addFile = () => {
    const path = filePath.trim();
    const pathError = skillFilePathError(path);
    if (pathError) { setError(pathError); return; }
    if (editing && Object.prototype.hasOwnProperty.call(editing.files, path)) { setError(tr('skills.fileExists')); return; }
    setEditing(p => p ? { ...p, files: { ...p.files, [path]: '' } } : p);
    setFilePath(''); setError(null);
  };

  const saveEditing = async () => {
    if (!editing) return;
    const checked = validateOwnedSkills([{ name: editing.name || 'skill', files: editing.files }],
      { reservedNames: reservedNames.filter(n => n !== editing.originalName) });
    if (!checked.ok) { setError(checked.errors.join('；')); return; }
    const skill = checked.skills[0];
    if (workspace) {
      if (!saveWorkspaceSkill) { setError(tr('skills.unavailable')); return; }
      setBusy(true);
      if (editing.originalName && editing.originalName !== skill.name && deleteWorkspaceSkill) {
        const removed = await deleteWorkspaceSkill(editing.originalName);
        if (!removed.ok) { setBusy(false); setError(removed.error); return; }
      }
      const saved = await saveWorkspaceSkill({ name: skill.name, files: skill.files });
      setBusy(false);
      if (!saved.ok) { setError(saved.error); return; }
      setWsSkills(wsIndex(saved.data));
      replaceOwned(editing.originalName, { name: skill.name });
    } else replaceOwned(editing.originalName, { name: skill.name, files: skill.files });
    closeEditor();
  };

  /* 取消归属：只从当前主人的归属清单摘掉，磁盘目录不动（保存主人后生效）。 */
  const disownOwned = (name: string) => { setOwned(p => p.filter(i => i.name !== name)); setConfirmName(''); setError(null); };
  const removeOwned = async (name: string) => {
    if (confirmName !== name) { setConfirmName(name); return; }
    setConfirmName('');
    if (workspace) {
      if (!deleteWorkspaceSkill) { setError(tr('skills.unavailable')); return; }
      setBusy(true);
      const removed = await deleteWorkspaceSkill(name);
      setBusy(false);
      if (!removed.ok) { setError(removed.error); return; }
      setWsSkills(wsIndex(removed.data));
    }
    setOwned(p => p.filter(i => i.name !== name));
    setError(null);
  };

  /* 引用栏只替换底座技能那一段；不在底座清单里的旧名字与归属技能名都保留。 */
  const apply = () => {
    onApply({
      skills: mergeSkillSelection({ skills, selectedBase: [...refs], ownedNames: owned.map(i => i.name), baseNames,
        previousOwnedNames: parseOwnedSkills(ownedSkills).map(i => i.name) }),
      ownedSkills: workspace ? owned.map(i => ({ name: i.name })) : owned,
    });
    onClose();
  };

  const editorView = !editing ? null : (
    <div className="pl-skill-editor">
      <div className="pl-skill-editor-head">
        <h3>{tr(editing.originalName ? 'skills.editingExisting' : 'skills.editingNew')}</h3>
        <button type="button" className="pl-mini" onClick={closeEditor}>{tr('skills.back')}</button>
      </div>
      <div className="pl-skill-meta">
        <div className="pl-skill-kv"><span>{tr('skills.nameLabel')}</span><strong>{editing.name || '—'}</strong></div>
        <div className="pl-skill-kv"><span>{tr('skills.descLabel')}</span><span>{descriptionOf(editing.name, editing.files) || '—'}</span></div>
      </div>
      <div className="pl-skill-files">
        {Object.keys(editing.files).sort().map(path => (
          <div className="pl-skill-file" key={path}>
            <div className="pl-skill-file-head">
              <code>{path}</code>
              {path === 'SKILL.md' ? null : <button type="button" className="pl-mini" onClick={() => removeFile(path)}>{tr('skills.fileRemove')}</button>}
            </div>
            <textarea className="pl-textarea pl-skill-file-body" value={editing.files[path]} spellCheck={false} aria-label={path} onChange={e => setFileContent(path, e.target.value)} />
          </div>
        ))}
      </div>
      <div className="pl-skill-addfile">
        <input className="pl-input" value={filePath} placeholder={tr('skills.fileAddPlaceholder')} aria-label={tr('skills.fileAddPlaceholder')} onChange={e => setFilePath(e.target.value)} />
        <button type="button" className="pl-mini" disabled={!filePath.trim()} onClick={addFile}>{tr('skills.fileAdd')}</button>
      </div>
      <div className="pl-edit-actions">
        <span className="pl-spacer" />
        <button type="button" className="pl-button" onClick={closeEditor}>{tr('common.cancel')}</button>
        <button type="button" className="pl-button primary" disabled={busy} onClick={saveEditing}>{tr('skills.save')}</button>
      </div>
    </div>
  );

  return (
    <Modal onClose={onClose} label={tr('skills.configTitle')} scope wide>
      <h2>{tr('skills.configTitle')}</h2>
      {error ? <div className="pl-error" style={{ marginBottom: 8 }}>{error}</div> : null}
      {editing ? editorView : (
        <div className="pl-skill-cols">
          <section className="pl-skill-col">
            <div className="pl-skill-col-head"><h3>{tr('skills.refTitle')}</h3></div>
            <span className="pl-muted">{tr('skills.refHint')}</span>
            <div className="pl-skill-list">
              {baseSkills.length ? baseSkills.map(item => (
                <label className="pl-skill-row" key={item.name}>
                  <input type="checkbox" checked={refs.has(item.name)} onChange={e => toggleRef(item.name, e.target.checked)} aria-label={item.name} />
                  <div className="pl-skill-row-main">
                    <div className="pl-skill-name">{item.name}<span className="pl-skill-tag">{tr('skills.tagRef')}</span></div>
                    {item.description ? <div className="pl-skill-desc">{item.description}</div> : null}
                  </div>
                </label>
              )) : <div className="pl-agent-note">{tr('skills.emptyRef')}</div>}
            </div>
          </section>
          <section className="pl-skill-col">
            <div className="pl-skill-col-head">
              <h3>{tr('skills.ownTitle')}</h3>
              <button type="button" className="pl-mini" disabled={busy} onClick={() => dirRef.current?.click()}>{tr('skills.upload')}</button>
            </div>
            <span className="pl-muted">{tr(workspace ? 'skills.ownHintWorkspace' : 'skills.ownHintGlobal')}</span>
            <div className="pl-skill-list">
              {owned.length ? owned.map(item => (
                <div className="pl-skill-row own" key={item.name}>
                  <div className="pl-skill-row-main">
                    <div className="pl-skill-name">{item.name}<span className="pl-skill-tag own">{tr('skills.tagOwn')}</span></div>
                    {descriptionOf(item.name, item.files) ? <div className="pl-skill-desc">{descriptionOf(item.name, item.files)}</div> : null}
                  </div>
                  <div className="pl-skill-row-acts">
                    <button type="button" className="pl-mini" disabled={busy} onClick={() => openEditor(item.name)}>{tr('common.edit')}</button>
                    <button type="button" className="pl-mini" disabled={busy} onClick={() => disownOwned(item.name)}>{tr('skills.disown')}</button>
                    <button type="button" className="pl-mini" disabled={busy} onClick={() => removeOwned(item.name)}>
                      {tr(confirmName === item.name ? (workspace ? 'skills.confirmDeleteOwn' : 'skills.confirmDelete') : 'common.delete')}
                    </button>
                  </div>
                </div>
              )) : <div className="pl-agent-note">{tr('skills.emptyOwn')}</div>}
            </div>
            <input type="file" ref={dirRef} multiple webkitdirectory="" style={{ display: 'none' }} aria-label={tr('skills.uploadAria')} onChange={onDirPick} />
          </section>
        </div>
      )}
      <div className="pl-edit-actions">
        <span className="pl-spacer" />
        <button type="button" className="pl-button" onClick={onClose}>{tr('common.cancel')}</button>
        {editing ? null : <button type="button" className="pl-button primary" onClick={apply}>{tr('common.confirm')}</button>}
      </div>
    </Modal>
  );
}
