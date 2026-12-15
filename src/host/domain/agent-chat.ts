// Agent 直接对话（v0.4.0）：不经任务，直接与某个 AI Agent 开一个独立的顶层 DSH 会话。
// 会话由宿主 sessionController 创建（与 L1 顶层会话同一接口），进 DSH 会话列表、长期保留。
// 系统提示词不在这里发：全局注册的 `piline/project-context` 提示词段按 agent_sessions 行解析，
// solo 行在首条消息之前落库，组装时即注入「项目提示词 → Agent 提示词 → 直接对话说明」（见 prompt-section.ts）。
import { randomUUID } from 'node:crypto';
import { PilineError, assertCond } from '../core/errors.js';
import { table, withImmediateTx } from '../core/db.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { splitProviderModel } from '../../shared/wf-validate.js';
import { agentBasePrompt, projectPromptOfDb } from './skills-config.js';
import { PROMPT_LAYER_AGENT_TITLE, PROMPT_LAYER_PROJECT_TITLE } from './task-engine.js';
import { chatEffortOf, chatEffortsOf, chatModelOf, chatModelsOf, rememberChatEffort, rememberChatModel } from '../repo/collab-repo.js';
import { listSoloChats, nextSoloSeq } from '../repo/session-repo.js';
import { type SqlRow } from '../repo/sql-types.js';
type Row = Record<string, any>;

export const SHARED_AGENT_PREFIX = 'shared:agent:';

export interface ChatAgentRef { scope: 'workspace' | 'global'; id: string; ref: string; row: SqlRow }

export function chatAgentRefOf(rawId: SqlRow, rawScope?: SqlRow): { scope: 'workspace' | 'global'; id: string; ref: string } {
  const id = String(rawId ?? '').trim(), global = String(rawScope ?? '').trim() === 'global' || id.startsWith(SHARED_AGENT_PREFIX);
  const bare = id.startsWith(SHARED_AGENT_PREFIX) ? id.slice(SHARED_AGENT_PREFIX.length) : id;
  return { scope: global ? 'global' : 'workspace', id: bare, ref: global ? `${SHARED_AGENT_PREFIX}${bare}` : bare };
}

export function findChatAgent(wctx: WorkspaceContext, ref: { scope: 'workspace' | 'global'; id: string; ref: string }): ChatAgentRef | null {
  if (!ref.id) return null;
  const db = ref.scope === 'global' ? wctx.globalDb : wctx.db;
  const row = table(db, ref.scope === 'global' ? 'global_agents' : 'agents').findOne('id=? AND deleted_at IS NULL', ref.id)
    || (ref.scope === 'workspace' ? table(db, 'agents').findOne('name=? AND deleted_at IS NULL', ref.id) : null);
  return row ? { ...ref, row } : null;
}

export const chatAgentSkills = (wctx: WorkspaceContext, agent: { scope: 'workspace' | 'global'; id: string }): string[] =>
  table(agent.scope === 'global' ? wctx.globalDb : wctx.db, agent.scope === 'global' ? 'global_agent_skills' : 'agent_skills').findAll('agent_id=? ORDER BY skill_key', agent.id).map((r: SqlRow) => String(r.skill_key));
/** 直接对话说明：追加在 Agent 提示词之后的一层。 */

export const SOLO_NOTE_TITLE = '## 直接对话';

export const SOLO_NOTE = '你是以直接对话方式被调用，没有任务。按需加载技能；简单的单点工作做完即止。';
/** 直接对话会话实际生效的系统提示词：项目提示词 → Agent 提示词 → 直接对话说明（无环节层）。
 *  宿主 `piline/project-context` 段与「对话抽屉预览」共用本函数，避免两处各拼一遍。 */

export function soloPromptText(projectPrompt: unknown, agentPrompt: unknown): string {
  const pp = String(projectPrompt ?? '').trim(), ap = String(agentPrompt ?? '').trim(), parts: string[] = [];
  if (pp) parts.push(`${PROMPT_LAYER_PROJECT_TITLE}\n${pp}`);
  if (ap) parts.push(`${PROMPT_LAYER_AGENT_TITLE}\n${ap}`);
  parts.push(`${SOLO_NOTE_TITLE}\n${SOLO_NOTE}`);
  return parts.join('\n\n');
}

export interface StartChatPayload { agentId?: string; scope?: string; model?: string; reasoningEffort?: string; message?: string; signal?: unknown }
/** 校验入参并解析 Agent：必须存在、是 AI Agent（kind='agent'）、未删除。 */

export function resolveChatAgent(wctx: WorkspaceContext, p: StartChatPayload) {
  const ref = chatAgentRefOf(p.agentId, p.scope);
  assertCond(ref.id, 'agent/required', 'agentId is required.', 400);
  const found = findChatAgent(wctx, ref);
  if (!found) throw new PilineError('agent/not-found', ref.scope === 'global' ? `共享 Agent 不存在或已删除：${ref.id}` : `Agent 不存在或已删除：${ref.id}`, 404);
  assertCond(found.row.kind === 'agent', 'agent/human-chat', `「${found.row.display_name || found.row.name}」是真人，不能直接对话。`, 409);
  return found;
}
/** 模型 + 思考强度的口径（两者一起决定一次对话的选择）：
 *  model：undefined＝沿用该 Agent 上次选的（没有则宿主默认）；''＝宿主默认并清除记忆；'provider/model'＝指定并记住。
 *  强度必须跟着具体模型：模型为空（＝宿主默认）时强度不生效并清掉记忆，因为默认模型的强度由宿主决定、接口里无法指定；
 *  只有当调用方「显式给了强度却没给模型」时才报错——用省略来回到宿主默认不会因为陈旧的强度记忆而失败。 */

