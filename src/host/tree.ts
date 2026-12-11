// Thin compatibility re-export over src/host/domain/session.ts.
import { buildAgentTreeFromContext } from './domain/session.js';
export { buildAgentTreeFromContext };
export function buildAgentTree(service: any) {
  const wctx = service.resolveContext(service.currentSessionId);
  return buildAgentTreeFromContext(wctx, service.sessionState);
}
