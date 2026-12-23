// C2（T014 S4 · ST-13/14）：action 入参契约表——双端唯一真身。
// 每条 action 路由一条 payload 字段规格（kind + required）；写路由由 Host dispatch 入口按此校验（缺必填/错类型 → action/invalid 400）。
// 校验只做顶层字段 kind，不改语义：既有合法 payload 必须全过。

export type PayloadFieldKind = 'string' | 'number' | 'boolean' | 'array' | 'object';
export interface PayloadFieldSpec { kind: PayloadFieldKind; required?: boolean }
export type PayloadSchema = Record<string, PayloadFieldSpec>;

const s = (required = false): PayloadFieldSpec => ({ kind: 'string', required });
const b = (required = false): PayloadFieldSpec => ({ kind: 'boolean', required });
const a = (required = false): PayloadFieldSpec => ({ kind: 'array', required });
const o = (required = false): PayloadFieldSpec => ({ kind: 'object', required });

export const ACTION_PAYLOAD_SCHEMAS: Record<string, PayloadSchema> = {
  // —— GLOBAL（12 条；shared 与 workspace 同名共用） ——
  'skills.stats': {},
  'skill.read': { name: s(true) },
  'link.open': { kind: s(true), url: s(), path: s(), workspacePath: s(), forceSystem: b() },
  'host.addresses': {},
  'agent.avatar': { agentId: s(true), seed: s(true) },
  'agent.save': { agentId: s(true) },
  'agent.create': { name: s(true) },
  'agent.delete': { agentId: s(true), confirm: b() },
  'graph.create': { name: s(true) },
  'graph.newDraft': { graphId: s(true) },
  'graph.save': { versionId: s(true) },
  'graph.publish': { versionId: s(true) },
  'graph.archive': { graphId: s(), confirm: b() },
  // —— WORKSPACE ——
  'piline.diagnostics': {},
  'task.create': { graphId: s(true), title: s(true) },
  'task.run': { taskId: s(), graphId: s(), title: s(), description: s(), sessionModels: o() },
  'task.start': { taskId: s(true) },
  'task.update': { taskId: s(true), sessionModels: o() },
  'task.dir': { taskId: s(true) },
  'task.timeline': { taskId: s(true), cursor: s(), limit: s(), kind: s() },
  'task.note.get': { taskId: s(true) },
  'task.note.set': { taskId: s(true), patch: o(true) },
  'file.open': { taskId: s(true), path: s(true) },
  'task.columns.get': { taskId: s(true) },
  'task.columns.set': { taskId: s(), columns: a(true) },
  'workspace.prompt.save': { prompt: s() },
  'workspace.prompt.preview': {},
  'skill.save': { files: o(true), name: s() },
  'skill.delete': { name: s(true) },
  'skill.list': {},
  'config.status': {},
  'config.export': {},
  'config.import': { agents: a(), workflows: a() },
  'skill.get': { name: s(true) },
  'workspace.defaultL1Agent.set': { agentId: s() },
  'workspace.taskDirs.get': {},
  'task.archive': { taskId: s(true) },
  'task.pause': { taskId: s(true) },
  'task.resume': { taskId: s(true) },
  'task.gate': { taskId: s(true), verdict: s(true), feedback: s(false) },
  'ask.answer': { messageId: s(true), answer: s(true) },
  'ask.batchAnswer': { batchId: s(true), answers: a(true) },
  'task.complete': { taskId: s(true), nodeId: s(true), evidence: s() },
  'task.terminate': { taskId: s(true) },
  'task.rework': { taskId: s(true), nodeId: s(true) },
  'task.upgrade': { taskId: s(true), versionId: s(), confirm: b() },
  'node.resolveBlocked': { taskId: s(true), action: s(true) },
  'ask.ignore': { batchId: s(true) },
  'workflow.instantiate': { graphId: s(), globalId: s() },
  'agent.chats': {},
  'agent.chat.preview': {},
  'agent.chat.start': { agentId: s(), scope: s(), model: s(), reasoningEffort: s(), message: s() },
  'agent.session.archive': { id: s() },
  'agent.session.unarchive': { id: s() },
  'agent.instantiate': { agentId: s(), globalId: s() },
};

const KIND_OF = (v: unknown): PayloadFieldKind | null => Array.isArray(v) ? 'array'
  : ['string', 'number', 'boolean'].includes(typeof v) ? (typeof v as PayloadFieldKind) : (v && typeof v === 'object' ? 'object' : null);

/** 写路由入口校验：缺必填 / 错类型 → 稳定错误码 `action/invalid`（HTTP 400）。返回 null 表示通过。 */
export function validateActionPayload(type: string, payload: unknown, schema = ACTION_PAYLOAD_SCHEMAS[type]): string | null {
  if (!schema) return null;
  const p = (payload && typeof payload === 'object') ? (payload as Record<string, unknown>) : {};
  for (const [field, spec] of Object.entries(schema)) {
    const v = p[field];
    if (v === undefined || v === null || v === '') {
      if (spec.required) return `payload.${field} is required (${spec.kind})`;
      continue;
    }
    if (KIND_OF(v) !== spec.kind) return `payload.${field} must be ${spec.kind}`;
  }
  return null;
}

/* ST-15：契约面共享类型——Handler 的 p/body 参数用这两个别名，不再写裸 any。 */
export type ActionPayload = Record<string, any>;
export type Row = ActionPayload;
export interface ActionBody { sessionId?: string; type?: string; payload?: ActionPayload; clientErrors?: unknown }

/* 只读白名单与作用域元信息唯一真身：contracts.ts 直接 re-export 给 Host / Client / 测试。 */
export const READONLY_GLOBAL_ACTIONS: ReadonlySet<string> = new Set(['skills.stats', 'skill.read', 'link.open', 'host.addresses']);
export const READONLY_WORKSPACE_ACTIONS: ReadonlySet<string> = new Set([
  'skills.stats', 'skill.read', 'skill.get', 'skill.list', 'task.dir', 'task.note.get',
  'task.columns.get', 'workspace.prompt.preview', 'config.status', 'piline.diagnostics', 'workspace.taskDirs.get', 'agent.chats', 'agent.chat.preview', 'task.timeline',
]);
export function isReadonlyAction(scope: 'workspace' | 'global', type: string | undefined | null, payload?: Record<string, unknown> | null): boolean {
  const t = String(type || '');
  if (scope === 'global') return READONLY_GLOBAL_ACTIONS.has(t);
  if (READONLY_WORKSPACE_ACTIONS.has(t)) return true;
  return t === 'file.open' && (Boolean(payload?.probe) || !payload?.mode || payload.mode === 'probe');
}
