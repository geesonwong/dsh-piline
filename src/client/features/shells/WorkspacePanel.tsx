import React, { useState } from 'react';
import { tr, useLang } from '../../i18n';
import { agentById, priorityBadge, priorityLabel, taskHumanBlocked } from '../../lib/format';
import { usePiline, useStoreTick } from '../../store/piline-store';
import { runTaskFromPanel } from '../../bridge/composer';
import { PromptDialog } from '../../components/Modal';
import { TaskWorkspace } from '../tasks/TaskWorkspace';
import { TaskDetailDrawer } from '../tasks/TaskDetailDrawer';
import { NewTaskDialog } from '../tasks/NewTaskDialog';
import { DecisionPanel } from '../gate/DecisionPanel';
import { decisionCards } from '../gate/DecisionInbox';
import { WorkspaceSettingsPage } from '../settings/WorkspaceSettingsPage';
import { WorkflowWorkspace } from '../workflows/WorkflowWorkspace';
import { AgentPage } from '../agents/AgentPage';
import { SkillsPage } from '../skills/SkillsPage';
import { PanelShell, TabButton, usePanelAct } from './PanelShell';

const TABS = ['tasks', 'workflows', 'agents', 'skills', 'settings'];
const TAB_I18N: Record<string, string> = { workflows: 'nav.tabWorkflows', agents: 'nav.tabAgents', skills: 'nav.tabSkills', settings: 'nav.tabSettings' };

