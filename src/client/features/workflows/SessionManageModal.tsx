import React, { useState, useEffect, useMemo, useRef } from 'react';
import { tr } from '../../i18n';
import { catalogModelOptions, formatModelOption } from '../../lib/format';
import { Avatar } from '../../components/Avatar';
import { Modal } from '../../components/Modal';
import { l1OwnerOf, resolveSessionAgent } from '../../../shared/l1-owner';
import { isProviderModel } from '../../../shared/wf-validate';

export const sessionLabelOf = (s: any) => String(s?.name || s?.key || '');

/** 统一解析每个会话行要展示的 Agent 对象（头像 + Agent Name + Agent ID）。
 *  L1 会话实时取 draft.defaultL1AgentId；真人会话取工作区真人（全局模板无真人时兜底 human 形态），
 *  任何行都不再退化成「真人」/「L1 总负责人」代号文字顶替 Agent 信息。 */
export function displayAgentForSession(s: any, draft: any, agents: any[]) {
  const resolved = resolveSessionAgent(s, draft, agents);
  if (resolved) return resolved;
  if (s?.kind === 'l1_owner' || s?.key === 'l1') {
    const l1 = l1OwnerOf(draft, agents);
    const id = String(draft?.defaultL1AgentId || 'l1');
    return { id, name: id, displayName: l1.name || id, kind: 'agent', avatarSeed: id, avatarColor: '#475569' };
  }
  if (s?.kind === 'human') {
    const dn = String(s?.agentName || '').trim() || 'Boss';
    return { id: 'human', name: 'human', displayName: dn, kind: 'human', avatarSeed: 'g4t7w2h6', avatarColor: '#475569' };
  }
  const fallbackId = String(s?.agentId || s?.key || '');
  return { id: fallbackId, name: fallbackId, displayName: String(s?.agentName || fallbackId), kind: 'agent', avatarSeed: fallbackId || 'agent', avatarColor: '#475569' };
}

export function sessionOrderOf(draft: any, agents: any[]) {
  const rank = (x: any) => x.kind === 'l1_owner' ? 0 : x.kind === 'human' ? 1 : 2;
  return (a: any, b: any) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    if (a.kind === 'agent' && b.kind === 'agent') {
      const aa = displayAgentForSession(a, draft, agents), ba = displayAgentForSession(b, draft, agents);
      const an = String(aa?.displayName || aa?.name || ''), bn = String(ba?.displayName || ba?.name || '');
      if (an !== bn) return an.localeCompare(bn);
    }
    return String(a.key).localeCompare(String(b.key));
  };
}

/** 统一会话行 Agent 展示：头像 + Agent Name + Agent ID（可选 L1 徽标放一旁，永不顶替 Agent 信息）。 */
export function SessionAgentInline({ agent, size = 16, badge }: { agent: any; size?: number; badge?: any }) {
  const dn = agent ? (agent.displayName || agent.name || '') : '';
  const slug = agent?.name || '';
  return (
    <div className="pl-session-agent" title={slug ? `${dn} (${slug})` : dn}>
      <Avatar agent={agent} size={size} />
      <span className="nm">{dn}</span>
      {slug ? <span className="pl-mono slug">{slug}</span> : null}
      {badge || null}
    </div>);
}

