// Human/Agent interaction domain: askUser (成组登记), ask answer (整组一次入账/一次派发), expireAsk, notifyUser, consult, human gate.
import { randomUUID } from 'node:crypto';
import { assertCond, mustGet } from '../core/errors.js';
import { withImmediateTx } from '../core/db.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { enqueueDispatch } from '../dispatch.js';
import { getTaskById } from '../repo/task-repo.js';
import { askAnswerText, formatAskList, formatAskReceipt, normalizeAskQuestions, parseOptionTokens, parseStoredOptions } from '../../shared/ask-batch.js';
import { agentIdOfInstance, insertConsult, insertHumanAsk, insertTaskNotice, l1SessionOf, listConsultsForActor } from '../repo/collab-repo.js';

const ASK_TIMEOUT_MS = () => (Number(process.env.PILINE_ASK_TIMEOUT_MS) > 0 ? Number(process.env.PILINE_ASK_TIMEOUT_MS) : 86_400_000);
/** 提问登记后 Agent 的固定动作：清单作为回复正文输出并结束回合，不等待、不转述。 */
export const ASK_END_INSTRUCTION = '把 listText 原样作为本轮回复正文输出，然后立即结束回合。不要等待答案，不要把这条提问转述给 L1、L0 或其他 Agent；用户会在本对话直接回复，届时用 piline_ask_answer 一次入账整组答案，把 receipt 原样输出后继续工作。';
export const ASK_ANSWER_INSTRUCTION = '把 receipt 原样作为回复正文输出，然后依据答案继续工作；不要向上级或其他 Agent 转述。';
const getActorNode = (db: any, actor: any, nodeId: any) => mustGet(db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(String(nodeId), actor.taskId), 'node/not-found', 'Node not found.');
export const requireActorInstance = (actor: any, tool: string) =>
  assertCond(actor.agentId, 'actor/no-instance', `${tool}: 本会话未绑定 Agent 实例；请先由 L1 调用 piline_agent_bind 绑定后再使用。`, 409);

/** 组编号：任务号 + 该任务内按首发时间排的序号（如 T004-1），聊天正文、插件卡片与回执共用。 */
export function batchLabelOf(db: any, taskId: any, batchId: string): string {
  const rows = db.prepare("SELECT batch_id, MIN(created_at) firstAt FROM human_asks WHERE task_id=? AND batch_id<>'' GROUP BY batch_id ORDER BY firstAt, MIN(rowid)").all(taskId);
  const idx = rows.findIndex((r: any) => r.batch_id === batchId);
  return `${getTaskById(db, taskId).display_id || 'T'}-${idx >= 0 ? idx + 1 : rows.length + 1}`;
}
const openBatchOf = (tx: any, actor: any) => tx.prepare(
  "SELECT batch_id FROM human_asks WHERE task_id=? AND node_id IS ? AND actor_session_id=? AND status IN ('pending','expired') AND batch_id<>'' ORDER BY created_at DESC LIMIT 1",
).get(actor.taskId, actor.nodeId ?? null, actor.agentInstanceId || null);

