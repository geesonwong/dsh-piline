// 引擎代为派生 L2（v0.4.0 Pi Agent 消息机制 M2）。
// 以前：下一环节没有在线会话 → 叫醒 L1 → L1 用 subagent 派生 L2 → piline_agent_bind 转交 l2Prompt。
// 现在：引擎巡检发现这类环节 → 自己派生 L2（挂在 L1 的会话树下，L2 仍属 L1 名下）→ 绑定 → 直接派活。
// L1 全程不被唤醒。
import { table, withImmediateTx, type Row } from '../core/db.js';
import { enqueueDispatch, recordRevision } from '../repo/session-repo.js';
import { agentBasePrompt, projectPromptOfDb } from './skills-config.js';
import { dshSpawnNameOf } from './agent.js';
import { blockNodeForHuman, nodeDispatchCause, nodeReadyPayload, resolveContinuableProvider } from './node-advance.js';
import { effectiveNodeRuntime } from './task-skills.js';
import { l2HandoffLines, layeredPrompt } from './task-prompts.js';
import { resolveAgentPreset } from './agent-preset.js';
import { absorbDiscoveryRow, idleDiscoveryRows, l2SpawnCandidateRows, reactivateStats, respawnAfterPauseExists, respawnTryCount, sessionKnownToTask, stuckL2Rows } from '../repo/session-repo.js';
import { liveAgentOfSession } from './l1-session.js';
import { isTaskPaused } from '../../shared/status.js';
import { type SqlDb } from '../repo/sql-types.js';
/* 一次巡检最多派生几个 L2：留有余量，避免一次性占满宿主的子代理并发位。 */

const SPAWN_BUDGET_PER_SWEEP = 3;
/* 崩溃恢复口径（Geeson 2026-12-15）：L2 会话崩溃后先给宿主/人 REACTIVATE_GRACE_MS 的自行恢复窗口；
   到点仍未恢复，才给**同一个会话**发消息重新激活（宿主从续接历史恢复它，上下文保留），不新派会话；
   同一会话累计崩溃超过 REACTIVATE_MAX 次（第 MAX+1 次）→ 标受阻交人，由人确认是否「派生新会话接手」。 */

const envMs = (k: string, def: number) => (Number(process.env[k]) >= 0 ? Number(process.env[k]) : def);

export const REACTIVATE_GRACE_MS = () => envMs('PILINE_L2_REACTIVATE_GRACE_MS', 20_000);

export const REACTIVATE_MAX = () => (process.env.PILINE_L2_REACTIVATE_MAX !== undefined && Number(process.env.PILINE_L2_REACTIVATE_MAX) >= 0 ? Number(process.env.PILINE_L2_REACTIVATE_MAX) : 5);
/* 重新激活消息已投递、但会话又过了这么久还没起来 → 视为宿主无法恢复，交人（正常恢复只需几百毫秒）。 */

const REACTIVATE_SETTLE_MS = 15_000;
/* 同一环节的派生在途标记（进程内）：startActivation 期间节点仍是 not_started，下一轮巡检不能重复派生。 */

const inFlight = new Set<string>();
/* 派生失败后的短退避与事件去重（T015 R3 事件 1：宿主/网关短暂故障时，旧逻辑每 1.5s 重试一次并写一条
   node.spawn-failed，3 分钟刷了 115 条）。同一节点同一错误只记一次事件，按次退避到上限；
   成功绑定后清空，下次真故障可重新记录。 */

const SPAWN_FAIL_BACKOFF_BASE_MS = 3_000;

const SPAWN_FAIL_BACKOFF_MAX_MS = 60_000;

const spawnFailures = new Map<string, { count: number; nextAt: number; message: string }>();

