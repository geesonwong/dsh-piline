/* 核心前端视图类型：宿主投影到客户端的行对象形状。字段按现有使用面逐步收窄，未知扩展字段经索引签名透传。 */
export type UiRow = Record<string, any>;

export type UiId = string | number;

export type UiMap = Map<string, UiRow>;

export interface UiNode extends UiRow {
  id?: string; key?: string; templateKey?: string; displayId?: string; name?: string; nodeRole?: string; kind?: string;
  status?: string; displayStatus?: string; prompt?: string; outcome?: string; assigneeKind?: string; assigneeAgentId?: string;
  assigneeName?: string; assigneeAvatarSeed?: string; assigneeAvatarColor?: string;
  assigneeSessionName?: string; assigneeRuntimeName?: string; assigneeSessionStatus?: string | null;
  assigneeLastActiveAt?: string | number | null; assigneeRuntimeSessionId?: string; agentId?: string; agentName?: string; sessionKey?: string | null;
  skills?: string[]; ownedSkills?: UiRow[]; x?: number; y?: number; blockedReason?: string; isReady?: boolean; updatedAt?: string | number | null;
}

export interface UiEdge extends UiRow {
  id?: string; fromId?: string; toId?: string; fromKey?: string; toKey?: string; kind?: string; label?: string;
  guardJson?: string; maxIterations?: number; currentIterations?: number;
}

export interface UiAgent extends UiRow {
  id: string; name?: string; displayName?: string; kind?: string; basePrompt?: string; skills?: string[]; ownedSkills?: UiRow[];
  avatarSeed?: string; avatarColor?: string; sourceId?: string; agentId?: string; createdAt?: string | number | null;
}

export interface UiGraph extends UiRow {
  id: string; name?: string; description?: string; versionId?: string; version?: number; publishedVersion?: number; versionStatus?: string;
  publishedVersionId?: string; defaultL1AgentId?: string; defaultL1Name?: string; nodes?: UiNode[]; edges?: UiEdge[]; sessions?: UiSession[];
  updatedAt?: string | number | null; taskCount?: number; hasUnpublishedChanges?: boolean; sourceId?: string; key?: string;
}

export interface UiSession extends UiRow {
  key: string; name?: string; kind?: string; agentId?: string | null; agentName?: string | null; model?: string;
}

export interface UiTask extends UiRow {
  id: string; displayId?: string; title?: string; description?: string; status?: string; priority?: number | string | null; module?: string; cycle?: string;
  graphId?: string; graphName?: string; graphVersion?: string; graphVersionId?: string; nodes?: UiNode[]; edges?: UiEdge[];
  l1AgentId?: string; ownerName?: string; ownerAvatarSeed?: string; ownerAvatarColor?: string; ownerKind?: string; createdAt?: string | number | null; updatedAt?: string | number | null; note?: UiRow; events?: UiRow[]; notices?: UiRow[]; diagnostics?: UiRow[];
  attention?: string[]; archivedAt?: string | number | null; tempDir?: string;
  /* 任务对象上没有 instances：会话实例只在整体状态 UiState.instances（按 taskId 过滤）。在此声明会让类型检查放过「读了恒为空」的缺陷。 */
}

export interface UiState extends UiRow {
  tasks?: UiTask[]; agents?: UiAgent[]; graphs?: UiGraph[]; instances?: UiRow[]; agentChats?: UiRow[]; asks?: UiRow[];
  workspace?: UiRow; workspaceSettings?: UiRow; workspaceInfo?: UiRow; configFiles?: UiRow; taskColumns?: string[];
}

export type ToastKind = 'error' | 'info' | string;

export type PanelToast = { text?: string; kind?: ToastKind; sticky?: boolean } | string | null | undefined;

export type SetToast = (toast: PanelToast) => void;

export type ActionResult<T = any> = { ok: true; data: T } | { ok: false; error?: string; code?: string };

export type PanelAct = (type: string, payload?: UiRow, doneMsg?: unknown) => Promise<ActionResult>;
