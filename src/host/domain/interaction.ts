// Human/Agent interaction domain: unified single/multi-question ask flow (with
// waiter wakeups & cancelable timers), answerAsk, expireAsk, notifyUser,
// consult / reply / get, plus human card & human gate sunken out of tools.ts.

import { PilineError } from '../core/errors.js';
import { withImmediateTx } from '../core/db.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { enqueueDispatch } from '../dispatch.js';
import { getTaskById, listReworkTargets } from '../repo/task-repo.js';
import {
  agentIdOfInstance, insertConsult, insertHumanAsk, insertTaskNotice,
  l1SessionOf, listConsultsForActor,
} from '../repo/collab-repo.js';

const ASK_WAKE = { pilineAskWake: true };

export function requireActorInstance(actor: any, tool: string) {
  if (!actor.agentInstanceId) {
    throw new PilineError('actor/no-instance', `${tool}: 本会话未绑定 Agent 实例；请先由 L1 调用 piline_agent_bind 绑定后再使用。`, 409);
  }
}

function normalizeQuestions(p: any) {
  const isMultiQ = Array.isArray(p.questions) && p.questions.length > 1;
  const rawList = isMultiQ ? (p.questions as any[]).slice(0, 5) : [p];
  const qs = rawList.map(q => ({
    question: String(q?.question || '').trim(),
    options: (Array.isArray(q?.options) ? q.options : []).map((o: any) => (
      typeof o === 'string'
        ? { label: o.trim().slice(0, 200), description: '' }
        : { label: String(o?.label ?? '').trim().slice(0, 200), description: String(o?.description || '').trim().slice(0, 200) }
    )).filter((o: any) => o.label).slice(0, 8),
    multi: q?.multi === true || q?.multi === 1,
    note: String(q?.note || '').trim().slice(0, 1000),
  }));
  if (qs.some(q => !q.question)) {
    throw new PilineError('ask/question', isMultiQ ? 'every question needs its question text.' : 'question is required.');
  }
  return { isMultiQ, header: String(p.header || 'PiLine 提问').trim().slice(0, 40) || 'PiLine 提问', qs };
}

function extractAnswer(picked: any, multi: boolean): string {
  const selected = Array.isArray(picked?.selected) ? picked.selected : (picked?.selected ? [picked.selected] : []);
  return selected.length
    ? (multi ? JSON.stringify(selected) : selected.join('；'))
    : String(picked?.text ?? picked?.value ?? '').trim();
}

