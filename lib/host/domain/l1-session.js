import { randomUUID } from "node:crypto";
import { table } from "../core/db.js";
import { splitProviderModel } from "../../shared/wf-validate.js";
import { createDispatchMessage } from "./dispatch-message.js";
import { resolveAgentPreset } from "./agent-preset.js";
const sessionApi = (runtime) => runtime?.sessionController || null;
const canOpenTopLevelL1 = (runtime) => {
  const sc = sessionApi(runtime);
  return !!(sc && typeof sc.create === "function" && typeof sc.prompt === "function");
};
const isTopLevelL1 = (db, sessionId) => table(db, "agent_sessions").exists("session_id=? AND role='L1' AND parent_session_id IS NULL", String(sessionId ?? ""));
async function openTopLevelSession(wctx, runtime, opts) {
  const sc = sessionApi(runtime);
  if (!sc || typeof sc.create !== "function" || typeof sc.prompt !== "function") throw new Error("宿主未提供顶层会话接口");
  const created = await sc.create({ ...wctx.workspace.id ? { workspaceId: wctx.workspace.id } : { cwd: wctx.workspace.path }, ...opts.agentPreset ? { agentPreset: opts.agentPreset } : {} });
  const sessionId = String(created?.sessionId || "");
  if (!sessionId) {
    if (opts.onMissingSessionId) opts.onMissingSessionId();
    throw new Error("宿主未返回新会话 id");
  }
  let modelApplied = false;
  const spec = opts.model ? splitProviderModel(opts.model) : null;
  if (spec) try {
    if (opts.viaAgentModel) {
      const live = runtime?.agents?.get?.(sessionId) || (await sc.resolveAgent?.(sessionId))?.agent;
      if (typeof live?.model?.select === "function") {
        await live.model.select({ provider: spec.provider, model: spec.model, ...opts.effort ? { reasoningEffort: opts.effort } : {} });
        modelApplied = true;
      }
    } else {
      await sc.selectModel?.({ sessionId, provider: spec.provider, model: spec.model });
      modelApplied = true;
    }
  } catch (e) {
    if (!opts.viaAgentModel) console.warn("[piline] l1-session best-effort step failed:", e?.message || e);
    modelApplied = false;
  }
  try {
    if (sc.rename) await sc.rename({ sessionId, title: opts.title });
  } catch {
  }
  if (opts.beforePrompt) await opts.beforePrompt(sessionId);
  let finalSessionId = sessionId;
  if (opts.prompt != null) {
    const request = { requestId: randomUUID(), sessionId, mode: "queue", content: [{ type: "text", text: opts.prompt }] };
    await sc.prompt(request, opts.signal);
    finalSessionId = String(request.sessionId || sessionId);
    if (opts.afterPrompt) await opts.afterPrompt(finalSessionId, sessionId);
  }
  return { sessionId: finalSessionId, modelApplied };
}
const openL1TopLevelSession = (wctx, runtime, p) => openTopLevelSession(wctx, runtime, { title: p.title, prompt: p.prompt, signal: p.signal, agentPreset: resolveAgentPreset(wctx, p.agentPreset), model: p.model?.provider && p.model?.model ? `${p.model.provider}/${p.model.model}` : null });
async function promptTopLevelSession(runtime, sessionId, text, signal) {
  const sc = sessionApi(runtime);
  if (!sc || typeof sc.prompt !== "function") return false;
  await sc.prompt({ requestId: randomUUID(), sessionId, mode: "queue", content: [{ type: "text", text }] }, signal);
  return true;
}
async function followupTopLevelSession(runtime, sessionId, text) {
  let agent;
  try {
    agent = await liveAgentOfSession(runtime, sessionId);
  } catch {
    return "unavailable";
  }
  if (!agent || typeof agent.followup !== "function") return "unavailable";
  try {
    agent.followup(createDispatchMessage(text));
    return "followup";
  } catch {
    return "unavailable";
  }
}
const cancelTopLevelSession = async (runtime, sessionId) => {
  try {
    const sc = sessionApi(runtime);
    if (typeof sc?.cancel === "function") await sc.cancel({ sessionId });
  } catch {
  }
};
const archiveTopLevelSession = async (runtime, sessionId) => {
  try {
    const wc = runtime?.workspaceController;
    if (typeof wc?.archiveSession === "function") await wc.archiveSession({ sessionId });
  } catch {
  }
};
async function liveAgentOfSession(runtime, sessionId) {
  if (!sessionId) return void 0;
  const direct = runtime?.agents?.get?.(sessionId);
  if (direct) return direct;
  try {
    const r = await sessionApi(runtime)?.resolveAgent?.(sessionId);
    if (r?.agent) return r.agent;
  } catch {
  }
  return void 0;
}
export {
  archiveTopLevelSession,
  canOpenTopLevelL1,
  cancelTopLevelSession,
  followupTopLevelSession,
  isTopLevelL1,
  liveAgentOfSession,
  openL1TopLevelSession,
  openTopLevelSession,
  promptTopLevelSession
};
