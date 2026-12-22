/* T022 M6（需求 2.4 / AC-8）：聊天区右上角「待决策」入口——挂 `conversation.session.header.actions`（DSH 会话头部动作排）。
   - 当前会话是 PiLine 会话且有待决策时显示：按钮＋数量角标（>99 显示 99+）；新决策卡出现时按钮脉冲一下（C-25）。
   - 非 PiLine 会话或待决策为零时整个按钮隐藏（C-24）。
   - 点击弹出最新一张决策卡：全屏弹框经 `shell.overlay`（宿主提供的 frame-wide 浮层位）盖住整个 DSH，
     提交后消失，再点出下一张（从新到旧，C-26）；弹框与插件页共用同一份 DecisionPanel（fullscreen 受控挂载，C-27）。 */
import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../../i18n';
import { cacheFor, load, useStoreSync } from '../../store/piline-store';
import { isPilineSession } from '../../bridge/autoOpen';
import { decisionCards, DecisionPanel } from './DecisionPanel';
import type { DecisionCard } from './DecisionPanel';
import type { UiRow } from '../../lib/types';

/* 全屏决策卡的模块级状态：头部按钮（有 sessionId 上下文）写入，shell.overlay 挂载位读取渲染。 */
type FullscreenState = { target: any; state: UiRow; sessionId: string } | null;
const fullscreenStore = { value: null as FullscreenState, listeners: new Set<() => void>() };
export const openFullscreenDecision = (target: any, state: UiRow, sessionId: string) => {
  fullscreenStore.value = { target, state, sessionId };
  for (const fn of Array.from(fullscreenStore.listeners)) { try { fn(); } catch { /* ignore */ } }
};
const closeFullscreenDecision = () => {
  fullscreenStore.value = null;
  for (const fn of Array.from(fullscreenStore.listeners)) { try { fn(); } catch { /* ignore */ } }
};
const useFullscreenDecision = (): FullscreenState => {
  useStoreSync(fullscreenStore);
  return fullscreenStore.value;
};

/** shell.overlay 挂载位：渲染全屏决策弹框（盖住整个 DSH；提交或收起后消失）。 */
export function FullscreenDecisionMount() {
  const fs = useFullscreenDecision();
  if (!fs) return null;
  return <DecisionPanel fullscreen directTarget={fs.target} onClose={closeFullscreenDecision} state={fs.state} sessionId={fs.sessionId} />;
}

const byNewest = (a: DecisionCard, b: DecisionCard) => Number(b.at || 0) - Number(a.at || 0);

export function ChatInboxButton(props: UiRow) {
  const sessionId = String(props?.sessionId || '');
  const store = { listeners: new Set<() => void>() };
  const tick = useStoreSync(store);
  const [, force] = useState(0);
  const [state, setState] = useState<UiRow | null>(() => (sessionId ? cacheFor('workspace', sessionId).state : null));
  const [pulse, setPulse] = useState(false);
  const prevTotal = useRef<number | null>(null), pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refresh = () => { setState(sessionId ? cacheFor('workspace', sessionId).state : null); force(x => x + 1); };
  useEffect(() => { refresh(); if (sessionId) void load('workspace', sessionId, { silent: true }); }, [sessionId]);
  useEffect(() => { const t = setInterval(() => { if (sessionId) void load('workspace', sessionId, { silent: true }); }, 4000); return () => clearInterval(t); }, [sessionId]);
  /* 宿主状态写入（SSE/BroadcastChannel 已由全局刷新链路处理）之外，本按钮再挂一个本地通知点：refresh() 触发重渲染。 */
  useEffect(() => { const fn = () => refresh(); store.listeners.add(fn); return () => { store.listeners.delete(fn); }; }, [sessionId]);
  useEffect(() => { if (sessionId) void load('workspace', sessionId, { silent: true }); }, [tick, sessionId]);
  const piline = isPilineSession(state as any, sessionId);
  const cards = piline && state ? decisionCards(state).slice().sort(byNewest) : [];
  const total = cards.length;
  useEffect(() => {
    if (prevTotal.current != null && total > prevTotal.current) {
      setPulse(true);
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
      pulseTimer.current = setTimeout(() => setPulse(false), 1600);
    }
    prevTotal.current = total;
  }, [total, sessionId]);
  useEffect(() => () => { if (pulseTimer.current) clearTimeout(pulseTimer.current); }, []);
  if (!piline || !total || !state) return null;
  const label = total > 99 ? '99+' : String(total);
  return (<button type="button" className={'pl-inbox-chatbtn' + (pulse ? ' pulse' : '')} data-testid="chat-inbox-button"
    title={tr('inbox.title')} aria-label={tr('inbox.chatBtnAria', { n: total })}
    onClick={() => openFullscreenDecision(cards[0], state, sessionId)}>
    {tr('inbox.title')}<span className="pl-inbox-badge" data-testid="chat-inbox-badge">{label}</span>
  </button>);
}
