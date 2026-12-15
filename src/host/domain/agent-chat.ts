// Agent 直接对话（v0.4.0）：不经任务，直接与某个 AI Agent 开一个独立的顶层 DSH 会话。
// 会话由宿主 sessionController 创建（与 L1 顶层会话同一接口），进 DSH 会话列表、长期保留。
// 系统提示词不在这里发：全局注册的 `piline/project-context` 提示词段按 agent_sessions 行解析，
// solo 行在首条消息之前落库，组装时即注入「项目提示词 → Agent 提示词 → 直接对话说明」（见 prompt-section.ts）。
import { randomUUID } from 'node:crypto';
import { PilineError, assertCond } from '../core/errors.js';
import { withImmediateTx } from '../core/db.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { splitProviderModel } from '../../shared/wf-validate.js';
import { chatAgentRefOf, chatModelOf, chatModelsOf, findChatAgent, insertSoloSession, listSoloChats, nextSoloSeq, rememberChatModel } from '../repo/agent-chat-repo.js';

/** 直接对话说明：追加在 Agent 提示词之后的一层。 */
export const SOLO_NOTE_TITLE = '## 直接对话';
export const SOLO_NOTE = '你是以直接对话方式被调用，没有任务。按需加载技能；简单的单点工作做完即止。';

export interface StartChatPayload { agentId?: any; scope?: any; model?: any; message?: any; signal?: any }

/** 校验入参并解析 Agent：必须存在、是 AI Agent（kind='agent'）、未删除。 */
export function resolveChatAgent(wctx: WorkspaceContext, p: StartChatPayload) {
  const ref = chatAgentRefOf(p.agentId, p.scope);
  assertCond(ref.id, 'agent/required', 'agentId is required.', 400);
  const found = findChatAgent(wctx, ref);
  if (!found) throw new PilineError('agent/not-found', ref.scope === 'global' ? `共享 Agent 不存在或已删除：${ref.id}` : `Agent 不存在或已删除：${ref.id}`, 404);
  assertCond(found.row.kind === 'agent', 'agent/human-chat', `「${found.row.display_name || found.row.name}」是真人，不能直接对话。`, 409);
  return found;
}

/** 模型口径：undefined＝沿用该 Agent 上次选的（没有则宿主默认）；''＝宿主默认并清除记忆；'provider/model'＝指定并记住。 */
export function resolveChatModel(wctx: WorkspaceContext, ref: string, raw: any): string {
  if (raw === undefined || raw === null) return chatModelOf(wctx, ref);
  const model = String(raw).trim();
  assertCond(!model || splitProviderModel(model), 'chat/model-invalid', `模型格式应为 provider/model，收到「${model}」`, 400);
  return model;
}

export const canOpenSoloSession = (runtime: any) => { const sc = runtime?.sessionController; return Boolean(sc && typeof sc.create === 'function' && typeof sc.prompt === 'function'); };

/** 开一次直接对话：建顶层会话 → 设模型 → 命名 → 落 solo 行 →（可选）发首条消息。 */
export async function startAgentChatDomain(wctx: WorkspaceContext, runtime: any, p: StartChatPayload): Promise<any> {
  const agent = resolveChatAgent(wctx, p), model = resolveChatModel(wctx, agent.ref, p.model);
  assertCond(canOpenSoloSession(runtime), 'chat/host-unavailable', '宿主未提供顶层会话接口，无法开直接对话。', 503);
  const message = typeof p.message === 'string' ? p.message.trim() : '';
  const sc = runtime.sessionController;
  /* 与 L1 顶层会话同款：workspaceId 与 cwd 二选一；有工作区 id 用 id，否则退回路径。cwd = 当前工作区。 */
  const location = wctx.workspace?.id ? { workspaceId: wctx.workspace.id } : { cwd: wctx.workspace.path };
  const created = await sc.create(location);
  const sessionId = String(created?.sessionId || '');
  assertCond(sessionId, 'chat/session-unavailable', '宿主未返回新会话 id。', 503);

  let modelApplied = false;
  const spec = model ? splitProviderModel(model) : null;
  if (spec) {
    /* 只改这一个会话的模型。不用 sessionController.selectModel：它会顺带把所选模型写成宿主默认。 */
    try {
      const live = runtime?.agents?.get?.(sessionId) || (await sc.resolveAgent?.(sessionId))?.agent;
      if (typeof live?.model?.select === 'function') { await live.model.select({ provider: spec.provider, model: spec.model }); modelApplied = true; }
    } catch { modelApplied = false; }
  }
  const displayName = String(agent.row.display_name || agent.row.name || agent.id);
  try { if (typeof sc.rename === 'function') await sc.rename({ sessionId, title: displayName }); } catch { /* 命名失败不影响会话 */ }

  const now = Date.now(), seq = nextSoloSeq(wctx.db, agent.scope === 'workspace' ? agent.id : null, agent.scope === 'global' ? agent.id : null);
  const rowId = randomUUID();
  withImmediateTx(wctx.db, tx => {
    insertSoloSession(tx, {
      id: rowId, workspace_id: wctx.workspaceId, task_id: null, session_key: `solo-${agent.id}-${seq}`, role: 'solo', parent_session_id: null,
      agent_id: agent.scope === 'workspace' ? agent.id : null, global_agent_id: agent.scope === 'global' ? agent.id : null,
      session_id: sessionId, status: message ? 'running' : 'idle', last_active_at: now, model, display_name: displayName,
      runtime_name: `solo-${agent.id}-${seq}-${rowId.slice(0, 8)}`, seq, is_task_owner: 0, spawned_at: now, closed_at: null,
    });
    rememberChatModel(tx, agent.ref, model);
  });

  /* solo 行已落库：首条消息组装系统提示词时即可解析到本 Agent。 */
  let finalSessionId = sessionId;
  if (message) {
    /* 与 L1 顶层会话同样防御：prompt 请求对象对宿主可见，宿主若回填规范会话 id，以回填值为准并修正 solo 行。 */
    const request: any = { requestId: randomUUID(), sessionId, mode: 'queue', content: [{ type: 'text', text: message }] };
    await sc.prompt(request, p.signal);
    finalSessionId = String(request.sessionId || sessionId);
    if (finalSessionId !== sessionId) wctx.db.prepare('UPDATE agent_sessions SET session_id=? WHERE id=? AND session_id=?').run(finalSessionId, rowId, sessionId);
  }
  return { sessionId: finalSessionId, rowId, agentId: agent.ref, agentScope: agent.scope, displayName, model, modelApplied, messaged: Boolean(message) };
}

/** 本工作区的直接对话会话（最新在前）＋每个 Agent 上次选的模型。 */
export function agentChatsView(wctx: WorkspaceContext) {
  const models: Record<string, string> = {};
  for (const [ref, model] of Object.entries(chatModelsOf(wctx))) if (model) models[ref] = model;
  return { agentChats: listSoloChats(wctx), agentChatModels: models };
}
