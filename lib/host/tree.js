import { buildAgentTreeFromContext } from "./domain/session.js";
function buildAgentTree(service) {
  const wctx = service.resolveContext(service.currentSessionId);
  return buildAgentTreeFromContext(wctx, service.sessionState);
}
export {
  buildAgentTree,
  buildAgentTreeFromContext
};
