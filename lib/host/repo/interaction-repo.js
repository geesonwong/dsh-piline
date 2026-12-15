const nodeOfTask = (db, nodeId, taskId) => db.prepare("SELECT * FROM nodes WHERE id=? AND task_id=?").get(String(nodeId), taskId);
const askBatchLabels = (db, taskId) => db.prepare("SELECT batch_id, MIN(created_at) firstAt FROM human_asks WHERE task_id=? AND batch_id<>'' GROUP BY batch_id ORDER BY firstAt, MIN(rowid)").all(taskId);
const openBatchIdOf = (tx, taskId, nodeId, agentInstanceId) => tx.prepare("SELECT batch_id FROM human_asks WHERE task_id=? AND node_id IS ? AND actor_session_id=? AND status IN ('pending','expired') AND batch_id<>'' ORDER BY created_at DESC LIMIT 1").get(taskId, nodeId ?? null, agentInstanceId || null);
const askBatchMaxSeq = (tx, batchId) => tx.prepare("SELECT MAX(seq) m FROM human_asks WHERE batch_id=?").get(batchId)?.m || 0;
const askBatchOpenCount = (tx, batchId) => tx.prepare("SELECT count(*) n FROM human_asks WHERE batch_id=? AND status IN ('pending','expired')").get(batchId)?.n || 0;
const askBatchRows = (db, batchId) => db.prepare("SELECT * FROM human_asks WHERE batch_id=? ORDER BY seq, created_at").all(String(batchId || ""));
const answerAskRow = (tx, answer, now, answeredBy, id) => tx.prepare("UPDATE human_asks SET status='answered', answer=?, answered_at=?, answered_by_session=? WHERE id=?").run(answer, now, answeredBy, id);
const expireAskRow = (tx, id) => tx.prepare("UPDATE human_asks SET status='expired' WHERE id=?").run(id);
const sessionRefOf = (tx, id) => tx.prepare("SELECT session_id, role FROM agent_sessions WHERE id=?").get(id || "");
const askTaskBatchIds = (db, taskId) => db.prepare("SELECT DISTINCT batch_id FROM human_asks WHERE task_id=? AND batch_id<>''").all(taskId).map((r) => r.batch_id);
const askBatchActorRows = (db, batchId) => db.prepare("SELECT actor_session_id, actor_runtime_session_id FROM human_asks WHERE batch_id=?").all(batchId);
const askRowOf = (db, messageId) => db.prepare("SELECT * FROM human_asks WHERE id=?").get(String(messageId));
const nodeByTemplateKey = (db, taskId, key) => db.prepare("SELECT * FROM nodes WHERE task_id=? AND template_node_key=?").get(taskId, key);
const pendingConsultExists = (db, taskId, fromSessionId, targetNodeId) => !!db.prepare("SELECT 1 FROM agent_consults WHERE task_id=? AND from_session_id=? AND target_node_id=? AND status='pending'").get(taskId, fromSessionId, targetNodeId);
const latestCompletedRunSession = (db, nodeId) => db.prepare("SELECT session_id FROM node_runs WHERE node_id=? AND status='completed' ORDER BY iteration DESC LIMIT 1").get(nodeId) ?? null;
const sessionRowById = (db, id) => db.prepare("SELECT * FROM agent_sessions WHERE id=?").get(id);
const nodeNameOf = (db, nodeId) => db.prepare("SELECT name FROM nodes WHERE id=?").get(nodeId || "")?.name || "";
const taskL1SessionIdOf = (db, taskId) => db.prepare("SELECT l1_session_id FROM tasks WHERE id=?").get(taskId)?.l1_session_id ?? null;
const replyConsultRow = (tx, reply, id) => tx.prepare("UPDATE agent_consults SET status='replied', reply_text=?, replied_at=? WHERE id=?").run(reply.slice(0, 4e3), Date.now(), id);
const consultRowOf = (db, messageId) => db.prepare("SELECT * FROM agent_consults WHERE id=?").get(String(messageId));
export {
  answerAskRow,
  askBatchActorRows,
  askBatchLabels,
  askBatchMaxSeq,
  askBatchOpenCount,
  askBatchRows,
  askRowOf,
  askTaskBatchIds,
  consultRowOf,
  expireAskRow,
  latestCompletedRunSession,
  nodeByTemplateKey,
  nodeNameOf,
  nodeOfTask,
  openBatchIdOf,
  pendingConsultExists,
  replyConsultRow,
  sessionRefOf,
  sessionRowById,
  taskL1SessionIdOf
};
