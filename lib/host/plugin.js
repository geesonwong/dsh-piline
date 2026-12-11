import { PilineService } from "./service.js";
import { registerRoutes } from "./routes.js";
import { registerAutomation } from "./tools.js";
import { registerProjectPromptSection } from "./prompt-section.js";
const inject = ["connection", "workspaceRegistry", "subagents", "agents", "userQuestions", "systemPrompt"];
function apply(ctx, config) {
  const service = new PilineService(ctx, config || {});
  ctx.effect(() => {
    const disposers = [];
    const steps = [
      ["routes", () => registerRoutes(ctx, service)],
      ["automation", () => registerAutomation(ctx, service)],
      ["prompt-section", () => registerProjectPromptSection(ctx, service)]
    ];
    for (const [label, fn] of steps) {
      try {
        const d = fn();
        if (typeof d === "function") disposers.push(d);
      } catch (e) {
        for (const d of disposers.reverse()) {
          try {
            d();
          } catch {
          }
        }
        throw new Error(`piline activation failed at ${label}: ${e?.message || e}`);
      }
    }
    return () => {
      for (const d of disposers.reverse()) {
        try {
          d();
        } catch {
        }
      }
      service.close();
    };
  }, "piline: host routes + automation");
}
export {
  apply,
  inject
};