/** 提问成组登记：同一任务 + 同一环节 + 同一发问 Agent 实例的未答问题自动并入同一组。不弹宿主控件、不阻塞。 */
export function askUserDomain(wctx: WorkspaceContext, actor: any, p: any) {
  requireActorInstance(actor, 'ask_user');
  const qs = normalizeAskQuestions(p);
  assertCond(qs.length && !qs.some((q: any) => !q.title), 'ask/question', 'every question needs a title (question 字段)。');
  const timeoutMs = ASK_TIMEOUT_MS();
  const res = withImmediateTx(wctx.db, tx => {
    const open = openBatchOf(tx, actor), batchId = open?.batch_id || randomUUID();
    const seqStart = (tx.prepare('SELECT MAX(seq) m FROM human_asks WHERE batch_id=?').get(batchId)?.m || 0) + 1;
    const ids = qs.map((q, i) => insertHumanAsk(tx, {
      taskId: actor.taskId, nodeId: actor.nodeId, actorAgentId: actor.agentId || null, actorInstanceId: actor.agentInstanceId || null, actorSessionId: actor.sessionId,
      question: q.title, detail: q.detail, options: q.options, multi: q.multi, batchId, seq: seqStart + i, timeoutAt: Date.now() + timeoutMs, status: 'pending',
    }));
    const total = tx.prepare("SELECT count(*) n FROM human_asks WHERE batch_id=? AND status IN ('pending','expired')").get(batchId)?.n || 0;
    const stored = qs.map((q, i) => ({ ...q, seq: seqStart + i }));
    return { ids, batchId, total, batchLabel: batchLabelOf(tx, actor.taskId, batchId), stored };
  });
  return {
    pending: true, batchId: res.batchId, batchLabel: res.batchLabel, messageIds: res.ids, messageId: res.ids[0],
    count: qs.length, totalInBatch: res.total, questions: res.stored.map((q: any) => ({ seq: q.seq, title: q.title })),
    listText: formatAskList(res.batchLabel, res.stored), replyTool: 'piline_ask_answer', instruction: ASK_END_INSTRUCTION,
  };
}

type BatchAnswerInput = { messageId?: string; seq?: number; selected?: string[]; text?: string };
/** 整组一次入账：组内每道未答题都必须有答案；面板作答时只压一条消息派发给发问 Agent。 */
export function answerBatchDomain(db: any, batchId: any, input: BatchAnswerInput[] = [], opts: { session?: any; via: 'panel' | 'actor' } , onChange: () => void) {
  const bid = String(batchId || '').trim();
  const rows = mustGet(bid && db.prepare("SELECT * FROM human_asks WHERE batch_id=? ORDER BY seq, created_at").all(bid), 'ask/not-found', 'Ask batch not found.');
  const byId = new Map<string, BatchAnswerInput>(), bySeq = new Map<number, BatchAnswerInput>();
  for (const a of input) { if (a?.messageId) byId.set(String(a.messageId), a); if (a?.seq) bySeq.set(Number(a.seq), a); }
  const plan: Array<{ row: any; answer: string; selected: string[]; text: string }> = rows.filter((r: any) => r.status !== 'answered').map((r: any) => {
    const a: BatchAnswerInput = byId.get(r.id) || bySeq.get(r.seq) || {}, options = parseStoredOptions(r.options_json);
    let selected = (Array.isArray(a.selected) ? a.selected : []).flatMap((s: any) => parseOptionTokens({ title: '', detail: '', multi: false, options }, s));
    selected = [...new Set(selected)]; if (!r.multi) selected = selected.slice(0, 1);
    const text = String(a.text ?? '').trim().slice(0, 2000);
    return { row: r, answer: askAnswerText(selected, text), selected, text };
  });
  assertCond(plan.length, 'ask/answered', 'This question batch has already been answered.', 409);
  /* D3-A（2026-12-13）：一组必须整组答完才入账。缺答时把这一组里**所有**还缺的题一次列全（用户可能一次问 9、10 道，
     只报第一道会让他来回试很多次），并带上组号与作答格式——Agent 把这段原样转给用户即可，不用自己猜。 */
  const label = batchLabelOf(db, rows[0].task_id, bid);
  const missing = plan.filter((p) => !p.answer);
  assertCond(!missing.length, 'ask/answer',
    `这组提问（${label}）还没有答完，暂时不能入账。还差 ${missing.length} 道：` +
    missing.map((p) => `第 ${p.row.seq} 题「${String(p.row.question || '').slice(0, 40)}」`).join('；') +
    `。请把这一组每一道题都答上（选项或文字均可）再提交，格式如 ${label}：1-A、2-BC、3 你的说明。`);
  const first = rows[0], batchLabel = batchLabelOf(db, first.task_id, bid), now = Date.now();
  const qs = rows.map((r: any) => ({ title: r.question, detail: r.detail || '', multi: !!r.multi, options: parseStoredOptions(r.options_json) }));
  const receipt = formatAskReceipt(batchLabel, plan.map(({ row, selected, text }) => ({ seq: row.seq, selected, text })), qs);
  withImmediateTx(db, tx => {
    for (const { row, answer } of plan) tx.prepare("UPDATE human_asks SET status='answered', answer=?, answered_at=?, answered_by_session=? WHERE id=?").run(answer, now, opts.session ? String(opts.session) : null, row.id);
    const target = tx.prepare('SELECT session_id, role FROM agent_sessions WHERE id=?').get(first.actor_session_id || '');
    const self = opts.via === 'actor' || (opts.session && target?.session_id && String(opts.session) === String(target.session_id));
    if (target?.session_id && !self) {
      enqueueDispatch(tx, {
        taskId: first.task_id, nodeId: first.node_id, targetSessionId: target.session_id, targetRole: target.role === 'L1' ? 'L1' : 'L2', type: 'ask.answered', causeId: `ask:${bid}`,
        payload: { messageId: bid, batchLabel, receipt, via: 'panel', instruction: '用户已在 PiLine 插件页回答，请据此继续工作，不要转述。', answers: plan.map(({ row, answer }) => ({ seq: row.seq, title: row.question, answer })) },
        actorSession: opts.session || null,
      });
    }
  });
  onChange();
  return { ok: true, batchId: bid, batchLabel, answered: plan.length, receipt };
}

