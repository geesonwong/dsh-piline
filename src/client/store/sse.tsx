import { refreshLoadedScopes } from './piline-store';

/* 三层兜底：EventSource 自带连接层重连；Host 每 15s 一帧心跳；下方应用层看门狗处理
   「连接 open 但再也不来帧」的半开状态（按最后一帧时间判死并主动重建）。 */
const SSE_STALE_MS = 45000, SSE_WATCHDOG_TICK_MS = 5000, SSE_REBUILD_MIN_GAP_MS = 15000;

export const sseState = {
  opens: 0, errors: 0, lastRev: null as number | null, phase: 'idle', lastEventAt: null as number | null,
  reconnects: 0, lastRebuildAt: 0,
};
let stream: EventSource | null = null;
let watchdogTimer: ReturnType<typeof setInterval> | null = null;
let visibilityBound = false;
let rebuildNeedsRefetch = false;

export const getSseState = () => sseState;
export const adoptRevision = (rev: any): void => { if (typeof rev === 'number' && (sseState.lastRev === null || rev > sseState.lastRev)) sseState.lastRev = rev; };

export function ensureSse(): void {
  if (stream || typeof EventSource === 'undefined') return;
  try {
    stream = new EventSource('/api/piline/events/v2');
    stream.onopen = () => {
      sseState.opens += 1; sseState.phase = 'open'; sseState.lastEventAt = Date.now();
      // 看门狗重建后的首次连通：补拉断线窗口里可能漏掉的写入。
      if (rebuildNeedsRefetch) { rebuildNeedsRefetch = false; refreshLoadedScopes(); }
    };
    stream.onerror = () => { sseState.errors += 1; sseState.phase = 'reconnecting'; };
    stream.onmessage = (e: MessageEvent) => {
      sseState.lastEventAt = Date.now();
      try {
        const frame = JSON.parse(e.data);
        // 心跳只续命；未应用过的新 revision 说明别处有写入，拉一次。
        if (!frame || frame.t === 'heartbeat' || typeof frame.rev !== 'number') return;
        if (sseState.lastRev !== null && frame.rev <= sseState.lastRev) return;
        sseState.lastRev = frame.rev;
        refreshLoadedScopes();
      } catch {}
    };
  } catch { stream = null; }
}

function watchdogStream(): void {
  const last = sseState.lastEventAt, now = Date.now();
  if (typeof last !== 'number' || now - last <= SSE_STALE_MS || now - sseState.lastRebuildAt < SSE_REBUILD_MIN_GAP_MS) return;
  sseState.lastRebuildAt = now; sseState.reconnects += 1;
  sseState.phase = 'reconnecting'; sseState.lastEventAt = now;
  rebuildNeedsRefetch = true;
  try { stream?.close(); } catch {}
  stream = null;
  ensureSse();
}

const onVisibilityChange = () => { if (document.visibilityState === 'visible') refreshLoadedScopes(); };

export function stopSse(): void {
  if (watchdogTimer !== null) { clearInterval(watchdogTimer); watchdogTimer = null; }
  if (visibilityBound) { document.removeEventListener('visibilitychange', onVisibilityChange); visibilityBound = false; }
  try { stream?.close(); } catch {}
  stream = null;
  sseState.phase = 'closed';
}

/** 启动 SSE 推送（整页一条连接），返回停止函数；sseState 同时作为验证工具的活探针。 */
export function startSse(): () => void {
  ensureSse();
  try { (window as any).__pilineSse = sseState; } catch {}
  watchdogTimer ||= setInterval(watchdogStream, SSE_WATCHDOG_TICK_MS);
  if (!visibilityBound) { document.addEventListener('visibilitychange', onVisibilityChange); visibilityBound = true; }
  return () => stopSse();
}
