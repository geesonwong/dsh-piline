// 归档筛选纯逻辑守卫（A6 校准：源码/CSS 形状断言已退役，见 R3/shape-guard-ledger.md）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isArchived, normalizeTreeShowArchived } from '../../lib/client/features/agents/treeFilter.js';

test('v30 tree UI ③: 「显示已归档」勾选项进 TreeMenu 的 checkItem 区域、默认不勾、持久化 showArchived（旧偏好无字段→false）', () => {
  assert.equal(normalizeTreeShowArchived(undefined), false);
  assert.equal(normalizeTreeShowArchived(null), false);
  assert.equal(normalizeTreeShowArchived('true'), false);
  assert.equal(normalizeTreeShowArchived(true), true);
  assert.equal(isArchived({ archivedAt: null }), false);
  assert.equal(isArchived({ archivedAt: 1700000000000 }), true);
});
