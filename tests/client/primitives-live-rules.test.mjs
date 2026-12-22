// T023 M8（T023-5 第 2 题确认）：活样式存在性守卫——防止删死样式时误删同行的活选择器。
// P3 反向探针曾证明现有守卫发现不了「.pl-ctxmenu button 被误删」；本守卫堵上这个洞。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read } from './helpers/task-page-fixture.mjs';

const css = read('src/client/styles/primitives.css');

test('M8 primitives.css 三条活规则存在（P3 删死片段时不得连带）', () => {
  assert.ok(/\.pl-button:disabled\{/.test(css), '.pl-button:disabled 规则存在');
  assert.ok(/\.pl-ctxmenu button\{/.test(css), '.pl-ctxmenu button 规则存在');
  assert.ok(/\.pl-ctxmenu button:hover\{/.test(css), '.pl-ctxmenu button:hover 规则存在');
});
