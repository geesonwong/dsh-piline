/* 面板级共享上下文：作用域、会话、动作、toast、宿主 ctx 与当前状态，子页按需读取，同时保留 props 兜底供单测直接挂载。 */
import React, { createContext, useCallback, useContext, useState } from 'react';
import { postAction } from './api';
import { errText } from '../i18n';
import type { PanelAct, SetToast, UiAgent, UiRow, UiState } from '../lib/types';

export type PanelContextValue = {
  scope: 'workspace' | 'global'; sessionId?: string; act: PanelAct; busy: boolean; setToast?: SetToast; ctx?: UiRow;
  state?: UiState; agents?: Map<string, UiAgent> | UiAgent[]; };
let PanelContext: { Provider: any; Consumer: any } | null = null;
const panelCtx = () => (PanelContext ||= createContext<PanelContextValue | null>(null));

/** 读取当前 PanelShell 提供的上下文；组件也可在无 Provider 时依赖 props 正常工作。 */
export const usePanel = (): PanelContextValue | null => useContext(panelCtx());

export function PanelProvider({ value, children }: { value: PanelContextValue; children?: React.ReactNode }) {
  const Ctx = panelCtx(); return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** 统一的异步请求状态：busy/error 与错误文案，run 自动收口 loading 并可选处理异常。 */
export function useAsyncAction(initialBusy = false) {
  const [busy, setBusy] = useState(initialBusy), [error, setError] = useState<string | null>(null);
  const run = useCallback(async <T,>(fn: () => Promise<T>, onError?: (e: unknown) => void): Promise<T | null> => {
    setBusy(true); setError(null);
    try { return await fn(); }
    catch (e) { onError?.(e); setError(errText(e)); return null; }
    finally { setBusy(false); }
  }, []);
  const send = useCallback(async (scope: string, type: string, payload?: any, sessionId?: string, onFail?: (r: Extract<Awaited<ReturnType<typeof postAction>>, { ok: false }>) => void) => {
    return run(async () => {
      const r = await postAction(scope, type, payload, sessionId); if (!r.ok) onFail?.(r);
      return r; });
  }, [run]); return { busy, error, setError, setBusy, run, send };
}
