// B2（ST-11）：客户端错误环形缓冲，经既有 action 通道顺带上报（body.clientErrors），不新增路由。
type ClientErrorEntry = { message: string; at: number; ctx?: string };
const buffer: ClientErrorEntry[] = [];
let flushing = false;

export function reportClientError(err: unknown, ctx?: string): void {
  const e = err as { message?: unknown } | null | undefined;
  const message = String(e?.message ?? err ?? '').slice(0, 500);
  if (!message) return;
  buffer.push(ctx ? { message, at: Date.now(), ctx } : { message, at: Date.now() });
  if (buffer.length > 50) buffer.splice(0, buffer.length - 50);
  void flushClientErrors();
}

export async function flushClientErrors(): Promise<void> {
  if (flushing || !buffer.length || typeof fetch === 'undefined') return;
  flushing = true;
  const batch = buffer.splice(0, buffer.length);
  try {
    await fetch('/api/piline/action', { credentials: 'same-origin', method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' }, body: JSON.stringify({ type: 'piline.diagnostics', payload: {}, clientErrors: batch }) });
  } catch { /* ignore: 上报失败不再级联上报（B2 防噪声） */ }
  finally { flushing = false; }
}

export const clientErrorsSnapshot = (): ClientErrorEntry[] => [...buffer];
export const resetClientErrorsForTest = (): void => { buffer.length = 0; flushing = false; };
