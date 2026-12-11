// Six flattened /piline-* slash commands with BoundedMap two-step stop confirmation.

import { BoundedMap } from '../core/change-bus.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { padDisplayId, resolveTaskRef } from '../repo/task-repo.js';

export const COMMAND_DEFS = [
  { name: 'piline-run', description: '启动 PiLine 任务：/piline-run <工作流名> <需求一句话>；先做启动前校验' },
  { name: 'piline-tasks', description: 'PiLine：列出运行中与待人工决策的任务清单' },
  { name: 'piline-workflows', description: 'PiLine：列出可用工作流及已发布版本号（复制名字给 /piline-run）' },
  { name: 'piline-pause', description: 'PiLine：暂停任务，参数为任务编号（如 T06）或任务 id' },
  { name: 'piline-resume', description: 'PiLine：恢复已暂停的任务，参数为任务编号或任务 id' },
  { name: 'piline-stop', description: 'PiLine：终止任务（危险）：第一次执行仅要求确认，60 秒内再执行才终止；参数为任务编号或 id' },
];

export async function runPilineCommand(
  svc: any,
  wctx: WorkspaceContext,
  stopConfirmAt: BoundedMap<string, number>,
  name: string,
  agent: any,
  rawInput: any,
  signal: any = null,
) {
  if (name === 'piline-run') {
    const errors: string[] = [];
    const m = String(rawInput || '').trim().match(/^(\S+)\s+([\s\S]+)$/);
    let graphName: string | null = null, need = '';
    if (!m) errors.push('用法：/piline-run <工作流名> <需求一句话>');
    else { graphName = m[1]; need = m[2].trim(); if (!need) errors.push('需求为空：请附一句话需求。'); }

    let graphId: string | null = null, l1AgentId: string | null = null;
    if (graphName) {
      const local = wctx.db.prepare(
        `SELECT g.id graphId, gv.default_l1_agent_id l1 FROM graphs g
         JOIN graph_versions gv ON gv.graph_id=g.id AND gv.status='published'
         WHERE g.archived_at IS NULL AND (g.name=? OR g.key=?) ORDER BY gv.version DESC LIMIT 1`,
      ).get(graphName, graphName);
      if (local) { graphId = local.graphId; l1AgentId = local.l1; }
      else if (wctx.globalDb?.prepare(
        `SELECT gg.id gid FROM global_graphs gg JOIN global_graph_versions gv ON gv.graph_id=gg.id AND gv.status='published'
         WHERE gg.archived_at IS NULL AND gg.name=? ORDER BY gv.version DESC LIMIT 1`,
      ).get(graphName)) {
        errors.push(`工作流「${graphName}」是全局模板：请先在全局面板点「复制到工作区」，再用本工作区的工作流发起任务。`);
      }
      if (!graphId && !errors.length) errors.push(`工作流「${graphName}」不存在或没有已发布版本。`);
    }
    if (l1AgentId) {
      const l1a = wctx.db.prepare('SELECT id,kind,deleted_at FROM agents WHERE id=?').get(l1AgentId);
      if (!l1a || l1a.kind !== 'agent' || l1a.deleted_at) errors.push(`默认 L1 Agent 缺失或不可用：${l1AgentId}`);
    }
    const sub = svc.runtime?.subagents;
    if (sub?.capacityOf && agent?.id) {
      try {
        const cap = sub.capacityOf(agent);
        if (cap && typeof cap.running === 'number' && typeof cap.limit === 'number' && cap.running >= cap.limit) {
          errors.push(`并发席位已满（${cap.running}/${cap.limit}）：请稍后再试。`);
        }
      } catch {}
    }
    if (errors.length) return { kind: 'error', text: '无法启动：\n- ' + errors.join('\n- ') };
    const run = await svc.runTask({ graphId, title: need.slice(0, 80), description: need }, agent, signal, wctx);
    return { kind: 'success', text: `已启动 ${run.displayId}「${need.slice(0, 40)}」（L1 ${run.l1Pending ? '待派生：' + (run.reason || '') : '已派生'}）。taskId=${run.taskId}` };
  }

  if (name === 'piline-tasks') {
    const st = svc.stateForContext(wctx);
    const lines: string[] = [];
    for (const t of st.tasks) {
      const human = (t.nodes || []).filter((n: any) => n.status === 'blocked' && n.blockedReason === 'human');
      if (t.status === 'running') lines.push(`${t.displayId} 运行中 ${t.title}（${(t.nodes || []).filter((n: any) => n.status === 'running').length} 个环节进行中${human.length ? `，${human.length} 个待人工确认` : ''}）`);
      else if (t.status === 'blocked') lines.push(`${t.displayId} 阻塞 ${t.title}${human.length ? `（待人工确认：${human.map((n: any) => n.name).join('、')}）` : `（原因：${t.statusReason || 'unknown'}）`}`);
    }
    return { kind: 'success', text: lines.length ? lines.join('\n') : '当前没有运行中或待人工决策的任务。' };
  }

  if (name === 'piline-workflows') {
    const local = wctx.db.prepare("SELECT g.name,gv.version FROM graphs g JOIN graph_versions gv ON gv.graph_id=g.id AND gv.status='published' WHERE g.archived_at IS NULL ORDER BY g.name").all();
    const shared = wctx.globalDb?.prepare("SELECT gg.name,gv.version FROM global_graphs gg JOIN global_graph_versions gv ON gv.graph_id=gg.id AND gv.status='published' WHERE gg.archived_at IS NULL ORDER BY gg.name").all() || [];
    const lines = [...local.map((r: any) => `${r.name}（v${r.version}）`), ...shared.map((r: any) => `${r.name}（v${r.version}，全局共享）`)];
    return { kind: 'success', text: lines.length ? '可用工作流：\n' + lines.join('\n') : '没有可用工作流。' };
  }

  if (name === 'piline-pause' || name === 'piline-resume' || name === 'piline-stop') {
    const ref = String(rawInput || '').trim();
    const t = resolveTaskRef(wctx.db, ref);
    if (!t) {
      const choices = wctx.db.prepare("SELECT display_id displayId,title FROM tasks WHERE status IN ('running','blocked') ORDER BY created_at DESC LIMIT 10")
        .all().map((r: any) => `${padDisplayId(r.displayId)} ${r.title}`).join('；');
      return { kind: 'error', text: `未找到任务：${ref || '(empty)'}。${choices ? '运行中的任务：' + choices : '当前没有运行中任务。'}` };
    }
    if (name === 'piline-pause') { svc.pauseTask({ taskId: t.id }, wctx); return { kind: 'success', text: `${t.display_id} 已暂停。` }; }
    if (name === 'piline-resume') { svc.resumeTask({ taskId: t.id }, wctx); return { kind: 'success', text: `${t.display_id} 已恢复推进。` }; }
    const n = wctx.db.prepare("SELECT count(*) n FROM agent_instances WHERE task_id=? AND status='active' AND session_id IS NOT NULL").get(t.id)?.n || 0;
    const confirmedAt = stopConfirmAt.get(t.id);
    const now = Date.now();
    if (confirmedAt && now - confirmedAt <= 60000) {
      stopConfirmAt.delete(t.id);
      svc.terminateTask({ taskId: t.id, actorSession: agent?.id ?? wctx.sessionId, actorKind: 'human' }, wctx);
      return { kind: 'success', text: `${t.display_id} 「${t.title}」已终止（含通知收尾与实例收口）。` };
    }
    stopConfirmAt.set(t.id, now);
    return { kind: 'success', text: `再次执行 /piline-stop ${t.display_id} 以确认终止（该任务有 ${n} 个运行中的 Agent）；60 秒后需重新确认。` };
  }

  return { kind: 'error', text: '未知 PiLine 命令：' + name };
}
