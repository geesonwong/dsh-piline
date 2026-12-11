import React, { useState } from 'react';
import { tr } from '../../i18n';
import { isShared, srcTagOf } from '../../lib/format';
import { Avatar } from '../../components/Avatar';
import { Modal } from '../../components/Modal';

export function AgentPicker({ title, scope, agents, mode, currentL1, currentKey, onPick, onClose }: any) {const [q, setQ] = useState(''), needle = q.trim().toLowerCase();
  const pool = (agents || []).filter((a: any) => !isShared(a.id) && (mode === 'human' ? a.kind === 'human' : a.kind !== 'human'));
  const list = !needle ? pool : pool.filter((a: any) => [a.displayName, a.name, a.role].join(' ').toLowerCase().includes(needle));
  const row = (key: string, agent: any, label: string, desc: string, tag: string | null, on: boolean, pick: () => void) => (<button key={key} type="button" role="option" aria-selected={on} className={'pl-wf-agentsel-row' + (on ? ' on' : '')} onClick={pick}>
      {agent ? <Avatar agent={agent} size={32} /> : <span className="pl-avatar pl-avatar-fallback">L1</span>}
      <span className="who"><span className="n">{label}</span>{desc ? <span className="r">{desc}</span> : null}</span>
      {tag ? <span className="tag">{tag}</span> : null}
    </button>);
  const emptyText = needle ? tr('empty.noMatchAgents') : tr(mode === 'human' ? 'workflows.editor.noHumans' : 'empty.agentsGlobal');
  return (<Modal onClose={onClose} label={title} scope={true}>
      <div className="pl-wf-agentsel">
        <h2>{title}</h2>
        <input className="pl-wf-agentsel-search" value={q} placeholder={tr('workflows.palette.searchPlaceholder')} aria-label={tr('workflows.palette.searchPlaceholder')} onChange={e => setQ(e.target.value)} />
        <div className="pl-wf-agentsel-list" role="listbox" aria-label={title}>
          {mode === 'agent' ? row('__l1', null, tr('workflows.editor.currentL1'), currentL1 || '', null, currentKey === '__l1', () => onPick({ l1: true })) : null}
          {list.map((a: any) => row(a.id, a, a.displayName || a.name || '?', String(a.role || '').trim() || tr('workflows.inspector.noRole'), srcTagOf(a, scope), currentKey === a.id, () => onPick({ agent: a })))}
          {list.length ? null : <div className="empty"><strong>{emptyText}</strong>{mode === 'human' ? null : <span>{tr('empty.agentsGlobalHint')}</span>}</div>}
        </div>
      </div>
    </Modal>); }
