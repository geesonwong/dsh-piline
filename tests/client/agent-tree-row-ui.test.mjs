// Agent 树状态色调行为守卫（A6 校准：源码/CSS 形状断言已退役，见 R3/shape-guard-ledger.md）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SESSION_STATUSES, STATUS_TONE, statusTone } from '../../lib/shared/status.js';
import { matchesTreeState } from '../../lib/client/features/agents/treeFilter.js';

test('status icon ①: statusTone maps the five session states to distinct tone classes; closed green check vs failed red cross', () => {
  for (const s of SESSION_STATUSES) assert.equal(statusTone(s), s, `statusTone(${s}) keeps a session tone class`);
  assert.equal(new Set([...SESSION_STATUSES].map(s => statusTone(s))).size, 5, 'every session state has its own tone class');
  assert.ok(STATUS_TONE.planned === 'planned' && STATUS_TONE.idle === 'idle' && STATUS_TONE.closed === 'closed' && STATUS_TONE.failed === 'failed',
    'STATUS_TONE carries only added session mappings (enum untouched)');
  assert.equal(matchesTreeState('failed', 'closed'), true, 'the Completed filter still includes failed');
  assert.notEqual(statusTone('closed'), statusTone('failed'));
});
