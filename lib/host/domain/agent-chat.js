import { randomUUID } from "node:crypto";
import { PilineError, assertCond } from "../core/errors.js";
import { table, withImmediateTx } from "../core/db.js";
import { splitProviderModel } from "../../shared/wf-validate.js";
import { agentBasePrompt, projectPromptOfDb } from "./skills-config.js";
import { PROMPT_LAYER_AGENT_TITLE, PROMPT_LAYER_PROJECT_TITLE } from "./task-engine.js";
import { chatEffortOf, chatEffortsOf, chatModelOf, chatModelsOf, rememberChatEffort, rememberChatModel } from "../repo/collab-repo.js";
import { listSoloChats, nextSoloSeq } from "../repo/session-repo.js";
const SHARED_AGENT_PREFIX = "shared:agent:";
function chatAgentRefOf(rawId, rawScope) {
  const id = String(rawId ?? "").trim(), global = String(rawScope ?? "").trim() === "global" || id.startsWith(SHARED_AGENT_PREFIX);
  const bare = id.startsWith(SHARED_AGENT_PREFIX) ? id.slice(SHARED_AGENT_PREFIX.length) : id;
  return { scope: global ? "global" : "workspace", id: bare, ref: global ? `${SHARED_AGENT_PREFIX}${bare}` : bare };
}
function findChatAgent(wctx, ref) {
  if (!ref.id) return null;
  const db = ref.scope === "global" ? wctx.globalDb : wctx.db;
  const row = table(db, ref.scope === "global" ? "global_agents" : "agents").findOne("id=? AND deleted_at IS NULL", ref.id) || (ref.scope === "workspace" ? table(db, "agents").findOne("name=? AND deleted_at IS NULL", ref.id) : null);
  return row ? { ...ref, row } : null;
}
const chatAgentSkills = (wctx, agent) => table(agent.scope === "global" ? wctx.globalDb : wctx.db, agent.scope === "global" ? "global_agent_skills" : "agent_skills").findAll("agent_id=? ORDER BY skill_key", agent.id).map((r) => String(r.skill_key));
const SOLO_NOTE_TITLE = "## 直接对话";
const SOLO_NOTE = "你是以直接对话方式被调用，没有任务。按需加载技能；简单的单点工作做完即止。";
function soloPromptText(projectPrompt, agentPrompt) {
  const pp = String(projectPrompt ?? "").trim(), ap = String(agentPrompt ?? "").trim(), parts = [];
  if (pp) parts.push(`${PROMPT_LAYER_PROJECT_TITLE}
${pp}`);
  if (ap) parts.push(`${PROMPT_LAYER_AGENT_TITLE}
${ap}`);
  parts.push(`${SOLO_NOTE_TITLE}
${SOLO_NOTE}`);
  return parts.join("\n\n");
}
function resolveChatAgent(wctx, p) {
  const ref = chatAgentRefOf(p.agentId, p.scope);
  assertCond(ref.id, "agent/required", "agentId is required.", 400);
  const found = findChatAgent(wctx, ref);
  if (!found) throw new PilineError("agent/not-found", ref.scope === "global" ? `共享 Agent 不存在或已删除：${ref.id}` : `Agent 不存在或已删除：${ref.id}`, 404);
  assertCond(found.row.kind === "agent", "agent/human-chat", `「${found.row.display_name || found.row.name}」是真人，不能直接对话。`, 409);
  return found;
}
function resolveChatSelection(wctx, ref, rawModel, rawEffort) {
  const model = rawModel === void 0 || rawModel === null ? chatModelOf(wctx, ref) : String(rawModel).trim();
  assertCond(!model || splitProviderModel(model), "chat/model-invalid", `模型格式应为 provider/model，收到「${model}」`, 400);
  const explicit = rawEffort !== void 0 && rawEffort !== null, picked = explicit ? String(rawEffort).trim() : chatEffortOf(wctx, ref);
  assertCond(picked.length <= 64 && !/\s/.test(picked), "chat/effort-invalid", `思考强度应是适配器定义的单值标识，收到「${String(rawEffort ?? picked)}」`, 400);
  if (!model) {
    assertCond(!explicit || !picked, "chat/effort-model-required", "思考强度要跟着具体模型一起选：请先选一个模型。", 400);
    return { model, effort: "" };
  }
  return { model, effort: picked };
}
const canOpenSoloSession = (runtime) => {
  const sc = runtime?.sessionController;
  return Boolean(sc && typeof sc.create === "function" && typeof sc.prompt === "function");
};
async function startAgentChatDomain(wctx, runtime, p) {
  const agent = resolveChatAgent(wctx, p), { model, effort } = resolveChatSelection(wctx, agent.ref, p.model, p.reasoningEffort);
  assertCond(canOpenSoloSession(runtime), "chat/host-unavailable", "宿主未提供顶层会话接口，无法开直接对话。", 503);
  const rt = runtime;
  const message = typeof p.message === "string" ? p.message.trim() : "";
  const sc = rt.sessionController;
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
        await live.model.select({ provider: spec.provider, model: spec.model, ...effort ? { reasoningEffort: effort } : {} });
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
    table(tx, "agent_sessions").insert({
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
    rememberChatEffort(tx, agent.ref, effort);
  });
  let finalSessionId = sessionId;
  if (message) {
    const request = { requestId: randomUUID(), sessionId, mode: "queue", content: [{ type: "text", text: message }] };
    await sc.prompt(request, p.signal);
    finalSessionId = String(request.sessionId || sessionId);
    if (finalSessionId !== sessionId) table(wctx.db, "agent_sessions").patchWhere("id=? AND session_id=?", { session_id: finalSessionId }, rowId, sessionId);
  }
  return { sessionId: finalSessionId, rowId, agentId: agent.ref, agentScope: agent.scope, displayName, model, reasoningEffort: effort, modelApplied, messaged: Boolean(message) };
}
function agentChatsView(wctx) {
  const models = {};
  for (const [ref, model] of Object.entries(chatModelsOf(wctx))) if (model) models[ref] = model;
  const efforts = {};
  for (const [ref, effort] of Object.entries(chatEffortsOf(wctx))) if (effort) efforts[ref] = effort;
  return { agentChats: listSoloChats(wctx), agentChatModels: models, agentChatEfforts: efforts };
}
function chatPreviewDomain(wctx, p = {}) {
  const agent = resolveChatAgent(wctx, { agentId: p.agentId, scope: p.scope });
  return {
    agentRef: agent.ref,
    scope: agent.scope,
    name: String(agent.row.display_name || agent.row.name || agent.id),
    text: soloPromptText(projectPromptOfDb(wctx.db), agentBasePrompt(agent.row)),
    skills: chatAgentSkills(wctx, agent)
  };
}
export {
  SHARED_AGENT_PREFIX,
  SOLO_NOTE,
  SOLO_NOTE_TITLE,
  agentChatsView,
  canOpenSoloSession,
  chatAgentRefOf,
  chatAgentSkills,
  chatPreviewDomain,
  findChatAgent,
  resolveChatAgent,
  resolveChatSelection,
  soloPromptText,
  startAgentChatDomain
};