export function WorkspacePanel({ sessionId, compact = false, ctx }: any) {
  useLang();
  const { state, error, reload, updatedAt } = usePiline('workspace', sessionId), tick = useStoreTick();
  const [tab, setTab] = useState('tasks'), [toast, setToast] = useState<any>(null), [selectedGraph, setSelectedGraph] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null), [editTask, setEditTask] = useState<any>(null), [dialog, setDialog] = useState<any>(null);
  const [newTaskOpen, setNewTaskOpen] = useState(false), [canvasTaskId, setCanvasTaskId] = useState<string | null>(null), [treeW, setTreeW] = useState(320);
  const { busy, act } = usePanelAct('workspace', setToast, sessionId);

  const agents = state ? agentById(state.agents) : new Map();
  const startTask = (id: string) => runTaskFromPanel(act, id, setToast, ctx, sessionId, (state?.tasks || []).find((t: any) => t.id === id) || null);
  /* v0.3.0 M4：能否建任务看「有没有已发布版本」，而不是当前版本状态——发布过又开出草稿的工作流依然可选。 */
  const publishedGraphs = (state?.graphs || []).filter((g: any) => g.publishedVersion != null);

  const submitNewTask = async (v: any) => {
    const before = new Set((state?.tasks || []).map((t: any) => t.id));
    const hasSessionModels = v.sessionModels && typeof v.sessionModels === 'object' && Object.keys(v.sessionModels).length > 0;
    const r = await act('task.create', {
      graphId: v.graphId, title: v.title, description: v.description,
      priority: v.priority === '' ? 2 : Number(v.priority),
      ...(v.cycle ? { cycle: v.cycle } : {}),
      ...(v.module ? { module: v.module } : {}),
      ...(hasSessionModels ? { sessionModels: v.sessionModels } : {}),
    }, tr('toast.taskCreated'));
    if (r.ok) { setNewTaskOpen(false); const created = (r.data?.tasks || []).find((t: any) => !before.has(t.id)); if (created) setDetail(created); }
    return r;
  };
  const saveTaskEdit = async (v: any) => {
    const r = await act('task.update', { taskId: editTask.id, title: v.title, description: v.description, priority: v.priority !== '' ? Number(v.priority) : null, cycle: v.cycle || null }, tr('toast.taskUpdated'));
    if (!r.ok && /Unknown action/i.test(r.error || '')) { setToast({ text: tr('toast.updateUnsupported'), kind: 'error' }); return { ok: false }; }
    if (r.ok) setEditTask(null); return r;
  };

  const tasks = state?.tasks || [], decisionCount = state ? decisionCards(state).length : 0;
  const detailTask = state && detail ? (tasks.find((t: any) => t.id === detail.id) || detail) : null, canvasTask = state && canvasTaskId ? tasks.find((t: any) => t.id === canvasTaskId) : null;
  const leaderSessionId = state && detailTask ? ((state.instances || []).find((i: any) => i.taskId === detailTask.id && i.isTaskOwner)?.sessionId || null) : null;
  const switchTab = (key: string) => { setTab(key); setDetail(null); setCanvasTaskId(null); setEditTask(null); setDialog(null); setNewTaskOpen(false); if (key === 'workflows' && !selectedGraph && state) setSelectedGraph(state.graphs[0]?.id || null); };

  return (<PanelShell className={'pl-root' + (compact ? ' compact' : '')} subtitle={tr('nav.pageTasks')} tabsAriaLabel={tr('nav.viewPiLine')}
    tabsContent={TABS.map(key => <TabButton key={key} on={tab === key} onClick={() => switchTab(key)}>{key === 'tasks' ? <>{tr('nav.tabTasks')}{decisionCount ? <span className="pl-tab-badge">{decisionCount > 99 ? '99+' : decisionCount}</span> : null}</> : tr(TAB_I18N[key])}</TabButton>)}
    updatedAt={updatedAt} hasState={Boolean(state)} error={error} errorMessage={tr('toast.loadErrorTasks', { error })} onReload={reload} draftOpen={Boolean(dialog || editTask || newTaskOpen)} dataMovedText={tr('common.dataMovedGuard')}
    collapsibleTools topSlot={state ? <DecisionPanel state={state} sessionId={sessionId} /> : null} toast={toast} setToast={setToast} overlays={(editTask || newTaskOpen || dialog) ? <>
      {editTask ? <PromptDialog heading={tr('tasks.editTitle', { id: editTask.displayId })} confirmText={tr('common.save')} busy={busy} onClose={() => setEditTask(null)} onSubmit={saveTaskEdit}
        fields={[
          { key: 'title', label: tr('tasks.titleField'), type: 'text', required: true, value: editTask.title },
          { key: 'priority', label: tr('tasks.priorityField'), type: 'select', options: [{ value: '', label: tr('tasks.notSet') }, ...[0, 1, 2, 3, 4].map(p => ({ value: String(p), label: priorityLabel(p) }))], value: priorityBadge(editTask.priority) ? String(editTask.priority) : '' },
          { key: 'cycle', label: tr('tasks.cycleField'), type: 'text', value: editTask.cycle || '' },
          { key: 'description', label: tr('tasks.descLabel'), type: 'textarea', value: editTask.description || '' },
        ]} /> : null}
      {newTaskOpen ? <NewTaskDialog published={publishedGraphs} agents={state?.agents || []} sessionId={sessionId} busy={busy} onClose={() => setNewTaskOpen(false)} onCreate={submitNewTask} onGoWorkflows={() => { setNewTaskOpen(false); setSelectedGraph(state?.graphs?.[0]?.id || null); setTab('workflows'); }} /> : null}
      {dialog ? <PromptDialog {...dialog} busy={busy} onClose={() => setDialog(null)} /> : null}</> : null}>
    {tab === 'tasks' && state ? <div className="pl-page pl-page-tasks"><TaskWorkspace state={state} agents={agents} act={act} busy={busy} openTask={setDetail} setToast={setToast} sessionId={sessionId} openWorkflow={(id: string) => { setSelectedGraph(id); setTab('workflows'); }} createTask={() => setNewTaskOpen(true)} runTask={startTask} canvasTaskId={canvasTaskId} setCanvasTaskId={setCanvasTaskId} canvasTask={canvasTask} ctx={ctx} treeW={treeW} setTreeW={setTreeW} /></div> : null}
    {tab === 'workflows' && state ? <div className="pl-page pl-page-workflows"><WorkflowWorkspace scope="workspace" graphs={state.graphs || []} agents={state.agents || []} sessionId={sessionId} act={act} busy={busy} setToast={setToast} setDialog={setDialog} selectedId={selectedGraph} onSelect={setSelectedGraph} ctx={ctx} surface="sidebar" /></div> : null}
    {tab === 'agents' && state ? <div className="pl-page pl-page-agents"><AgentPage scope="workspace" agents={state.agents || []} graphs={state.graphs || []} act={act} busy={busy} sessionId={sessionId} chats={state.agentChats || []} models={state.agentChatModels || {}} efforts={state.agentChatEfforts || {}} ctx={ctx} chatSessionId={sessionId} copyAgent={(a: any) => act('agent.instantiate', { agentId: a.sourceId || String(a.id).slice('shared:agent:'.length) }, tr('toast.copiedWorkspace'))} /></div> : null}
    {tab === 'skills' ? <div className="pl-page pl-page-skills"><SkillsPage scope="workspace" sessionId={sessionId} /></div> : null}
    {tab === 'settings' && state ? <div className="pl-page pl-page-settings"><WorkspaceSettingsPage state={state} act={act} busy={busy} setToast={setToast} ctx={ctx} sessionId={sessionId} /></div> : null}
    {detailTask && state ? <TaskDetailDrawer task={detailTask} agents={agents} act={act} busy={busy} tick={tick} setToast={setToast} sessionId={sessionId} workspacePath={state.workspace?.path || ''} close={() => setDetail(null)} onEdit={setEditTask} editOpen={Boolean(editTask && editTask.id === detailTask.id)} runTask={startTask} ctx={ctx} leaderSessionId={leaderSessionId} /> : null}</PanelShell>);
}
