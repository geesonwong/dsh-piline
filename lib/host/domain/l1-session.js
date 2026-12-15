import { randomUUID } from "node:crypto";
import { createDispatchMessage } from "./dispatch-message.js";
import { table } from "../core/db.js";
const sessionApi = (runtime) => runtime?.sessionController || null;
const canOpenTopLevelL1 = (runtime) => {
  const sc = sessionApi(runtime);
  return !!(sc && typeof sc.create === "function" && typeof sc.prompt === "function");
};
const isTopLevelL1 = (db, sessionId) => table(db, "agent_sessions").exists("session_id=? AND role='L1' AND parent_session_id IS NULL", String(sessionId ?? ""));
async function openL1TopLevelSession(wctx, runtime, p) {
  const sc = sessionApi(runtime);
  if (!sc || typeof sc.create !== "function" || typeof sc.prompt !== "function") throw new Error("宿主未提供顶层会话接口");
  const location = wctx.workspace.id ? { workspaceId: wctx.workspace.id } : { cwd: wctx.workspace.path };
  const created = await sc.create(location);
  const sessionId = String(created?.sessionId || "");
  if (!sessionId) throw new Error("宿主未返回新会话 id");
  let modelApplied = false;
  if (p.model?.provider && p.model?.model) {
    try {
      await sc.selectModel?.({ sessionId, provider: p.model.provider, model: p.model.model });
      modelApplied = true;
    } catch (e) {
      console.warn("[piline] l1-session best-effort step failed:", e?.message || e);
    }
  }
  try {
    if (sc.rename) await sc.rename({ sessionId, title: p.title });
  } catch {
  }
  const request = { requestId: randomUUID(), sessionId, mode: "queue", content: [{ type: "text", text: p.prompt }] };
  await sc.prompt(request, p.signal);
  return { sessionId: String(request.sessionId || sessionId), modelApplied };
}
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
  promptTopLevelSession
};
