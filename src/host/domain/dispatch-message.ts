// 派工单的消息来源标记（v0.4.0 消息机制实验）：给派工单一个自己的 source.kind，宿主据此渲染成「触发箱」。
import { createUserMessage, type ContextFormed, type UserMessage } from '@deepseek-ai/dsh-llm';
declare module '@deepseek-ai/dsh-llm' {
  interface MessageSourceMap { 'piline-dispatch': { kind: 'piline-dispatch' } & ContextFormed }
}
/** 派工单的 source.kind；换标题只需换这一个常量。 */

export const PILINE_DISPATCH_KIND = 'piline-dispatch';
/** 把派工单文本包成带来源的 user 消息，作为 `Agent.followup()` 的入参。 */

export const createDispatchMessage = (text: string): UserMessage => createUserMessage({ content: [{ type: 'text',
  text }],
  source: { kind: PILINE_DISPATCH_KIND } });
/* ───────────────────────── 派工单正文（人读在上，机读在下） ───────────────────────── */
/** 机器字段分隔线：正文里唯一的「人读部分 / 机读部分」边界。改它会破坏 Agent 对正文的解析。 */

export const MACHINE_BLOCK_MARK = '--- 以下为机器字段，供工具调用使用，勿改 ---';
/** dispatch.ts 的 `envelopeOf(row, taskRevision)` 产出（字段与协议一致，此处只做只读视图）。 */

export interface DispatchEnvelope { protocol: string; dispatchId: string; type: string; taskId: string;
  nodeId?: string | null; revision?: number; actor?: string; target?: { sessionId?: string;
  role?: string }; payload?: Record<string, unknown> | null;
  createdAt?: number }
/** 派工单对应的 tasks 行（display_id/title）；兼容驼峰调用方。 */

export interface DispatchTaskInfo { display_id?: string | null; displayId?: string | null;
  title?: string | null }

const asText = (v: unknown): string => typeof v === 'string' ? v.trim() : typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : typeof v === 'boolean' ? String(v) : '';
/** 数组按「、」连接（skills 这类清单字段），其余按标量处理。 */

const listText = (v: unknown): string => Array.isArray(v) ? v.map(asText).filter(Boolean).join('、') : asText(v);
/** 通用兜底（未知类型的 payload）：对象压成单行 JSON，不丢信息。 */

const anyText = (v: unknown): string => Array.isArray(v) ? v.map(anyText).filter(Boolean).join('、') : v &&
  typeof v === 'object' ? (() => { try { return JSON.stringify(v); } catch { return '';
  } })() : asText(v);
/** 单行 key=value：字段缺失（null/undefined/空串）时整行不输出，绝不打印 undefined。 */

const field = (key: string, v: unknown): string | null => { const t = asText(v);
  return t ? `${key}=${t}` : null; };
/** 可能多行的长字段（prompt / question / reply / receipt）：多行时改用 `key:` 后接全文，保住原始排版。 */

const block = (key: string, v: unknown): string | null => { const t = asText(v);
  return !t ? null : t.includes('\n') ? `${key}:\n${t}` : `${key}=${t}`; };
/** 每类派工单的一句人话（中文，说明这条消息要收件人做什么）。 */

/** 人机节点收到的补充意见（payload.feedback 是对象且带文本时）：说明是「继续修改」，不是「被打回」。 */
const feedbackLines = (feedback: unknown): string[] => {
  if (!feedback || typeof feedback !== 'object' || Array.isArray(feedback)) return [];
  const text = asText((feedback as Record<string, unknown>).feedback);
  return text ? [`人给了补充意见，请在本环节继续修改后再交付：${text}`] : [];
};

const PLAIN: Record<string, string | ((p: Record<string, unknown>) => string)> = {
  'node.ready': p => feedbackLines(p.feedback).length ? '环节回到你手里继续修改：请按下面的补充意见在本环节改完再交付。' : p.reactivate ? '你的会话此前异常中断，引擎已恢复本会话：请从中断处接着完成本环节并交付。' : '环节就绪，请领取并完成。',
  'task.nearing-end': '任务即将收口：收尾环节已就绪，请完成并收口。',
  'ask.answered': p => p.ignored ? '用户忽略了这组提问，不要再追问。' : '用户已回答你的提问。',
  'consult.incoming': '另一个 Agent 向你询问。',
  'consult.answered': '你的询问已得到回复。',
  'task.terminated': '任务已终止，本会话不再推进任何环节。',
  'task.create': '任务已创建。',
  'task.complete': '任务已完成。',
  'task.reconciled': '重启恢复：引擎已重新对账，就绪环节请按派工单继续推进。',
};

const plainLineOf = (type: string, p: Record<string, unknown>): string => { const v = PLAIN[type];
  return typeof v === 'function' ? v(p) : v ?? `PiLine 派工单（${type}），请按任务与环节继续推进。`; };
/** 被打回的补充说明（仅当 payload.rework 是对象且带得出内容时）。 */

