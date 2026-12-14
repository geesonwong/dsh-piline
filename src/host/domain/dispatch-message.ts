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

/** 把派工单文本包成带来源的 user 消息，作为 `Agent.followup()` 的入参（正文格式保持原样）。 */
export function createDispatchMessage(text: string): UserMessage {
  return createUserMessage({ content: [{ type: 'text', text }], source: { kind: PILINE_DISPATCH_KIND } });
}
