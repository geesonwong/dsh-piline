import React, { useRef, useState, useEffect, useMemo } from 'react';
import type { UiRow } from '../../lib/types';
import { tr, errText } from '../../i18n';
import { agentKeyOf, AGENT_SLUG_RE, AVATAR_PALETTES, avatarBg, isShared, paletteColorFor, pressable, randomSeed, slugifyName, usageOf } from '../../lib/format';
import { latestWorkspaceSessionId } from '../../store/piline-store';
import { agentListOf, pluralText } from '../../lib/text-utils';
import { fetchCatalog, skillAction } from '../../store/api';
import { usePanel } from '../../store/panel-context';
import { nextOverlayKey, OverlaySlot } from '../../bridge/overlay';
import { EmptyState, FilterBar, SectionHead } from '../../components/FormKit';
import { ConfirmButton, PromptField, TemplateModal } from '../../components/Modal';
import { Avatar } from '../../components/Avatar';
import { BackIcon } from '../../components/Icons';
import { copyToClipboard } from '../../bridge/resource';
import { SkillConfigDialog } from '../../components/SkillConfigDialog';
import { parseOwnedSkills } from '../../../shared/owned-skills';
import { AgentChatButton, AgentChatModal, AgentRecentChats } from './AgentChat';

export function AgentPage(props: UiRow) {
  const panel = usePanel(), { graphs, copyAgent, chats, models, efforts } = props;
  const scope = props.scope ?? panel?.scope ?? 'workspace', sessionId = props.sessionId ?? panel?.sessionId, chatSessionId = props.chatSessionId ?? panel?.sessionId;
  const agents = agentListOf(props.agents ?? panel?.agents);
  const act = props.act ?? panel?.act, busy = props.busy ?? panel?.busy ?? false, ctx = props.ctx ?? panel?.ctx;
  const [query, setQuery] = useState(''), [detail, setDetail] = useState<{ agent: UiRow | null; isNew: boolean; initialKind: string } | null>(null);
  const [catalog, setCatalog] = useState<{ providers: UiRow[]; skills: UiRow[] }>({ providers: [], skills: [] }), [tplOpen, setTplOpen] = useState(false), [tplPicked, setTplPicked] = useState<string | null>(null);
  /* v29 直接对话弹框：数据源在本页（catalog / 模型记忆 / 思考强度 / 绑定会话）。浮层经 OverlaySlot 挂载，
     只有弹框真的打开时才挂（R7：不留空遮罩）；Esc 与关闭按钮都在弹框内，遮罩只盖 PiLine 面板。 */
  const [chatAgent, setChatAgent] = useState<any>(null);
  const chatOverlayRef = useRef<string | null>(null); if (chatOverlayRef.current === null) chatOverlayRef.current = nextOverlayKey();
  const chatDisabled = !chatSessionId;
  useEffect(() => { let alive = true; fetchCatalog(sessionId).then(d => { if (alive && d) setCatalog(d); }).catch(() => {}); return () => { alive = false; }; }, [sessionId]);
  const chatModal = chatAgent ? <OverlaySlot id={chatOverlayRef.current}>
    <AgentChatModal agent={chatAgent} scope={scope} sessionId={chatSessionId} models={models} efforts={efforts} catalog={catalog} ctx={ctx} busy={busy} cannot={chatDisabled} onClose={() => setChatAgent(null)} />
  </OverlaySlot> : null;

  const all = Array.isArray(agents) ? agents : [], local = scope === 'global' ? [] : all.filter((a: UiRow) => !isShared(a.id)), global = all.filter((a: UiRow) => scope === 'global' || isShared(a.id));
  /* v0.3.0 M2：模板创建弹框的数据源＝全局 Agent 模板。 */
  /* 真人不是模板：v20 起全局库已无真人，这里再挡一道，避免旧库或投影残留把真人列进来。 */
  const tplPool = all.filter((a: UiRow) => isShared(a.id) && a.kind !== 'human'), tplAgent = tplPool.find((a: UiRow) => a.id === tplPicked) || null;
  const needle = query.trim().toLowerCase(), match = (a: UiRow) => !needle || [a.displayName, a.name, ...(a.skills || [])].join(' ').toLowerCase().includes(needle);
  const sortList = (list: UiRow[]) => [...list].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || String(a.displayName || a.name || '').localeCompare(String(b.displayName || b.name || '')));
  const localList = sortList(local.filter(match)), globalList = sortList(global.filter(match));
  const open = (agent: UiRow | null, isNew = false, initialKind = 'agent') => setDetail({ agent, isNew, initialKind }), onCopy = (agent: UiRow) => copyAgent?.(agent);
  if (detail) return <div className="pl-agent-page"><div className="pl-agent-body"><AgentProfile agent={detail.agent} isNew={detail.isNew} initialKind={detail.initialKind} scope={scope} graphs={graphs} act={act} busy={busy} catalog={catalog} sessionId={chatSessionId || sessionId} onClose={() => setDetail(null)} onCopy={onCopy} chats={chats} ctx={ctx} onChat={setChatAgent} /></div>{chatModal}</div>;

  /* v0.3.0 M2 / v0.4 M10：工作区只列自有 Agent，分组标题为 Agents（不误用工作流的 workflows.groupOwn）。 */
  const groups = scope === 'global' ? [{ key: 'global', title: tr('workflows.templateGroup'), list: globalList }] : [{ key: 'local', title: tr('agents.groupOwn'), list: localList }];
  const grid = (list: UiRow[]) => <div className="pl-agent-grid">{list.map((a: UiRow) => <AgentCard key={a.id} agent={a} scope={scope} usage={usageOf(a.id, graphs).length} busy={busy} onOpen={() => open(a)} onCopy={onCopy} chats={chats} ctx={ctx} onChat={setChatAgent} chatDisabled={chatDisabled} />)}</div>;
  /* 真人只能有一个：工作区种子已带一个，界面不再提供新建入口（2026-12-12 Geeson）。
     既有真人的改名、头像与删除仍走 AgentProfile；Host 的 agent.create 能力保留。 */
  const blankBtn = <button className="pl-button primary" disabled={busy} onClick={() => open(null, true, 'agent')}>{tr(scope === 'global' ? 'agents.newShared' : 'agents.newAgent')}</button>;
  /* v0.3.0 M2：工作区 Agent 页两个入口＝空白创建 → 模板创建（无导入）。 */
  const tplBtn = scope === 'global' ? null : <button className="pl-button" disabled={busy} onClick={() => { setTplPicked(null); setTplOpen(true); }} aria-haspopup="dialog">{tr('agents.newFromTemplate')}</button>;
  const createBtns = <>{blankBtn}{tplBtn}</>;
  const groupBody = (g: { key: string; list: UiRow[] }) => {
    if (!g.list.length) return (<EmptyState className="pl-agent-empty"
      title={tr(g.key === 'local' ? 'empty.agentsOwn' : (scope === 'global' ? 'empty.agentsShared' : 'empty.agentsGlobal'))}
      hint={<span>{tr(g.key === 'local' ? 'empty.agentsOwnHint' : (scope === 'global' ? 'empty.agentsSharedHint' : 'empty.agentsGlobalHint'))}</span>}
      actions={g.key === 'local' || scope === 'global' ? createBtns : null} />);
    const ai = g.list.filter((a: UiRow) => a.kind !== 'human'), humans = g.list.filter((a: UiRow) => a.kind === 'human');
    return !humans.length ? grid(ai) : !ai.length ? grid(humans) : <>{grid(ai)}<div className="pl-agent-human-sep" role="presentation" />{grid(humans)}</>;
  };

  return (<div className="pl-agent-page">
    {scope === 'global' ? <div className="pl-skills-note">{tr('workflows.templateNote')}</div> : null}
    <FilterBar className="pl-agent-toolbar" search={query} onSearchChange={setQuery} searchType="text" searchClassName="pl-agent-search" searchPlaceholder={tr('workflows.palette.searchPlaceholder')} searchAriaLabel={tr('workflows.palette.searchPlaceholder')} countText={<span className="pl-agent-count">{tr('agents.count', { n: scope === 'global' ? global.length : local.length })}</span>}>{createBtns}</FilterBar>
    <div className="pl-agent-body">{groups.map(g => <section className="pl-agent-section" key={g.key}><SectionHead title={g.title} count={g.list.length} />{groupBody(g)}</section>)}</div>
    {tplOpen ? (
      <TemplateModal onClose={() => setTplOpen(false)} label={tr('agents.templatePickerTitle')} desc={tr('agents.templatePickerDesc')}
        footer={<>
          <button className="pl-button" disabled={busy} onClick={() => setTplOpen(false)}>{tr('common.cancel')}</button>
          <button className="pl-button primary" disabled={busy || !tplAgent} onClick={async () => { if (tplAgent) { setTplOpen(false); await copyAgent?.(tplAgent); } }}>{tr('agents.templateUse')}</button>
        </>}>
        <div className="pl-wf-agentsel-list" role="listbox" aria-label={tr('agents.templatePickerTitle')}>
          {tplPool.length ? tplPool.map((a: UiRow) => (
            <button key={a.id} type="button" role="option" aria-selected={tplPicked === a.id} className={'pl-wf-agentsel-row' + (tplPicked === a.id ? ' on' : '')}
              onClick={() => setTplPicked(a.id)}>
              <Avatar agent={a} size={32} />
              <span className="who"><span className="n">{a.displayName || a.name || '?'}</span><span className="r">{a.name || ''}</span></span>
              <span className="tag">{tr('workflows.templateTag')}</span></button>))
            : <div className="empty"><strong>{tr('agents.templateEmpty')}</strong></div>}</div>
      </TemplateModal>
    ) : null}{chatModal}</div>);
}

