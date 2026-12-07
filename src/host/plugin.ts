/** Host entry: one authenticated JSON surface over the current workspace's SQLite,
 * plus the automation control plane (native Tools, hooks, dispatch outbox).
 * Activation is re-entrant: every registration is tracked and fully unwound if
 * a later step throws, so HMR / repeated set_plugin never leaks the exact SSE
 * route ("duplicate exact route" guard). */

import { PilineService } from './service.js';
import { registerRoutes } from './routes.js';
import { registerAutomation } from './tools.js';

export const inject = ['connection', 'workspaceRegistry'];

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
    return () => {
      for (const dispose of disposers.reverse()) { try { dispose(); } catch {} }
      disposers.length = 0;
      service.close();
    };
  }, 'piline: host routes + automation');
}
