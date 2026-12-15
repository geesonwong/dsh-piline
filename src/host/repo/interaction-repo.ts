import { SqlDb, SqlRow } from './sql-types.js';
// Human asks / consults data access (repo layer; T014 S2 从 domain/interaction.ts 收口). SQL 原样搬移。
export const nodeOfTask = (db: SqlDb, nodeId: SqlRow, taskId: SqlRow) => db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(String(nodeId), taskId);
export const askBatchLabels = (db: SqlDb, taskId: SqlRow) => db.prepare("SELECT batch_id, MIN(created_at) firstAt FROM human_asks WHERE task_id=? AND batch_id<>'' GROUP BY batch_id ORDER BY firstAt, MIN(rowid)").all(taskId);
export const openBatchIdOf = (tx: SqlDb, taskId: SqlRow, nodeId: SqlRow, agentInstanceId: SqlRow) =>
  tx.prepare("SELECT batch_id FROM human_asks WHERE task_id=? AND node_id IS ? AND actor_session_id=? AND status IN ('pending','expired') AND batch_id<>'' ORDER BY created_at DESC LIMIT 1").get(taskId, nodeId ?? null, agentInstanceId || null);
export const askBatchMaxSeq = (tx: SqlDb, batchId: string) => tx.prepare('SELECT MAX(seq) m FROM human_asks WHERE batch_id=?').get(batchId)?.m || 0;
export const askBatchOpenCount = (tx: SqlDb, batchId: string) => tx.prepare("SELECT count(*) n FROM human_asks WHERE batch_id=? AND status IN ('pending','expired')").get(batchId)?.n || 0;
export const askBatchRows = (db: SqlDb, batchId: string) => db.prepare("SELECT * FROM human_asks WHERE batch_id=? ORDER BY seq, created_at").all(String(batchId || ''));
export const answerAskRow = (tx: SqlDb, answer: string, now: number, answeredBy: string | null, id: string) =>
  tx.prepare("UPDATE human_asks SET status='answered', answer=?, answered_at=?, answered_by_session=? WHERE id=?").run(answer, now, answeredBy, id);
export const expireAskRow = (tx: SqlDb, id: string) => tx.prepare("UPDATE human_asks SET status='expired' WHERE id=?").run(id);
export const sessionRefOf = (tx: SqlDb, id: SqlRow) => tx.prepare('SELECT session_id, role FROM agent_sessions WHERE id=?').get(id || '');
export const askTaskBatchIds = (db: SqlDb, taskId: SqlRow) => db.prepare("SELECT DISTINCT batch_id FROM human_asks WHERE task_id=? AND batch_id<>''").all(taskId).map((r: SqlRow) => r.batch_id);
export const askBatchActorRows = (db: SqlDb, batchId: string) => db.prepare('SELECT actor_session_id, actor_runtime_session_id FROM human_asks WHERE batch_id=?').all(batchId);
export const askRowOf = (db: SqlDb, messageId: string) => db.prepare('SELECT * FROM human_asks WHERE id=?').get(String(messageId));
export const nodeByTemplateKey = (db: SqlDb, taskId: SqlRow, key: string) => db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(taskId, key);
export const pendingConsultExists = (db: SqlDb, taskId: SqlRow, fromSessionId: SqlRow, targetNodeId: string) =>
  !!db.prepare("SELECT 1 FROM agent_consults WHERE task_id=? AND from_session_id=? AND target_node_id=? AND status='pending'").get(taskId, fromSessionId, targetNodeId);
export const latestCompletedRunSession = (db: SqlDb, nodeId: string) =>
  db.prepare("SELECT session_id FROM node_runs WHERE node_id=? AND status='completed' ORDER BY iteration DESC LIMIT 1").get(nodeId) ?? null;
export const sessionRowById = (db: SqlDb, id: SqlRow) => db.prepare('SELECT * FROM agent_sessions WHERE id=?').get(id);
export const nodeNameOf = (db: SqlDb, nodeId: SqlRow) => db.prepare('SELECT name FROM nodes WHERE id=?').get(nodeId || '')?.name || '';
export const taskL1SessionIdOf = (db: SqlDb, taskId: SqlRow) => db.prepare('SELECT l1_session_id FROM tasks WHERE id=?').get(taskId)?.l1_session_id ?? null;
export const replyConsultRow = (tx: SqlDb, reply: string, id: string) =>
  tx.prepare("UPDATE agent_consults SET status='replied', reply_text=?, replied_at=? WHERE id=?").run(reply.slice(0, 4000), Date.now(), id);
export const consultRowOf = (db: SqlDb, messageId: string) => db.prepare('SELECT * FROM agent_consults WHERE id=?').get(String(messageId));
