// Human asks / consults data access (repo layer; T014 S2 从 domain/interaction.ts 收口). SQL 原样搬移。
export const nodeOfTask = (db: any, nodeId: any, taskId: any) => db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(String(nodeId), taskId);
export const askBatchLabels = (db: any, taskId: any) => db.prepare("SELECT batch_id, MIN(created_at) firstAt FROM human_asks WHERE task_id=? AND batch_id<>'' GROUP BY batch_id ORDER BY firstAt, MIN(rowid)").all(taskId);
export const openBatchIdOf = (tx: any, taskId: any, nodeId: any, agentInstanceId: any) =>
  tx.prepare("SELECT batch_id FROM human_asks WHERE task_id=? AND node_id IS ? AND actor_session_id=? AND status IN ('pending','expired') AND batch_id<>'' ORDER BY created_at DESC LIMIT 1").get(taskId, nodeId ?? null, agentInstanceId || null);
export const askBatchMaxSeq = (tx: any, batchId: string) => tx.prepare('SELECT MAX(seq) m FROM human_asks WHERE batch_id=?').get(batchId)?.m || 0;
export const askBatchOpenCount = (tx: any, batchId: string) => tx.prepare("SELECT count(*) n FROM human_asks WHERE batch_id=? AND status IN ('pending','expired')").get(batchId)?.n || 0;
export const askBatchRows = (db: any, batchId: string) => db.prepare("SELECT * FROM human_asks WHERE batch_id=? ORDER BY seq, created_at").all(String(batchId || ''));
export const answerAskRow = (tx: any, answer: string, now: number, answeredBy: string | null, id: string) =>
  tx.prepare("UPDATE human_asks SET status='answered', answer=?, answered_at=?, answered_by_session=? WHERE id=?").run(answer, now, answeredBy, id);
export const expireAskRow = (tx: any, id: string) => tx.prepare("UPDATE human_asks SET status='expired' WHERE id=?").run(id);
export const sessionRefOf = (tx: any, id: any) => tx.prepare('SELECT session_id, role FROM agent_sessions WHERE id=?').get(id || '');
export const askTaskBatchIds = (db: any, taskId: any) => db.prepare("SELECT DISTINCT batch_id FROM human_asks WHERE task_id=? AND batch_id<>''").all(taskId).map((r: any) => r.batch_id);
export const askBatchActorRows = (db: any, batchId: string) => db.prepare('SELECT actor_session_id, actor_runtime_session_id FROM human_asks WHERE batch_id=?').all(batchId);
export const askRowOf = (db: any, messageId: string) => db.prepare('SELECT * FROM human_asks WHERE id=?').get(String(messageId));
export const nodeByTemplateKey = (db: any, taskId: any, key: string) => db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(taskId, key);
export const pendingConsultExists = (db: any, taskId: any, fromSessionId: any, targetNodeId: string) =>
  !!db.prepare("SELECT 1 FROM agent_consults WHERE task_id=? AND from_session_id=? AND target_node_id=? AND status='pending'").get(taskId, fromSessionId, targetNodeId);
export const latestCompletedRunSession = (db: any, nodeId: string) =>
  db.prepare("SELECT session_id FROM node_runs WHERE node_id=? AND status='completed' ORDER BY iteration DESC LIMIT 1").get(nodeId) ?? null;
export const sessionRowById = (db: any, id: any) => db.prepare('SELECT * FROM agent_sessions WHERE id=?').get(id);
export const nodeNameOf = (db: any, nodeId: any) => db.prepare('SELECT name FROM nodes WHERE id=?').get(nodeId || '')?.name || '';
export const taskL1SessionIdOf = (db: any, taskId: any) => db.prepare('SELECT l1_session_id FROM tasks WHERE id=?').get(taskId)?.l1_session_id ?? null;
export const replyConsultRow = (tx: any, reply: string, id: string) =>
  tx.prepare("UPDATE agent_consults SET status='replied', reply_text=?, replied_at=? WHERE id=?").run(reply.slice(0, 4000), Date.now(), id);
export const consultRowOf = (db: any, messageId: string) => db.prepare('SELECT * FROM agent_consults WHERE id=?').get(String(messageId));
