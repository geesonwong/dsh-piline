// Shared host/client domain contracts (single source of truth, zero deps).

type Dict = Record<string, any>;
export type Scope = 'workspace' | 'global';
/** v29：solo＝Agent 直接对话会话（顶层、不挂任务）。任务类工具的执行守卫拒绝 solo。 */
export type ActorRole = 'L0' | 'L1' | 'L2' | 'solo';
export type NodeRole = 'start' | 'normal' | 'end';
export type NodeKind = 'marker' | 'agent' | 'human' | 'collab';
export type EdgeKind = 'flow' | 'rework';
export type TaskDbStatus = 'not_started' | 'running' | 'paused' | 'completed' | 'terminated';
// LEGACY：Host 任务 / 环节视图沿用的旧 UI 状态名（只描述线上输出）。界面层判断状态一律用 status.ts 的枚举值 + taskStatusOf()。
export type TaskUiStatus = 'todo' | 'running' | 'blocked' | 'paused' | 'done' | 'terminated';
export type NodeDbStatus = 'not_started' | 'running' | 'blocked' | 'completed';
export type NodeUiStatus = 'todo' | 'running' | 'blocked' | 'done';

export const TASK_COLUMN_IDS = ['id', 'title', 'priority', 'module', 'stage', 'owner', 'progress', 'updated', 'status'] as const;
export type TaskColumnId = (typeof TASK_COLUMN_IDS)[number];
export const TASK_REQUIRED_COLUMNS: readonly TaskColumnId[] = ['id', 'title', 'stage', 'status'];
export const DEFAULT_TASK_COLUMNS: TaskColumnId[] = [...TASK_COLUMN_IDS];

export const READONLY_WORKSPACE_ACTIONS: ReadonlySet<string> = new Set([
  'skills.stats', 'skill.read', 'skill.get', 'skill.list', 'task.dir', 'task.note.get',
  'task.columns.get', 'workspace.prompt.preview', 'config.status', 'piline.diagnostics', 'workspace.taskDirs.get', 'agent.chats', 'agent.chat.preview',
]);
export const READONLY_GLOBAL_ACTIONS: ReadonlySet<string> = new Set(['skills.stats', 'skill.read']);

export function isReadonlyAction(scope: Scope, type: string | undefined | null, payload?: Dict | null): boolean {
  const t = String(type || '');
  if (scope === 'global') return READONLY_GLOBAL_ACTIONS.has(t);
  if (READONLY_WORKSPACE_ACTIONS.has(t)) return true;
  return t === 'file.open' && (Boolean(payload?.probe) || !payload?.mode || payload.mode === 'probe');
}

