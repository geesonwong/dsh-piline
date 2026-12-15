import React, { useState, useMemo, useRef, useEffect } from 'react';
import { tr } from '../i18n';
import { Modal } from './Modal';
import { parseOwnedSkills, validateOwnedSkills, mergeSkillSelection, skillFromUpload, skillDescriptionOf, skillFilePathError, RESERVED_SKILL_SOURCES } from '../../shared/owned-skills';

type Owned = { name: string; files?: Record<string, string> };
type Editing = { originalName: string; name: string; files: Record<string, string> };
type PoolItem = { name: string; description: string; source: string; origin: 'project' | 'system' };
const SYSTEM_SOURCES = new Set([...RESERVED_SKILL_SOURCES.filter(s => s !== 'runtime'), 'custom']);
const PROJECT_SOURCES = new Set(['project-agents', 'project-dsh', 'project', 'workspace', 'ws']);
const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name);
const wsIndex = (data: any) => (data?.skills || []).map((i: any) => ({ name: String(i.name || ''), description: String(i.description || '') }));

function skillPoolList(catalog: any, workspace: boolean, wsSkills: Array<{ name: string; description: string }>): PoolItem[] {
  const byKey = new Map<string, PoolItem>();
  const add = (name: string, description: string, source: string, origin: 'project' | 'system') => {
    if (!name) return;
    const prev = byKey.get(name);
    if (!prev || (prev.origin === 'system' && origin === 'project')) {
      byKey.set(name, { name, description: description || prev?.description || '', source, origin });
    }
  };
  for (const i of catalog?.skills || []) {
    const name = String(i?.name || '').trim(), source = String(i?.source || '').trim();
    if (!name || source === 'runtime') continue;
    if (workspace && PROJECT_SOURCES.has(source)) add(name, String(i.description || '').trim(), source, 'project');
    else if (SYSTEM_SOURCES.has(source)) add(name, String(i.description || '').trim(), source, 'system');
  }
  /* 工作区模式下兜底合并磁盘扫描的项目目录 Skill（.agents/skills、.dsh/skills），保证已安装项目 Skill 均可选。 */
  if (workspace) {
    for (const i of wsSkills || []) add(String(i.name || '').trim(), String(i.description || '').trim(), 'project-agents', 'project');
  }
  return [...byKey.values()].sort((a, b) => (a.origin === 'project' ? 0 : 1) - (b.origin === 'project' ? 0 : 1) || byName(a, b));
}

const skillReservedNames = (catalog: any): string[] =>
  [...new Set<string>((catalog?.skills || []).filter((i: any) => String(i?.name || '').trim() && RESERVED_SKILL_SOURCES.includes(String(i?.source || ''))).map((i: any) => String(i.name).trim()))];

const CheckSvg = () => (
  <svg viewBox="0 0 12 12" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2.2 6.3 4.8 9 9.8 3.2" />
  </svg>
);

