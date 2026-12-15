import React, { useState, useEffect } from 'react';
import { avatarBg, taskSegments } from '../lib/task-format';

export function Avatar({ agent, size }: { agent?: any; size?: 'big' | number }) {
  const big = size === 'big', px = typeof size === 'number' ? size : null;
  const name = agent?.displayName || agent?.name || '?', seed = agent?.avatarSeed || agent?.name || name, bg = avatarBg(agent);
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [seed]);
  const cls = 'pl-avatar' + (broken ? ' pl-avatar-fallback' : '') + (big ? ' big' : '');
  const box = px ? { width: px, height: px, minWidth: px, borderRadius: Math.round(px * 0.28) } : undefined;
  if (broken) return <span className={cls} title={name} style={{ background: bg, color: '#0f172a', ...box }}>{name.slice(0, 1).toUpperCase()}</span>;
  const dims = px || (big ? 38 : 18);
  return (
    <span className={cls} title={name} style={{ background: bg, ...box }}>
      <img src={`https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${bg.replace('#', '')}&backgroundType=solid`}
        alt={name} width={dims} height={dims} loading="lazy" onError={() => setBroken(true)} />
    </span>
  );
}

export function TaskProgress({ task }: { task: any }) {
  const st = taskSegments(task);
  const seg = (cls: string, n: number) => (n > 0 ? <i key={cls} className={cls} style={{ width: `${st.total ? (n / st.total) * 100 : 0}%` }} /> : null);
  return (
    <div className="pl-task-progress">
      <div className="pl-task-progress-bar" aria-hidden="true">
        {st.total ? [seg('done', st.done), seg('running', st.running), seg('blocked', st.blocked), seg('todo', st.todo)] : <i className="todo" style={{ width: '100%' }} />}
      </div>
      <span className="pl-task-progress-txt">{`${st.done}/${st.total}`}</span>
    </div>
  );
}