export interface OwnedSkillRef { name: string; files?: Record<string, string>; }
export interface AgentView {
  id: string; sourceId?: string; kind: 'agent' | 'human'; name: string; displayName: string; role: string;
  avatarColor: string; avatarSeed: string; basePrompt: string;
  skills: string[]; ownedSkills: OwnedSkillRef[]; shared?: boolean; scope?: Scope;
}
export interface GraphSessionView {
  key: string; name: string; kind: 'agent' | 'human' | 'l1_owner';
  agentId?: string | null; agentName?: string | null; model: string;
}
export interface GraphNodeView {
  id?: string; key: string; name: string; kind: NodeKind; nodeRole: NodeRole; x: number; y: number;
  prompt: string; outcome?: string | null; configJson?: string; skills: string[];
  ownedSkills: OwnedSkillRef[]; assigneeKind?: 'agent' | 'human' | 'l1_owner' | null; agentId?: string | null;
  sessionKey?: string | null;
}
export interface GraphEdgeView {
  id?: string; fromKey: string; toKey: string; kind: EdgeKind;
  guardJson?: string | null; maxIterations?: number | null; label?: string;
}
export interface GraphView {
  id: string; key: string; name: string; description: string; versionId: string; version: number;
  versionStatus: 'draft' | 'published'; defaultL1AgentId?: string | null; defaultL1Name?: string;
  publishedVersion?: number | null; publishedVersionId?: string | null; hasUnpublishedChanges?: boolean;
  publishedDefaultL1AgentId?: string | null; publishedDefaultL1Name?: string | null;
  publishedSessions?: GraphSessionView[];
  nodes: GraphNodeView[]; edges: GraphEdgeView[]; sessions: GraphSessionView[]; taskCount?: number | null;
  updatedAt?: string | null; shared?: boolean; scope?: Scope;
}
export interface TaskNodeView {
  id: string; displayId: string; templateKey?: string; name: string; nodeRole: NodeRole; kind: NodeKind;
  status: NodeUiStatus; statusLabel?: string; displayStatus?: string; isReady: number | boolean; blockedReason?: string | null;
  prompt?: string; outcome?: string | null; assigneeKind?: string | null; assigneeAgentId?: string | null;
  assigneeName?: string | null; /* M4：assigneeSessionId = agent_sessions(id) 会话行 id；assigneeRuntimeSessionId = DSH 会话 id 字符串 */
  assigneeSessionId?: string | null; assigneeRuntimeSessionId?: string | null; skills?: string[];
}
export interface TaskEdgeView {
  id: string; fromId: string; toId: string; kind: EdgeKind; label?: string;
  currentIterations?: number; maxIterations?: number | null;
}
export interface TaskView {
  id: string; displayId: string; title: string; description: string; priority: number; cycle: string; module: string;
  status: TaskUiStatus; statusReason?: string | null; pausePhase?: 'draining' | 'paused' | null; attention?: string[]; outcome?: string | null; revision: number; tempDir?: string;
  note: Record<string, string>; graphId: string; graphName?: string; graphVersionId?: string;
  l1AgentId?: string | null; l1SessionId?: string | null; runningAgents?: number;
  nodes: TaskNodeView[]; edges: TaskEdgeView[];
  consults?: Dict[]; notices?: Dict[]; events?: Dict[]; decisions?: Dict[];
  createdAt?: string | null; updatedAt?: string | null;
}
export interface SkillStatsEntry {
  name: string; description: string; sources: string[]; path?: string; owners?: Dict[]; refs: Dict[];
  shadowed?: 'by-system' | 'by-workspace'; missing?: boolean;
}
export interface SkillStatsResult {
  system: SkillStatsEntry[]; globalOwned: SkillStatsEntry[];
  workspace: { projectRoot: string; projectRootFound: boolean; dir: string; skills: SkillStatsEntry[] } | null;
}
export interface AgentInstanceView {
  id: string; kind: 'L1' | 'L2'; runtimeName: string; displayName: string; status: string;
  sessionId?: string | null; taskId?: string | null; agentId: string; isTaskOwner: number | boolean;
  agentName?: string | null; taskDisplay?: string | null; sessionKey?: string | null; sessionName?: string | null;
  model?: string;
}
/** v29：一条 Agent 直接对话会话。agentRef＝工作区 Agent id 或 `shared:agent:<id>`（与 Agent 页卡片 id 同键）。 */
export interface AgentChatView {
  id: string; sessionId: string | null; sessionKey: string | null; status: string; model: string; displayName: string;
  lastActiveAt: number | null; spawnedAt: number | null; closedAt: number | null; archivedAt: number | null;
  agentId: string; agentRef: string; scope: Scope; agentName: string; avatarSeed: string | null; avatarColor: string | null; agentGone: boolean;
}
export interface WorkspaceState {
  workspace: { id: string; name: string; path: string };
  agents: AgentView[]; graphs: GraphView[]; tasks: TaskView[];
  asks: Dict[]; instances: AgentInstanceView[]; agentTree: Dict;
  agentChats?: AgentChatView[]; agentChatModels?: Record<string, string>; agentChatEfforts?: Record<string, string>;
  taskColumns: TaskColumnId[]; taskColumnCatalog: Array<{ id: TaskColumnId; required: boolean }>;
  workspaceSettings: Dict; workspaceInfo: Dict; configFiles: Dict; serverTime: string | null;
}
export interface GlobalDesignState { agents: AgentView[]; graphs: GraphView[]; serverTime?: string | null; }
export type ActionResponse<T = unknown> = { ok: true; data: T; rev?: number } | { ok: false; error: { code: string; message: string } };
