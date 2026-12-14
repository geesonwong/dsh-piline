// Dispatch outbox + unified task_events revision writer + multi-workspace ask expiry loop.
import { insertRow, withImmediateTx } from './core/db.js';
import { formatDispatchText } from './domain/dispatch-message.js';
import { canOpenTopLevelL1, followupTopLevelSession, isTopLevelL1, liveAgentOfSession, promptTopLevelSession } from './domain/l1-session.js';
import { recoverCrashedL2, sweepSpawnL2 } from './domain/l2-spawn.js';

const envPos = (k: string, def: number) => (Number(process.env[k]) > 0 ? Number(process.env[k]) : def);
const MAX_ATTEMPTS = envPos('PILINE_DISPATCH_MAX_ATTEMPTS', 5), BASE_BACKOFF_MS = envPos('PILINE_DISPATCH_BACKOFF_MS', 2000), SEND_TIMEOUT_MS = envPos('PILINE_DISPATCH_SEND_TIMEOUT_MS', 8000);
const ALLOWED_ACTOR_KINDS = new Set(['agent', 'human', 'l0', 'engine', 'system']);
const randomId = () => globalThis.crypto?.randomUUID?.() || `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const safeParse = (text: any) => { try { return JSON.parse(text || '{}'); } catch { return {}; } };

export function normalizeActorKind(raw: any): string | null {
  if (raw == null || raw === '') return null;
  const s = String(raw).trim();
  return s === 'ui' ? 'human' : (ALLOWED_ACTOR_KINDS.has(s) ? s : null);
}
export function enqueueDispatch(tx: any, { taskId, nodeId = null, targetSessionId, targetRole, type, payload = {}, actorSession = null, causeId = null, now = Date.now() }: any = {}) {
  if (!taskId || !targetSessionId || !targetRole || !type) throw new Error('dispatch requires taskId/targetSessionId/targetRole/type');
  const cause = causeId != null && String(causeId).trim() !== '' ? String(causeId).trim() : null;
  const info = insertRow(tx, 'dispatches', {
    id: String(randomId()), task_id: String(taskId), node_id: nodeId, target_session_id: String(targetSessionId), target_role: String(targetRole),
    type: String(type), payload_json: JSON.stringify(payload ?? {}), actor_session: actorSession ? String(actorSession) : null, cause_id: cause,
    dedupe_key: `${taskId}:${nodeId || '-'}:${type}:${targetSessionId}${cause ? `:${cause}` : ''}`, state: 'pending', next_at: 0, created_at: now, updated_at: now,
  }, true);
  return info.changes === 1 ? 'enqueued' : 'duplicate';
}
export function recordRevision(tx: any, { taskId, eventType, payload = {}, nodeId = null, runId = null, subject = null, from = null, to = null, note = '', actorAgentId = null, actorAgentInstanceId = null, actorSession = null, actorKind = 'engine', now = Date.now() }: any = {}) {
  const revision = (tx.prepare('SELECT revision FROM tasks WHERE id=?').get(taskId)?.revision || 0) + 1;
  tx.prepare('UPDATE tasks SET revision=?, updated_at=? WHERE id=?').run(revision, now, taskId);
  insertRow(tx, 'task_events', {
    id: randomId(), task_id: String(taskId), seq: revision, node_id: nodeId ?? null, run_id: runId ?? null, subject_kind: String(subject || (nodeId ? 'node' : 'task')),
    type: String(eventType), from_status: from ?? null, to_status: to ?? null, actor_agent_id: actorAgentId ?? null, actor_session_id: actorAgentInstanceId ?? null,
    actor_session: actorSession ? String(actorSession) : null, actor_kind: normalizeActorKind(actorKind), note: String(note ?? ''), payload_json: JSON.stringify(payload ?? {}), created_at: now,
  });
  return revision;
}
export const envelopeOf = (row: any, taskRevision: number) => ({
  protocol: 'piline/1', dispatchId: row.id, type: row.type, taskId: row.task_id, nodeId: row.node_id, revision: taskRevision,
  actor: 'engine', target: { sessionId: row.target_session_id, role: row.target_role }, payload: safeParse(row.payload_json), createdAt: row.created_at,
});
export async function sweepOnce(service: any) {
  const runtime = service.runtime, subagents = runtime?.subagents;
  if (!subagents?.sendMessage && !canOpenTopLevelL1(runtime)) return 0;
  let sent = 0;
  for (const store of service.stores.values()) {
    const db = store.db, due = db.prepare("SELECT * FROM dispatches WHERE state='pending' AND next_at<=? ORDER BY next_at, created_at LIMIT 10").all(Date.now());
    for (const row of due) {
      db.prepare("UPDATE dispatches SET attempts=attempts+1, updated_at=? WHERE id=? AND state='pending'").run(Date.now(), row.id);
      const attempts = row.attempts + 1;
      /* v0.4.0 M4（Q1）：主对话 L0 不再进 agent_sessions，发送方兜底改取工作区主会话 id（store.workspace.sessionIds）。 */
      const mainSessionId = (store.workspace?.sessionIds || [])[0] || null;
      try {
        /* v0.4.0：派工单正文改为人读在上、机读在下（formatDispatchText 纯函数），两条投递通道共用。
           tasks 行（revision/display_id/title）一次查出，不再为取标题多查一轮。 */
        const taskRow = db.prepare('SELECT revision, display_id, title FROM tasks WHERE id=?').get(row.task_id);
        const env = envelopeOf(row, taskRow?.revision ?? 0);
        const text = formatDispatchText(env, taskRow);
        /* v0.4.0：顶层 L1 会话走宿主会话消息（不在线时由宿主先唤醒）；其余目标走子代理通道。
           发送方取该目标所在树：L1 为顶层会话时用 L1 自己的 Agent，L1 仍是子代理时沿用主会话。 */
        if (row.target_role === 'L1' && isTopLevelL1(db, row.target_session_id) && canOpenTopLevelL1(runtime)) {
          /* v0.4.0 消息机制（Geeson D1-A 全量铺开）：所有类型发给顶层 L1 都先走「带来源标记的 Agent 消息」
             （宿主渲染成触发箱）；该会话没有在线 Agent 时回落到会话消息接口——任何类型都不许因此进死信。 */
          const delivered = (await followupTopLevelSession(runtime, row.target_session_id, text)) === 'followup';
          if (!delivered && !(await promptTopLevelSession(runtime, row.target_session_id, text, AbortSignal.timeout(SEND_TIMEOUT_MS)))) throw new Error('宿主未提供会话消息接口，无法投递给顶层 L1');
        } else {
          const l1 = db.prepare("SELECT s.session_id FROM agent_sessions s JOIN tasks t ON t.l1_session_id=s.id WHERE t.id=?").get(row.task_id)?.session_id || null;
          let sender = l1 && String(l1) !== String(row.target_session_id) ? await liveAgentOfSession(runtime, l1) : undefined;
          if (!sender) sender = mainSessionId ? runtime.agents?.get?.(mainSessionId) : undefined;
          if (!sender) throw new Error(`no live sender for tree of session ${row.target_session_id} (L1 ${l1 || '?'} / L0 ${mainSessionId || '?'})`);
          if (!subagents?.sendMessage) throw new Error('subagent sendMessage unavailable');
          await subagents.sendMessage(sender, row.target_session_id, [{ type: 'text', text }], { signal: AbortSignal.timeout(SEND_TIMEOUT_MS) });
        }
        const now = Date.now();
        db.prepare("UPDATE dispatches SET state='sent', sent_at=?, last_error='', updated_at=? WHERE id=?").run(now, now, row.id);
        sent++;
      } catch (error: any) {
        const msg = String(error?.message || error).slice(0, 400), now = Date.now();
        if (attempts >= MAX_ATTEMPTS) {
          db.prepare("UPDATE dispatches SET state='dead', last_error=?, updated_at=? WHERE id=?").run(msg, now, row.id);
          /* v0.4.0 M3（D17-A）：派给 L1 的活投递失败进死信 → 记 owner.unavailable 关注标记事件（每任务只记一次）。 */
          if (row.target_role === 'L1') try {
            withImmediateTx(db, tx => {
              if (tx.prepare("SELECT 1 FROM task_events WHERE task_id=? AND type='owner.unavailable' LIMIT 1").get(row.task_id)) return;
              recordRevision(tx, { taskId: row.task_id, nodeId: row.node_id || null, eventType: 'owner.unavailable', note: `派活投递失败：${msg}`, payload: { reason: 'dispatch-dead', dispatchId: row.id }, actorKind: 'engine' });
            });
          } catch {}
        } else db.prepare("UPDATE dispatches SET state='pending', next_at=?, last_error=?, updated_at=? WHERE id=?").run(now + BASE_BACKOFF_MS * attempts, msg, now, row.id);
      }
    }
    if (due.length) service.noteChange();
  }
  return sent;
}
export async function sweepExpiredAsks(service: any) {
  let expired = 0;
  for (const store of service.stores.values()) {
    for (const { id } of store.db.prepare("SELECT id FROM human_asks WHERE status='pending' AND timeout_at IS NOT NULL AND timeout_at < ? ORDER BY timeout_at LIMIT 20").all(Date.now())) {
      try { if (service.expireAsk(id, store.db)?.expired) expired++; } catch (e: any) { console.warn(`[piline] ask expiry sweep failed for ${id}: ${String(e?.message || e)}`); }
    }
  }
  return expired;
}
export function createDispatcher(service: any) {
  let timer: any = null, sweeping = false;
  const tick = async () => {
    if (sweeping) return;
    sweeping = true;
    try { await sweepExpiredAsks(service); } catch {}
    try { await sweepOnce(service); } catch {}
    /* v0.4.0 消息机制：执行者没有在线会话的环节由引擎代为派生 L2，不再叫醒 L1。 */
    try { if (recoverCrashedL2(service)) service.noteChange(); } catch {}
    try { if (await sweepSpawnL2(service)) service.noteChange(); } catch {}
    finally { sweeping = false; }
  };
  return { start() { if (!timer) { timer = setInterval(tick, envPos('PILINE_DISPATCH_INTERVAL_MS', 1500)); timer.unref?.(); } }, stop() { if (timer) { clearInterval(timer); timer = null; } }, sweep: tick };
}
