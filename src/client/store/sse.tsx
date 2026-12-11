import { refreshLoadedScopes } from './piline-store';

const SSE_STALE_MS = 45000, SSE_WATCHDOG_TICK_MS = 5000, SSE_REBUILD_MIN_GAP_MS = 15000;
export const sseState = { opens: 0, errors: 0, lastRev: null as number | null, phase: 'idle', lastEventAt: null as number | null, reconnects: 0, lastRebuildAt: 0 };
let stream: EventSource | null = null, watchdogTimer: ReturnType<typeof setInterval> | null = null, visibilityBound = false, rebuildNeedsRefetch = false;

export const getSseState = () => sseState;
export const adoptRevision = (rev: any): void => { if (typeof rev === 'number' && (sseState.lastRev === null || rev > sseState.lastRev)) sseState.lastRev = rev; };

function ensureSse(): void {
  if (stream || typeof EventSource === 'undefined') return;
  try {
    stream = new EventSource('/api/piline/events/v2');
    stream.onopen = () => {
      sseState.opens += 1; sseState.phase = 'open'; sseState.lastEventAt = Date.now();
      if (rebuildNeedsRefetch) { rebuildNeedsRefetch = false; refreshLoadedScopes(); }
    };
    stream.onerror = () => { sseState.errors += 1; sseState.phase = 'reconnecting'; };
    stream.onmessage = (e: MessageEvent) => {
      sseState.lastEventAt = Date.now();
      try {
        const frame = JSON.parse(e.data);
        if (!frame || frame.t === 'heartbeat' || typeof frame.rev !== 'number') return;
        if (sseState.lastRev !== null && frame.rev <= sseState.lastRev) return;
        sseState.lastRev = frame.rev; refreshLoadedScopes();
      } catch {}
    };
  } catch { stream = null; }
}

function watchdogStream(): void {
  const last = sseState.lastEventAt, now = Date.now();
  if (typeof last !== 'number' || now - last <= SSE_STALE_MS || now - sseState.lastRebuildAt < SSE_REBUILD_MIN_GAP_MS) return;
  sseState.lastRebuildAt = now; sseState.reconnects += 1; sseState.phase = 'reconnecting'; sseState.lastEventAt = now; rebuildNeedsRefetch = true;
  try { stream?.close(); } catch {}
  stream = null; ensureSse();
}

const onVisibilityChange = () => { if (document.visibilityState === 'visible') refreshLoadedScopes(); };

function stopSse(): void {
  if (watchdogTimer !== null) { clearInterval(watchdogTimer); watchdogTimer = null; }
  if (visibilityBound) { document.removeEventListener('visibilitychange', onVisibilityChange); visibilityBound = false; }
  try { stream?.close(); } catch {}
  stream = null; sseState.phase = 'closed';
}

export function startSse(): () => void {
  ensureSse();
  try { (window as any).__pilineSse = sseState; } catch {}
  watchdogTimer ||= setInterval(watchdogStream, SSE_WATCHDOG_TICK_MS);
  if (!visibilityBound) { document.addEventListener('visibilitychange', onVisibilityChange); visibilityBound = true; }
  return () => stopSse();
}
