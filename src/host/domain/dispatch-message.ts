// 派工单的消息来源标记（v0.4.0 消息机制实验）：给派工单一个自己的 source.kind，
// 宿主据此把它渲染成「触发箱」（TurnTriggerNodeView）而不是普通用户气泡。
// 只在 `MessageSourceMap` 里登记一个 kind（与 dsh-schedule 同形：`& ContextFormed`，
// 留出将来附带 form/notice 摘要的余地，当前不带 form，渲染形态不受影响）。
// 宿主把消息记进会话日志时原样保存 source，未知 kind 也会照常渲染（标题回落到「收到执行请求」）。
import { createUserMessage, type ContextFormed, type UserMessage } from '@deepseek-ai/dsh-llm';

declare module '@deepseek-ai/dsh-llm' {
  interface MessageSourceMap {
    'piline-dispatch': { kind: 'piline-dispatch' } & ContextFormed;
  }
}

/** 派工单的 source.kind；换标题只需换这一个常量（例如改成 `'cordis-host-runner'` 得到「插件状态更新」）。 */
export const PILINE_DISPATCH_KIND = 'piline-dispatch';

/** 把派工单文本包成带来源的 user 消息，作为 `Agent.followup()` 的入参。 */
export function createDispatchMessage(text: string): UserMessage {
  return createUserMessage({ content: [{ type: 'text', text }], source: { kind: PILINE_DISPATCH_KIND } });
}

/* ───────────────────────── 派工单正文（人读在上，机读在下） ───────────────────────── */

/** 机器字段分隔线：正文里唯一的「人读部分 / 机读部分」边界。改它会破坏 Agent 对正文的解析。 */
export const MACHINE_BLOCK_MARK = '--- 以下为机器字段，供工具调用使用，勿改 ---';

/** dispatch.ts 的 `envelopeOf(row, taskRevision)` 产出（字段与协议一致，此处只做只读视图）。 */
export interface DispatchEnvelope {
  protocol: string;
  dispatchId: string;
  type: string;
  taskId: string;
  nodeId?: string | null;
  revision?: number;
  actor?: string;
  target?: { sessionId?: string; role?: string };
  payload?: Record<string, unknown> | null;
  createdAt?: number;
}

/** 派工单对应的 tasks 行（display_id/title）；兼容驼峰调用方。 */
export interface DispatchTaskInfo {
  display_id?: string | null;
  displayId?: string | null;
  title?: string | null;
}

const asText = (v: unknown): string => {
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (typeof v === 'boolean') return String(v);
  return '';
};
/** 数组按「、」连接（skills 这类清单字段），其余按标量处理。 */
const listText = (v: unknown): string => Array.isArray(v) ? v.map(asText).filter(Boolean).join('、') : asText(v);
/** 通用兜底（未知类型的 payload）：对象压成单行 JSON，不丢信息。 */
const anyText = (v: unknown): string => {
  if (Array.isArray(v)) return v.map(anyText).filter(Boolean).join('、');
  if (v && typeof v === 'object') { try { return JSON.stringify(v); } catch { return ''; } }
  return asText(v);
};
/** 单行 key=value：字段缺失（null/undefined/空串）时整行不输出，绝不打印 undefined。 */
const field = (key: string, v: unknown): string | null => { const t = asText(v); return t ? `${key}=${t}` : null; };
/** 可能多行的长字段（prompt / question / reply / receipt）：多行时改用 `key:` 后接全文，保住原始排版。 */
const block = (key: string, v: unknown): string | null => {
  const t = asText(v);
  if (!t) return null;
  return t.includes('\n') ? `${key}:\n${t}` : `${key}=${t}`;
};

/** 每类派工单的一句人话（中文，说明这条消息要收件人做什么）。 */
const plainLineOf = (type: string, p: Record<string, unknown>): string => {
  switch (type) {
    case 'node.ready': return p.reactivate ? '你的会话此前异常中断，引擎已恢复本会话：请从中断处接着完成本环节并交付。' : '环节就绪，请领取并完成。';
    case 'task.nearing-end': return '任务即将收口：收尾环节已就绪，请完成并收口。';
    case 'ask.answered': return p.ignored ? '用户忽略了这组提问，不要再追问。' : '用户已回答你的提问。';
    case 'consult.incoming': return '另一个 Agent 向你询问。';
    case 'consult.answered': return '你的询问已得到回复。';
    case 'task.terminated': return '任务已终止，本会话不再推进任何环节。';
    case 'task.create': return '任务已创建。';
    case 'task.complete': return '任务已完成。';
    case 'task.reconciled': return '重启恢复：引擎已重新对账，就绪环节请按派工单继续推进。';
    default: return `PiLine 派工单（${type}），请按任务与环节继续推进。`;
  }
};