export function SkillConfigDialog({ scope, skills, ownedSkills, catalog, getWorkspaceSkill, saveWorkspaceSkill, deleteWorkspaceSkill, onApply, onClose }: {
  scope: string; skills: string[]; ownedSkills: any[]; catalog: any; ownerRef?: any;
  getWorkspaceSkill?: (name: string) => Promise<any>; saveWorkspaceSkill?: (payload: any) => Promise<any>; deleteWorkspaceSkill?: (name: string) => Promise<any>;
  onApply: (r: { skills: string[]; ownedSkills: any[] }) => void; onClose: () => void;
}) {
  const workspace = scope !== 'global', dirRef = useRef<HTMLInputElement | null>(null);
  const [wsSkills, setWsSkills] = useState<Array<{ name: string; description: string }>>(() => (catalog?.ownedSkills || []).map((i: any) => ({ name: String(i.name || ''), description: String(i.description || '') })));
  const poolSkills = useMemo(() => skillPoolList(catalog, workspace, wsSkills), [catalog, workspace, wsSkills]);
  const poolNames = useMemo(() => poolSkills.map(i => i.name), [poolSkills]);
  const poolByName = useMemo(() => new Map(poolSkills.map(i => [i.name, i])), [poolSkills]);
  const reservedNames = useMemo(() => skillReservedNames(catalog), [catalog]);
  const initialOwned = useMemo(() => parseOwnedSkills(ownedSkills).map(s => (workspace ? { name: s.name } : { name: s.name, files: { ...s.files } })).sort(byName), [ownedSkills, workspace]);
  const [owned, setOwned] = useState<Owned[]>(() => initialOwned);
  const [refs, setRefs] = useState<Set<string>>(() => {
    const ownedSet = new Set(initialOwned.map(s => s.name));
    return new Set((skills || []).filter(n => poolNames.includes(n) && !ownedSet.has(n)));
  });
  const [editing, setEditing] = useState<Editing | null>(null), [skillQuery, setSkillQuery] = useState('');
  /* v0.4.4：点击条目正文平滑展开完整简介，移开焦点或点别处自然收缩（精确匹配当前展开条目）。 */
  const [expanded, setExpanded] = useState<string | null>(null);
  const pickRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!expanded) return;
    const collapseIfOutside = (target: EventTarget | null) => {
      const node = target instanceof Node ? target : null;
      const activeEl = pickRef.current?.querySelector(`[data-skill-exp="${CSS.escape(expanded)}"]`);
      if (!activeEl || !node || !activeEl.contains(node)) setExpanded(null);
    };
    const onDown = (e: MouseEvent) => collapseIfOutside(e.target);
    const onFocus = (e: FocusEvent) => collapseIfOutside(e.target);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('focusin', onFocus);
    };
  }, [expanded]);

  /* v0.4 M9：配置弹框搜索——按 name/description 不区分大小写筛选，命中片段高亮，Esc 清空。 */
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

  const descOf = (name: string, files?: Record<string, string>) => files?.['SKILL.md'] ? skillDescriptionOf(files) : (wsSkills.find(i => i.name === name)?.description || poolByName.get(name)?.description || '');
  const toggleRef = (name: string, on: boolean) => setRefs(p => { const n = new Set(p); on ? n.add(name) : n.delete(name); return n; });
  const closeEditor = () => { setEditing(null); setFilePath(''); setError(null); };
  const replaceOwned = (name: string, skill: Owned) => {
    setOwned(p => [...p.filter(i => i.name !== name && i.name !== skill.name), skill].sort(byName));
    setRefs(p => { if (!p.has(skill.name)) return p; const n = new Set(p); n.delete(skill.name); return n; });
  };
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
      skills: mergeSkillSelection({ skills, selectedBase: [...refs], ownedNames: owned.map(i => i.name), baseNames: poolNames, previousOwnedNames: parseOwnedSkills(ownedSkills).map(i => i.name) }),
      ownedSkills: workspace ? owned.map(i => ({ name: i.name })) : owned,
    });
    onClose();
  };

  /* v0.4.4.2：右栏专属置顶（专属 → 引用，组内按名称排序）；左栏包含项目目录 + 系统 Skill，过滤掉本主人专属避免重复。 */
  const ownedNameSet = useMemo(() => new Set(owned.map(s => s.name)), [owned]);
  const selectedRows = useMemo(() => {
    const rows: Array<{ name: string; description: string; kind: 'own' | 'ref'; origin?: 'project' | 'system' }> = [];
    for (const s of owned) rows.push({ name: s.name, description: descOf(s.name, s.files), kind: 'own' });
    for (const name of refs) {
      if (ownedNameSet.has(name)) continue;
      const hit = poolByName.get(name);
      rows.push({ name, description: hit?.description || '', kind: 'ref', origin: hit?.origin });
    }
    return rows.sort((a, b) => (a.kind === 'own' ? 0 : 1) - (b.kind === 'own' ? 0 : 1) || byName(a, b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refs, owned, ownedNameSet, poolByName, wsSkills]);
  const poolRows = useMemo(() => poolSkills.filter(i => !ownedNameSet.has(i.name) && matches(i)), [poolSkills, ownedNameSet, q]);

  return (
    <Modal onClose={onClose} label={tr('skills.configTitle')} scope wide>
      <div className="pl-modal-col pl-skill-modal">
        <h2>{tr('skills.configTitle')}</h2>
        {error ? <div className="pl-error" style={{ marginBottom: 8, flex: 'none' }}>{error}</div> : null}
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
            <div className="pl-modal-actions">
              <button type="button" className="pl-button" onClick={closeEditor}>{tr('common.cancel')}</button>
              <button type="button" className="pl-button primary" disabled={busy} onClick={saveEditing}>{tr('skills.save')}</button></div>
          </div>
        ) : (
          <>
            <div className="pl-skill-pick" ref={pickRef}>
              {/* ── 左栏：可选 Skill 池（项目目录 + 系统 Skill，纯搜索框，单一勾选语义） ── */}
              <section className="pl-skill-pane pool" aria-label={tr('skills.poolTitle')}>
                <div className="pl-skill-pane-head">
                  <h3>{tr('skills.poolTitle')}<span className="pl-skill-pick-cnt">{poolRows.length}</span></h3>
                </div>
                <div className="pl-skill-searchbox">
                  <input className="pl-input pl-skill-search" value={skillQuery} placeholder={tr('skills.configSearchPlaceholder')} aria-label={tr('skills.configSearchPlaceholder')}
                    onKeyDown={e => { if (e.key === 'Escape') { setSkillQuery(''); } }} onChange={e => setSkillQuery(e.target.value)} />
                  {q ? <button type="button" className="pl-skill-search-clear" aria-label={tr('common.clear')} title={tr('common.clear')} onClick={clearQuery}>×</button> : null}
                </div>
                <div className="pl-skill-pick-list" role="list">
                  {poolRows.length ? poolRows.map(item => {
                    const on = refs.has(item.name), expKey = 'pool:' + item.name, isOpen = expanded === expKey;
                    return (
                      <div key={item.name} role="listitem" data-skill-pool={item.name} data-skill-origin={item.origin} data-skill-exp={expKey}
                        className={'pl-skill-item' + (on ? ' on' : '') + (isOpen ? ' open' : '')}
                        tabIndex={0} aria-expanded={isOpen}
                        onClick={() => setExpanded(isOpen ? null : expKey)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') { e.preventDefault(); setExpanded(isOpen ? null : expKey); }
                          else if (e.key === ' ') { e.preventDefault(); toggleRef(item.name, !on); }
                        }}>
                        <button type="button" role="checkbox" aria-checked={on} aria-label={item.name} className="pl-skill-check"
                          onClick={e => { e.stopPropagation(); toggleRef(item.name, !on); }}>{on ? <CheckSvg /> : null}</button>
                        <div className="pl-skill-item-main">
                          <div className="pl-skill-row-top">
                            <span className="pl-skill-name">{hl(item.name)}</span>
                            {item.origin === 'project' ? <span className="pl-skill-origin">{tr('skills.tagProject')}</span> : null}
                          </div>
                          {item.description ? (
                            <div className="pl-skill-desc">
                              <div className="pl-skill-desc-clip"><div className="pl-skill-desc-full">{hl(item.description)}</div></div>
                            </div>
                          ) : null}
                        </div>
                      </div>);
                  }) : <div className="pl-agent-note">{q ? tr('skills.emptySearch', { q: skillQuery.trim() }) : tr('skills.emptyRef')}</div>}
                </div>
              </section>

              {/* ── 右栏：已选 Skill（专属置顶，随后引用） ── */}
              <section className="pl-skill-pane selected" aria-label={tr('skills.selectedTitle')}>
                <div className="pl-skill-pane-head">
                  <h3>{tr('skills.selectedTitle')}<span className="pl-skill-pick-cnt">{selectedRows.length}</span></h3>
                </div>
                <div className="pl-skill-pick-list" role="list">
                  {selectedRows.length ? selectedRows.map(row => {
                    const isOwn = row.kind === 'own', expKey = 'sel:' + row.name, isOpen = expanded === expKey;
                    return (
                      <div key={row.name} role="listitem" data-skill-sel={row.name} data-skill-kind={row.kind} data-skill-exp={expKey}
                        className={'pl-skill-item sel' + (isOwn ? ' own' : '') + (isOpen ? ' open' : '')}
                        tabIndex={0} aria-expanded={isOpen}
                        onClick={() => setExpanded(isOpen ? null : expKey)}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setExpanded(isOpen ? null : expKey); } }}>
                        <div className="pl-skill-item-main">
                          <div className="pl-skill-sel-top">
                            <span className="pl-skill-name">{row.name}</span>
                            <span className={'pl-skill-kind ' + row.kind}>{tr(isOwn ? 'skills.tagOwn' : 'skills.tagRef')}</span>
                            {!isOwn && row.origin === 'project' ? <span className="pl-skill-origin">{tr('skills.tagProject')}</span> : null}
                          </div>
                          {row.description ? (
                            <div className="pl-skill-desc">
                              <div className="pl-skill-desc-clip"><div className="pl-skill-desc-full">{row.description}</div></div>
                            </div>
                          ) : null}
                          {isOwn ? (
                            <div className="pl-skill-own-acts" onClick={e => e.stopPropagation()}>
                              <button type="button" className="pl-mini" disabled={busy} onClick={() => openEditor(row.name)}>{tr('common.edit')}</button>
                              <button type="button" className="pl-mini" disabled={busy} onClick={() => disownOwned(row.name)}>{tr('skills.disown')}</button>
                              <button type="button" className="pl-mini danger" disabled={busy}
                                onClick={() => removeOwned(row.name)}>{tr(confirmName === row.name ? (workspace ? 'skills.confirmDeleteOwn' : 'skills.confirmDelete') : 'common.delete')}</button>
                            </div>
                          ) : null}
                        </div>
                        {!isOwn ? (
                          <button type="button" className="pl-skill-rm" disabled={busy} title={tr('skills.removeRef')} aria-label={tr('skills.removeRef')}
                            onClick={e => { e.stopPropagation(); toggleRef(row.name, false); }}>×</button>
                        ) : null}
                      </div>);
                  }) : <div className="pl-agent-note">{tr('skills.emptySelected')}</div>}
                </div>
              </section>
            </div>
            <div className="pl-modal-actions">
              <button type="button" className="pl-button" disabled={busy} onClick={() => dirRef.current?.click()}>{tr('skills.upload')}</button>
              <input type="file" ref={dirRef} multiple webkitdirectory="" style={{ display: 'none' }} aria-label={tr('skills.uploadAria')} onChange={onDirPick} />
              <span className="pl-spacer" />
              <button type="button" className="pl-button" onClick={onClose}>{tr('common.cancel')}</button>
              <button type="button" className="pl-button primary" onClick={apply}>{tr('common.confirm')}</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
