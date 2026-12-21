// L1 顶层会话（v0.4.0）：任务负责人与主对话平级，走宿主 sessionController（新建 / 改名 / 设模型 / 发消息）。
// 宿主不提供该接口时降级为子代理形态，两种形态由 agent_sessions.parent_session_id 区分。
import { randomUUID } from 'node:crypto';
import { type WorkspaceContext } from '../core/store-manager.js';
import { table, type Row } from '../core/db.js';
import { splitProviderModel } from '../../shared/wf-validate.js';
import { createDispatchMessage } from './dispatch-message.js';
import { resolveAgentPreset } from './agent-preset.js';
type Runtime = Row | null | undefined;

const sessionApi = (runtime: Runtime) => runtime?.sessionController || null;
export const canOpenTopLevelL1 = (runtime: Runtime) => { const sc = sessionApi(runtime); return !!(sc && typeof sc.create === 'function' && typeof sc.prompt === 'function'); };
export const isTopLevelL1 = (db: unknown, sessionId: unknown) => table(db, 'agent_sessions').exists("session_id=? AND role='L1' AND parent_session_id IS NULL", String(sessionId ?? ''));

export interface TopLevelSessionOptions {
  title: string;
  prompt?: string | null;
  signal?: unknown;
  model?: string | null;
  effort?: string;
  agentPreset?: string;
  viaAgentModel?: boolean;
  beforePrompt?: (sessionId: string) => void | Promise<void>;
  afterPrompt?: (finalSessionId: string, initialSessionId: string) => void | Promise<void>;
  onMissingSessionId?: () => never;
}
/** L1 与 Solo 共用的顶层会话原语：建会话 → 设模型 → 改名 → beforePrompt → 发首条消息 → 回填规范会话 id。 */
export async function openTopLevelSession(wctx: WorkspaceContext, runtime: Runtime, opts: TopLevelSessionOptions): Promise<{ sessionId: string; modelApplied: boolean }> {
  const sc = sessionApi(runtime);
  if (!sc || typeof sc.create !== 'function' || typeof sc.prompt !== 'function') throw new Error('宿主未提供顶层会话接口');
  /* 宿主约束：workspaceId 与 cwd 二选一；优先 workspaceId，没有 id 时退回 cwd。 */
  const created = await sc.create({ ...(wctx.workspace.id ? { workspaceId: wctx.workspace.id } : { cwd: wctx.workspace.path }), ...(opts.agentPreset ? { agentPreset: opts.agentPreset } : {}) });
  const sessionId = String(created?.sessionId || '');
  if (!sessionId) { if (opts.onMissingSessionId) opts.onMissingSessionId(); throw new Error('宿主未返回新会话 id'); }
  let modelApplied = false;
  const spec = opts.model ? splitProviderModel(opts.model) : null;
  if (spec) try {
    if (opts.viaAgentModel) {
      /* Solo：只改本会话，不走会写宿主默认的 sessionController.selectModel；强度缺省时不下发该字段。 */
      const live = runtime?.agents?.get?.(sessionId) || (await sc.resolveAgent?.(sessionId))?.agent;
      if (typeof live?.model?.select === 'function') { await live.model.select({ provider: spec.provider, model: spec.model, ...(opts.effort ? { reasoningEffort: opts.effort } : {}) }); modelApplied = true; }
    } else { await sc.selectModel?.({ sessionId, provider: spec.provider, model: spec.model }); modelApplied = true; }
  } catch (e) {
    if (!opts.viaAgentModel) console.warn('[piline] l1-session best-effort step failed:', (e as { message?: string })?.message || e);
    modelApplied = false;
  }
  try { if (sc.rename) await sc.rename({ sessionId, title: opts.title }); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  if (opts.beforePrompt) await opts.beforePrompt(sessionId);
  let finalSessionId = sessionId;
  if (opts.prompt != null) {
    const request: Row = { requestId: randomUUID(), sessionId, mode: 'queue', content: [{ type: 'text', text: opts.prompt }] };
    await sc.prompt(request, opts.signal);
    finalSessionId = String(request.sessionId || sessionId);
    if (opts.afterPrompt) await opts.afterPrompt(finalSessionId, sessionId);
  }
  return { sessionId: finalSessionId, modelApplied };
}
export interface OpenL1Options { title: string; prompt: string; model?: { provider: string; model: string } | null; signal?: unknown; agentPreset?: string }
/* L1 使用的 DSH preset 取自配置（见 agent-preset.ts），未配置则沿用宿主默认；直接对话不经过这里。 */
export const openL1TopLevelSession = (wctx: WorkspaceContext, runtime: Runtime, p: OpenL1Options) =>
  openTopLevelSession(wctx, runtime, { title: p.title, prompt: p.prompt, signal: p.signal, agentPreset: resolveAgentPreset(wctx, p.agentPreset), model: p.model?.provider && p.model?.model ? `${p.model.provider}/${p.model.model}` : null });
/** 给顶层 L1 会话投递一条消息（引擎派发用）：会话不在线时由宿主先唤醒。 */
export async function promptTopLevelSession(runtime: Runtime, sessionId: string, text: string, signal?: unknown): Promise<boolean> {
  const sc = sessionApi(runtime);
  if (!sc || typeof sc.prompt !== 'function') return false;
  await sc.prompt({ requestId: randomUUID(), sessionId, mode: 'queue', content: [{ type: 'text', text }] }, signal);
  return true;
}
export type TopLevelDelivery = 'followup' | 'unavailable';
export async function followupTopLevelSession(runtime: Runtime, sessionId: string, text: string): Promise<TopLevelDelivery> {
  let agent: Row | undefined;
  try { agent = await liveAgentOfSession(runtime, sessionId); } catch { return 'unavailable'; }
  if (!agent || typeof agent.followup !== 'function') return 'unavailable';
  try { agent.followup(createDispatchMessage(text)); return 'followup'; } catch { return 'unavailable'; }
}
export const cancelTopLevelSession = async (runtime: Runtime, sessionId: string) => { try { const sc = sessionApi(runtime); if (typeof sc?.cancel === 'function') await sc.cancel({ sessionId }); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };
export const archiveTopLevelSession = async (runtime: Runtime, sessionId: string) => { try { const wc = runtime?.workspaceController; if (typeof wc?.archiveSession === 'function') await wc.archiveSession({ sessionId }); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };
export async function liveAgentOfSession(runtime: Runtime, sessionId: string | null | undefined): Promise<Row | undefined> {
  if (!sessionId) return undefined;
  const direct = runtime?.agents?.get?.(sessionId);
  if (direct) return direct;
  try { const r = await sessionApi(runtime)?.resolveAgent?.(sessionId); if (r?.agent) return r.agent; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  return undefined;
}
