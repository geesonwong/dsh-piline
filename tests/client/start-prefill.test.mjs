/* D16=A（2026-12-08 Geeson 拍板）：面板「开始」不直接打 HTTP 派生 L1（空闲会话没有父
   Agent，必然 l1Pending），而是把启动指令预填进当前会话输入框，用户回车后由模型调
   piline_run 完成派生。输入框不可用时才退回 HTTP 启动。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientSource } from '../fixtures/client-source.mjs';

const src = () => readClientSource();
const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));

test('D16: start prefills the composer before falling back to HTTP', () => {
  const s = src();
  const at = s.indexOf('async function runTaskFromPanel(');
  const alt = at > 0 ? at : s.indexOf('async function runTask(');
  assert.ok(alt > 0, 'runTaskFromPanel/runTask missing');
  const body = s.slice(alt, s.indexOf('\n}', alt));
  assert.ok(body.includes('appendToComposer(ctx, sessionId, instruction)'), 'must prefill the composer first');
  assert.ok(body.indexOf('appendToComposer') < body.indexOf("act('task.run'"), 'prefill must precede the HTTP fallback');
  assert.ok(body.includes("tr('tasks.startInstruction'"), 'instruction text comes from the dictionary');
  assert.ok(body.includes("tr('toast.taskStartFilled')"), 'user gets a toast when the input is filled');
});

test('D16: both start entry points pass ctx/sessionId/task', () => {
  const s = src();
  assert.match(s, /runTask(?:FromPanel)?\([^)]*ctx,\s*sessionId/, 'list page must pass the session context');
  assert.match(s, /runTask(?:FromPanel)?\([^)]*task\.id[^)]*ctx,\s*sessionId,\s*task\)|onRunTask\([^)]*task\.id,\s*ctx,\s*sessionId,\s*task\)/, 'drawer must pass the session context');
});

test('D16: instruction tells the model to call piline_run with the taskId', () => {
  for (const lang of ['zh', 'en']) {
    const tpl = dict[lang]['tasks.startInstruction'];
    assert.ok(tpl && tpl.length > 10, `${lang} instruction missing`);
    assert.ok(tpl.includes('{id}') && tpl.includes('piline_run'), `${lang} must name piline_run and the taskId`);
  }
  assert.ok(dict.zh['toast.taskStartFilled'].includes('回车'), 'zh toast must say the user just presses Enter');
});