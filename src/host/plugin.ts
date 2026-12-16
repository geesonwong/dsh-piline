// Host entry: re-entrant activation of routes, automation tools/hooks, and prompt section.
import { PilineService } from './service.js';
import { registerRoutes } from './routes.js';
import { registerAutomation } from './tools.js';
import { registerProjectPromptSection } from './prompt-section.js';

export const inject = ['connection', 'workspaceRegistry', 'subagents', 'agents', 'sessionController', 'workspaceController', 'systemPrompt'];

export function apply(ctx: Record<string, any>, config: Record<string, any> | null) {
  const service = new PilineService(ctx, config || {});
  const unwind = (list: Array<() => void>) => { for (const d of list.reverse()) { try { d(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } } };
  ctx.effect(() => {
    const disposers: Array<() => void> = [];
    for (const [label, fn] of [['routes', () => registerRoutes(ctx, service)], ['automation', () => registerAutomation(ctx, service)], ['prompt-section', () => registerProjectPromptSection(ctx, service)]] as Array<[string, () => any]>) {
      try { const d = fn(); if (typeof d === 'function') disposers.push(d); }
      catch (e: unknown) { unwind(disposers); throw new Error(`piline activation failed at ${label}: ${(e as { message?: string })?.message || e}`); }
    }
    return () => { unwind(disposers); service.close(); };
  }, 'piline: host routes + automation');
}