/** 聊天内作答入账（piline_ask_answer）：只有发问的 Agent 实例可入账；答案按题号给出，选项可用字母（多选连写如 AC）或选项文字。 */
/** 「忽略」一张询问卡（Geeson D2-A，2026-12-13）：人在聊天里把事聊开了、Agent 却忘了调入账工具时，给卡片一个出口。
 *  human_asks.status 有 CHECK 约束（pending/answered/expired），不为此加迁移；忽略记为一条**带标记的答案**——
 *  卡片消失、发问 Agent 收到回复并看出是人工忽略，记录仍然真实。 */
export function ignoreAskBatchDomain(db: any, batchId: any, note: string, session: string | null, onChange: () => void) {
  const rows = mustGet(db.prepare("SELECT * FROM human_asks WHERE batch_id=? ORDER BY seq, created_at").all(String(batchId || '')), 'ask/not-found', 'Ask batch not found.');
  const open = rows.filter((r: any) => r.status !== 'answered');
  assertCond(open.length, 'ask/answered', 'This question batch has already been answered.', 409);
  const first = rows[0], now = Date.now(), answer = `（人工忽略${note ? `：${String(note).slice(0, 200)}` : '，未作答'}）`;
  withImmediateTx(db, tx => {
    for (const r of open) tx.prepare("UPDATE human_asks SET status='answered', answer=?, answered_at=?, answered_by_session=? WHERE id=?").run(answer, now, session ? String(session) : null, r.id);
    const target = tx.prepare('SELECT session_id, role FROM agent_sessions WHERE id=?').get(first.actor_session_id);
    if (target?.session_id) enqueueDispatch(tx, { taskId: first.task_id, nodeId: first.node_id, targetSessionId: target.session_id, targetRole: target.role === 'L1' ? 'L1' : 'L2', type: 'ask.answered', causeId: `ignore:${String(batchId)}:${now}`,
      payload: { messageId: first.id, ignored: true, batchId, answer, note: String(note || '').slice(0, 300), count: open.length, instruction: '用户在插件页忽略了这组提问（没有作答）。不要再追问这组问题；按你的最佳判断继续，做不下去就停下并说明。' } });
  });
  onChange();
  return { batchId, ignored: open.length, answer };
}

