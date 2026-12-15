// 引擎代为派生 L2（v0.4.0 Pi Agent 消息机制 M2）。
// 以前：下一环节没有在线会话 → 叫醒 L1 → L1 用 subagent 派生 L2 → piline_agent_bind 转交 l2Prompt。
// 现在：引擎巡检发现这类环节 → 自己派生 L2（挂在 L1 的会话树下，L2 仍属 L1 名下）→ 绑定 → 直接派活。
// L1 全程不被唤醒。
import { withImmediateTx } from '../core/db.js';
import { enqueueDispatch, recordRevision } from '../repo/dispatch-repo.js';
import { agentBasePrompt, projectPromptOfDb } from './skills-config.js';
import { dshSpawnNameOf } from './agent.js';
import { blockNodeForHuman, effectiveNodeRuntime, l2HandoffLines, layeredPrompt, nodeDispatchCause, nodeReadyPayload, resolveContinuableProvider } from './task-engine.js';
import { agentRowById, bindChildSession, clearNodeLease, failRunningNodeRun, l1SessionIdBySessionId, l2SpawnCandidateRows, nodeRowOf, ownerUnavailableForNodeExists, readyNodesOfInstance, respawnAfterPauseExists, respawnTryCount, resetNodeToReady, sessionModelOf, spawnFailedBefore, stuckL2Rows, taskRowOf, unbindDeadSession } from '../repo/l2-spawn-repo.js';
import { absorbDiscoveryRow, closeAndArchiveSession, idleDiscoveryRows, keyedInstanceCarriesSession, sessionKnownToTask } from '../repo/session-repo.js';
import { liveAgentOfSession } from './l1-session.js';
import { isTaskPaused } from '../../shared/status.js';

/* 一次巡检最多派生几个 L2：留有余量，避免一次性占满宿主的子代理并发位。 */
const SPAWN_BUDGET_PER_SWEEP = 3;
/* 同一环节的派生在途标记（进程内）：startActivation 期间节点仍是 not_started，下一轮巡检不能重复派生。 */
const inFlight = new Set<string>();
/* 派生失败后的短退避与事件去重（T015 R3 事件 1：宿主/网关短暂故障时，旧逻辑每 1.5s 重试一次并写一条
   node.spawn-failed，3 分钟刷了 115 条）。同一节点同一错误只记一次事件，按次退避到上限；
   成功绑定后清空，下次真故障可重新记录。 */
const SPAWN_FAIL_BACKOFF_BASE_MS = 3_000;
const SPAWN_FAIL_BACKOFF_MAX_MS = 60_000;
const spawnFailures = new Map<string, { count: number; nextAt: number; message: string }>();

export function l2SpawnCandidates(db: any): any[] {
  /* 就绪、未开始、指派给了某个 L2 实例、且该实例没有在线会话的业务环节。 */
  const rows = l2SpawnCandidateRows(db);
  /* v0.4.0 M1 暂停冻结：暂停中的任务不派新活；唯一例外是执行者崩溃后 recoverCrashedL2 刚把环节退回就绪
     （node.respawn 事件晚于最近一次 task.pause）的续做（D12）。 */
  return rows.filter((c: any) => {
    if (c.task_status === 'running') return true;
    if (c.task_status !== 'paused') return false;
    return respawnAfterPauseExists(db, c.task_id, c.node_id);
  });
}

/** D2（异常终止分支）：L2 的会话异常退出、它名下的环节还卡在 running —— 引擎自己恢复，不叫醒 L1。
 *  做法：把该实例与死会话解绑、环节退回「就绪未开始」，再由 sweepSpawnL2 用**同一个 Agent、同一个实例**重新派生
 *  （新会话接着做，而不是换一个人从零开始）。最多恢复 2 次，超过则标受阻交给人。
 *  只处理 running 且没有存活租约持有者可用的情况；正常回合结束的续做走 session.ts 的 node.resume 路径。 */