/* ===== Agent 卡片（原 AgentCard.tsx） ===== */

export function AgentCard({ agent, scope, usage, onOpen, onCopy, busy, chats, ctx, onChat, chatDisabled }: UiRow) {
  const human = agent.kind === 'human', shared = scope !== 'global' && isShared(agent.id), globalScope = shared || scope === 'global';
  const source = tr(globalScope ? 'workflows.srcGlobal' : 'workflows.srcOwn'), canCopy = scope === 'global' ? !human : shared, noSession = scope === 'global' && !latestWorkspaceSessionId();
  return (<div className={'pl-agent-card' + (globalScope ? ' shared' : '')} title={`${agent.displayName || agent.name} · ${source} · ${agent.id}`} {...pressable(onOpen, { 'aria-label': tr('agents.openChat', { name: agent.displayName || agent.name }) })}>
    <div className="av"><Avatar agent={agent} size={40} /></div>
    <div className="idn"><div className="name"><span className="txt">{agent.displayName || agent.name}</span>{human ? <span className="pl-badge human badge">{tr('agents.kindHuman')}</span> : null}</div><div className="role" title={agent.name}>{agent.name}</div></div>
    <div className="facts">
      {/* 模型入口已关闭（2026-12-12）：卡片不再展示模型标签，也不再提示「未设置模型」。 */}
      {human ? null : <span className="pill">{pluralText((agent.skills || []).length, tr('plural.skillOne'), tr('plural.skill'))}</span>}
      <span className="pill" title={tr('agents.usedByHint')}>{pluralText(usage, tr('plural.usedByOne'), tr('plural.usedBy'))}</span>
      {canCopy ? <button className="pl-mini copy" disabled={busy || noSession} title={tr(noSession ? 'workflows.templateNeedWorkspace' : 'workflows.copyToWorkspace')} onClick={e => { e.stopPropagation(); onCopy?.(agent); }}>{tr('workflows.copyToWorkspace')}</button> : null}
      {/* v29 直接对话：AI Agent 卡片只留一个「对话」按钮（模型与思考强度移进弹框）；真人不显示。 */}</div>
    <AgentRecentChats agent={agent} scope={scope} chats={chats} ctx={ctx} limit={3} />
    <AgentChatButton agent={agent} busy={busy} cannot={chatDisabled} onOpen={onChat} /></div>);
}

