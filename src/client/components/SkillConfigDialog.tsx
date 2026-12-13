import React, { useState, useMemo, useRef, useEffect } from 'react';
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
  const baseByName = useMemo(() => new Map(baseSkills.map(i => [i.name, i])), [baseSkills]);
  const reservedNames = useMemo(() => skillReservedNames(catalog), [catalog]);
  const workspace = scope !== 'global', dirRef = useRef<HTMLInputElement | null>(null);
  const [refs, setRefs] = useState<Set<string>>(() => new Set((skills || []).filter(n => baseNames.includes(n))));
  const [wsSkills, setWsSkills] = useState(() => (catalog?.ownedSkills || []).map((i: any) => ({ name: String(i.name || ''), description: String(i.description || '') })));
  const [owned, setOwned] = useState<Owned[]>(() => parseOwnedSkills(ownedSkills).map(s => (workspace ? { name: s.name } : { name: s.name, files: { ...s.files } })).sort(byName));
  const [editing, setEditing] = useState<Editing | null>(null), [skillQuery, setSkillQuery] = useState('');
  /* v0.4.4：条目展开态——点击展开完整简介，失焦/点别处自然收回（同一时刻只展开一条）。 */
  const [expanded, setExpanded] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!expanded) return;
    const onDoc = (e: FocusEvent | MouseEvent) => { if (listRef.current && !listRef.current.contains((e.target as Node) || null)) setExpanded(null); };
    const onBlur = (e: FocusEvent) => onDoc(e);
    document.addEventListener('mousedown', onDoc); document.addEventListener('focusin', onBlur);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('focusin', onBlur); };
  }, [expanded]);
  /* v0.4 M9：配置弹框搜索——按 name/description 不区分大小写筛选，命中片段高亮。 */
  const q = skillQuery.trim().toLowerCase();
  const matches = (item: any) => !q || String(item.name || '').toLowerCase().includes(q) || String(item.description || '').toLowerCase().includes(q);
  const hl = (text: any) => {
    const raw = String(text || '');
    if (!q || !raw.toLowerCase().includes(q)) return raw;
    const i = raw.toLowerCase().indexOf(q);
    return <>{raw.slice(0, i)}<mark className="pl-fk-hl">{raw.slice(i, i + q.length)}</mark>{raw.slice(i + q.length)}</>;
  };
  const clearQuery = () => setSkillQuery('');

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

  /* v0.4.4 结构：以「已选 / 候选」为主轴（不再是「引用 / 专属」两列）。
     已选区 = 引用 ∪ 专属，按名字混排，一眼看全本主人最终启用哪些 Skill；
     候选池 = 系统底座，搜索框与「上传」同处池头（搜索框是池的内在部分，不再被网格当成一列）。 */
  const selectedRows = useMemo(() => {
    const rows: Array<{ name: string; description: string; kind: 'ref' | 'own' }> = [];
    for (const name of refs) rows.push({ name, description: baseByName.get(name)?.description || '', kind: 'ref' });
    for (const s of owned) rows.push({ name: s.name, description: descOf(s.name, s.files), kind: 'own' });
    return rows.sort(byName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refs, owned, baseByName, wsSkills]);
  const poolRows = useMemo(() => baseSkills.filter(matches), [baseSkills, q]);
  /* 专属 Skill 不在系统池里：把工作区里已上传但本主人尚未启用的，也放进候选池（标「可引用」形态），避免上传后找不到。 */
  const extraPool = useMemo(() => wsSkills.filter((i: { name: string; description: string }) => !baseNames.includes(i.name) && !owned.some(o => o.name === i.name) && matches(i)), [wsSkills, baseNames, owned, q]);
  const adoptExtra = (name: string) => { setOwned(p => [...p.filter(i => i.name !== name), { name }].sort(byName)); setExpanded(null); };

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
        <div className="pl-skill-pick">
          {/* ── 已选：引用 + 专属 混排 ── */}
          <section className="pl-skill-pick-sec" aria-label={tr('skills.selectedTitle')}>
            <div className="pl-skill-pick-head">
              <h3>{tr('skills.selectedTitle')}<span className="pl-skill-pick-cnt">{selectedRows.length}</span></h3>
              <span className="pl-muted">{tr('skills.selectedHint')}</span>
            </div>
            <div className="pl-skill-pick-list" role="list">
              {selectedRows.length ? selectedRows.map(row => {
                const isOpen = expanded === 'sel:' + row.name, isOwn = row.kind === 'own';
                return (
                  <div key={row.name} role="listitem" className={'pl-skill-item sel' + (isOpen ? ' open' : '')}
                    tabIndex={0} aria-expanded={isOpen}
                    onClick={() => setExpanded(isOpen ? null : 'sel:' + row.name)}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setExpanded(isOpen ? null : 'sel:' + row.name); } }}>
                    <span className={'pl-skill-kind ' + row.kind} title={tr(isOwn ? 'skills.tagOwn' : 'skills.tagRef')}>{tr(isOwn ? 'skills.tagOwn' : 'skills.tagRef')}</span>
                    <div className="pl-skill-item-main">
                      <div className="pl-skill-name">{hl(row.name)}</div>
                      {row.description ? <div className="pl-skill-desc"><div className="pl-skill-desc-clip"><div className="pl-skill-desc-full">{hl(row.description)}</div></div></div> : null}
                    </div>
                    <div className="pl-skill-item-acts" onClick={e => e.stopPropagation()}>
                      {isOwn ? (
                        <>
                          <button type="button" className="pl-icon-btn" disabled={busy} title={tr('common.edit')} aria-label={tr('common.edit')} onClick={() => openEditor(row.name)}>{tr('common.edit')}</button>
                          <button type="button" className="pl-icon-btn" disabled={busy} title={tr('skills.disown')} aria-label={tr('skills.disown')} onClick={() => disownOwned(row.name)}>{tr('skills.disown')}</button>
                          <button type="button" className="pl-icon-btn danger" disabled={busy} title={tr('common.delete')} aria-label={tr('common.delete')}
                            onClick={() => removeOwned(row.name)}>{tr(confirmName === row.name ? (workspace ? 'skills.confirmDeleteOwn' : 'skills.confirmDelete') : 'common.delete')}</button>
                        </>
                      ) : (
                        <button type="button" className="pl-icon-btn" disabled={busy} title={tr('skills.removeRef')} aria-label={tr('skills.removeRef')} onClick={() => toggleRef(row.name, false)}>×</button>
                      )}
                    </div>
                  </div>);
              }) : <div className="pl-agent-note">{tr('skills.emptySelected')}</div>}
            </div>
          </section>

          {/* ── 候选池：搜索 + 上传 同处池头 ── */}
          <section className="pl-skill-pick-sec pool" aria-label={tr('skills.poolTitle')}>
            <div className="pl-skill-pool-bar">
              <div className="pl-skill-searchbox">
                <input className="pl-input pl-skill-search" value={skillQuery} placeholder={tr('skills.configSearchPlaceholder')} aria-label={tr('skills.configSearchPlaceholder')}
                  onKeyDown={e => { if (e.key === 'Escape') { setSkillQuery(''); } }} onChange={e => setSkillQuery(e.target.value)} />
                {q ? <button type="button" className="pl-skill-search-clear" aria-label={tr('common.clear')} title={tr('common.clear')} onClick={clearQuery}>×</button> : null}
              </div>
              <button type="button" className="pl-button" disabled={busy} onClick={() => dirRef.current?.click()}>{tr('skills.upload')}</button>
              <input type="file" ref={dirRef} multiple webkitdirectory="" style={{ display: 'none' }} aria-label={tr('skills.uploadAria')} onChange={onDirPick} />
            </div>
            <div className="pl-skill-pick-list" role="list" ref={listRef}>
              {poolRows.length ? poolRows.map(item => {
                const on = refs.has(item.name), key = 'pool:' + item.name, isOpen = expanded === key;
                return (
                  <div key={item.name} role="listitem" className={'pl-skill-item' + (on ? ' on' : '') + (isOpen ? ' open' : '')}
                    tabIndex={0} aria-expanded={isOpen} aria-selected={on} data-skill-pool={item.name}
                    onClick={() => { toggleRef(item.name, !on); setExpanded(null); }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleRef(item.name, !on); setExpanded(null); }
                      else if (e.key === 'ArrowRight') { e.preventDefault(); setExpanded(isOpen ? null : key); }
                    }}>
                    <span className="pl-skill-check" aria-hidden="true">{on ? '✓' : ''}</span>
                    <div className="pl-skill-item-main">
                      <div className="pl-skill-name">{hl(item.name)}</div>
                      {item.description ? <div className="pl-skill-desc"><div className="pl-skill-desc-clip"><div className="pl-skill-desc-full">{hl(item.description)}</div></div></div> : null}
                    </div>
                    <button type="button" className="pl-skill-more" aria-label={tr(isOpen ? 'skills.collapse' : 'skills.expand')} title={tr(isOpen ? 'skills.collapse' : 'skills.expand')}
                      aria-expanded={isOpen} tabIndex={-1}
                      onClick={e => { e.stopPropagation(); setExpanded(isOpen ? null : key); }}>⌄</button>
                  </div>);
              }) : null}
              {extraPool.length ? extraPool.map((item: { name: string; description: string }) => (
                <div key={item.name} role="listitem" className="pl-skill-item extra" tabIndex={0} data-skill-pool={item.name}
                  onClick={() => adoptExtra(item.name)}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); adoptExtra(item.name); } }}>
                  <span className="pl-skill-check" aria-hidden="true">＋</span>
                  <div className="pl-skill-item-main">
                    <div className="pl-skill-name">{hl(item.name)}</div>
                    {item.description ? <div className="pl-skill-desc"><div className="pl-skill-desc-clip"><div className="pl-skill-desc-full">{hl(item.description)}</div></div></div> : null}
                  </div>
                  <span className="pl-skill-tag">{tr('skills.tagWsAvailable')}</span>
                </div>)) : null}
              {!poolRows.length && !extraPool.length ? <div className="pl-agent-note">{q ? tr('skills.emptySearch', { q: skillQuery.trim() }) : tr('skills.emptyRef')}</div> : null}
            </div>
          </section>
        </div>
      )}
      <div className="pl-edit-actions"><span className="pl-spacer" />
        <button type="button" className="pl-button" onClick={onClose}>{tr('common.cancel')}</button>
        {editing ? null : <button type="button" className="pl-button primary" onClick={apply}>{tr('common.confirm')}</button>}</div>
    </Modal>
  );
}