export function l2SpawnCandidates(db: SqlDb): Row[] {
  /* 就绪、未开始、指派给了某个 L2 实例、且该实例没有在线会话的业务环节。 */
  const rows = l2SpawnCandidateRows(db);
  /* v0.4.0 M1 暂停冻结：暂停中的任务不派新活；唯一例外是执行者崩溃后 recoverCrashedL2 刚把环节退回就绪
     （node.respawn 事件晚于最近一次 task.pause）的续做（D12）。 */
  return rows.filter((c: Row) => {
    if (c.task_status === 'running') return true;
    if (c.task_status !== 'paused') return false;
    return respawnAfterPauseExists(db, c.task_id, c.node_id);
  });
}
/** D2（异常终止分支，2026-12-15 改口径）：L2 的会话异常退出、它名下的环节还卡在 running —— 引擎先等宽限期，
  *  到点仍未恢复就给**同一个会话**发重新激活消息（保留上下文，不新派）；同一会话累计崩溃超过上限则标受阻交人，
  *  由人在受阻卡上确认是否「派生新会话接手」。正常回合结束的续做走 session.ts 的 node.resume 路径。 */

export function recoverCrashedL2(service: Row): number {
  let recovered = 0;
  for (const store of service.stores.values()) {
    const db = store.db;
    const stuck = stuckL2Rows(db).filter((c: Row) => c.task_status === 'running' || c.task_status === 'paused');
    for (const c of stuck) {
      const node = table(db, 'nodes').byId(c.node_id), now = Date.now(), grace = REACTIVATE_GRACE_MS(), max = REACTIVATE_MAX();
      const crashedAt = Number(c.dead_closed_at || c.dead_active_at || 0), stats = reactivateStats(db, c.task_id, c.node_id, c.dead_session);
      /* 1) 同一会话累计崩溃超过上限：不再自动重启，交人确认是否派生新会话。 */
      if (stats.count >= max) {
        withImmediateTx(db, tx => blockNodeForHuman(tx, c.task_id, node, `执行会话累计崩溃 ${stats.count + 1} 次（已自动重新激活 ${stats.count} 次仍失败），需要你确认是否派生新会话接手`));
        recovered += 1;
        continue;
      }
      /* 2) 宽限期内：什么都不做，等宿主重试或人工点继续把会话拉起来。 */
      if (now - crashedAt < grace) continue;
      /* 3) 本次崩溃已经发过重新激活消息（最近一次重新激活记录在本次崩溃之后，即属于本次崩溃）：等投递结果。
       *    投递结束（不再 pending）且又过了足够的恢复时间还没起来 → 交人。真实时序里「恢复→再崩溃」必然晚于上一条记录。 */
      if (crashedAt > 0 && stats.lastAt >= crashedAt) {
        if (table(db, 'dispatches').exists("task_id=? AND node_id=? AND state='pending' AND json_extract(payload_json,'$.reactivate')=1", c.task_id, c.node_id) || now - stats.lastAt < REACTIVATE_SETTLE_MS) continue;
        withImmediateTx(db, tx => blockNodeForHuman(tx, c.task_id, node, `已发出重新激活消息，但执行会话没有恢复（宿主无法续接该会话），需要你确认是否派生新会话接手`));
        recovered += 1;
        continue;
      }
      /* 4) 给同一个会话发重新激活消息：宿主从续接历史恢复它，节点、租约、运行记录都不动。 */
      withImmediateTx(db, tx => {
        recordRevision(tx, { taskId: c.task_id, nodeId: c.node_id, eventType: 'node.reactivate', note: `L2 异常退出，${Math.round(grace / 1000)} 秒内未自行恢复，重新激活同一会话（第 ${stats.count + 1} 次，上限 ${max} 次）`, payload: { sessionId: c.dead_session, attempt: stats.count + 1, max, graceMs: grace, crashedAt }, actorKind: 'engine' });
        enqueueDispatch(tx, { taskId: c.task_id, nodeId: c.node_id, targetSessionId: c.dead_session, targetRole: 'L2', type: 'node.ready', causeId: `reactivate:${c.dead_session}:${stats.count + 1}`, payload: { nodeName: node.name, requires: 'self', resume: true, reactivate: true, attempt: stats.count + 1, note: '你上一轮异常中断，这个环节还没有用 piline_node_complete 交付。引擎已恢复本会话，请从中断处接着完成并交付；如确有做不下去的原因，用 piline_node_block 说明。' } });
      });
      recovered += 1;
    }
  }
  return recovered;
}
/** 重新激活消息投递失败进死信（宿主无法续接该会话 / 上级会话不在线）：不偷偷新派，标受阻交人。 */