export function answerBatchFromChatDomain(db: any, actor: any, p: any, onChange: () => void) {
  requireActorInstance(actor, 'ask_answer');
  const key = String(p?.batchId || p?.batchLabel || '').trim();
  assertCond(key, 'ask/batch', 'batchId 或 batchLabel 必填（例如 T004-1）。');
  const ids = db.prepare("SELECT DISTINCT batch_id FROM human_asks WHERE task_id=? AND batch_id<>''").all(actor.taskId).map((r: any) => r.batch_id);
  const batchId = ids.find((id: string) => id === key) || ids.find((id: string) => batchLabelOf(db, actor.taskId, id) === key);
  const rows = mustGet(batchId && db.prepare('SELECT actor_session_id, actor_runtime_session_id FROM human_asks WHERE batch_id=?').all(batchId), 'ask/not-found', `没有找到这组提问：${key}`);
  assertCond(rows.some((r: any) => (r.actor_session_id && r.actor_session_id === actor.agentInstanceId) || (r.actor_runtime_session_id && r.actor_runtime_session_id === actor.sessionId)), 'ask/not-asker', '只有发出这组提问的 Agent 可以入账。', 403);
  const stored = db.prepare('SELECT * FROM human_asks WHERE batch_id=? ORDER BY seq, created_at').all(batchId);
  const input: BatchAnswerInput[] = (Array.isArray(p?.answers) ? p.answers : []).map((a: any) => {
    const row = stored.find((r: any) => r.seq === Number(a?.n || a?.seq)), options = parseStoredOptions(row?.options_json || '[]');
    const q = { title: '', detail: '', multi: false, options };
    /* 数组逐项解析：标签本身可能含空格，join(' ') 后再拆分会把多个完整标签粘碎。 */
    let selected = (Array.isArray(a?.options) ? a.options : [a?.options]).flatMap((t: any) => parseOptionTokens(q, t));
    if (!row?.multi) selected = selected.slice(0, 1);
    return { seq: row?.seq, selected, text: String(a?.text ?? a?.value ?? '').trim() };
  });
  const res = answerBatchDomain(db, batchId, input, { via: 'actor' }, onChange);
  return { ...res, instruction: ASK_ANSWER_INSTRUCTION };
}

/** 单题入账（兼容旧入口）：面板整组提交走 answerBatchDomain，这里只服务 ask.answer。 */
export function answerAskDomain(db: any, messageId: string, answer: any, session: string | null, onChange: () => void) {
  const row = mustGet(db.prepare('SELECT * FROM human_asks WHERE id=?').get(String(messageId)), 'ask/not-found', 'Ask message not found.');
  assertCond(row.status !== 'answered', 'ask/answered', 'This question has already been answered.', 409);
  const text = String(answer ?? '').trim(), wasExpired = row.status === 'expired';
  assertCond(text, 'ask/answer', 'answer is required.');
  withImmediateTx(db, tx => {
    tx.prepare("UPDATE human_asks SET status='answered', answer=?, answered_at=?, answered_by_session=? WHERE id=?").run(text.slice(0, 2000), Date.now(), session ? String(session) : null, row.id);
    const from = row.actor_session_id ? tx.prepare('SELECT session_id, role FROM agent_sessions WHERE id=?').get(row.actor_session_id) : null;
    if (from?.session_id && (!session || String(session) !== String(from.session_id))) {
      enqueueDispatch(tx, {
        taskId: row.task_id, nodeId: row.node_id, targetSessionId: from.session_id, targetRole: from.role === 'L1' ? 'L1' : 'L2',
        type: 'ask.answered', causeId: `ask:${row.id}`, payload: { messageId: row.id, question: String(row.question || '').slice(0, 300), answer: text.slice(0, 500), instruction: '用户已在 PiLine 插件页回答，请据此继续工作，不要转述。' }, actorSession: session || null,
      });
    }
  });
  onChange();
  return { ok: true, messageId: row.id, answer: text.slice(0, 2000), late: wasExpired };
}
export function expireAskDomain(db: any, messageId: string, onChange: () => void) {
  const row = mustGet(db.prepare('SELECT * FROM human_asks WHERE id=?').get(String(messageId)), 'ask/not-found', 'Ask message not found.');
  if (row.status !== 'pending') return { expired: row.status === 'expired' };
  withImmediateTx(db, tx => {
    tx.prepare("UPDATE human_asks SET status='expired' WHERE id=?").run(row.id);
    insertTaskNotice(tx, { taskId: row.task_id, nodeId: row.node_id, actorSessionId: 'engine', kind: 'escalate', level: 'warn', title: `提问已超时未答：${String(row.question || '').slice(0, 150)}（收件箱仍可补答）` });
  });
  onChange(); return { expired: true };
}
export function notifyUserDomain(wctx: WorkspaceContext, actor: any, p: any, onChange: () => void) {
  requireActorInstance(actor, 'notify_user');
  const title = String(p.title || '').trim(), level = String(p.level || 'info').trim() || 'info';
  assertCond(title, 'notify/title', 'title is required.');
  assertCond(['info', 'warn'].includes(level), 'notify/level', 'level must be info | warn.');
  const id = withImmediateTx(wctx.db, tx => insertTaskNotice(tx, { taskId: actor.taskId, nodeId: actor.nodeId, actorAgentId: actor.agentId || null, actorInstanceId: actor.agentInstanceId || null, actorSessionId: actor.sessionId, kind: 'notify', level, title: `[${level}] ${title}`, body: String(p.body || '').trim().slice(0, 4000) }));
  onChange(); return { ok: true, messageId: id };
}

