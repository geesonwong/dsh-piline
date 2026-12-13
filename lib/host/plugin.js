import { PilineService } from "./service.js";
import { registerRoutes } from "./routes.js";
import { registerAutomation } from "./tools.js";
import { registerProjectPromptSection } from "./prompt-section.js";
const inject = ["connection", "workspaceRegistry", "subagents", "agents", "sessionController", "workspaceController", "systemPrompt"];
function apply(ctx, config) {
  const service = new PilineService(ctx, config || {});
  const unwind = (list) => {
    for (const d of list.reverse()) {
      try {
        d();
      } catch {
      }
    }
  };
  ctx.effect(() => {
    const disposers = [];
    for (const [label, fn] of [
      ["routes", () => registerRoutes(ctx, service)],
      ["automation", () => registerAutomation(ctx, service)],
      ["prompt-section", () => registerProjectPromptSection(ctx, service)]
    ]) {
      try {
        const d = fn();
        if (typeof d === "function") disposers.push(d);
      } catch (e) {
        unwind(disposers);
        throw new Error(`piline activation failed at ${label}: ${e?.message || e}`);
      }
    }
    return () => {
      unwind(disposers);
      service.close();
    };
  }, "piline: host routes + automation");
}
export {
  apply,
  inject
};
