// 第 20 轮（§6.16）守卫：A 常驻模块（状态/当前环节/⋯ 终止）、B/C/D 页签、宽度与页签记忆、图标 C 字形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

test('round-20 strings exist in both languages', () => {
  for (const key of ['common.more', 'tasks.detail.tabBasic', 'tasks.detail.tabWorkspace', 'tasks.detail.tabFlow', 'tasks.detail.tabsLabel', 'tasks.detail.descEmpty', 'tasks.detail.descMore', 'tasks.detail.descLess', 'tasks.detail.logsMore', 'tasks.detail.logsLess', 'tasks.detail.resizeHint']) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, key), `missing zh ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `missing en ${key}`);
    assert.ok(String(dict.zh[key]).trim() && String(dict.en[key]).trim(), `empty ${key}`);
  }
});
