// 引擎代为派生 L2（v0.4.0 Pi Agent 消息机制 M2）。
// 以前：下一环节没有在线会话 → 叫醒 L1 → L1 用 subagent 派生 L2 → piline_agent_bind 转交 l2Prompt。
// 现在：引擎巡检发现这类环节 → 自己派生 L2（挂在 L1 的会话树下，L2 仍属 L1 名下）→ 绑定 → 直接派活。
// L1 全程不被唤醒。
import { withImmediateTx } from '../core/db.js';
import { enqueueDispatch, recordRevision } from '../dispatch.js';
import { agentBasePrompt, projectPromptOfDb } from './skills-config.js';
import { dshSpawnNameOf } from './agent.js';
import { blockNodeForHuman, effectiveNodeRuntime, l2HandoffLines, layeredPrompt, nodeDispatchCause, nodeReadyPayload, resolveContinuableProvider } from './task-engine.js';
import { liveAgentOfSession } from './l1-session.js';
import { isTaskPaused } from '../../shared/status.js';

/* 一次巡检最多派生几个 L2：留有余量，避免一次性占满宿主的子代理并发位。 */
const SPAWN_BUDGET_PER_SWEEP = 3;
/* 同一环节的派生在途标记（进程内）：startActivation 期间节点仍是 not_started，下一轮巡检不能重复派生。 */
const inFlight = new Set<string>();

