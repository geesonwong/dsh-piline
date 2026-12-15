// L1 顶层会话（v0.4.0）：任务负责人不再是主会话的子代理，而是同一工作区里与主对话平级的会话。
// 走宿主 sessionController（浏览器「新建会话 / 改名 / 发消息 / 设模型」用的同一套接口）。
// 宿主不提供该接口时降级为子代理形态（runTaskDomain 的旧路径），两种形态由 agent_sessions.parent_session_id 区分：
// 顶层 L1 的 parent_session_id 为 NULL，子代理 L1 指向派生它的主会话。
import { randomUUID } from 'node:crypto';
import { type WorkspaceContext } from '../core/store-manager.js';
import { createDispatchMessage } from './dispatch-message.js';
import { table } from '../core/db.js';
import { type SqlDb } from '../repo/sql-types.js';
type Row = Record<string, any>;

type Runtime = Row | null | undefined;

const sessionApi = (runtime: Runtime) => runtime?.sessionController || null;
/** 宿主是否具备「顶层会话」能力：能建会话且能给它发消息。 */

export const canOpenTopLevelL1 = (runtime: Runtime) => { const sc = sessionApi(runtime); return !!(sc && typeof sc.create === 'function' && typeof sc.prompt === 'function'); };
/** 该会话是否为顶层 L1（绑定角色 L1 且无父会话）。 */

export const isTopLevelL1 = (db: SqlDb, sessionId: unknown) => table(db, 'agent_sessions').exists("session_id=? AND role='L1' AND parent_session_id IS NULL", String(sessionId ?? ''));

export interface OpenL1Options { title: string; prompt: string; model?: { provider: string; model: string } | null; signal?: Row }
/** 在 L0 所在工作区新建一个会话，命名为任务名，设好模型，并把派工单作为第一条消息发出。 */

export async function openL1TopLevelSession(wctx: WorkspaceContext, runtime: Runtime, p: OpenL1Options): Promise<{ sessionId: string; modelApplied: boolean }> {
  const sc = sessionApi(runtime);
  if (!sc || typeof sc.create !== 'function' || typeof sc.prompt !== 'function') throw new Error('宿主未提供顶层会话接口');
  const location = wctx.workspace.id ? { workspaceId: wctx.workspace.id } : { cwd: wctx.workspace.path };
  const created = await sc.create(location);
  const sessionId = String(created?.sessionId || '');
  if (!sessionId) throw new Error('宿主未返回新会话 id');
  let modelApplied = false;
  if (p.model?.provider && p.model?.model) { try { await sc.selectModel?.({ sessionId, provider: p.model.provider, model: p.model.model }); modelApplied = true; } catch (e) { console.warn('[piline] l1-session best-effort step failed:', (e as { message?: string })?.message || e); } }
  try { if (sc.rename) await sc.rename({ sessionId, title: p.title }); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  /* prompt 请求对象对宿主可见：宿主若回填规范会话 id（例如复用了一个已有的空白会话），以下面的回填值为准。 */
  const request: Row = { requestId: randomUUID(), sessionId, mode: 'queue', content: [{ type: 'text', text: p.prompt }] };
  await sc.prompt(request, p.signal);
  return { sessionId: String(request.sessionId || sessionId), modelApplied };
}
/** 给顶层 L1 会话投递一条消息（引擎派发用）：会话不在线时由宿主先唤醒。 */

export async function promptTopLevelSession(runtime: Runtime, sessionId: string, text: string, signal?: Row): Promise<boolean> {
  const sc = sessionApi(runtime);
  if (!sc || typeof sc.prompt !== 'function') return false;
  await sc.prompt({ requestId: randomUUID(), sessionId, mode: 'queue', content: [{ type: 'text', text }] }, signal);
  return true;
}
/** 顶层 L1 会话的另一种投递通道：带来源标记的 Agent 消息（宿主渲染成触发箱，不再是普通气泡）。
    只在该会话有在线 Agent 且它有 followup 时成立；否则返回 'unavailable'，由调用方回落到会话消息接口。 */

export type TopLevelDelivery = 'followup' | 'unavailable';

export async function followupTopLevelSession(runtime: Runtime, sessionId: string, text: string): Promise<TopLevelDelivery> {
  let agent: Row;
  try { agent = await liveAgentOfSession(runtime, sessionId); } catch { return 'unavailable'; }
  if (!agent || typeof agent.followup !== 'function') return 'unavailable';
  /* followup 是同步入队：抛错即未投递，回落不会重复发送。 */
  try { agent.followup(createDispatchMessage(text)); return 'followup'; } catch { return 'unavailable'; }
}
/** 取消顶层会话当前这一轮（终止任务用）。 */

export const cancelTopLevelSession = async (runtime: Runtime, sessionId: string) => { try { const sc = sessionApi(runtime); if (typeof sc?.cancel === 'function') await sc.cancel({ sessionId }); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };
/** 把顶层会话从侧边栏归档（任务完成/终止后收口；会话本身保留，可由人找回）。 */

export const archiveTopLevelSession = async (runtime: Runtime, sessionId: string) => { try { const wc = runtime?.workspaceController; if (typeof wc?.archiveSession === 'function') await wc.archiveSession({ sessionId }); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } };
/** 取某任务顶层 L1 会话的在线 Agent；不在线时先唤醒（给它的下级 L2 转发消息需要它作为发送方）。 */

export async function liveAgentOfSession(runtime: Runtime, sessionId: string | null | undefined): Promise<any | undefined> {
  if (!sessionId) return undefined;
  const direct = runtime?.agents?.get?.(sessionId);
  if (direct) return direct;
  try { const r = await sessionApi(runtime)?.resolveAgent?.(sessionId); if (r?.agent) return r.agent; } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
  return undefined;
}