export function blockReactivationFailure(db: SqlDb, taskId: string, nodeId: string, message: string): boolean {
  const node = table(db, 'nodes').byId(nodeId);
  if (!node || node.status !== 'running') return false;
  let blocked = false;
  withImmediateTx(db, tx => { blocked = blockNodeForHuman(tx, taskId, node, `无法重新激活执行会话：${String(message || '').slice(0, 160)}。需要你确认是否派生新会话接手`); });
  return blocked;
}
/** 收口修复前落库的孤儿发现行（宿主为已被取代的旧运行时会话补的、没有 Agent 身份的 L2 行）：
 *  标 closed 并归档，Agent 树默认不再显示（勾「显示已归档」可找回，可取消归档）。返回收口行数。 */

export function sweepSupersededDiscoverySessions(service: Row): number {
  let closed = 0;
  for (const store of service.stores.values()) {
    const orphans = idleDiscoveryRows(store.db, Date.now() - 60_000)
      .filter((r: Row) => sessionKnownToTask(store.db, r.task_id, r.session_id) && !table(store.db, 'agent_sessions').exists('session_key IS NOT NULL AND session_id=?', r.session_id));
    if (!orphans.length) continue;
    withImmediateTx(store.db, tx => { for (const r of orphans) { const t = Date.now(); table(tx, 'agent_sessions').patch(r.id, { status: 'closed', closed_at: t, archived_at: t }); } });
    closed += orphans.length;
  }
  return closed;
}
/** 巡检：为所有「就绪但执行者没有在线会话」的环节代为派生 L2 并直接派活。返回本次派生数。 */

