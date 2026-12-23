// 任务字段校验与补丁（拆分自 task-engine.ts，函数体逐字未变）。
import { PilineError, assertCond } from '../core/errors.js';
import { table, withImmediateTx, type Row } from '../core/db.js';
import { type WorkspaceContext } from '../core/store-manager.js';
import { getTaskById } from '../repo/execution-repo.js';
import { recordRevision } from '../repo/session-repo.js';
import { isProviderModel } from '../../shared/wf-validate.js';

const TASK_EDITABLE_FIELDS = new Set(['title', 'description', 'priority', 'cycle', 'module', 'sessionModels']);

function normStr(v: Row, max: number, name: string, trim = true, req = false): string {
  const s = v == null ? '' : (trim ? String(v).trim() : String(v));
  if (req && !s.trim()) throw new Error(`${name} is required`);
  if (s.length > max) throw new Error(`${name} must be at most ${max} characters`);
  return s;
}

export function normalizePriority(v: unknown, { fallback = 2 } = {}): number {
  if (v === undefined || v === null || v === '') return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 4) throw new Error('priority must be an integer 0..4 (P0..P4)');
  return n;
}

export const normalizeCycle = (v: Row) => normStr(v, 200, 'cycle');

export const normalizeModule = (v: Row) => normStr(v, 100, 'module');

export const normalizeDescription = (v: Row, { required = false } = {}) => normStr(v, 8000, 'description', false, required);

const PATCH_NORM: Record<string, (v: Row) => any> = {
  title: v => { const t = String(v || '').trim(); if (!t) throw new Error('title cannot be empty'); return t; },
  description: v => normalizeDescription(v), priority: v => normalizePriority(v), cycle: normalizeCycle, module: normalizeModule,
  sessionModels: v => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new PilineError('task/invalid-model', 'sessionModels must be an object mapping sessionKey to provider/model.', 400);
    const out: Record<string, string> = {};
    for (const [rawKey, rawVal] of Object.entries(v)) {
      const key = String(rawKey).trim(); if (!key) continue;
      const val = rawVal == null ? '' : String(rawVal).trim();
      if (val && !isProviderModel(val)) throw new PilineError('task/invalid-model', `Session ${key} model "${val}" must be in provider/model format.`, 400);
      out[key] = val;
    }
    return out;
  },
};

export function pickTaskPatch(patch: Row = {}) {
  const unknown = Object.keys(patch).filter(k => !TASK_EDITABLE_FIELDS.has(k));
  if (unknown.length) throw new Error(`fields not editable via task update: ${unknown.join(', ')}`);
  const out: Row = {};
  for (const k of Object.keys(PATCH_NORM)) if (k in patch) out[k] = PATCH_NORM[k](patch[k]);
  return out;
}

export function updateTaskFieldsDomain(wctx: WorkspaceContext, actor: Row, p: Row) {
  const t = getTaskById(wctx.db, actor.taskId);
  if (p.baseRevision !== undefined && Number(p.baseRevision) !== t.revision) throw new PilineError('task/conflict', `Revision conflict: task is at ${t.revision}, baseRevision was ${p.baseRevision}.`, 409);
  const { taskId: _tid, baseRevision: _br, ...rest } = p;
  applyTaskPatchDomain(wctx, t, pickTaskPatch(rest), actor.role);
}

export function applyTaskPatchDomain(wctx: WorkspaceContext, task: Row, patch: Row, by: string) {
  const keys = Object.keys(patch);
  assertCond(keys.length, 'task/noop', 'No editable fields supplied.');
  const { sessionModels, ...rest } = patch;
  withImmediateTx(wctx.db, tx => {
    /* 任务默认模型可改的前提：该会话实例的运行时会话还没创建（session_id 为空）。
       已创建会话的模型已经写进 DSH 会话，后续不再允许改（界面也不再给可编辑字段）。 */
    if (sessionModels !== undefined) {
      for (const [key, model] of Object.entries(sessionModels as Record<string, string>)) {
        const inst = table(tx, 'agent_sessions').findOne('task_id=? AND session_key=?', task.id, key);
        assertCond(inst, 'task/invalid-model', `Session ${key} is not part of this task.`, 400);
        assertCond(!inst.session_id, 'task/session-model-locked', `Session ${key} has already been created; its default model is fixed.`, 409);
        table(tx, 'agent_sessions').patch(inst.id, { model });
      }
    }
    table(tx, 'tasks').patch(task.id, { ...rest, updated_at: Date.now() });
    recordRevision(tx, { taskId: task.id, eventType: 'task.update', note: `${by} 修改：${keys.join(', ')}`, payload: { by, fields: keys, ...(sessionModels !== undefined ? { sessionModels } : {}) } });
  });
}
