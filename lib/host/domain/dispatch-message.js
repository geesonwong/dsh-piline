import { createUserMessage } from "@deepseek-ai/dsh-llm";
const PILINE_DISPATCH_KIND = "piline-dispatch";
function createDispatchMessage(text) {
  return createUserMessage({ content: [{ type: "text", text }], source: { kind: PILINE_DISPATCH_KIND } });
}
export {
  PILINE_DISPATCH_KIND,
  createDispatchMessage
};
