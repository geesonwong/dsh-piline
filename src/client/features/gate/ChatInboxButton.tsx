/* T022 M6（需求 2.4 / AC-8）：聊天区右上角「待决策」入口——挂 `conversation.session.header.actions`（DSH 会话头部动作排）。
   - 当前会话是 PiLine 会话且有待决策时显示：按钮＋数量角标（>99 显示 99+）；新决策卡出现时按钮脉冲一下（C-25）。
   - 非 PiLine 会话或待决策为零时整个按钮隐藏（C-24）。
   - 点击弹出最新一张决策卡：全屏弹框经 `shell.overlay`（宿主 frame-wide 浮层位）盖住整个 DSH，
     提交后消失，再点出下一张（从新到旧，C-26）；弹框与插件页共用同一份 DecisionPanel（fullscreen 受控挂载，C-27）。
   S4 退回第 2 轮修正：状态源改走共享 `usePiline('workspace', sessionId)`——订阅真实 store 通知，
   首次挂载即加载、新写入自动刷新（修「首次不出现 / 出现后不刷新 / 点击弹旧卡」，退回清单 §五-1）。 */
import React, { useEffect, useRef, useState } from 'react';
import { tr, useLang, langAttr } from '../../i18n';
import { usePiline } from '../../store/piline-store';
import { usePluginTheme } from '../../store/theme';
import { isPilineSession, type AutoOpenState } from '../../bridge/autoOpen';
import { PathIcon } from '../../components/Icons';
import { decisionCardToTarget, decisionCards, DecisionPanel, type DecisionTarget } from './DecisionPanel';
import type { DecisionCard } from './DecisionPanel';
import type { UiRow } from '../../lib/types';

/* 全屏决策卡的模块级状态：头部按钮写入「目标标识 + 会话号」，shell.overlay 挂载位读取渲染。
   S4 第 3 轮退回（C-26.1/C-27.2）：不快照 state——挂载位自己用 usePiline 订阅实时 state，
   否则点击时冻结的快照会把「已作答/已失效」的旧 asks 带进弹框（显示「已经处理或不存在」）。 */
type FullscreenState = { target: DecisionTarget; sessionId: string } | null;
const fullscreenStore = { value: null as FullscreenState, listeners: new Set<() => void>() };
const emitFullscreen = () => { for (const fn of Array.from(fullscreenStore.listeners)) { try { fn(); } catch { /* ignore */ } } };
export const openFullscreenDecision = (target: DecisionTarget, sessionId: string) => {
  fullscreenStore.value = { target, sessionId };
  emitFullscreen();
};
const closeFullscreenDecision = () => { fullscreenStore.value = null; emitFullscreen(); };
const useFullscreenDecision = (): FullscreenState => {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((x: number) => x + 1); fullscreenStore.listeners.add(fn);
    return () => { fullscreenStore.listeners.delete(fn); };
  }, []);
  return fullscreenStore.value;
};

/** shell.overlay 挂载位：渲染全屏决策弹框（盖住整个 DSH；提交或收起后消失）。 */
export function FullscreenDecisionMount() {
  const fs = useFullscreenDecision();
  const { state } = usePiline('workspace', fs?.sessionId || undefined);
  const theme = usePluginTheme(), lang = useLang();
  if (!fs) return null;
  /* C-37：经 pl-overlay-host 载体补 PiLine 主题/语言作用域（data-pl-theme + lang），全屏弹框与面板内同令牌同字体。 */
  return (<div className="pl-overlay-host" data-pl-theme={theme.resolved} lang={langAttr()}>
    <DecisionPanel fullscreen directTarget={fs.target} onClose={closeFullscreenDecision} state={state} sessionId={fs.sessionId} />
  </div>);
}

const byNewest = (a: DecisionCard, b: DecisionCard) => Number(b.at || 0) - Number(a.at || 0);

export function ChatInboxButton({ sessionId, ctx }: UiRow) {
  const sid = String(sessionId || '');
  /* 共享 store 订阅：初次挂载即 load，任何写入（load 完成通知 / SSE / BroadcastChannel）都会触发重渲染。 */
  const { state } = usePiline('workspace', sid || undefined);
  const [pulse, setPulse] = useState(false);
  const prevTotal = useRef<number | null>(null), pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const piline = isPilineSession(state as AutoOpenState, sid);
  const cards = piline && state ? decisionCards(state).slice().sort(byNewest) : [];
  const total = cards.length;
  useEffect(() => {
    if (prevTotal.current != null && total > prevTotal.current) {
      setPulse(true);
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
      pulseTimer.current = setTimeout(() => setPulse(false), 1600);
    }
    prevTotal.current = total;
  }, [total]);
  useEffect(() => () => { if (pulseTimer.current) clearTimeout(pulseTimer.current); }, []);
  if (!sid || !piline || !total || !state) return null;
  const label = total > 99 ? '99+' : String(total);
  /* C-24A：纯图标按钮（收件箱/待决策图标）＋右上角数字角标；title/aria-label 含「待决策」与数量。 */
  return (<button type="button" className={'pl-inbox-chatbtn' + (pulse ? ' pulse' : '')} data-testid="chat-inbox-button"
    title={tr('inbox.chatBtnAria', { n: total })} aria-label={tr('inbox.chatBtnAria', { n: total })}
    onClick={() => openFullscreenDecision(decisionCardToTarget(cards[0]), sid)}>
    <PathIcon name="inbox" size={16} /><span className="pl-inbox-badge" data-testid="chat-inbox-badge">{label}</span>
  </button>);
}