/* Unified single-question & multi-question ask flow. */
export async function askUserDomain(
  wctx: WorkspaceContext,
  actor: any,
  p: any,
  exec: any,
  runtime: any,
  askWaiters: Map<string, (v: any) => void>,
  onChange: () => void,
) {
  requireActorInstance(actor, 'ask_user');
  const { isMultiQ, header, qs } = normalizeQuestions(p);
  const timeoutMs = Number(process.env.PILINE_ASK_TIMEOUT_MS) > 0 ? Number(process.env.PILINE_ASK_TIMEOUT_MS) : 24 * 60 * 60 * 1000;
  const now = Date.now();
  const ids: string[] = withImmediateTx(wctx.db, tx => qs.map(q => insertHumanAsk(tx, {
    taskId: actor.taskId, nodeId: actor.nodeId, actorAgentId: actor.agentId || null,
    actorInstanceId: actor.agentInstanceId || null, actorSessionId: actor.sessionId,
    question: q.note ? `${q.question}（${q.note}）` : q.question,
    options: q.options.map((o: any) => o.label), multi: q.multi ? 1 : 0, timeoutAt: now + timeoutMs, status: 'pending',
  })));
  onChange();

  const rowOf = (id: string) => (wctx.db.prepare('SELECT status,answer FROM human_asks WHERE id=?').get(id) || {});
  const idResult = isMultiQ ? { messageIds: ids } : { messageId: ids[0] };
  const uq = runtime?.userQuestions;
  if (!uq?.ask) {
    return { pending: true, ...idResult, reason: '问题已进入待决策收件箱，答案到达后会以消息推送给你；期间可继续做不依赖答案的工作。' };
  }

  const allInbox = Promise.all(ids.map(id => new Promise(resolve => { askWaiters.set(id, resolve); })));
  let timerHandle: any = null;
  const timerPromise = new Promise<string>(resolve => {
    timerHandle = setTimeout(() => resolve('timeout'), timeoutMs);
    if (typeof timerHandle?.unref === 'function') timerHandle.unref();
  });
  const cleanup = () => {
    if (timerHandle) { clearTimeout(timerHandle); timerHandle = null; }
    for (const id of ids) askWaiters.delete(id);
  };

  let raced: any;
  try {
    raced = await Promise.race([
      uq.ask({
        questions: qs.map((q, i) => ({
          id: isMultiQ ? 'q' + i : 'ask', question: q.question, header, multiSelect: q.multi,
          ...(q.note ? { detail: q.note } : {}),
          ...(q.options.length ? { options: q.options.map((o: any) => (isMultiQ ? { label: o.label, description: o.description || undefined } : { label: o.label })) } : {}),
        })),
        agent: exec?.agent || null, signal: exec?.signal,
      }),
      timerPromise,
      allInbox.then(() => ASK_WAKE),
    ]);
  } catch (error: any) {
    cleanup();
    return {
      pending: true, ...idResult,
      reason: `问题已进入待决策收件箱，答案到达后会以消息推送给你；期间可继续做不依赖答案的工作。（交互提问未送达：${String(error?.message || error).slice(0, 150)}）`,
    };
  } finally {
    if (timerHandle) { clearTimeout(timerHandle); timerHandle = null; }
  }

  if (raced === ASK_WAKE) {
    cleanup();
    return isMultiQ
      ? { ok: true, messageIds: ids, answers: ids.map(id => rowOf(id).answer || ''), via: 'inbox' }
      : { ok: true, messageId: ids[0], answer: rowOf(ids[0]).answer || '', via: 'inbox' };
  }
  if (raced === 'timeout') {
    cleanup();
    if (!isMultiQ && rowOf(ids[0]).status === 'answered') {
      return { ok: true, messageId: ids[0], answer: rowOf(ids[0]).answer || '' };
    }
    for (const id of ids) if (rowOf(id).status !== 'answered') expireAskDomain(wctx.db, id, onChange);
    return { timeout: true, ...idResult };
  }

  const answers = qs.map((q, i) => {
    const picked = (isMultiQ && raced?.answers?.find((a: any) => a && a.id === 'q' + i)) || raced?.answers?.[i];
    return extractAnswer(picked, q.multi);
  });
  if (!isMultiQ) {
    if (rowOf(ids[0]).status === 'answered') {
      cleanup();
      return { ok: true, messageId: ids[0], answer: rowOf(ids[0]).answer || '', via: 'inbox' };
    }
    const res = answerAskDomain(wctx.db, ids[0], answers[0], actor.sessionId, askWaiters, onChange);
    cleanup();
    return res;
  }
  for (let i = 0; i < ids.length; i++) {
    if (rowOf(ids[i]).status === 'answered' || !answers[i]) continue;
    answerAskDomain(wctx.db, ids[i], answers[i], actor.sessionId, askWaiters, onChange);
  }
  cleanup();
  return { ok: true, messageIds: ids, answers: ids.map(id => rowOf(id).answer || '') };
}