/** 会话改名输入框（B3）：左对齐、透明底、仅 hover/focus 显示边框、与只读态同高同字号零跳变。 */
export function SessionName({ name, editable, onCommit }: { name: string; editable?: boolean; onCommit: (next: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(name);
  useEffect(() => { setVal(name); }, [name]);
  if (!editable) return <span className="pl-session-name fixed">{name}</span>;
  if (!editing) {
    return (
      <button type="button" className="pl-session-name" title={name} onClick={() => { setVal(name); setEditing(true); }}>
        {name}
      </button>);
  }
  return (
    <input className="pl-session-name-input" value={val} autoFocus aria-label={name}
      onChange={e => setVal(e.target.value)}
      onKeyDown={e => {
        if (e.key === 'Enter') { e.preventDefault(); onCommit(val.trim() || name); setEditing(false); }
        if (e.key === 'Escape') { e.stopPropagation(); setVal(name); setEditing(false); }
      }}
      onBlur={() => { onCommit(val.trim() || name); setEditing(false); }} />);
}

/** 会话默认模型单选可搜索下拉（B2）：数据源沿用 catalogModelOptions；空串表示沿用 Agent。 */
export function SessionModelPicker({ value, options, disabled, onChange, ariaLabel }: {
  value: string; options: Array<{ value: string; label: string; group?: string; sub?: string; keywords?: string }>;
  disabled?: boolean; onChange: (model: string) => void; ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  /* 真机缺陷修复：菜单向下放不下时自动向上弹出。以「输入框底边到最近滚动裁切祖先可视底边」的
     可用高度判断，向上也放不下时取较宽裕的一侧并压缩菜单高度。 */
  const [dropUp, setDropUp] = useState(false);
  const [maxMenuH, setMaxMenuH] = useState(220);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const currentVal = String(value || '').trim();

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) { setOpen(false); setQuery(''); } };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);
  const MENU_H = 220, MENU_GAP = 8;
  const place = () => {
    const box = boxRef.current; if (!box) return;
    const r = box.getBoundingClientRect(), vh = window.innerHeight;
    /* 最近会裁切的祖先：overflow 非 visible 的弹窗主体/面板；取其可视底边与顶边作为边界。 */
    let clipTop = 0, clipBottom = vh, el: HTMLElement | null = box.parentElement;
    while (el) {
      const o = getComputedStyle(el), cy = o.overflowY;
      if (cy === 'auto' || cy === 'scroll' || cy === 'hidden') {
        const cr = el.getBoundingClientRect();
        clipTop = Math.max(clipTop, cr.top); clipBottom = Math.min(clipBottom, cr.bottom); break;
      }
      el = el.parentElement;
    }
    const below = clipBottom - r.bottom - MENU_GAP, above = r.top - clipTop - MENU_GAP;
    const up = below < MENU_H && above > below;
    setDropUp(up);
    setMaxMenuH(Math.max(96, Math.min(MENU_H, up ? above : below)));
  };

  const inheritText = tr('workflows.sessionModelInherit');
  const q = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    const list = Array.isArray(options) ? options : [];
    const matched = q ? list.filter(o => String(o.keywords || `${o.label} ${o.sub || ''} ${o.value}`).toLowerCase().includes(q)) : list;
    const inheritOpt = { value: '', label: inheritText, sub: '', group: '' };
    const showInherit = !q || inheritText.toLowerCase().includes(q) || 'default'.includes(q) || 'inherit'.includes(q);
    return (showInherit ? [inheritOpt, ...matched] : matched).slice(0, 80);
  }, [q, options, inheritText]);

  if (disabled) return <span className="pl-muted">—</span>;

  const commit = (raw: string) => {
    const next = formatModelOption(String(raw || '').trim());
    onChange(next);
    setOpen(false);
    setQuery('');
    setActive(0);
  };
  const openMenu = () => { place(); setOpen(true); setQuery(''); setActive(0); };

  const invalid = Boolean(currentVal) && !isProviderModel(currentVal);
  const displayValue = open ? query : (currentVal ? formatModelOption(currentVal) : '');
  const current = filtered[Math.min(active, Math.max(0, filtered.length - 1))];
  let prevGroup: string | null = null;

  return (
    <div className="pl-session-model-picker" ref={boxRef}>
      <div className="pl-session-model-wrap">
        <input className={'pl-combo-input pl-session-model-input' + (invalid ? ' invalid' : '')}
          value={displayValue}
          placeholder={currentVal ? formatModelOption(currentVal) : inheritText}
          aria-label={ariaLabel || tr('workflows.sessionColModel')}
          onFocus={openMenu}
          onChange={e => { setQuery(e.target.value); if (!open) place(); setOpen(true); setActive(0); }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) place(); setOpen(true); setActive(a => Math.min(a + 1, Math.max(0, filtered.length - 1))); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); if (!open) place(); setOpen(true); setActive(a => Math.max(a - 1, 0)); }
            else if (e.key === 'Enter') { e.preventDefault(); if (open && current) commit(current.value); else if (q) commit(query); }
            else if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); setQuery(''); }
          }}
          onClick={() => { if (!open) openMenu(); }} />
        {currentVal ? (
          <button type="button" className="pl-session-model-clear" aria-label={tr('workflows.sessionModelClear')} title={tr('workflows.sessionModelClear')}
            onClick={() => commit('')}>×</button>
        ) : null}
      </div>
      {invalid ? <div className="pl-fk-error">{tr('workflows.sessionModelInvalid')}</div> : null}
      {open ? (
        <div className={'pl-combo-menu' + (dropUp ? ' up' : '')} role="listbox" style={{ maxHeight: maxMenuH }}>
          {filtered.length ? filtered.map((o, i) => {
            const g = o.group || null;
            const head = g && g !== prevGroup ? <div className="pl-combo-group" role="presentation">{g}</div> : null;
            prevGroup = g;
            const selected = o.value === currentVal;
            return (
              <React.Fragment key={`${o.value || '__inherit'}-${i}`}>
                {head}
                <button type="button" role="option" aria-selected={selected} className={'pl-combo-option' + (i === active ? ' on' : '')}
                  onMouseEnter={() => setActive(i)} onClick={() => commit(o.value)}>
                  <span className="t">{o.label}</span>
                  {o.sub ? <span className="s pl-mono">{o.sub}</span> : null}
                </button>
              </React.Fragment>);
          }) : q ? (
            <button type="button" className="pl-combo-option" onClick={() => commit(query)}>{tr('agents.addToken', { v: query.trim() })}</button>
          ) : (
            <div className="pl-combo-empty">{tr('empty.noMatchItems')}</div>
          )}
        </div>
      ) : null}
    </div>);
}

