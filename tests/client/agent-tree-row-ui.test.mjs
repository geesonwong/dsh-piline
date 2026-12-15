// Agent 树状态色调行为守卫（A6 校准：源码/CSS 形状断言已退役，见 R3/shape-guard-ledger.md）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SESSION_STATUSES, STATUS_TONE, statusTone } from '../../lib/shared/status.js';
import { readFileSync } from 'node:fs';
import { matchesTreeState } from '../../lib/client/features/agents/treeFilter.js';

const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));

test('status icon ①: statusTone maps the five session states to distinct tone classes; closed green check vs failed red cross', () => {
  for (const s of SESSION_STATUSES) assert.equal(statusTone(s), s, `statusTone(${s}) keeps a session tone class`);
  assert.equal(new Set([...SESSION_STATUSES].map(s => statusTone(s))).size, 5, 'every session state has its own tone class');
  assert.ok(STATUS_TONE.planned === 'planned' && STATUS_TONE.idle === 'idle' && STATUS_TONE.closed === 'closed' && STATUS_TONE.failed === 'failed',
    'STATUS_TONE carries only added session mappings (enum untouched)');
  assert.equal(matchesTreeState('failed', 'closed'), true, 'the Completed filter still includes failed');
  assert.notEqual(statusTone('closed'), statusTone('failed'));
});

/* v0.4.0 同步：v0.4.0 的 i18n ① 只把 totals 期望由 1029 改为 1033（其余为已退役的源码形状断言）。
   保留其行为侧契约：字典键数与 meta.totals 同步，且 totals 为 v0.4.0 定稿值 1033。 */
test('i18n totals: zh/en 键数与 meta.totals 一致，定稿值 1033', () => {
  assert.equal(Object.keys(dict.zh).length, dict.meta.totals.zh, 'zh totals synced');
  assert.equal(Object.keys(dict.en).length, dict.meta.totals.en, 'en totals synced');
  assert.equal(dict.meta.totals.zh, 1033);
  assert.equal(dict.meta.totals.en, 1033);
});