/* ===== 资产字段（原 AssetFields.tsx） ===== */
/* 资产字段（当前仅 Skill 入口；模型配置统一在会话管理里）。 */
export function AssetFields({
  skills, ownedSkills, readOnly, busy, emptySkillsText, skillsLabel, onChangeSkills, onOpenSkillConfig, wrapped = false,
}: {
  skills: string[]; ownedSkills?: UiRow[]; readOnly?: boolean; busy?: boolean; emptySkillsText?: string; skillsLabel?: string;
  onChangeSkills: (next: string[]) => void; onOpenSkillConfig?: () => void; wrapped?: boolean;
}) {
  const owned = Array.isArray(ownedSkills) ? ownedSkills : [], ownedNames = new Set(owned.map((i: UiRow) => i.name));
  const refNames = skills.filter(name => !ownedNames.has(name));
  const field = (
    <div className="field">
      <div className="pl-field-head"><label>{skillsLabel || tr('agents.skillField')}</label>
        {readOnly || !onOpenSkillConfig ? null : <button type="button" className="pl-mini" disabled={busy} onClick={onOpenSkillConfig}>{tr('skills.configTitle')}</button>}</div>
      <div className="pl-chip-row">
        {refNames.length ? refNames.map(name => (
          <span key={name} className="pl-skill-chip">{name}
            {readOnly ? null : <button type="button" aria-label={tr('agents.removeSkill', { s: name })} onClick={() => onChangeSkills(skills.filter(x => x !== name))}>×</button>}
          </span>)) : <span className="pl-agent-note">{emptySkillsText || tr('empty.skills')}</span>}
      </div>
      {owned.length ? <div className="pl-agent-note">{tr('skills.ownNames', { names: owned.map((i: UiRow) => i.name).join('、') })}</div> : null}
    </div>
  );
  return wrapped ? <div className="pl-agent-form">{field}</div> : field;
}

