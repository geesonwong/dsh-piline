// Task Note 键名规则的唯一真身 src/shared/note-key.ts：Host 写入校验与客户端输入校验同源（D1：任意 Unicode 键）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NOTE_KEY_MAX, isNoteKeyValid, noteKeyError, noteKeyLength } from '../../lib/shared/note-key.js';

test('任意 Unicode 键通过：中文、emoji、连字符；控制字符、空白、超长拒绝', () => {
  for (const k of ['goal', '验收结论', '整体报告', '预检结论', '上线结果', '修复说明', 'emoji-🚀', 'a.b_c-d', '键'.repeat(64)]) assert.equal(isNoteKeyValid(k), true, k);
  for (const k of ['', 'bad key', 'a\u0000b', 'a\tb', 'a\u0085b', '键 '.repeat(33), 'k'.repeat(65), '键'.repeat(65), null, 42]) assert.equal(isNoteKeyValid(k), false, String(k));
  assert.equal(noteKeyLength('🚀'.repeat(64)), 64, '长度按码点计');
  assert.equal(noteKeyError('k'.repeat(65)), `超过 ${NOTE_KEY_MAX} 个字符`); assert.equal(noteKeyError('a b'), '含控制字符或空白'); assert.equal(noteKeyError('通过'), null);
});

test('同源守卫：Host 与任务抽屉都引用 shared/note-key，客户端不得再写 ASCII 键名正则', () => {
  const read = p => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
  assert.match(read('src/client/features/tasks/TaskDetailDrawer.tsx'), /isNoteKeyValid\(k\)/, '抽屉按共享规则校验');
  assert.match(read('src/host/domain/task-actions.ts'), /noteKeyError\(k\)/, 'Host 按共享规则校验');
  for (const p of ['src/client/features/tasks/TaskDetailDrawer.tsx', 'src/host/domain/task-actions.ts']) {
    assert.equal(/A-Za-z0-9_\.-/.test(read(p)), false, `${p} 不得残留 ASCII 键名正则`);
  }
});