export async function sweepSpawnL2(service: Row): Promise<number> {
  const runtime = service.runtime, sub = runtime?.subagents;
  const provider = sub?.startActivation ? resolveContinuableProvider(runtime) : null;
  if (!provider) return 0;
  let spawned = 0;
  for (const store of service.stores.values()) {
    const db = store.db, wctx = store;
    for (const c of l2SpawnCandidates(db)) {
      if (spawned >= SPAWN_BUDGET_PER_SWEEP) return spawned;
      if (inFlight.has(c.node_id)) continue;
      const failed = spawnFailures.get(c.node_id);
      if (failed && Date.now() < failed.nextAt) continue;
      const task = table(db, 'tasks').byId(c.task_id);
      const pausedTask = isTaskPaused(task);
      /* L1 不在线时先唤醒它——L2 要挂在它的会话树下（L2 仍属 L1 名下）。 */
      const l1Session = table(db, 'agent_sessions').byId(task.l1_session_id)?.session_id || null;
      const parent = await liveAgentOfSession(runtime, l1Session);
      if (!parent) {
        /* v0.4.0 M3（D17-A）：派活时发现负责人（L1）会话不可用 → 记一条 owner.unavailable 事件（按节点去重），
           任务页据此显示「负责人不可用」关注标记（仅提醒，不改任务状态）。 */
        try {
          withImmediateTx(db, tx => {
            if (table(tx, 'task_events').exists("task_id=? AND node_id=? AND type='owner.unavailable'", task.id, c.node_id)) return;
            recordRevision(tx, { taskId: task.id, nodeId: c.node_id, eventType: 'owner.unavailable', note: '派活时发现负责人（L1）会话不可用，无法派生 L2', payload: { reason: 'l1-session-unavailable', nodeId: c.node_id }, actorKind: 'engine' });
          });
        } catch (e) { console.warn('[piline] l2-spawn best-effort step failed:', (e as { message?: string })?.message || e); }
        continue;
      }
      const agent = table(db, 'agents').byId(c.agent_id);
      const node = table(db, 'nodes').byId(c.node_id);
      inFlight.add(c.node_id);
      try {
        const spec = splitModel(db, c);
        const promptText = layeredPrompt({ projectPrompt: projectPromptOfDb(db), agentPrompt: agentBasePrompt(agent), task, dir: task.temp_dir, role: 'L2', agentName: agent?.display_name || agent?.name || 'L2', extraLines: l2HandoffLines(node) });
        /* 宿主对同一位创建者永久占用子代理名字（catalog committed）：同名重试会被 DUPLICATE_AGENT_NAME 拒绝。
           崩溃重派与派生失败重试一律改用新名字；首派失败后事件可能已去重，所以再看内存失败态。 */
        const retriedBefore = Boolean(spawnFailures.get(c.node_id)) || table(db, 'task_events').exists("task_id=? AND node_id=? AND type='node.spawn-failed'", c.task_id, c.node_id) || respawnTryCount(db, c.task_id, c.node_id) > 0;
        const baseName = dshSpawnNameOf(c.runtime_name || `${c.session_key}-l2`) || `piline-${String(c.node_id).replace(/[^a-z0-9]/g, '').slice(0, 8)}`;
        const spawnName = retriedBefore ? `${baseName.slice(0, 22)}-${Date.now().toString(36).slice(-6)}` : baseName;
        /* L1/L2 使用同一个可配置的 DSH preset（见 agent-preset.ts）；未配置或 provider 明确声明不支持时不传。 */
        const agentPreset = resolveAgentPreset(wctx);
        const supportsPreset = sub.getProvider?.(provider)?.capabilities?.agentPreset !== false;
        const activation = await sub.startActivation({
          provider, label: c.display_name || node.name, name: spawnName,
          prompt: [{ type: 'text', text: promptText }], parent, signal: AbortSignal.timeout(30000), delivery: 'parent', cwd: wctx.workspace?.path,
          ...(supportsPreset && agentPreset ? { agentPreset } : {}),
          ...(spec && sub.getProvider?.(provider)?.capabilities?.agentOptions === true ? { agentOptions: spec } : {}),
        });
        const childId = String(activation.childId);
        withImmediateTx(db, tx => {
          /* 宿主钩子可能已为 childId 建了发现行：先吸收，再绑到预建实例行（与 bindL2Domain 的 dropBoundRow 同义）。 */
          absorbDiscoveryRow(tx, childId, c.instance_id, task.id, Date.now());
          const inst = table(tx, 'agent_sessions').byId(c.instance_id);
          table(tx, 'agent_sessions').patch(c.instance_id, { session_id: childId, status: 'running', parent_session_id: inst?.parent_session_id ?? l1Session, agent_id: inst?.agent_id ?? agent.id, last_active_at: Date.now(), closed_at: null });
          /* 同一实例名下其它已就绪环节一并交给它（与 bindL2 的补派逻辑一致）。
             暂停冻结期间只派这一次崩溃续做的环节，不动同实例名下其它就绪环节。 */
          const readyAll = table(tx, 'nodes').findAll("task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND node_role='normal' AND status='not_started' AND is_ready=1", task.id, c.instance_id);
          const ready = pausedTask ? readyAll.filter((n: Row) => n.id === node.id) : readyAll;
          for (const n of ready) enqueueDispatch(tx, { taskId: task.id, nodeId: n.id, targetSessionId: childId, targetRole: 'L2', type: 'node.ready', causeId: nodeDispatchCause(tx, task.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, task, n, effectiveNodeRuntime(tx, wctx.globalDb, task.id, n), 'self'), ...(n.id === node.id ? { spawnedBy: 'engine' } : {}) } });
        });
        spawnFailures.delete(c.node_id);
        spawned += 1;
      } catch (e) {
        /* 派生失败不重试到死：同一错误只记一次事件，节点保持就绪，按退避重试；事件变化或成功后的下次失败会再记。 */
        const message = String((e as { message?: string })?.message || e).slice(0, 200), prev = spawnFailures.get(c.node_id), count = (prev?.count || 0) + 1;
        spawnFailures.set(c.node_id, { count, nextAt: Date.now() + Math.min(SPAWN_FAIL_BACKOFF_MAX_MS, SPAWN_FAIL_BACKOFF_BASE_MS * 2 ** (count - 1)), message });
        if (!prev || prev.message !== message) try { withImmediateTx(db, tx => recordRevision(tx, { taskId: task.id, nodeId: c.node_id, eventType: 'node.spawn-failed', note: `引擎派生 L2 失败：${message}`, actorKind: 'engine' })); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
      } finally { inFlight.delete(c.node_id); }
    }
  }
  return spawned;
}

const splitModel = (db: SqlDb, c: Row) => {
  const raw = String(table(db, 'agent_sessions').byId(c.instance_id)?.model || '').trim();
  const i = raw.indexOf('/');
  return i > 0 ? { provider: raw.slice(0, i), model: raw.slice(i + 1) } : null;
};