export function answerAskDomain(db: any, messageId: string, answer: any, session: string | null, askWaiters: Map<string, (v: any) => void>, onChange: () => void) {
  const row = db.prepare('SELECT * FROM human_asks WHERE id=?').get(String(messageId));
  if (!row) throw new PilineError('ask/not-found', 'Ask message not found.', 404);
  if (row.status === 'answered') throw new PilineError('ask/answered', 'This question has already been answered.', 409);
  const text = String(answer ?? '').trim();
  if (!text) throw new PilineError('ask/answer', 'answer is required.');
  const wasExpired = row.status === 'expired';
  withImmediateTx(db, tx => {
    tx.prepare("UPDATE human_asks SET status='answered', answer=?, answered_at=?, answered_by_session=? WHERE id=?")
      .run(text.slice(0, 2000), Date.now(), session ? String(session) : null, row.id);
    if (row.actor_agent_instance_id && (wasExpired || (row.status === 'pending' && !askWaiters.has(row.id)))) {
      const from = tx.prepare('SELECT session_id,kind FROM agent_instances WHERE id=?').get(row.actor_agent_instance_id);
      if (from?.session_id) {
        enqueueDispatch(tx, {
          taskId: row.task_id, nodeId: row.node_id, targetSessionId: from.session_id,
          targetRole: from.kind === 'L1' ? 'L1' : 'L2', type: 'ask.answered', causeId: `ask:${row.id}`,
          payload: { messageId: row.id, question: String(row.question || '').slice(0, 300), answer: text.slice(0, 500) },
          actorSession: session || null,
        });
      }
    }
  });
  const finalAnswer = db.prepare('SELECT answer FROM human_asks WHERE id=?').get(row.id)?.answer || text.slice(0, 2000);
  const waiter = askWaiters.get(row.id);
  if (waiter) {
    askWaiters.delete(row.id);
    try { waiter({ fromWaiter: true, answer: finalAnswer }); } catch {}
  }
  onChange();
  return { ok: true, messageId: row.id, answer: finalAnswer, late: wasExpired };
}

export function expireAskDomain(db: any, messageId: string, onChange: () => void) {
  const row = db.prepare('SELECT * FROM human_asks WHERE id=?').get(String(messageId));
  if (!row) throw new PilineError('ask/not-found', 'Ask message not found.', 404);
  if (row.status !== 'pending') return { expired: row.status === 'expired' };
  withImmediateTx(db, tx => {
    tx.prepare("UPDATE human_asks SET status='expired' WHERE id=?").run(row.id);
    insertTaskNotice(tx, {
      taskId: row.task_id, nodeId: row.node_id, actorSessionId: 'engine', kind: 'escalate', level: 'warn',
      title: `提问已超时未答：${String(row.question || '').slice(0, 150)}（收件箱仍可补答）`,
    });
  });
  onChange();
  return { expired: true };
}

export function notifyUserDomain(wctx: WorkspaceContext, actor: any, p: any, onChange: () => void) {
  requireActorInstance(actor, 'notify_user');
  const title = String(p.title || '').trim();
  if (!title) throw new PilineError('notify/title', 'title is required.');
  const level = String(p.level || 'info').trim() || 'info';
  if (!['info', 'warn'].includes(level)) throw new PilineError('notify/level', 'level must be info | warn.');
  const id = withImmediateTx(wctx.db, tx => insertTaskNotice(tx, {
    taskId: actor.taskId, nodeId: actor.nodeId, actorAgentId: actor.agentId || null,
    actorInstanceId: actor.agentInstanceId || null, actorSessionId: actor.sessionId,
    kind: 'notify', level, title: `[${level}] ${title}`, body: String(p.body || '').trim().slice(0, 4000),
  }));
  onChange();
  return { ok: true, messageId: id };
}

