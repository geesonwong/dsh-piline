// Six flattened /piline-* slash commands with BoundedMap two-step stop confirmation.
import { BoundedMap } from '../core/change-bus.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { table } from '../core/db.js';
import { padDisplayId, recentActiveTasks, resolveTaskRef } from '../repo/execution-repo.js';
import { publishedGraphByName, publishedGraphVersions, sharedGraphExists, sharedGraphVersions } from '../repo/design-repo.js';
import { runningAgentCountOf } from '../repo/session-repo.js';

export const COMMAND_DEFS = [
  { name: 'piline-run', description: '启动 PiLine 任务：/piline-run <工作流名> <需求一句话>；先做启动前校验' },
  { name: 'piline-tasks', description: 'PiLine：列出运行中与待人工决策的任务清单' },
  { name: 'piline-workflows', description: 'PiLine：列出可用工作流及已发布版本号（复制名字给 /piline-run）' },
  { name: 'piline-pause', description: 'PiLine：暂停任务，参数为任务编号（如 T06）或任务 id' },
  { name: 'piline-resume', description: 'PiLine：恢复已暂停的任务，参数为任务编号或任务 id' },
  { name: 'piline-stop', description: 'PiLine：终止任务（危险）：第一次执行仅要求确认，60 秒内再执行才终止；参数为任务编号或 id' },
];

export async function runPilineCommand(svc: Record<string, any>, wctx: WorkspaceContext, stopConfirmAt: BoundedMap<string, number>, name: string, agent: Record<string, any> | null, rawInput: unknown, signal: unknown = null) {
  if (name === 'piline-run') {
    const errors: string[] = [], m = String(rawInput || '').trim().match(/^(\S+)\s+([\s\S]+)$/), graphName = m?.[1] || null, need = m ? m[2].trim() : '';
    if (!m) errors.push('用法：/piline-run <工作流名> <需求一句话>');
    else if (!need) errors.push('需求为空：请附一句话需求。');
    let graphId: string | null = null, l1Id: string | null = null;
    if (graphName) {
      const local = publishedGraphByName(wctx.db, graphName);
      if (local) { graphId = local.graphId; l1Id = local.l1; }
      else if (wctx.globalDb && sharedGraphExists(wctx.globalDb, graphName)) errors.push(`工作流「${graphName}」是全局模板：请先在全局面板点「复制到工作区」，再用本工作区的工作流发起任务。`);
      else if (!errors.length) errors.push(`工作流「${graphName}」不存在或没有已发布版本。`);
    }
    if (l1Id) { const a = table(wctx.db, 'agents').byId(l1Id); if (!a || a.kind !== 'agent' || a.deleted_at) errors.push(`默认 L1 Agent 缺失或不可用：${l1Id}`); }
    try { const cap = agent?.id && svc.runtime?.subagents?.capacityOf?.(agent); if (cap && typeof cap.running === 'number' && typeof cap.limit === 'number' && cap.running >= cap.limit) errors.push(`并发席位已满（${cap.running}/${cap.limit}）：请稍后再试。`); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ }
    if (errors.length) return { kind: 'error', text: '无法启动：\n- ' + errors.join('\n- ') };
    const run = await svc.runTask({ graphId, title: need.slice(0, 80), description: need }, agent, signal, wctx);
    return { kind: 'success', text: `已启动 ${run.displayId}「${need.slice(0, 40)}」（L1 ${run.l1Pending ? '待派生：' + (run.reason || '') : '已派生'}）。taskId=${run.taskId}` };
  }
  if (name === 'piline-tasks') {
    const lines = svc.stateForContext(wctx).tasks.flatMap((t: Record<string, any>) => {
      const human = (t.nodes || []).filter((n: Record<string, any>) => n.status === 'blocked' && n.blockedReason === 'human');
      return t.status === 'running' ? [`${t.displayId} 运行中 ${t.title}（${(t.nodes || []).filter((n: Record<string, any>) => n.status === 'running').length} 个环节进行中${human.length ? `，${human.length} 个待人工确认` : ''}）`] : [];
    });
    return { kind: 'success', text: lines.length ? lines.join('\n') : '当前没有运行中或待人工决策的任务。' };
  }
  if (name === 'piline-workflows') {
    const local = publishedGraphVersions(wctx.db);
    const shared = (wctx.globalDb ? sharedGraphVersions(wctx.globalDb) : []) || [];
    const lines = [...local.map((r: Record<string, any>) => `${r.name}（v${r.version}）`), ...shared.map((r: Record<string, any>) => `${r.name}（v${r.version}，全局共享）`)];
    return { kind: 'success', text: lines.length ? '可用工作流：\n' + lines.join('\n') : '没有可用工作流。' };
  }
  if (name === 'piline-pause' || name === 'piline-resume' || name === 'piline-stop') {
    const ref = String(rawInput || '').trim(), t = resolveTaskRef(wctx.db, ref);
    if (!t) {
      const choices = recentActiveTasks(wctx.db).map((r: Record<string, any>) => `${padDisplayId(r.displayId)} ${r.title}`).join('；');
      return { kind: 'error', text: `未找到任务：${ref || '(empty)'}。${choices ? '运行中的任务：' + choices : '当前没有运行中任务。'}` };
    }
    if (name === 'piline-pause') { svc.pauseTask({ taskId: t.id }, wctx); return { kind: 'success', text: `${t.display_id} 已暂停。` }; }
    if (name === 'piline-resume') { svc.resumeTask({ taskId: t.id }, wctx); return { kind: 'success', text: `${t.display_id} 已恢复推进。` }; }
    const count = runningAgentCountOf(wctx.db, t.id), prev = stopConfirmAt.get(t.id), now = Date.now();
    if (prev && now - prev <= 60000) {
      stopConfirmAt.delete(t.id); svc.terminateTask({ taskId: t.id, actorSession: agent?.id ?? wctx.sessionId, actorKind: 'human' }, wctx);
      return { kind: 'success', text: `${t.display_id} 「${t.title}」已终止（含通知收尾与实例收口）。` };
    }
    stopConfirmAt.set(t.id, now);
    return { kind: 'success', text: `再次执行 /piline-stop ${t.display_id} 以确认终止（该任务有 ${count} 个运行中的 Agent）；60 秒后需重新确认。` };
  }
  return { kind: 'error', text: '未知 PiLine 命令：' + name };
}
