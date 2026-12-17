// Shared host/client domain contracts (single source of truth, zero deps).

export type Scope = 'workspace' | 'global';
/** v29：solo＝Agent 直接对话会话（顶层、不挂任务）。任务类工具的执行守卫拒绝 solo。 */
export type ActorRole = 'L0' | 'L1' | 'L2' | 'solo';
// LEGACY：Host 任务 / 环节视图沿用的旧 UI 状态名（只描述线上输出）。界面层判断状态一律用 status.ts 的枚举值 + taskStatusOf()。
export type NodeDbStatus = 'not_started' | 'running' | 'blocked' | 'completed';

export const TASK_COLUMN_IDS = ['id', 'title', 'priority', 'module', 'stage', 'owner', 'progress', 'updated', 'status'] as const;
export type TaskColumnId = (typeof TASK_COLUMN_IDS)[number];
export const TASK_REQUIRED_COLUMNS: readonly TaskColumnId[] = ['id', 'title', 'stage', 'status'];
export const DEFAULT_TASK_COLUMNS: TaskColumnId[] = [...TASK_COLUMN_IDS];

export { READONLY_WORKSPACE_ACTIONS, READONLY_GLOBAL_ACTIONS, isReadonlyAction } from './action-contracts.js';

/** v29：一条 Agent 直接对话会话。agentRef＝工作区 Agent id 或 `shared:agent:<id>`（与 Agent 页卡片 id 同键）。 */

/* 会话稳定 key 唯一真身（Host / Client 同源；与迁移 021 的 SQL 规则等价）：
   剥 clone:agent: 前缀 → 小写去非 [a-z0-9] → 取前 8 位（空则 x）→ 's_' 前缀。 */
export const sessionKeyBase = (agentId: unknown): string =>
  String(agentId || '').replace(/^clone:agent:/i, '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'x';
export const sessionKeyOf = (agentId: unknown): string => 's_' + sessionKeyBase(agentId);