export function consultDomain(wctx: WorkspaceContext, actor: any, p: any, onChange: () => void) {
  requireActorInstance(actor, 'consult');
  const targetKey = String(p.targetNodeKey || '').trim(), question = String(p.question || '').trim(), note = String(p.note || '').trim().slice(0, 1000);
  assertCond(targetKey, 'consult/target', 'targetNodeKey is required.');
  assertCond(question, 'consult/question', 'question is required.');
  const t = getTaskById(wctx.db, actor.taskId), target = mustGet(wctx.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(t.id, targetKey), 'consult/target', `Target node ${targetKey} not found in this task.`);
  assertCond(!wctx.db.prepare("SELECT 1 FROM agent_consults WHERE task_id=? AND from_session_id=? AND target_node_id=? AND status='pending'").get(t.id, actor.agentInstanceId || '', target.id), 'consult/open', 'You already have an unanswered consult to this node.', 409);
  const latestRun = mustGet(wctx.db.prepare("SELECT session_id FROM node_runs WHERE node_id=? AND status='completed' ORDER BY iteration DESC LIMIT 1").get(target.id), 'consult/no-output', `Target node ${targetKey} has no completed attempt to consult.`, 409);
  const res = withImmediateTx(wctx.db, tx => {
    const inst = latestRun.session_id ? tx.prepare('SELECT * FROM agent_sessions WHERE id=?').get(latestRun.session_id) : null, routable = Boolean(inst?.session_id && !['closed', 'failed', 'planned'].includes(inst.status));
    const id = insertConsult(tx, {
      rootSessionId: t.root_session_id, taskId: t.id, fromNodeId: actor.nodeId || null, fromAgentId: actor.agentId || agentIdOfInstance(tx, actor.agentInstanceId),
      fromInstanceId: actor.agentInstanceId || null, fromSessionId: actor.sessionId || null, targetNodeId: target.id,
      ...(routable ? { targetAgentId: inst.agent_id || null, targetInstanceId: inst.id, targetSessionId: inst.session_id } : {}),
      question: (note ? `${question}（${note}）` : question).slice(0, 2000), status: routable ? 'pending' : 'unroutable',
    });
    if (routable) enqueueDispatch(tx, {
      taskId: t.id, nodeId: target.id, targetSessionId: inst.session_id, targetRole: inst.id === t.l1_session_id ? 'L1' : 'L2', type: 'consult.incoming', causeId: `consult:${id}`,
      payload: { messageId: id, question: question.slice(0, 500), fromNodeName: tx.prepare('SELECT name FROM nodes WHERE id=?').get(actor.nodeId || '')?.name || '', targetNodeName: target.name },
    });
    /* v0.4.0 消息机制：询问路由失败不再叫醒 L1；提问方会拿到 status:'unroutable'，由它自己决定下一步。 */
    return { messageId: id, status: routable ? 'pending' : 'unroutable' };
  });
  onChange(); return res;
}
export function consultReplyDomain(wctx: WorkspaceContext, actor: any, p: any, onChange: () => void) {
  const row = mustGet(wctx.db.prepare('SELECT * FROM agent_consults WHERE id=?').get(String(p.messageId || '')), 'consult/not-found', 'Consult message not found.');
  assertCond(row.status !== 'replied', 'consult/replied', 'This consult has already been replied to.', 409);
  assertCond(actor.sessionId === row.target_runtime_session_id || (actor.nodeId && actor.nodeId === row.target_node_id), 'consult/not-routed', 'Only the routed session may reply to this consult.', 403);
  const reply = String(p.reply || '').trim();
  assertCond(reply, 'consult/reply', 'reply is required.');
  const asker = row.from_session_id ? wctx.db.prepare('SELECT * FROM agent_sessions WHERE id=?').get(row.from_session_id) : null;
  withImmediateTx(wctx.db, tx => {
    tx.prepare("UPDATE agent_consults SET status='replied', reply_text=?, replied_at=? WHERE id=?").run(reply.slice(0, 4000), Date.now(), row.id);
    if (asker?.session_id) {
      const target = row.target_node_id ? tx.prepare('SELECT name FROM nodes WHERE id=?').get(row.target_node_id) : null;
      const isL1 = asker.id === tx.prepare('SELECT l1_session_id FROM tasks WHERE id=?').get(row.task_id)?.l1_session_id;
      enqueueDispatch(tx, {
        taskId: row.task_id, nodeId: row.target_node_id, targetSessionId: asker.session_id, targetRole: isL1 ? 'L1' : 'L2', type: 'consult.answered', causeId: `consult:${row.id}`,
        payload: { messageId: row.id, question: String(row.question || '').slice(0, 300), reply: reply.slice(0, 500), targetNodeName: target?.name || '' }, actorSession: actor.sessionId,
      });
    }
  });
  onChange(); return { ok: true, messageId: row.id, status: 'replied' };
}
export const consultGetDomain = (wctx: WorkspaceContext, actor: any, p: any = {}) => ({ consults: listConsultsForActor(wctx.db, actor.agentInstanceId || '', actor.sessionId, p.messageId) });

/** 人工闸门：只接受明确裁决（verdict）。聊天侧不再出控件；未带裁决时告知去 PiLine 插件页的待决策卡片处理。 */
export function runHumanGateDomain(wctx: WorkspaceContext, actor: any, args: any, applyGate: (p: any) => any) {
  const n = getActorNode(wctx.db, actor, args.nodeId), spoken = String(args.verdict || '').trim();
  assertCond(n.kind === 'human' || n.kind === 'collab', 'gate/not-human', '人工闸门只适用于 human 或 collab Node。');
  if (!spoken) return { pending: true, taskId: actor.taskId, nodeId: n.id, instruction: '人工裁决在 PiLine 插件页的「待决策」卡片里完成。把验收结论写进 note 的 verdict 后结束回合即可，不要等待，也不要转述。' };
  assertCond(['approve', 'rework', 'abort'].includes(spoken), 'gate/verdict', 'verdict must be approve | rework | abort.');
  return { verdict: spoken, source: 'spoken', applied: applyGate({ taskId: actor.taskId, nodeId: n.id, verdict: spoken, sessionId: actor.sessionId }) };
}
