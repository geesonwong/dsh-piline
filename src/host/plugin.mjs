/** Host entry: one authenticated JSON surface over the current workspace's SQLite. */

import { PilineService } from './service.mjs';
import { registerRoutes } from './routes.mjs';

export const inject = ['connection', 'workspaceRegistry'];

export function apply(ctx, config) {
  const service = new PilineService(ctx, config || {});
  ctx.effect(() => {
    const dispose = registerRoutes(ctx, service);
    return () => { dispose(); service.close(); };
  }, 'piline: host routes');
}