export function recoverCrashedL2(service: any): number {
  let recovered = 0;
  for (const store of service.stores.values()) {
    const db = store.db;
    const stuck = stuckL2Rows(db).filter((c: any) => c.task_status === 'running' || c.task_status === 'paused');
    for (const c of stuck) {
      const tries = respawnTryCount(db, c.task_id, c.node_id);
      if (tries >= 2) {
        withImmediateTx(db, tx => blockNodeForHuman(tx, c.task_id, nodeRowOf(db, c.node_id), `执行者异常退出，已重新派生 ${tries} 次仍未完成，需要人介入`));
        continue;
      }
      withImmediateTx(db, tx => {
        failRunningNodeRun(tx, c.node_id, Date.now(), JSON.stringify({ verdict: 'crashed', reason: 'L2 会话异常退出，由引擎重新派生' }));
        clearNodeLease(tx, c.node_id);
        resetNodeToReady(tx, c.node_id);
        /* 解绑死会话：实例回到「无会话」，sweepSpawnL2 才会认领它。同一实例 ⇒ 同一 Agent 身份被复用。 */
        unbindDeadSession(tx, c.instance_id, c.dead_session);
        recordRevision(tx, { taskId: c.task_id, nodeId: c.node_id, eventType: 'node.respawn', note: `L2 异常退出，用同一个 Agent 重新派生（第 ${tries + 1} 次）`, actorKind: 'engine' });
      });
      recovered += 1;
    }
  }
  return recovered;
}

/** 收口修复前落库的孤儿发现行（宿主为已被取代的旧运行时会话补的、没有 Agent 身份的 L2 行）：
 *  标 closed 并归档，Agent 树默认不再显示（勾「显示已归档」可找回，可取消归档）。返回收口行数。 */
export function sweepSupersededDiscoverySessions(service: any): number {
  let closed = 0;
  for (const store of service.stores.values()) {
    const orphans = idleDiscoveryRows(store.db, Date.now() - 60_000)
      .filter((r: any) => sessionKnownToTask(store.db, r.task_id, r.session_id) && !keyedInstanceCarriesSession(store.db, r.session_id));
    if (!orphans.length) continue;
    withImmediateTx(store.db, tx => { for (const r of orphans) closeAndArchiveSession(tx, r.id, Date.now()); });
    closed += orphans.length;
  }
  return closed;
}

