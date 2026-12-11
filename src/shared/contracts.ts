// Shared host/client domain contracts (single source of truth).
// Zero runtime dependencies: imported by both Node ESM host modules and
// browser-bundled client code.

export type Scope = 'workspace' | 'global';
export type ActorRole = 'L0' | 'L1' | 'L2';
export type NodeRole = 'start' | 'normal' | 'end';
export type NodeKind = 'marker' | 'agent' | 'human' | 'collab';
export type EdgeKind = 'flow' | 'rework';

export type TaskDbStatus = 'not_started' | 'running' | 'blocked' | 'completed' | 'terminated';
export type TaskUiStatus = 'todo' | 'running' | 'blocked' | 'done' | 'terminated';
export type NodeDbStatus = 'not_started' | 'running' | 'blocked' | 'completed';
export type NodeUiStatus = 'todo' | 'running' | 'blocked' | 'done';

export const TASK_COLUMN_IDS = [
  'id', 'title', 'priority', 'module', 'stage', 'owner', 'progress', 'updated', 'status',
] as const;
export type TaskColumnId = (typeof TASK_COLUMN_IDS)[number];
export const TASK_REQUIRED_COLUMNS: readonly TaskColumnId[] = ['id', 'title', 'stage', 'status'];
export const DEFAULT_TASK_COLUMNS: TaskColumnId[] = [...TASK_COLUMN_IDS];

/* Actions that never mutate persistent state: routes return ok(data) without
   bumping the SSE revision, and the client skips state-cache replacement. */
export const READONLY_WORKSPACE_ACTIONS: ReadonlySet<string> = new Set([
  'skills.stats',
  'skill.read',
  'skill.get',
  'skill.list',
  'task.dir',
  'task.note.get',
  'task.columns.get',
  'workspace.prompt.preview',
  'config.status',
  'piline.diagnostics',
  'workspace.taskDirs.get',
]);

export const READONLY_GLOBAL_ACTIONS: ReadonlySet<string> = new Set([
  'skills.stats',
  'skill.read',
]);

export function isReadonlyAction(
  scope: Scope,
  type: string | undefined | null,
  payload?: Record<string, any> | null,
): boolean {
  const actionType = String(type || '');
  if (scope === 'global') return READONLY_GLOBAL_ACTIONS.has(actionType);
  if (READONLY_WORKSPACE_ACTIONS.has(actionType)) return true;
  if (actionType === 'file.open') {
    if (payload?.probe) return true;
    const mode = payload?.mode;
    return mode === undefined || mode === null || mode === '' || mode === 'probe';
  }
  return false;
}

export interface OwnedSkillRef {
  name: string;
  files?: Record<string, string>;
}

export interface AgentView {
  id: string;
  sourceId?: string;
  kind: 'agent' | 'human';
  name: string;
  displayName: string;
  role: string;
  avatarColor: string;
  avatarSeed: string;
  basePrompt: string;
  model: string;
  models: string[];
  skills: string[];
  ownedSkills: OwnedSkillRef[];
  shared?: boolean;
  scope?: Scope;
}

export interface GraphNodeView {
  id?: string;
  key: string;
  name: string;
  kind: NodeKind;
  nodeRole: NodeRole;
  x: number;
  y: number;
  prompt: string;
  outcome?: string | null;
  configJson?: string;
  skills: string[];
  models: string[];
  ownedSkills: OwnedSkillRef[];
  assigneeKind?: 'agent' | 'human' | 'l1_owner' | null;
  agentId?: string | null;
}

export interface GraphEdgeView {
  id?: string;
  fromKey: string;
  toKey: string;
  kind: EdgeKind;
  guardJson?: string | null;
  maxIterations?: number | null;
  label?: string;
}

export interface GraphView {
  id: string;
  key: string;
  name: string;
  description: string;
  versionId: string;
  version: number;
  versionStatus: 'draft' | 'published';
  defaultL1AgentId?: string | null;
  defaultL1Name?: string;
  nodes: GraphNodeView[];
  edges: GraphEdgeView[];
  taskCount?: number | null;
  updatedAt?: string | null;
  shared?: boolean;
  scope?: Scope;
}

export interface TaskNodeView {
  id: string;
  displayId: string;
  templateKey?: string;
  name: string;
  nodeRole: NodeRole;
  kind: NodeKind;
  status: NodeUiStatus;
  statusLabel?: string;
  isReady: number | boolean;
  blockedReason?: string | null;
  prompt?: string;
  outcome?: string | null;
  assigneeKind?: string | null;
  assigneeAgentId?: string | null;
  assigneeName?: string | null;
  assigneeSessionId?: string | null;
  skills?: string[];
  models?: string[];
}

export interface TaskEdgeView {
  id: string;
  fromId: string;
  toId: string;
  kind: EdgeKind;
  label?: string;
  currentIterations?: number;
  maxIterations?: number | null;
}

export interface TaskView {
  id: string;
  displayId: string;
  title: string;
  description: string;
  priority: number;
  cycle: string;
  module: string;
  status: TaskUiStatus;
  statusReason?: string | null;
  outcome?: string | null;
  revision: number;
  tempDir?: string;
  note: Record<string, string>;
  graphId: string;
  graphName?: string;
  graphVersionId?: string;
  l1AgentId?: string | null;
  l1SessionId?: string | null;
  runningAgents?: number;
  nodes: TaskNodeView[];
  edges: TaskEdgeView[];
  consults?: Array<Record<string, any>>;
  notices?: Array<Record<string, any>>;
  events?: Array<Record<string, any>>;
  decisions?: Array<Record<string, any>>;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface SkillStatsEntry {
  name: string;
  description: string;
  sources: string[];
  path?: string;
  owners?: Array<Record<string, any>>;
  refs: Array<Record<string, any>>;
  shadowed?: 'by-system' | 'by-workspace';
  missing?: boolean;
}

export interface SkillStatsResult {
  system: SkillStatsEntry[];
  globalOwned: SkillStatsEntry[];
  workspace: {
    projectRoot: string;
    projectRootFound: boolean;
    dir: string;
    skills: SkillStatsEntry[];
  } | null;
}

export interface WorkspaceState {
  workspace: { id: string; name: string; path: string };
  agents: AgentView[];
  graphs: GraphView[];
  tasks: TaskView[];
  asks: Array<Record<string, any>>;
  instances: Array<Record<string, any>>;
  agentTree: Record<string, any>;
  taskColumns: TaskColumnId[];
  taskColumnCatalog: Array<{ id: TaskColumnId; required: boolean }>;
  workspaceSettings: Record<string, any>;
  workspaceInfo: Record<string, any>;
  configFiles: Record<string, any>;
  serverTime: string | null;
}

export interface GlobalDesignState {
  agents: AgentView[];
  graphs: GraphView[];
  serverTime?: string | null;
}

export type ActionResponse<T = unknown> =
  | { ok: true; data: T; rev?: number }
  | { ok: false; error: { code: string; message: string } };