/** 被打回的补充说明（仅当 payload.rework 是对象且带得出内容时）。 */
const reworkLines = (rework: unknown): string[] => {
  if (!rework || typeof rework !== 'object' || Array.isArray(rework)) return [];
  const r = rework as Record<string, unknown>, n = Number(r.reworkIteration), reason = asText(r.reworkReason);
  if (Number.isFinite(n) && n > 0) return [`被打回，第 ${n} 次${reason ? `，原因：${reason}` : '。'}`];
  return reason ? [`被打回，原因：${reason}`] : [];
};

/** 各类型要放在机器块之上的字段（只认 env.payload 真实存在的字段；缺失即整行省略）。 */
const fieldLinesOf = (type: string, p: Record<string, unknown>): Array<string | null> => {
  switch (type) {
    case 'node.ready':
    case 'task.nearing-end':
      /* nodeName 已由「环节」行承载；taskTitle 已由「任务」行承载，不在字段区重复。 */
      return [field('requires', p.requires), block('prompt', p.prompt), field('skills', listText(p.skills)), field('model', p.model), field('note', p.note)];
    case 'ask.answered':
      /* batchLabel 只在正常作答路径存在；忽略路径只带 batchId/answer/note/count。 */
      return [
        field('batchLabel', p.batchLabel), block('receipt', p.receipt), field('count', p.count),
        /* 逐题答案也要放在人读得懂的区域：这是 Agent 最需要据此行动的消息，不能只藏在机器块里。 */
        ...answerLines(p.answers),
      ];
    case 'consult.incoming':
      return [block('question', p.question), field('fromNodeName', p.fromNodeName), field('targetNodeName', p.targetNodeName), field('messageId', p.messageId)];
    case 'consult.answered':
      /* 回复字段叫 reply（interaction.ts 的 consultReplyDomain），不是 answer。 */
      return [block('question', p.question), block('reply', p.reply), field('messageId', p.messageId)];
    case 'task.terminated':
      return [field('terminatedBy', p.terminatedBy)];
    case 'task.create':
    case 'task.complete':
      return [];
    default:
      /* task.reconciled 与未来类型：payload 全量摊平（跳过已由标题/环节行承载的重复项）。 */
      return Object.entries(p)
        .filter(([k]) => !['nodeName', 'taskTitle', 'rework'].includes(k))
        .flatMap(([k, v]) => [block(k, anyText(v))]);
  }
};

/**
 * 把一条派工单信封格式化成收件人读得懂的正文（纯函数：只看 env 与 tasks 行，无 DB、无 I/O）。
 * 结构：标题行 → 一句人话 → 任务/环节 → 该类型的关键字段 → 机器块（完整信封，供工具调用）。
 * 顶层 L1 与 L2 两条投递通道共用这一份，保证每个 Agent 看到的正文同形。
 */
export function formatDispatchText(env: DispatchEnvelope, task?: DispatchTaskInfo | null): string {
  const raw = (env?.payload && typeof env.payload === 'object' && !Array.isArray(env.payload)) ? env.payload as Record<string, unknown> : {};
  const type = asText(env?.type) || 'unknown', nodeName = asText(raw.nodeName);
  const lines: string[] = [`[PiLine ${type}]${nodeName ? `（${nodeName}）` : ''}`, plainLineOf(type, raw)];
  for (const l of reworkLines(raw.rework)) lines.push(l);
  const displayId = asText(task?.display_id ?? task?.displayId);
  const title = asText(task?.title) || asText(raw.taskTitle);
  const taskBits = [displayId, title].filter(Boolean);
  if (taskBits.length) lines.push(`任务 ${taskBits.join(' ')}`);
  const nodeRef = nodeName || asText(env?.nodeId);
  if (nodeRef) lines.push(`环节 ${nodeRef}`);
  for (const l of fieldLinesOf(type, raw)) if (l) lines.push(l);
  lines.push(MACHINE_BLOCK_MARK);
  lines.push(JSON.stringify(env ?? {}, null, 2));
  return lines.join('\n');
}

/** 把 ask.answered 的逐题答案摊成「第 N 题：<题目> → <选项>（<文字补充>）」；answers 不是数组时不出行。 */
const answerLines = (answers: unknown): string[] => {
  if (!Array.isArray(answers)) return [];
  const out: string[] = [];
  for (const a of answers) {
    if (!a || typeof a !== 'object') continue;
    const r = a as Record<string, unknown>, seq = Number(r.seq), title = asText(r.title), sel = listText(r.selected), txt = asText(r.text);
    if (!seq && !title && !sel && !txt) continue;
    const head = Number.isFinite(seq) && seq > 0 ? `第 ${seq} 题` : '答';
    const choice = [sel, txt].filter(Boolean).join('；');
    out.push([head + (title ? `「${title}」` : ''), choice || '（未作答）'].filter(Boolean).join('：'));
  }
  return out;
};
