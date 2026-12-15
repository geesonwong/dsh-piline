import { randomUUID } from "node:crypto";
import { PilineError, assertCond } from "../core/errors.js";
import { withImmediateTx } from "../core/db.js";
import { splitProviderModel } from "../../shared/wf-validate.js";
import { chatAgentRefOf, chatModelOf, chatModelsOf, findChatAgent, insertSoloSession, listSoloChats, nextSoloSeq, rememberChatModel } from "../repo/agent-chat-repo.js";
const SOLO_NOTE_TITLE = "## 直接对话";
const SOLO_NOTE = "你是以直接对话方式被调用，没有任务。按需加载技能；简单的单点工作做完即止。";
function resolveChatAgent(wctx, p) {
  const ref = chatAgentRefOf(p.agentId, p.scope);
  assertCond(ref.id, "agent/required", "agentId is required.", 400);
  const found = findChatAgent(wctx, ref);
  if (!found) throw new PilineError("agent/not-found", ref.scope === "global" ? `共享 Agent 不存在或已删除：${ref.id}` : `Agent 不存在或已删除：${ref.id}`, 404);
  assertCond(found.row.kind === "agent", "agent/human-chat", `「${found.row.display_name || found.row.name}」是真人，不能直接对话。`, 409);
  return found;
}
function resolveChatModel(wctx, ref, raw) {
  if (raw === void 0 || raw === null) return chatModelOf(wctx, ref);
  const model = String(raw).trim();
  assertCond(!model || splitProviderModel(model), "chat/model-invalid", `模型格式应为 provider/model，收到「${model}」`, 400);
  return model;
}
const canOpenSoloSession = (runtime) => {
  const sc = runtime?.sessionController;
  return Boolean(sc && typeof sc.create === "function" && typeof sc.prompt === "function");
};
async function startAgentChatDomain(wctx, runtime, p) {
  const agent = resolveChatAgent(wctx, p), model = resolveChatModel(wctx, agent.ref, p.model);
  assertCond(canOpenSoloSession(runtime), "chat/host-unavailable", "宿主未提供顶层会话接口，无法开直接对话。", 503);
  const message = typeof p.message === "string" ? p.message.trim() : "";
  const sc = runtime.sessionController;
  const location = wctx.workspace?.id ? { workspaceId: wctx.workspace.id } : { cwd: wctx.workspace.path };
  const created = await sc.create(location);
  const sessionId = String(created?.sessionId || "");
  assertCond(sessionId, "chat/session-unavailable", "宿主未返回新会话 id。", 503);
  let modelApplied = false;
  const spec = model ? splitProviderModel(model) : null;
  if (spec) {
    try {
      const live = runtime?.agents?.get?.(sessionId) || (await sc.resolveAgent?.(sessionId))?.agent;
      if (typeof live?.model?.select === "function") {
        await live.model.select({ provider: spec.provider, model: spec.model });
        modelApplied = true;
      }
    } catch {
      modelApplied = false;
    }
  }
  const displayName = String(agent.row.display_name || agent.row.name || agent.id);
  try {
    if (typeof sc.rename === "function") await sc.rename({ sessionId, title: displayName });
  } catch {
  }
  const now = Date.now(), seq = nextSoloSeq(wctx.db, agent.scope === "workspace" ? agent.id : null, agent.scope === "global" ? agent.id : null);
  const rowId = randomUUID();
  withImmediateTx(wctx.db, (tx) => {
    insertSoloSession(tx, {
      id: rowId,
      workspace_id: wctx.workspaceId,
      task_id: null,
      session_key: `solo-${agent.id}-${seq}`,
      role: "solo",
      parent_session_id: null,
      agent_id: agent.scope === "workspace" ? agent.id : null,
      global_agent_id: agent.scope === "global" ? agent.id : null,
      session_id: sessionId,
      status: message ? "running" : "idle",
      last_active_at: now,
      model,
      display_name: displayName,
      runtime_name: `solo-${agent.id}-${seq}-${rowId.slice(0, 8)}`,
      seq,
      is_task_owner: 0,
      spawned_at: now,
      closed_at: null
    });
    rememberChatModel(tx, agent.ref, model);
  });
  let finalSessionId = sessionId;
  if (message) {
    const request = { requestId: randomUUID(), sessionId, mode: "queue", content: [{ type: "text", text: message }] };
    await sc.prompt(request, p.signal);
    finalSessionId = String(request.sessionId || sessionId);
    if (finalSessionId !== sessionId) wctx.db.prepare("UPDATE agent_sessions SET session_id=? WHERE id=? AND session_id=?").run(finalSessionId, rowId, sessionId);
  }
  return { sessionId: finalSessionId, rowId, agentId: agent.ref, agentScope: agent.scope, displayName, model, modelApplied, messaged: Boolean(message) };
}
function agentChatsView(wctx) {
  const models = {};
  for (const [ref, model] of Object.entries(chatModelsOf(wctx))) if (model) models[ref] = model;
  return { agentChats: listSoloChats(wctx), agentChatModels: models };
}
export {
  SOLO_NOTE,
  SOLO_NOTE_TITLE,
  agentChatsView,
  canOpenSoloSession,
  resolveChatAgent,
  resolveChatModel,
  startAgentChatDomain
};
