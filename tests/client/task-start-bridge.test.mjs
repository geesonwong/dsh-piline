/* 依据：docs/engineering/architecture.md §1.3 守卫规则成文条款「task-start-bridge」。
   启动任务按钮直达守卫：runTask 直接调用 Host 的 task.run（不再把启动指令回填输入框），
   仅当返回 Unknown action 时回退 task.start；ctx/sessionId/task 旧参数保留但不得再驱动 Composer。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { readClientSource } from '../fixtures/client-source.mjs';

const src = readFileSync(new URL('../../src/client/bridge/resource.tsx', import.meta.url), 'utf8');
const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));

async function loadResource() {
  const out = await build({
    entryPoints: [new URL('../../src/client/bridge/resource.tsx', import.meta.url).pathname],
    bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22', jsx: 'transform',
    plugins: [{
      name: 'stub-i18n',
      setup(b) {
        b.onResolve({ filter: /^\.\.\/i18n$/ }, () => ({ path: 'i18n', namespace: 'stub' }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: "export const tr = (key, vars) => vars ? key + ':' + JSON.stringify(vars) : key;", loader: 'js' }));
      },
    }],
  });
  return import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
}

test('runTask：直接 task.run，不再回填输入框；成功 toast taskStarted', async () => {
  const { runTask } = await loadResource();
  const calls = [], toasts = [];
  const act = async (...args) => { calls.push(args); return { ok: true, data: { taskId: 'T1' } }; };
  /* ctx 一取属性就炸：旧实现先走 appendToComposer，必然访问 ctx。 */
  const ctx = new Proxy({}, { get() { throw new Error('ctx must not be touched: no composer fill'); } });
  const r = await runTask(act, 'T1', t => toasts.push(t), ctx, 's1', { displayId: 'T001', title: 'Example' });
  assert.deepEqual(calls, [['task.run', { taskId: 'T1' }, null]], 'one direct task.run call, no doneMsg (toast is set by runTask itself)');
  assert.deepEqual(r, { ok: true, data: { taskId: 'T1' } });
  assert.deepEqual(toasts, [{ text: 'toast.taskStarted' }]);
});

test('runTask：仅 Unknown action 回退 task.start；其他错误不重试、不误报启动成功', async () => {
  const { runTask } = await loadResource();
  const fallbackToast = [];
  const calls = [];
  const act = async (...args) => {
    calls.push(args);
    return args[0] === 'task.run' ? { ok: false, error: 'Unknown action: task.run' } : { ok: true, data: {} };
  };
  const fallback = await runTask(act, 'T2', t => fallbackToast.push(t));
  assert.deepEqual(calls.map(c => c[0]), ['task.run', 'task.start'], 'Unknown action falls back to task.start once');
  assert.deepEqual(calls[1], ['task.start', { taskId: 'T2' }, 'toast.taskStartedFallback'], 'fallback carries its own toast text');
  assert.deepEqual(fallback, { ok: true, data: {} });
  assert.deepEqual(fallbackToast, [], 'fallback toast is produced by act, not overwritten by runTask');

  const otherCalls = [], otherToasts = [];
  const other = await runTask(async (...args) => { otherCalls.push(args); return { ok: false, error: 'task not found' }; }, 'T3', t => otherToasts.push(t));
  assert.deepEqual(otherCalls, [['task.run', { taskId: 'T3' }, null]], 'non-Unknown errors are returned without task.start');
  assert.deepEqual(other, { ok: false, error: 'task not found' });
  assert.deepEqual(otherToasts, [], 'failure must not toast taskStarted');
});

test('旧 Composer 回填路径已移除：不再引用已删 i18n 键；appendToComposer 仍供路径引用使用', () => {
  assert.ok(src.includes("const r = await act('task.run', { taskId }, null);"));
  assert.ok(!src.includes('tasks.startInstruction'));
  assert.ok(!src.includes('toast.taskStartFilled'));
  assert.ok(!/runTask[\s\S]{0,600}appendToComposer\s*\(/.test(src.slice(src.indexOf('export async function runTask'))), 'runTask must not call appendToComposer');
  assert.match(src, /export function appendToComposer/);
  assert.match(src, /export function insertPathReference/);
  assert.match(src, /return appendToComposer\(ctx, sessionId, rel\);/);
  const client = readClientSource();
  assert.ok(!client.includes('tasks.startInstruction'), 'no client source references the removed key');
  assert.ok(!client.includes('toast.taskStartFilled'), 'no client source references the removed key');
  for (const k of ['tasks.startInstruction', 'toast.taskStartFilled']) {
    assert.equal(dict.zh[k], undefined, `${k} removed from zh`);
    assert.equal(dict.en[k], undefined, `${k} removed from en`);
  }
});
