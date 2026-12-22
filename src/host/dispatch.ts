// Dispatch outbox + unified task_events revision writer + multi-workspace ask expiry loop.
import { table, withImmediateTx, type Row } from './core/db.js';
import { requestsOf } from './repo/collab-repo.js';
import { recordRevision } from './repo/session-repo.js';
import { formatDispatchText } from './domain/dispatch-message.js';
import { canOpenTopLevelL1, followupTopLevelSession, isTopLevelL1, liveAgentOfSession, promptTopLevelSession } from './domain/l1-session.js';
import { blockReactivationFailure, recoverCrashedL2, sweepSpawnL2, sweepSupersededDiscoverySessions } from './domain/l2-spawn.js';

const envPos = (k: string, def: number) => (Number(process.env[k]) > 0 ? Number(process.env[k]) : def);
const MAX_ATTEMPTS = envPos('PILINE_DISPATCH_MAX_ATTEMPTS', 5), BASE_BACKOFF_MS = envPos('PILINE_DISPATCH_BACKOFF_MS', 2000), SEND_TIMEOUT_MS = envPos('PILINE_DISPATCH_SEND_TIMEOUT_MS', 8000);
const safeParse = (text: unknown) => { try { return JSON.parse(typeof text === 'string' && text ? text : '{}'); } catch { return {}; } };
const dispatchL1SessionIdOf = (db: unknown, taskId: string) => { const t = table(db, 'tasks').byId(taskId); return (t?.l1_session_id && table(db, 'agent_sessions').byId(t.l1_session_id)?.session_id) || null; };
export { enqueueDispatch, normalizeActorKind, recordRevision } from './repo/session-repo.js';
export const envelopeOf = (row: Row, taskRevision: number) => ({
  protocol: 'piline/1', dispatchId: row.id, type: row.type, taskId: row.task_id, nodeId: row.node_id, revision: taskRevision,
  actor: 'engine', target: { sessionId: row.target_session_id, role: row.target_role }, payload: safeParse(row.payload_json), createdAt: row.created_at,
});
export async function sweepOnce(service: Row) {
  const runtime = service.runtime, subagents = runtime?.subagents;
  if (!subagents?.sendMessage && !canOpenTopLevelL1(runtime)) return 0;
  let sent = 0;
  for (const store of service.stores.values()) {
    const db = store.db, due = table(db, 'dispatches').findAll("state='pending' AND next_at<=? ORDER BY next_at, created_at LIMIT 10", Date.now());
    for (const row of due) {
      table(db, 'dispatches').patchWhere("id=? AND state='pending'", { attempts: row.attempts + 1, updated_at: Date.now() }, row.id);
      const attempts = row.attempts + 1;
      /* v0.4.0 M4（Q1）：主对话 L0 不再进 agent_sessions，发送方兜底改取工作区主会话 id（store.workspace.sessionIds）。 */
      const mainSessionId = (store.workspace?.sessionIds || [])[0] || null;
      try {
        /* v0.4.0：派工单正文改为人读在上、机读在下（formatDispatchText 纯函数），两条投递通道共用。
           tasks 行（revision/display_id/title）一次查出，不再为取标题多查一轮。 */
        const taskRow = table(db, 'tasks').byId(row.task_id);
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
          const l1 = dispatchL1SessionIdOf(db, row.task_id);
          let sender = l1 && String(l1) !== String(row.target_session_id) ? await liveAgentOfSession(runtime, l1) : undefined;
          if (!sender) sender = mainSessionId ? runtime.agents?.get?.(mainSessionId) : undefined;
          if (!sender) throw new Error(`no live sender for tree of session ${row.target_session_id} (L1 ${l1 || '?'} / L0 ${mainSessionId || '?'})`);
          if (!subagents?.sendMessage) throw new Error('subagent sendMessage unavailable');
          await subagents.sendMessage(sender, row.target_session_id, [{ type: 'text', text }], { signal: AbortSignal.timeout(SEND_TIMEOUT_MS) });
        }
        const now = Date.now();
        table(db, 'dispatches').patch(row.id, { state: 'sent', sent_at: now, last_error: '', updated_at: now });
        sent++;
      } catch (error) {
        const msg = String((error as Row)?.message || error).slice(0, 400), now = Date.now();
        if (attempts >= MAX_ATTEMPTS) {
          table(db, 'dispatches').patch(row.id, { state: 'dead', last_error: msg, updated_at: now });
          /* v0.4.0 M3（D17-A）：派给 L1 的活投递失败进死信 → 记 owner.unavailable 关注标记事件（每任务只记一次）。 */
          if (row.target_role === 'L1') try {
            withImmediateTx(db, tx => {
              if (table(tx, 'task_events').exists("task_id=? AND type='owner.unavailable'", row.task_id)) return;
              recordRevision(tx, { taskId: row.task_id, nodeId: row.node_id || null, eventType: 'owner.unavailable', note: `派活投递失败：${msg}`, payload: { reason: 'dispatch-dead', dispatchId: row.id }, actorKind: 'engine' });
            });
          } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
          /* L2 重新激活消息投递耗尽：宿主无法续接该会话——不新派，标受阻交人（Geeson 2026-12-15）。 */
          else if (row.target_role === 'L2' && row.node_id && safeParse(row.payload_json).reactivate) {
            try { if (blockReactivationFailure(db, row.task_id, row.node_id, msg)) service.noteChange(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
          }
        } else table(db, 'dispatches').patch(row.id, { state: 'pending', next_at: now + BASE_BACKOFF_MS * attempts, last_error: msg, updated_at: now });
      }
    }
    if (due.length) service.noteChange();
  }
  return sent;
}
export async function sweepExpiredAsks(service: Row) {
  let expired = 0;
  for (const store of service.stores.values()) {
    for (const { id } of requestsOf(store.db, 'ask').findAll("status='pending' AND timeout_at IS NOT NULL AND timeout_at < ? ORDER BY timeout_at LIMIT 20", Date.now())) {
      try { if (service.expireAsk(id, store.db)?.expired) expired++; } catch (e) { console.warn(`[piline] ask expiry sweep failed for ${id}: ${String((e as Row)?.message || e)}`); }
    }
  }
  return expired;
}
export function createDispatcher(service: Row) {
  let timer: ReturnType<typeof setInterval> | null = null, sweeping = false;
  const tick = async () => {
    if (sweeping) return;
    sweeping = true;
    try { await sweepExpiredAsks(service); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    try { await sweepOnce(service); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    /* v0.4.0 消息机制：执行者没有在线会话的环节由引擎代为派生 L2，不再叫醒 L1。 */
    try { if (recoverCrashedL2(service)) service.noteChange(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    try { if (sweepSupersededDiscoverySessions(service)) service.noteChange(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    try { if (await sweepSpawnL2(service)) service.noteChange(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    finally { sweeping = false; }
  };
  return { start() { if (!timer) { timer = setInterval(tick, envPos('PILINE_DISPATCH_INTERVAL_MS', 1500)); (timer as unknown as { unref?: () => void }).unref?.(); } }, stop() { if (timer) { clearInterval(timer); timer = null; } }, sweep: tick };
}
