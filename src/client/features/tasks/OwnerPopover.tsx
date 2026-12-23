/* T025 M3：负责人会话浮层——悬停约 1 秒或点负责人按钮出现；Esc / 点外关闭；点条目直达对应聊天窗口。
   定位用 position: fixed（表格 td overflow:hidden 会裁剪普通绝对定位浮层），并夹取到插件面板可视区内（C-12 断言 2）。
   浮层打开期间，任务行的空白点击只关闭浮层、不触发行选中（C-13 断言 3：跑道与小人 0）。 */
import React, { useLayoutEffect, useRef, useState } from 'react';
import { tr } from '../../i18n';
import { Avatar } from '../../components/Avatar';
import { useOutsideClose } from '../../store/piline-store';
import { openAgentSessionWithToast } from '../../bridge/resource';
import { ownerPopoverSessions } from '../../lib/task-logic';
import type { SetToast, UiRow } from '../../lib/types';

export function OwnerPopover({ task, x, y, agents, instances, ctx, setToast, onClose }: {
  task: UiRow;
  x: number;
  y: number;
  agents: Map<string, UiRow>;
  instances?: unknown;
  ctx?: UiRow;
  setToast?: SetToast;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: x, top: y });
  useOutsideClose(ref, onClose, { active: true, event: 'pointerdown', capture: true, escape: true, resize: true });
  /* 挂载后按实际尺寸夹取：不超出最近 .pl-root（插件面板）可视区，也不低于视口底。 */
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const rootRect = (el.closest('.pl-root') as HTMLElement | null)?.getBoundingClientRect();
    const maxRight = rootRect ? rootRect.right - 8 : (window.innerWidth || 1200) - 8;
    const maxBottom = rootRect ? rootRect.bottom - 8 : (window.innerHeight || 800) - 8;
    const left = Math.max(8, Math.min(x - r.width / 2, maxRight - r.width));
    const top = Math.max(8, Math.min(y, maxBottom - r.height));
    setPos(prev => (prev.left === left && prev.top === top ? prev : { left, top }));
  }, [x, y]);
  const entries = ownerPopoverSessions(task, agents, instances);
  return (<div ref={ref} className="pl-owner-pop" data-testid="tasks-owner-popover" role="menu" style={{ left: pos.left, top: pos.top }} onClick={e => e.stopPropagation()}>
    {entries.length ? entries.map((e, i) => (
      <button key={`${e.sessionId}:${i}`} type="button" className="pl-owner-item" role="menuitem" data-testid="tasks-owner-session" data-session-id={e.sessionId}
        onClick={() => { openAgentSessionWithToast(ctx, e.sessionId, setToast, { noSession: tr('tasks.ownerNoSession') }); onClose(); }}>
        <Avatar agent={e.agent as UiRow} size={18} />
        <span className="pl-owner-item-name">{e.label}</span>
        {e.sub ? <span className="pl-owner-item-sub">{e.sub}</span> : null}
      </button>)) : <div className="pl-owner-empty">{tr('tasks.ownerNoSession')}</div>}
  </div>);
}
