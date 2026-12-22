// 状态色调与字典总数守卫（Agent 树 UI 已取消；保留仍在使用的状态配色与词典计数契约）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SESSION_STATUSES, STATUS_TONE, statusTone } from '../../lib/shared/status.js';
import { readFileSync } from 'node:fs';

const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));

test('status icon ①: statusTone maps the five session states to distinct tone classes; closed green check vs failed red cross', () => {
  for (const s of SESSION_STATUSES) assert.equal(statusTone(s), s, `statusTone(${s}) keeps a session tone class`);
  assert.equal(new Set([...SESSION_STATUSES].map(s => statusTone(s))).size, 5, 'every session state has its own tone class');
  assert.ok(STATUS_TONE.planned === 'planned' && STATUS_TONE.idle === 'idle' && STATUS_TONE.closed === 'closed' && STATUS_TONE.failed === 'failed',
    'STATUS_TONE carries only added session mappings (enum untouched)');
  assert.notEqual(statusTone('closed'), statusTone('failed'));
});

/* 字典 totals 定稿值断言（全仓唯一一处）：zh/en 键数与 meta.totals 一致，且等于当前定稿值。
   定稿值随字典键增减同步改本处；其余测试只做相对断言。变更历史见 git log 本文件。 */
test('i18n totals: zh/en 键数与 meta.totals 一致，当前定稿值 1110', () => {
  assert.equal(Object.keys(dict.zh).length, dict.meta.totals.zh, 'zh totals synced');
  assert.equal(Object.keys(dict.en).length, dict.meta.totals.en, 'en totals synced');
  assert.equal(dict.meta.totals.zh, 1110);
  assert.equal(dict.meta.totals.en, 1110);
});

test('tree-only dictionary keys are gone; session status labels stay for shared status maps', () => {
  for (const key of ['agents.tree.title', 'agents.tree.tab.solo', 'agents.tree.archive', 'empty.tree', 'empty.treeHint']) {
    assert.ok(!Object.hasOwn(dict.zh, key) && !Object.hasOwn(dict.en, key), `deleted tree key must stay deleted: ${key}`);
  }
  for (const key of ['agents.tree.st.planned', 'agents.tree.st.running', 'agents.tree.st.idle', 'agents.tree.st.completed', 'agents.tree.st.failed']) {
    assert.ok(Object.hasOwn(dict.zh, key) && Object.hasOwn(dict.en, key), `session status label key must remain: ${key}`);
  }
  assert.equal(typeof dict.zh['tasks.ownerNoSession'], 'string');
  assert.equal(typeof dict.en['tasks.ownerNoSession'], 'string');
});
