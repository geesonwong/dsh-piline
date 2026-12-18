// 归档标记守卫（Agent 树 UI 已取消；isArchived 仍被 Agents 页的直接对话列表使用）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isArchived } from '../../lib/client/lib/task-logic.js';

test('v30 isArchived: archivedAt null / undefined means not archived; any non-null marker means archived', () => {
  assert.equal(isArchived({ archivedAt: null }), false);
  assert.equal(isArchived({ archivedAt: undefined }), false);
  assert.equal(isArchived({}), false);
  assert.equal(isArchived(null), false);
  assert.equal(isArchived({ archivedAt: 0 }), true, '0 is still a non-null timestamp marker (never produced by the host)');
  assert.equal(isArchived({ archivedAt: 1700000000000 }), true);
});