const reworkLines = (rework: unknown): string[] => {
  if (!rework || typeof rework !== 'object' || Array.isArray(rework)) return [];
  const r = rework as Record<string, unknown>, n = Number(r.reworkIteration), reason = asText(r.reworkReason);
  if (Number.isFinite(n) && n > 0) return [`被打回，第 ${n} 次${reason ? `，原因：${reason}` : '。'}`];
  return reason ? [`被打回，原因：${reason}`] : [];
};
/** 把 ask.answered 的逐题答案摊成「第 N 题：<题目> → <选项>（<文字补充>）」；answers 不是数组时不出行。 */

const answerLines = (answers: unknown): string[] => Array.isArray(answers) ? answers.flatMap(a => {
  if (!a || typeof a !== 'object') return [];
  /* 生产方（interaction.ts notifyAsker）写的是 answer（askAnswerText 合成串）；selected/text 是旧形态，兼容读取。 */
  const r = a as Record<string, unknown>, seq = Number(r.seq), title = asText(r.title), ans = asText(r.answer), sel = listText(r.selected), txt = asText(r.text);
  if (!seq && !title && !ans && !sel && !txt) return [];
  const head = Number.isFinite(seq) && seq > 0 ? `第 ${seq} 题` : '答', choice = ans || [sel, txt].filter(Boolean).join('；');
  return [[head + (title ? `「${title}」` : ''), choice || '（未作答）'].filter(Boolean).join('：')];
}) : [];

type RuleKind = 'field' | 'block' | 'list' | 'any' | 'answer';

const READY_FIELDS: Array<[string, RuleKind]> = [['requires', 'field'], ['prompt', 'block'], ['skills',
  'list'], ['model', 'field'], ['note',
  'field']];
/* 各类型要放在机器块之上的字段（只认 env.payload 真实存在的字段；缺失即整行省略）。 */

const FIELD_RULES: Record<string, Array<[string, RuleKind]>> = {
  'node.ready': READY_FIELDS, 'task.nearing-end': READY_FIELDS,
  /* batchLabel 只在正常作答路径存在；逐题答案也要放在人读得懂的区域，不能只藏在机器块里。 */
  'ask.answered': [['batchLabel', 'field'], ['receipt', 'block'], ['count', 'field'], ['answers',
    'answer']],
  'consult.incoming': [['question', 'block'], ['fromNodeName', 'field'], ['targetNodeName', 'field'],
    ['messageId',
    'field']],
  'consult.answered': [['question', 'block'], ['reply', 'block'], ['messageId', 'field']],
  'task.terminated': [['terminatedBy', 'field']],
  'task.create': [], 'task.complete': [],
};

const RULE_FN: Record<RuleKind, (k: string, v: unknown) => string | string[] | null> = {
  field, block, list: (k, v) => field(k, listText(v)), any: (k, v) => block(k, anyText(v)), answer: (_k,
    v) => answerLines(v),
};

const fieldLinesOf = (type: string, p: Record<string, unknown>): Array<string | null> => {
  const rules = FIELD_RULES[type];
  /* task.reconciled 与未来类型：payload 全量摊平（跳过已由标题/环节行承载的重复项）。 */
  if (!rules) return Object.entries(p).filter(([k]) => !['nodeName', 'taskTitle',
    'rework', 'feedback'].includes(k)).flatMap(([k, v]) => [block(k,
    anyText(v))]);
  return rules.flatMap(([key, kind]) => RULE_FN[kind](key, p[key]) as Array<string | null>);
};
/**
 * 把一条派工单信封格式化成收件人读得懂的正文（纯函数：只看 env 与 tasks 行，无 DB、无 I/O）。
 * 结构：标题行 → 一句人话 → 任务/环节 → 该类型的关键字段 → 机器块（完整信封，供工具调用）。
 */

export function formatDispatchText(env: DispatchEnvelope, task?: DispatchTaskInfo | null): string {
  const raw = (env?.payload && typeof env.payload === 'object' &&
    !Array.isArray(env.payload)) ? env.payload as Record<string, unknown> : {};
  const type = asText(env?.type) || 'unknown', nodeName = asText(raw.nodeName);
  const displayId = asText(task?.display_id ?? task?.displayId), title = asText(task?.title) ||
    asText(raw.taskTitle);
  const taskBits = [displayId, title].filter(Boolean), nodeRef = nodeName || asText(env?.nodeId);
  const lines: string[] = [`[PiLine ${type}]${nodeName ? `（${nodeName}）` : ''}`, plainLineOf(type, raw),
    ...(raw.feedback ? [] : reworkLines(raw.rework)), ...feedbackLines(raw.feedback)];
  if (taskBits.length) lines.push(`任务 ${taskBits.join(' ')}`);
  if (nodeRef) lines.push(`环节 ${nodeRef}`);
  for (const l of fieldLinesOf(type, raw)) if (l) lines.push(l as string);
  lines.push(MACHINE_BLOCK_MARK, JSON.stringify(env ?? {}, null, 2));
  return lines.join('\n');
}