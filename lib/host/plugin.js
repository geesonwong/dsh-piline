import { PilineService } from "./service.js";
import { registerRoutes } from "./routes.js";
import { registerAutomation } from "./tools.js";
import { registerProjectPromptSection } from "./prompt-section.js";
const inject = ["connection", "workspaceRegistry", "subagents", "agents", "userQuestions", "systemPrompt"];
function apply(ctx, config) {
  const service = new PilineService(ctx, config || {});
  ctx.effect(() => {
    const disposers = [];
    const step = (label, register) => {
      try {
        const dispose = register();
        if (typeof dispose === "function") disposers.push(dispose);
      } catch (error) {
        for (const dispose of disposers.reverse()) {
          try {
            dispose();
          } catch {
          }
        }
        disposers.length = 0;
        throw new Error(`piline activation failed at ${label}: ${error?.message || error}`);
      }
    };
    step("routes", () => registerRoutes(ctx, service));
    step("automation", () => registerAutomation(ctx, service));
    step("prompt-section", () => registerProjectPromptSection(ctx, service));
    return () => {
      for (const dispose of disposers.reverse()) {
        try {
          dispose();
        } catch {
        }
      }
      disposers.length = 0;
      service.close();
    };
  }, "piline: host routes + automation");
}
export {
  apply,
  inject
};