/* ===== Agent 详情编辑（原 AgentProfile.tsx） ===== */
/* T022：底色色板——波普／马卡龙／霓虹三套 × 8 色块，点选即换底色；色值数据在 lib/avatar-palette.ts。 */
function PalettePicker({ value, onPick }: { value?: string; onPick: (c: string) => void }) {
  const current = String(value || '').trim().toUpperCase();
  return (
    <div className="pl-avatar-palette" data-testid="agent-palette" role="group" aria-label={tr('agents.paletteLabel')}>
      {AVATAR_PALETTES.map(p => (
        <div key={p.key} className="pl-avatar-palette-set" data-testid="agent-palette-group" data-set={p.key}>
          {p.colors.map(c => {
            const on = current === c;
            return (
              <button key={c} type="button" data-testid="agent-palette-swatch" data-color={c}
                aria-pressed={on} className={'pl-avatar-swatch' + (on ? ' on' : '')}
                style={{ background: c }} title={c} aria-label={tr('agents.paletteSwatch', { color: c })}
                onClick={() => onPick(c)} />
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function AgentProfile({ agent, isNew, scope, graphs, act, busy, catalog, onClose, onCopy, initialKind, sessionId, chats, ctx, onChat }: UiRow) {
  const shared = scope !== 'global' && agent && isShared(agent.id), readOnly = Boolean(shared);
  const [f, setF] = useState(() => {
    const displayName = agent?.displayName || agent?.name || '', avatarSeed = agent?.avatarSeed || agent?.name || '';
    return { displayName, kind: agent?.kind || initialKind || 'agent', slug: agent?.name || slugifyName(displayName), basePrompt: agent?.basePrompt || '', avatarSeed, avatarColor: avatarBg({ avatarColor: agent?.avatarColor, avatarSeed: avatarSeed || displayName }), skills: Array.isArray(agent?.skills) ? [...agent.skills] : [], ownedSkills: parseOwnedSkills(agent?.ownedSkills) };
  });
  const human = f.kind === 'human', [skillDialog, setSkillDialog] = useState(false), [error, setError] = useState<string | null>(null), [slugTouched, setSlugTouched] = useState(false);
  const [dirty, setDirty] = useState(false), [leave, setLeave] = useState(false), usage = useMemo(() => agent ? usageOf(agent.id, graphs) : [], [agent, graphs]);
  const set = (k: string, v: unknown) => { setF(p => ({ ...p, [k]: v })); setDirty(true); };
  /* T022：「随机头像」只换图案（seed），不再动底色（需求 2.1）。 */
  const shuffleAvatar = () => { setF(p => ({ ...p, avatarSeed: randomSeed() })); setDirty(true); };
  /* T025 跟进：头像种子显示在头像旁，点一下复制（换到满意的图案后方便留存 / 复用）。 */
  const [seedCopied, setSeedCopied] = useState(false);
  useEffect(() => { if (!seedCopied) return; const t = setTimeout(() => setSeedCopied(false), 1500); return () => clearTimeout(t); }, [seedCopied]);
  const copyAvatarSeed = async () => { if (!f.avatarSeed) return; const ok = await copyToClipboard(String(f.avatarSeed)); if (ok) setSeedCopied(true); };

  const slugInvalid = !human && !AGENT_SLUG_RE.test(String(f.slug || ''));
  const save = async () => {
    if (readOnly) return;
    if (!String(f.displayName).trim()) { setError(tr('agents.nameEmpty')); return; }
    if (slugInvalid) { setError(tr('agents.slugInvalid')); return; }
    const payload: UiRow = {
      name: human ? 'human' : (f.slug || agent?.name || agentKeyOf(f.displayName)), displayName: f.displayName.trim(), basePrompt: f.basePrompt,
      avatarSeed: f.avatarSeed || agentKeyOf(f.displayName), avatarColor: f.avatarColor || paletteColorFor(f.displayName),
      ...(!human ? { skills: f.skills, ownedSkills: f.ownedSkills } : {}), ...(isNew ? { kind: human ? 'human' : 'agent' } : { agentId: agent.agentId || agent.id }),
    };
    const r = await act(isNew ? 'agent.create' : 'agent.save', payload, tr(isNew ? 'toast.agentCreated' : 'toast.agentSaved'));
    if (r.ok) { setDirty(false); onClose(); } else setError(errText(r.error, r.code));
  };
  const remove = async () => { if (readOnly || !agent) return; const r = await act('agent.delete', { agentId: agent.agentId || agent.id, confirm: true }, tr('toast.agentDeleted')); if (r.ok) onClose(); else setError(errText(r.error, r.code)); };

  const title = isNew ? tr(human ? 'agents.newHuman' : 'agents.newAgent') : (f.displayName || 'Agent'), source = tr(shared || scope === 'global' ? 'workflows.srcGlobal' : 'workflows.srcOwn');
  const canDelete = !isNew && !readOnly && scope === 'workspace' && !human, canCopy = (readOnly || scope === 'global') && !human, noSession = scope === 'global' && !latestWorkspaceSessionId(), ws = scope === 'workspace';

  return (<div className="pl-agent-detail">
    <div className="pl-agent-detail-head">
      <button className="pl-button pl-icon-btn" onClick={() => dirty ? setLeave(true) : onClose()} aria-label={tr('nav.backAgents')} title={tr('nav.backAgents')}><BackIcon /></button>
      <div className="title"><span className="txt">{title}</span>{human ? <span className="pl-badge human">{tr('agents.kindHuman')}</span> : <span className="pl-badge agent">Agent</span>}<span className="pl-badge shared">{source}</span></div>
      <div className="pl-spacer" />
      {/* v29 直接对话：详情页与卡片同一个「对话」按钮，模型 / 思考强度在弹框里选（共享 Agent 也不必先复制）。 */}
      {isNew ? null : <AgentChatButton agent={agent} busy={busy} cannot={!sessionId} onOpen={onChat} />}
      {canCopy ? <button className="pl-button" disabled={busy || noSession} title={tr(noSession ? 'workflows.templateNeedWorkspace' : 'workflows.copyToWorkspace')} onClick={() => onCopy?.(agent)}>{tr('workflows.copyToWorkspace')}</button> : null}
      {canDelete ? <ConfirmButton label={tr('common.delete')} confirmLabel={tr('agents.deleteConfirm')} className="pl-button danger" armedClassName="" resetMs={3000} disabled={busy || usage.length > 0} title={usage.length ? tr('agents.deleteBlocked', { n: usage.length }) : tr('agents.softDeleteHint')} onConfirm={remove} /> : null}
      {!readOnly ? <button className="pl-button primary" disabled={busy || slugInvalid} onClick={save}>{tr(isNew ? 'common.create' : 'common.save')}</button> : null}</div>
    {leave ? <div className="pl-agent-leave"><span>{tr('agents.unsavedBadge')}</span><span className="spacer" />
      <button className="pl-mini" onClick={() => { setLeave(false); save(); }}>{tr('common.saveLeave')}</button>
      <button className="pl-mini" onClick={onClose}>{tr('workflows.editor.discard')}</button>
      <button className="pl-mini" onClick={() => setLeave(false)}>{tr('common.cancel')}</button></div> : null}
    <div className="pl-agent-detail-grid">
      <div className="pl-agent-block">
        <div className="pl-agent-identity"><span data-testid="agent-avatar" className="pl-agent-avatar-slot"><Avatar agent={{ ...agent, ...f, avatarSeed: f.avatarSeed, avatarColor: f.avatarColor }} size="big" /></span>
          {readOnly || !f.avatarSeed ? null : <button type="button" className="pl-mini pl-avatar-seed" data-testid="agent-avatar-seed" title={tr('agents.avatarSeedHint')} aria-label={tr('agents.avatarSeedHint')} onClick={copyAvatarSeed}>{seedCopied ? tr('agents.avatarSeedCopied', { s: f.avatarSeed }) : tr('agents.avatarSeed', { s: f.avatarSeed })}</button>}
          <div className="who"><div className="n">{f.displayName || tr('common.unnamed')}</div><div className="s">{human ? tr('agents.humanGateBadge') : (f.slug || agent?.name || '—')}</div></div>
          {readOnly ? null : <button className="pl-mini" data-testid="agent-btn-random-avatar" onClick={shuffleAvatar}>{tr('common.shuffle')}</button>}</div>
        {readOnly ? null : <PalettePicker value={f.avatarColor} onPick={(c: string) => set('avatarColor', c)} />}
        <div className="pl-agent-form">
          <div className="field"><label>{tr('agents.nameField')}</label><input value={f.displayName} disabled={readOnly} placeholder={tr('agents.namePlaceholder')} onChange={e => { if (!slugTouched) setF(p => ({ ...p, displayName: e.target.value, slug: slugifyName(e.target.value) })); else set('displayName', e.target.value); }} /></div>
          {/* v0.3.0 M2：「角色」输入框改造为「Slug ID」——新建可编辑（预填显示名派生值），编辑只读，真人固定 human。 */}
          <div className="field"><label>{tr('agents.slugField')}</label><input value={human ? 'human' : (f.slug || '')} disabled={readOnly || !isNew || human} aria-label={tr('agents.slugField')} placeholder={tr('agents.slugPlaceholder')} onChange={e => { setSlugTouched(true); set('slug', e.target.value); }} /></div>
          {isNew && !human && !slugTouched ? <p className="pl-agent-hint" style={{ marginTop: 0 }}>{tr('agents.slugHint')}</p> : null}
          {slugInvalid ? <div className="pl-error">{tr('agents.slugInvalid')}</div> : null}
          {human ? null : (<>
            <AssetFields skills={f.skills} ownedSkills={f.ownedSkills} readOnly={readOnly} busy={busy}
              emptySkillsText={tr('empty.skills')} skillsLabel={tr('agents.skillField')}
              onChangeSkills={(skills: string[]) => set('skills', skills)} onOpenSkillConfig={() => setSkillDialog(true)} />
            <div className="field"><label>{tr('agents.promptField')}</label><PromptField value={f.basePrompt} onChange={(v: string) => set('basePrompt', v)} disabled={readOnly} height={180} ariaLabel={tr('agents.promptField')} /></div></>)}</div></div>
      <div className="pl-agent-block">
        <h4>{tr('agents.usedByTitle')}</h4><p className="pl-agent-hint">{tr('agents.usedByHint')}</p>
        {usage.length ? usage.map((u: UiRow, i: number) => <div className="pl-agent-usage-row" key={i}><span className="u"><strong>{u.graph}</strong><span className="pl-muted"> / </span>{u.node}</span></div>) : <div className="pl-agent-note">{tr('empty.usedBy')}</div>}
        {isNew ? null : <AgentRecentChats agent={agent} scope={scope} chats={chats} ctx={ctx} limit={10} title />}
        <h4 style={{ marginTop: 14 }}>{tr('agents.semanticsTitle')}</h4><div className="pl-agent-note">{tr(human ? 'agents.humanSemantics' : 'agents.agentSemantics')}</div>
        {error ? <div className="pl-error" style={{ marginTop: 12 }}>{error}</div> : null}</div></div>
    {skillDialog ? <SkillConfigDialog scope={scope} skills={f.skills} ownedSkills={f.ownedSkills} catalog={catalog} ownerRef={ws && agent ? { kind: 'agent', name: agent.name } : null}
      getWorkspaceSkill={ws ? (name: string) => skillAction('workspace', 'skill.get', { name }, sessionId) : undefined} saveWorkspaceSkill={ws ? (payload: UiRow) => skillAction('workspace', 'skill.save', payload, sessionId) : undefined}
      deleteWorkspaceSkill={ws && agent ? (name: string) => skillAction('workspace', 'skill.delete', { name, owner: { kind: 'agent', name: agent.name } }, sessionId) : undefined}
      onApply={(r: UiRow) => { setF(prev => ({ ...prev, skills: r.skills, ownedSkills: r.ownedSkills })); setDirty(true); }} onClose={() => setSkillDialog(false)} /> : null}</div>);
}
