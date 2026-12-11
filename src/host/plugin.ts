/** Host entry: one authenticated JSON surface over the current workspace's SQLite,
 * plus the automation control plane (native Tools, hooks, dispatch outbox).
 * Activation is re-entrant: every registration is tracked and fully unwound if
 * a later step throws, so HMR / repeated set_plugin never leaks the exact SSE
 * route ("duplicate exact route" guard). */

import { PilineService } from './service.js';
import { registerRoutes } from './routes.js';
import { registerAutomation } from './tools.js';
import { registerProjectPromptSection } from './prompt-section.js';

/* 2026-12-08 冒烟：宿主插件 ctx 是严格代理，未声明 inject 的属性连读都抛错。
   subagents/agents 是 runTask 派生 L1 的必需服务；userQuestions 是问询通道；
   systemPrompt 是阶段 2 分区通道（缺失时 prompt-section 内部防御降级）。
   全部进 inject 声明，由宿主注入到 apply 的 ctx 上。 */
export const inject = ['connection', 'workspaceRegistry', 'subagents', 'agents', 'userQuestions', 'systemPrompt'];

export function apply(ctx, config) {
  const service = new PilineService(ctx, config || {});
  ctx.effect(() => {
    const disposers = [];
    const step = (label, register) => {
      try {
        const dispose = register();
        if (typeof dispose === 'function') disposers.push(dispose);
      } catch (error) {
        // Unwind everything this activation already registered so a retry
        // cannot collide with stale exact routes or tool registrations.
        for (const dispose of disposers.reverse()) { try { dispose(); } catch {} }
        disposers.length = 0;
        throw new Error(`piline activation failed at ${label}: ${error?.message || error}`);
      }
    };
    step('routes', () => registerRoutes(ctx, service));
    step('automation', () => registerAutomation(ctx, service));
    step('prompt-section', () => registerProjectPromptSection(ctx, service));
    return () => {
      for (const dispose of disposers.reverse()) { try { dispose(); } catch {} }
      disposers.length = 0;
      service.close();
    };
  }, 'piline: host routes + automation');
}
