// Thin compatibility re-export over src/host/domain/session.ts.
import { buildAgentTreeFromContext } from './domain/session.js';
export { buildAgentTreeFromContext };
export const buildAgentTree = (service: any) => buildAgentTreeFromContext(service.resolveContext(service.currentSessionId), service.sessionState);
