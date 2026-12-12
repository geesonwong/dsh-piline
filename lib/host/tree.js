import { buildAgentTreeFromContext } from "./domain/session.js";
const buildAgentTree = (service) => buildAgentTreeFromContext(service.resolveContext(service.currentSessionId), service.sessionState);
export {
  buildAgentTree,
  buildAgentTreeFromContext
};