export function resolveChatSelection(wctx: WorkspaceContext, ref: string, rawModel: unknown, rawEffort: unknown): { model: string; effort: string } {
  const model = rawModel === undefined || rawModel === null ? chatModelOf(wctx, ref) : String(rawModel).trim();
  assertCond(!model || splitProviderModel(model), 'chat/model-invalid', `模型格式应为 provider/model，收到「${model}」`, 400);
  const explicit = rawEffort !== undefined && rawEffort !== null, picked = explicit ? String(rawEffort).trim() : chatEffortOf(wctx, ref);
  assertCond(picked.length <= 64 && !/\s/.test(picked), 'chat/effort-invalid', `思考强度应是适配器定义的单值标识，收到「${String(rawEffort ?? picked)}」`, 400);
  if (!model) {
    assertCond(!explicit || !picked, 'chat/effort-model-required', '思考强度要跟着具体模型一起选：请先选一个模型。', 400);
    return { model, effort: '' };
  }
  return { model, effort: picked };
}

export const canOpenSoloSession = (runtime: Row | null) => { const sc = runtime?.sessionController; return Boolean(sc && typeof sc.create === 'function' && typeof sc.prompt === 'function'); };
/** 开一次直接对话：建顶层会话 → 设模型 → 命名 → 落 solo 行 →（可选）发首条消息。 */

export async function startAgentChatDomain(wctx: WorkspaceContext, runtime: Row | null, p: StartChatPayload): Promise<any> {
  const agent = resolveChatAgent(wctx, p), { model, effort } = resolveChatSelection(wctx, agent.ref, p.model, p.reasoningEffort);
  assertCond(canOpenSoloSession(runtime), 'chat/host-unavailable', '宿主未提供顶层会话接口，无法开直接对话。', 503);
  const rt = runtime as Row;
  const message = typeof p.message === 'string' ? p.message.trim() : '';
  const sc = rt.sessionController;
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
      if (typeof live?.model?.select === 'function') {
        /* 强度缺省时不下发该字段：适配器默认值与「显式等于默认值」在会话日志里必须可区分。 */
        await live.model.select({ provider: spec.provider, model: spec.model, ...(effort ? { reasoningEffort: effort } : {}) });
        modelApplied = true;
      }
    } catch { modelApplied = false; }
  }
  const displayName = String(agent.row.display_name || agent.row.name || agent.id);
  try { if (typeof sc.rename === 'function') await sc.rename({ sessionId, title: displayName }); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  const now = Date.now(), seq = nextSoloSeq(wctx.db, agent.scope === 'workspace' ? agent.id : null, agent.scope === 'global' ? agent.id : null);
  const rowId = randomUUID();
  withImmediateTx(wctx.db, tx => {
    table(tx, 'agent_sessions').insert({
      id: rowId, workspace_id: wctx.workspaceId, task_id: null, session_key: `solo-${agent.id}-${seq}`, role: 'solo', parent_session_id: null,
      agent_id: agent.scope === 'workspace' ? agent.id : null, global_agent_id: agent.scope === 'global' ? agent.id : null,
      session_id: sessionId, status: message ? 'running' : 'idle', last_active_at: now, model, display_name: displayName,
      runtime_name: `solo-${agent.id}-${seq}-${rowId.slice(0, 8)}`, seq, is_task_owner: 0, spawned_at: now, closed_at: null,
    });
    rememberChatModel(tx, agent.ref, model);
    rememberChatEffort(tx, agent.ref, effort);
  });
  /* solo 行已落库：首条消息组装系统提示词时即可解析到本 Agent。 */
  let finalSessionId = sessionId;
  if (message) {
    /* 与 L1 顶层会话同样防御：prompt 请求对象对宿主可见，宿主若回填规范会话 id，以回填值为准并修正 solo 行。 */
    const request: Row = { requestId: randomUUID(), sessionId, mode: 'queue', content: [{ type: 'text', text: message }] };
    await sc.prompt(request, p.signal);
    finalSessionId = String(request.sessionId || sessionId);
    if (finalSessionId !== sessionId) table(wctx.db, 'agent_sessions').patchWhere('id=? AND session_id=?', { session_id: finalSessionId }, rowId, sessionId);
  }
  return { sessionId: finalSessionId, rowId, agentId: agent.ref, agentScope: agent.scope, displayName, model, reasoningEffort: effort, modelApplied, messaged: Boolean(message) };
}
/** 本工作区的直接对话会话（最新在前）＋每个 Agent 上次选的模型与思考强度。 */

export function agentChatsView(wctx: WorkspaceContext) {
  const models: Record<string, string> = {};
  for (const [ref, model] of Object.entries(chatModelsOf(wctx))) if (model) models[ref] = model;
  const efforts: Record<string, string> = {};
  for (const [ref, effort] of Object.entries(chatEffortsOf(wctx))) if (effort) efforts[ref] = effort;
  return { agentChats: listSoloChats(wctx), agentChatModels: models, agentChatEfforts: efforts };
}
/** 对话抽屉的只读预览：该 Agent 实际生效的系统提示词（与宿主 piline/project-context 段同一组装）
 *  ＋它已挂的 Skill（只看不改）。 */

export function chatPreviewDomain(wctx: WorkspaceContext, p: Row = {}) {
  const agent = resolveChatAgent(wctx, { agentId: p.agentId, scope: p.scope });
  return {
    agentRef: agent.ref, scope: agent.scope, name: String(agent.row.display_name || agent.row.name || agent.id),
    text: soloPromptText(projectPromptOfDb(wctx.db), agentBasePrompt(agent.row)),
    skills: chatAgentSkills(wctx, agent),
  };
}