export function consultDomain(wctx: WorkspaceContext, actor: any, p: any, onChange: () => void) {
  requireActorInstance(actor, 'consult');
  const targetKey = String(p.targetNodeKey || '').trim();
  if (!targetKey) throw new PilineError('consult/target', 'targetNodeKey is required.');
  const question = String(p.question || '').trim();
  if (!question) throw new PilineError('consult/question', 'question is required.');
  const note = String(p.note || '').trim().slice(0, 1000);
  const t = getTaskById(wctx.db, actor.taskId);
  const target = wctx.db.prepare('SELECT * FROM nodes WHERE task_id=? AND template_node_key=?').get(t.id, targetKey);
  if (!target) throw new PilineError('consult/target', `Target node ${targetKey} not found in this task.`, 404);
  if (wctx.db.prepare("SELECT id FROM agent_consults WHERE task_id=? AND from_agent_instance_id=? AND target_node_id=? AND status='pending'").get(t.id, actor.agentInstanceId || '', target.id)) {
    throw new PilineError('consult/open', 'You already have an unanswered consult to this node.', 409);
  }
  const latestRun = wctx.db.prepare("SELECT agent_instance_id FROM node_runs WHERE node_id=? AND status='completed' ORDER BY iteration DESC LIMIT 1").get(target.id);
  if (!latestRun) throw new PilineError('consult/no-output', `Target node ${targetKey} has no completed attempt to consult.`, 409);

  const res = withImmediateTx(wctx.db, tx => {
    const inst = latestRun.agent_instance_id ? tx.prepare('SELECT * FROM agent_instances WHERE id=?').get(latestRun.agent_instance_id) : null;
    const routable = Boolean(inst?.session_id && inst.status === 'active');
    const fromAgentId = actor.agentId || agentIdOfInstance(tx, actor.agentInstanceId);
    const fullQuestion = (note ? `${question}（${note}）` : question).slice(0, 2000);
    const id = insertConsult(tx, {
      rootSessionId: t.root_session_id, taskId: t.id, fromNodeId: actor.nodeId || null,
      fromAgentId, fromInstanceId: actor.agentInstanceId || null, fromSessionId: actor.sessionId || null,
      targetNodeId: target.id,
      ...(routable ? { targetAgentId: inst.agent_id || null, targetInstanceId: inst.id, targetSessionId: inst.session_id } : {}),
      question: fullQuestion, status: routable ? 'pending' : 'unroutable',
    });
    if (routable) {
      enqueueDispatch(tx, {
        taskId: t.id, nodeId: target.id, targetSessionId: inst.session_id,
        targetRole: inst.id === t.l1_agent_instance_id ? 'L1' : 'L2', type: 'consult.incoming', causeId: `consult:${id}`,
        payload: { messageId: id, question: question.slice(0, 500), fromNodeName: tx.prepare('SELECT name FROM nodes WHERE id=?').get(actor.nodeId || '')?.name || '', targetNodeName: target.name },
      });
    } else {
      const l1 = l1SessionOf(tx, t.id);
      if (l1) enqueueDispatch(tx, {
        taskId: t.id, nodeId: target.id, targetSessionId: l1, targetRole: 'L1', type: 'node.needsInstance',
        causeId: `consult:${id}`, payload: { messageId: id, targetNodeName: target.name, reason: 'consult-unroutable' }, actorSession: actor.sessionId,
      });
    }
    return { messageId: id, status: routable ? 'pending' : 'unroutable' };
  });
  onChange();
  return res;
}

export function consultReplyDomain(wctx: WorkspaceContext, actor: any, p: any, onChange: () => void) {
  const row = wctx.db.prepare('SELECT * FROM agent_consults WHERE id=?').get(String(p.messageId || ''));
  if (!row) throw new PilineError('consult/not-found', 'Consult message not found.', 404);
  if (row.status === 'replied') throw new PilineError('consult/replied', 'This consult has already been replied to.', 409);
  if (actor.sessionId !== row.target_session_id && !(actor.nodeId && actor.nodeId === row.target_node_id)) {
    throw new PilineError('consult/not-routed', 'Only the routed session may reply to this consult.', 403);
  }
  const reply = String(p.reply || '').trim();
  if (!reply) throw new PilineError('consult/reply', 'reply is required.');
  const asker = row.from_agent_instance_id ? wctx.db.prepare('SELECT * FROM agent_instances WHERE id=?').get(row.from_agent_instance_id) : null;
  withImmediateTx(wctx.db, tx => {
    tx.prepare("UPDATE agent_consults SET status='replied', reply_text=?, replied_at=? WHERE id=?").run(reply.slice(0, 4000), Date.now(), row.id);
    if (asker?.session_id) {
      const target = row.target_node_id ? tx.prepare('SELECT name FROM nodes WHERE id=?').get(row.target_node_id) : null;
      const isL1 = asker.id === tx.prepare('SELECT l1_agent_instance_id FROM tasks WHERE id=?').get(row.task_id)?.l1_agent_instance_id;
      enqueueDispatch(tx, {
        taskId: row.task_id, nodeId: row.target_node_id, targetSessionId: asker.session_id,
        targetRole: isL1 ? 'L1' : 'L2', type: 'consult.answered', causeId: `consult:${row.id}`,
        payload: { messageId: row.id, question: String(row.question || '').slice(0, 300), reply: reply.slice(0, 500), targetNodeName: target?.name || '' },
        actorSession: actor.sessionId,
      });
    }
  });
  onChange();
  return { ok: true, messageId: row.id, status: 'replied' };
}