/** 巡检：为所有「就绪但执行者没有在线会话」的环节代为派生 L2 并直接派活。返回本次派生数。 */
export async function sweepSpawnL2(service: any): Promise<number> {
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
      const task = taskRowOf(db, c.task_id);
      const pausedTask = isTaskPaused(task);
      /* L1 不在线时先唤醒它——L2 要挂在它的会话树下（L2 仍属 L1 名下）。 */
      const l1Session = l1SessionIdBySessionId(db, task.l1_session_id);
      const parent = await liveAgentOfSession(runtime, l1Session);
      if (!parent) {
        /* v0.4.0 M3（D17-A）：派活时发现负责人（L1）会话不可用 → 记一条 owner.unavailable 事件（按节点去重），
           任务页据此显示「负责人不可用」关注标记（仅提醒，不改任务状态）。 */
        try {
          withImmediateTx(db, tx => {
            if (ownerUnavailableForNodeExists(tx, task.id, c.node_id)) return;
            recordRevision(tx, { taskId: task.id, nodeId: c.node_id, eventType: 'owner.unavailable', note: '派活时发现负责人（L1）会话不可用，无法派生 L2', payload: { reason: 'l1-session-unavailable', nodeId: c.node_id }, actorKind: 'engine' });
          });
        } catch (e: any) { console.warn('[piline] l2-spawn best-effort step failed:', e?.message || e); }
        continue;
      }
      const agent = agentRowById(db, c.agent_id);
      const node = nodeRowOf(db, c.node_id);
      inFlight.add(c.node_id);
      try {
        const spec = splitModel(db, c);
        const promptText = layeredPrompt({ projectPrompt: projectPromptOfDb(db), agentPrompt: agentBasePrompt(agent), task, dir: task.temp_dir, role: 'L2', agentName: agent?.display_name || agent?.name || 'L2', extraLines: l2HandoffLines(node) });
        /* 宿主对同一位创建者永久占用子代理名字（catalog committed）：同名重试会被 DUPLICATE_AGENT_NAME 拒绝。
           崩溃重派与派生失败重试一律改用新名字；首派失败后事件可能已去重，所以再看内存失败态。 */
        const retriedBefore = Boolean(spawnFailures.get(c.node_id)) || spawnFailedBefore(db, c.task_id, c.node_id) || respawnTryCount(db, c.task_id, c.node_id) > 0;
        const baseName = dshSpawnNameOf(c.runtime_name || `${c.session_key}-l2`) || `piline-${String(c.node_id).replace(/[^a-z0-9]/g, '').slice(0, 8)}`;
        const spawnName = retriedBefore ? `${baseName.slice(0, 22)}-${Date.now().toString(36).slice(-6)}` : baseName;
        const activation = await sub.startActivation({
          provider, label: c.display_name || node.name, name: spawnName,
          prompt: [{ type: 'text', text: promptText }], parent, signal: AbortSignal.timeout(30000), delivery: 'parent', cwd: wctx.workspace?.path,
          ...(spec && sub.getProvider?.(provider)?.capabilities?.agentOptions === true ? { agentOptions: spec } : {}),
        });
        const childId = String(activation.childId);
        withImmediateTx(db, tx => {
          /* 宿主钩子可能已为 childId 建了发现行：先吸收，再绑到预建实例行（与 bindL2Domain 的 dropBoundRow 同义）。 */
          absorbDiscoveryRow(tx, childId, c.instance_id, task.id, Date.now());
          bindChildSession(tx, childId, l1Session, agent.id, c.instance_id);
          /* 同一实例名下其它已就绪环节一并交给它（与 bindL2 的补派逻辑一致）。
             暂停冻结期间只派这一次崩溃续做的环节，不动同实例名下其它就绪环节。 */
          const readyAll = readyNodesOfInstance(tx, task.id, c.instance_id);
          const ready = pausedTask ? readyAll.filter((n: any) => n.id === node.id) : readyAll;
          for (const n of ready) enqueueDispatch(tx, { taskId: task.id, nodeId: n.id, targetSessionId: childId, targetRole: 'L2', type: 'node.ready', causeId: nodeDispatchCause(tx, task.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, task, n, effectiveNodeRuntime(tx, wctx.globalDb, task.id, n), 'self'), ...(n.id === node.id ? { spawnedBy: 'engine' } : {}) } });
        });
        spawnFailures.delete(c.node_id);
        spawned += 1;
      } catch (e: any) {
        /* 派生失败不重试到死：同一错误只记一次事件，节点保持就绪，按退避重试；事件变化或成功后的下次失败会再记。 */
        const message = String(e?.message || e).slice(0, 200), prev = spawnFailures.get(c.node_id), count = (prev?.count || 0) + 1;
        spawnFailures.set(c.node_id, { count, nextAt: Date.now() + Math.min(SPAWN_FAIL_BACKOFF_MAX_MS, SPAWN_FAIL_BACKOFF_BASE_MS * 2 ** (count - 1)), message });
        if (!prev || prev.message !== message) try { withImmediateTx(db, tx => recordRevision(tx, { taskId: task.id, nodeId: c.node_id, eventType: 'node.spawn-failed', note: `引擎派生 L2 失败：${message}`, actorKind: 'engine' })); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
      } finally { inFlight.delete(c.node_id); }
    }
  }
  return spawned;
}

const splitModel = (db: any, c: any) => {
  const raw = String(sessionModelOf(db, c.instance_id) || '').trim();
  const i = raw.indexOf('/');
  return i > 0 ? { provider: raw.slice(0, i), model: raw.slice(i + 1) } : null;
};