/** 「管理会话」弹框（B2/B3/B4）：改会话名 + 删除会话（被引用/L1 保护）+ 配置单选默认模型。 */
export function SessionManageModal({ draft, agents, catalog, renameSession, removeSession, setSessionModel, onClose }: {
  draft: any; agents: any[]; catalog: any;
  renameSession: (key: string, name: string) => void;
  removeSession: (key: string) => void;
  setSessionModel: (key: string, model: string) => void;
  onClose: () => void;
}) {
  const list = agents || [];
  const sessions = draft?.sessions || [];
  const order = useMemo(() => sessionOrderOf(draft, list), [draft, list]);
  const modelOptions = useMemo(() => catalogModelOptions(catalog), [catalog]);
  const usageOf = (key: string) => (draft?.nodes || []).filter((n: any) => n.sessionKey === key).length;

  return (
    <Modal onClose={onClose} label={tr('workflows.manageSessionsTitle')} scope={true} wide={true}>
      <div className="pl-modal-col pl-session-modal">
        <h2>{tr('workflows.manageSessionsTitle')}</h2>
        <div className="pl-modal-body pl-session-modal-body">
          <p className="pl-ws-desc" style={{ marginTop: 0 }}>{tr('workflows.manageSessionsDesc')}</p>
          <div className="pl-session-modal-list" role="list" aria-label={tr('workflows.manageSessionsTitle')}>
            <div className="pl-session-modal-head" role="presentation">
              <span>{tr('workflows.sessionColSession')}</span>
              <span>{tr('workflows.sessionColAgent')}</span>
              <span>{tr('workflows.sessionColModel')}</span>
              <span>{tr('workflows.sessionColActions')}</span>
            </div>
            {[...sessions].sort(order).map((s: any) => {
              const used = usageOf(s.key);
              const fixed = s.kind === 'l1_owner' || s.key === 'l1';
              const isHuman = s.kind === 'human';
              const agent = displayAgentForSession(s, draft, list);
              return (
                <div key={s.key} className="pl-session-modal-row" role="listitem" data-session-manage={s.key}>
                  <div className="pl-session-modal-name">
                    <SessionName name={sessionLabelOf(s)} editable={true} onCommit={(v: string) => renameSession(s.key, v)} />
                  </div>
                  <div className="pl-session-modal-agent">
                    <SessionAgentInline agent={agent} size={18} badge={fixed ? <span className="pl-badge L1">L1</span> : null} />
                  </div>
                  <div className="pl-session-modal-model">
                    <SessionModelPicker value={s.model || ''} options={modelOptions} disabled={isHuman}
                      ariaLabel={`${sessionLabelOf(s)} ${tr('workflows.sessionColModel')}`}
                      onChange={(m: string) => setSessionModel(s.key, m)} />
                  </div>
                  <div className="pl-session-modal-actions">
                    <span className="pl-session-used">{tr('workflows.sessionUsedBy', { n: used })}</span>
                    <button type="button" className="pl-mini danger" disabled={fixed || used > 0}
                      title={fixed ? tr('workflows.sessionL1Fixed') : (used > 0 ? tr('workflows.sessionDeleteBlocked', { n: used }) : tr('common.delete'))}
                      onClick={() => removeSession(s.key)} aria-label={tr('common.delete')}>{tr('common.delete')}</button>
                  </div>
                </div>);
            })}
          </div>
        </div>
        <div className="pl-modal-actions">
          <button type="button" className="pl-button primary" onClick={onClose}>{tr('common.close')}</button>
        </div>
      </div>
    </Modal>);
}