export const consultGetDomain = (wctx: WorkspaceContext, actor: any, p: any = {}) =>
  ({ consults: listConsultsForActor(wctx.db, actor.agentInstanceId || '', actor.sessionId, p.messageId) });

export async function sendHumanCardDomain(wctx: WorkspaceContext, actor: any, args: any, exec: any, runtime: any) {
  const n = wctx.db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(String(args.nodeId), actor.taskId);
  if (!n) throw new PilineError('node/not-found', 'Node not found.', 404);
  if (n.kind !== 'human') throw new PilineError('gate/not-human', '人工闸门只适用于 human Node。', 400);
  const sub = runtime?.subagents;
  const root = sub?.rootOf?.(exec?.agent);
  if (!sub?.sendMessage || !root) return { requested: false, reason: 'subagent 运行时不可用' };
  const fence = '```action-card\n' + JSON.stringify({
    action: 'piline_gate',
    title: String(args.title || `人工节点「${n.name}」待裁决`),
    brief: String(args.brief || '请选择通过、打回或终止；选择后会写回 PiLine。'),
    details: { taskId: actor.taskId, nodeId: n.id, options: ['approve', 'rework', 'abort'], reworkTargets: listReworkTargets(wctx.db, actor.taskId, n.id) },
  }) + '\n```';
  const text = `PiLine 人工闸门需要用户裁决：Task ${actor.taskId} / Node ${n.name}。\n\n请在最终回答中原样输出下面这个 fenced block（放在顶层，不要增删 JSON 字段；这是给用户点选的 Action Card）：\n\n${fence}`;
  await sub.sendMessage(exec.agent, root.id, [{ type: 'text', text }], { signal: exec.signal });
  return { requested: true, taskId: actor.taskId, nodeId: n.id, action: 'piline_gate' };
}

export async function runHumanGateDomain(wctx: WorkspaceContext, actor: any, args: any, exec: any, runtime: any, applyGate: (p: any) => any) {
  const n = wctx.db.prepare('SELECT * FROM nodes WHERE id=? AND task_id=?').get(String(args.nodeId), actor.taskId);
  if (!n) throw new PilineError('node/not-found', 'Node not found.', 404);
  if (n.kind !== 'human' && n.kind !== 'collab') throw new PilineError('gate/not-human', '人工闸门只适用于 human 或 collab Node。', 400);
  const spoken = String(args.verdict || '').trim();
  if (spoken) {
    if (!['approve', 'rework', 'abort'].includes(spoken)) throw new PilineError('gate/verdict', 'verdict must be approve | rework | abort.', 400);
    return { verdict: spoken, source: 'spoken', applied: applyGate({ taskId: actor.taskId, nodeId: n.id, verdict: spoken, sessionId: actor.sessionId }) };
  }
  const uq = runtime?.userQuestions;
  if (!uq?.ask) throw new PilineError('ask/unavailable', 'userQuestions service is unavailable; answer in chat instead.');
  let agent = exec?.agent;
  try { agent = runtime.subagents?.rootOf?.(exec.agent) || exec.agent; } catch {}
  const answer = await uq.ask({
    questions: [{
      id: 'gate', question: String(args.question || `人工节点「${n.name}」请裁决`), header: '人工闸门',
      options: [{ label: '通过', description: '完成该节点并推进' }, { label: '打回', description: '按 rework 边打回上游节点' }, { label: '终止', description: '终止整个 Task' }],
    }],
    agent, signal: exec?.signal,
  });
  const pick = String(answer?.answers?.[0]?.selected?.[0] || '').trim();
  const verdict = pick.includes('通过') ? 'approve' : pick.includes('打回') ? 'rework' : pick.includes('终止') ? 'abort' : '';
  if (!verdict) throw new PilineError('gate/answer', `无法识别的用户选择：${pick || '(空)'}`);
  return { verdict, applied: applyGate({ taskId: actor.taskId, nodeId: n.id, verdict, sessionId: actor.sessionId }) };
}
