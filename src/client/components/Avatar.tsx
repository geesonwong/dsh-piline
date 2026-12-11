import React, { useState, useEffect } from 'react';
import { avatarBg, taskSegments } from '../lib/format';

const FALLBACK_COLOR = '#0f172a';
const fallbackLetter = (name: string) => name.slice(0, 1).toUpperCase();

/** Agent / 真人头像：DiceBear adventurer 矢量头像，加载失败退回首字母块。size 支持 'big' 或像素数。 */
export function Avatar({ agent, size }: { agent?: any; size?: 'big' | number }) {
  const big = size === 'big';
  const px = typeof size === 'number' ? size : null;
  const name = agent?.displayName || agent?.name || '?';
  const seed = agent?.avatarSeed || agent?.name || name;
  const bg = avatarBg(agent);
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [seed]);
  const cls = 'pl-avatar' + (broken ? ' pl-avatar-fallback' : '') + (big ? ' big' : '');
  const box = px ? { width: px, height: px, minWidth: px, borderRadius: Math.round(px * 0.28) } : undefined;
  if (broken) return <span className={cls} title={name} style={{ background: bg, color: FALLBACK_COLOR, ...box }}>{fallbackLetter(name)}</span>;
  const dims = px || (big ? 38 : 18);
  return (
    <span className={cls} title={name} style={{ background: bg, ...box }}>
      <img src={`https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${bg.replace('#', '')}&backgroundType=solid`}
        alt={name} width={dims} height={dims} loading="lazy" onError={() => setBroken(true)} />
    </span>
  );
}

/** 负责人单元格：头像 + 名称 + 可选层级徽标。 */
export function OwnerBadge({ agent, tier, avatarSize = 18 }: { agent?: any; tier?: any; avatarSize?: number }) {
  return (
    <span className="pl-flex" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, maxWidth: '100%', overflow: 'hidden' }}>
      <span className="pl-owner-avatar"><Avatar agent={agent} size={avatarSize} /></span>
      <span className="pl-owner-name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', flex: '0 1 auto' }}>{agent?.displayName || agent?.name || '—'}</span>
      {tier ? <span className={'pl-badge ' + String(tier).toLowerCase()} style={{ flex: 'none' }}>{tier}</span> : null}
    </span>
  );
}

/** 6px 四态进度彩条 + 完成计数。 */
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
