/* 2026-12-08 Geeson：开始/结束节点是**任务负责人（L1）的一步**，不再是自动跳过的标记。
   任何「启动任务 → 直接领第一个业务节点」的测试，都必须先让 L1 完成开始节点（S）；
   任务收口同理——L1 完成结束节点（E）之后任务才 completed。
   本helper封装这两步，避免每个用例自己重复写，也避免有人用「直接把 S 置 completed」绕过协议。 */

export function startNodeOf(svc, taskId) {
  const row = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='start'").get(taskId);
  if (!row) throw new Error('task has no start node');
  return row;
}

export function endNodeOf(svc, taskId) {
  const row = svc.db.prepare("SELECT * FROM nodes WHERE task_id=? AND node_role='end'").get(taskId);
  if (!row) throw new Error('task has no end node');
  return row;
}

/* L1 领取并完成开始节点（启动清单/交代的执行就在这里发生）。 */
export function passStartNode(svc, sessionId, taskId, evidence = '开始节点已完成：按指令完成启动动作') {
  const s = startNodeOf(svc, taskId);
  if (s.status === 'completed') return s;
  svc.claimNode(sessionId, { nodeId: s.id });
  svc.completeNode(sessionId, { nodeId: s.id, evidence });
  return startNodeOf(svc, taskId);
}

/* L1 完成结束节点（收尾动作），随后任务才收口。 */
export function passEndNode(svc, sessionId, taskId, evidence = '结束节点已完成：按指令完成收尾动作') {
  const e = endNodeOf(svc, taskId);
  if (e.status === 'completed') return e;
  svc.claimNode(sessionId, { nodeId: e.id });
  svc.completeNode(sessionId, { nodeId: e.id, evidence });
  return endNodeOf(svc, taskId);
}