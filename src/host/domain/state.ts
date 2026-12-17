import type { Row } from '../../shared/action-contracts.js';
// Workspace panel state projection: batch-hydrates task tables, merges shared projections & settings.
import { basename } from 'node:path';
import { type WorkspaceContext } from '../core/store-manager.js';
import { iso, listDesignAgents, listDesignGraphs } from '../repo/design-repo.js';
import { loadWorkspaceSnapshot } from '../repo/execution-repo.js';
import { sharedAgentsProjection } from './agent.js';
import { agentChatsView } from './agent-chat.js';
import { sharedGraphsProjection } from './workflow.js';
import { buildAgentTreeFromContext, refreshAgentTreeDomain, type SessionRuntimeState } from './session.js';
import { DEFAULT_L1_AGENT_KEY, PROJECT_PROMPT_KEY, buildWorkspaceInfoView, configStatusView, readTaskColumns } from './skills-config.js';
import { TASK_COLUMN_IDS, TASK_REQUIRED_COLUMNS } from './task-engine.js';

export function buildWorkspaceState(wctx: WorkspaceContext, view: { runtime: Row | null; sessionState: SessionRuntimeState; onChange: () => void }) {
  const localAgents = listDesignAgents(wctx.db, 'workspace');
  const localGraphs = listDesignGraphs(wctx.db, 'workspace', false);
  const snap = loadWorkspaceSnapshot(wctx.db);
  const counts = new Map<string, number>();
  for (const t of snap.tasks) counts.set(t.graphId, (counts.get(t.graphId) || 0) + 1);
  const graphs = [...localGraphs, ...sharedGraphsProjection(wctx.globalDb)];
  for (const g of graphs) g.taskCount = counts.get(g.id) || 0;
  const projectPrompt = snap.settings.get(PROJECT_PROMPT_KEY) || '';
  refreshAgentTreeDomain(wctx, view.runtime, view.sessionState, view.onChange);
  return {
    asks: snap.asks, instances: snap.instances, graphs, tasks: snap.tasks,
    agentTree: buildAgentTreeFromContext(wctx, view.sessionState, { agents: localAgents, ...snap.raw }),
    workspace: { id: wctx.workspaceId, name: basename(wctx.workspace.path), path: wctx.workspace.path },
    agents: [...localAgents, ...sharedAgentsProjection(wctx.globalDb)],
    taskColumns: readTaskColumns(wctx, snap.settings),
    taskColumnCatalog: TASK_COLUMN_IDS.map(id => ({ id, required: TASK_REQUIRED_COLUMNS.includes(id) })),
    workspaceSettings: { projectPrompt, projectPromptChars: [...projectPrompt].length, defaultL1Agent: snap.settings.get(DEFAULT_L1_AGENT_KEY) || '' },
    /* v29：Agent 直接对话——会话列表与每个 Agent 上次选的模型，供 Agent 页「最近对话」与模型下拉。 */
    ...agentChatsView(wctx),
    workspaceInfo: buildWorkspaceInfoView(wctx, { tasks: snap.tasks, graphs: localGraphs, agents: localAgents }),
    configFiles: configStatusView(wctx, false), serverTime: iso(Date.now()),
  };
}