export function l2SpawnCandidates(db: any): any[] {
  /* 就绪、未开始、指派给了某个 L2 实例、且该实例没有在线会话的业务环节。 */
  const rows = db.prepare(`
    SELECT n.id node_id, n.task_id, n.name node_name, n.assignee_session_id instance_id, ai.agent_id, ai.session_key, ai.runtime_name, ai.display_name, t.status task_status, t.status_reason task_status_reason
    FROM nodes n JOIN agent_sessions ai ON ai.id = n.assignee_session_id
    JOIN tasks t ON t.id = n.task_id
    WHERE n.is_ready = 1 AND n.status = 'not_started' AND n.kind IN ('agent','collab') AND n.node_role = 'normal'
      AND t.status IN ('running','paused')
      AND ai.session_id IS NULL
      AND ai.id IS NOT t.l1_session_id
    ORDER BY n.updated_at ASC`).all();
  /* v0.4.0 M1 暂停冻结：暂停中的任务不派新活；唯一例外是执行者崩溃后 recoverCrashedL2 刚把环节退回就绪
     （node.respawn 事件晚于最近一次 task.pause）的续做（D12）。 */
  return rows.filter((c: any) => {
    if (c.task_status === 'running') return true;
    if (c.task_status !== 'paused') return false;
    return Boolean(db.prepare("SELECT 1 FROM task_events r WHERE r.task_id=? AND r.node_id=? AND r.type='node.respawn' AND r.created_at >= COALESCE((SELECT MAX(p.created_at) FROM task_events p WHERE p.task_id=? AND p.type='task.pause'), 0) LIMIT 1").get(c.task_id, c.node_id, c.task_id));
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
    const stuck = db.prepare(`
      SELECT n.id node_id, n.task_id, n.name node_name, n.assignee_session_id instance_id, ai.session_id dead_session, t.status task_status, t.status_reason task_status_reason
      FROM nodes n JOIN agent_sessions ai ON ai.id = n.assignee_session_id
      JOIN tasks t ON t.id = n.task_id
      WHERE n.status = 'running' AND n.kind IN ('agent','collab') AND n.node_role = 'normal'
        AND t.status IN ('running','paused')
        AND ai.status IN ('failed','closed')`).all().filter((c: any) => c.task_status === 'running' || c.task_status === 'paused');
    for (const c of stuck) {
      const tries = Number(db.prepare("SELECT count(*) c FROM task_events WHERE task_id=? AND node_id=? AND type='node.respawn'").get(c.task_id, c.node_id)?.c || 0);
      if (tries >= 2) {
        withImmediateTx(db, tx => blockNodeForHuman(tx, c.task_id, db.prepare('SELECT * FROM nodes WHERE id=?').get(c.node_id), `执行者异常退出，已重新派生 ${tries} 次仍未完成，需要人介入`));
        continue;
      }
      withImmediateTx(db, tx => {
        const run = tx.prepare("SELECT id FROM node_runs WHERE node_id=? AND status='running' ORDER BY iteration DESC LIMIT 1").get(c.node_id);
        if (run) tx.prepare("UPDATE node_runs SET status='failed', ended_at=?, result_json=? WHERE id=?").run(Date.now(), JSON.stringify({ verdict: 'crashed', reason: 'L2 会话异常退出，由引擎重新派生' }), run.id);
        tx.prepare('DELETE FROM node_leases WHERE node_id=?').run(c.node_id);
        tx.prepare("UPDATE nodes SET status='not_started', is_ready=1, updated_at=? WHERE id=?").run(Date.now(), c.node_id);
        /* 解绑死会话：实例回到「无会话」，sweepSpawnL2 才会认领它。同一实例 ⇒ 同一 Agent 身份被复用。 */
        tx.prepare("UPDATE agent_sessions SET session_id=NULL, status='planned' WHERE id=? AND session_id=?").run(c.instance_id, c.dead_session);
        recordRevision(tx, { taskId: c.task_id, nodeId: c.node_id, eventType: 'node.respawn', note: `L2 异常退出，用同一个 Agent 重新派生（第 ${tries + 1} 次）`, actorKind: 'engine' });
      });
      recovered += 1;
    }
  }
  return recovered;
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
      const task = db.prepare('SELECT * FROM tasks WHERE id=?').get(c.task_id);
      const pausedTask = isTaskPaused(task);
      /* L1 不在线时先唤醒它——L2 要挂在它的会话树下（L2 仍属 L1 名下）。 */
      const l1Session = db.prepare("SELECT session_id FROM agent_sessions WHERE id=?").get(task.l1_session_id)?.session_id || null;
      const parent = await liveAgentOfSession(runtime, l1Session);
      if (!parent) {
        /* v0.4.0 M3（D17-A）：派活时发现负责人（L1）会话不可用 → 记一条 owner.unavailable 事件（按节点去重），
           任务页据此显示「负责人不可用」关注标记（仅提醒，不改任务状态）。 */
        try {
          withImmediateTx(db, tx => {
            if (tx.prepare("SELECT 1 FROM task_events WHERE task_id=? AND node_id=? AND type='owner.unavailable' LIMIT 1").get(task.id, c.node_id)) return;
            recordRevision(tx, { taskId: task.id, nodeId: c.node_id, eventType: 'owner.unavailable', note: '派活时发现负责人（L1）会话不可用，无法派生 L2', payload: { reason: 'l1-session-unavailable', nodeId: c.node_id }, actorKind: 'engine' });
          });
        } catch {}
        continue;
      }
      const agent = db.prepare('SELECT * FROM agents WHERE id=?').get(c.agent_id);
      const node = db.prepare('SELECT * FROM nodes WHERE id=?').get(c.node_id);
      inFlight.add(c.node_id);
      try {
        const spec = splitModel(db, c);
        const promptText = layeredPrompt({ projectPrompt: projectPromptOfDb(db), agentPrompt: agentBasePrompt(agent), task, dir: task.temp_dir, role: 'L2', agentName: agent?.display_name || agent?.name || 'L2', extraLines: l2HandoffLines(node) });
        /* 宿主对同一位创建者永久占用子代理名字（catalog committed）：首次派生叫 t014-dev，崩溃重派再用同名会被
           DUPLICATE_AGENT_NAME 拒绝，节点卡在「待领取」且每轮巡检刷一条 node.spawn-failed。重派轮次改用带尝试号的新名字。 */
        const tries = Number(db.prepare("SELECT count(*) c FROM task_events WHERE task_id=? AND node_id=? AND type='node.respawn'").get(c.task_id, c.node_id)?.c || 0);
        const baseName = dshSpawnNameOf(c.runtime_name || `${c.session_key}-l2`) || `piline-${String(c.node_id).replace(/[^a-z0-9]/g, '').slice(0, 8)}`;
        const spawnName = tries > 0 ? `${baseName.slice(0, 26)}-r${tries + 1}` : baseName;
        const activation = await sub.startActivation({
          provider, label: c.display_name || node.name, name: spawnName,
          prompt: [{ type: 'text', text: promptText }], parent, signal: AbortSignal.timeout(30000), delivery: 'parent', cwd: wctx.workspace?.path,
          ...(spec && sub.getProvider?.(provider)?.capabilities?.agentOptions === true ? { agentOptions: spec } : {}),
        });
        const childId = String(activation.childId);
        withImmediateTx(db, tx => {
          tx.prepare("UPDATE agent_sessions SET session_id=?, status='running', parent_session_id=COALESCE(parent_session_id, ?), agent_id=COALESCE(agent_id, ?), last_active_at=?, closed_at=NULL WHERE id=?").run(childId, l1Session, agent.id, Date.now(), c.instance_id);
          /* 同一实例名下其它已就绪环节一并交给它（与 bindL2 的补派逻辑一致）。
             暂停冻结期间只派这一次崩溃续做的环节，不动同实例名下其它就绪环节。 */
          const readyAll = tx.prepare("SELECT * FROM nodes WHERE task_id=? AND assignee_session_id=? AND kind IN ('agent','collab') AND node_role='normal' AND status='not_started' AND is_ready=1").all(task.id, c.instance_id);
          const ready = pausedTask ? readyAll.filter((n: any) => n.id === node.id) : readyAll;
          for (const n of ready) enqueueDispatch(tx, { taskId: task.id, nodeId: n.id, targetSessionId: childId, targetRole: 'L2', type: 'node.ready', causeId: nodeDispatchCause(tx, task.id, n.id), payload: { ...nodeReadyPayload(tx, wctx.globalDb, task, n, effectiveNodeRuntime(tx, wctx.globalDb, task.id, n), 'self'), ...(n.id === node.id ? { spawnedBy: 'engine' } : {}) } });
        });
        spawned += 1;
      } catch (e: any) {
        /* 派生失败不重试到死：记一条事件，节点保持就绪，下一轮巡检再试；连续失败由人工从卡片看到。 */
        try { withImmediateTx(db, tx => recordRevision(tx, { taskId: task.id, nodeId: c.node_id, eventType: 'node.spawn-failed', note: `引擎派生 L2 失败：${String(e?.message || e).slice(0, 200)}`, actorKind: 'engine' })); } catch {}
      } finally { inFlight.delete(c.node_id); }
    }
  }
  return spawned;
}

const splitModel = (db: any, c: any) => {
  const raw = String(db.prepare('SELECT model FROM agent_sessions WHERE id=?').get(c.instance_id)?.model || '').trim();
  const i = raw.indexOf('/');
  return i > 0 ? { provider: raw.slice(0, i), model: raw.slice(i + 1) } : null;
};
