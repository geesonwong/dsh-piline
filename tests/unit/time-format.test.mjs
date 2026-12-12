import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { absoluteTime, absoluteTimeSeconds, friendlyTime, shortDate } from '../../src/shared/time-format.ts';

const load = () => readFileSync(new URL('../../src/shared/time-format.ts', import.meta.url), 'utf8');
const NOW = new Date(2026, 11, 8, 14, 30, 0).getTime(); // 2026-12-08 14:30 local
const at = (y, mo, d, h, mi, s = 0) => new Date(y, mo - 1, d, h, mi, s).getTime();

test('time-format: module exists with the shared exports', () => {
  const src = load();
  for (const name of ['absoluteTime', 'absoluteTimeSeconds', 'friendlyTime', 'shortDate']) {
    assert.ok(new RegExp(`export function ${name}`).test(src), `${name} must be exported`);
  }
});

test('time-format: absolute never prints the year for same-year instants', () => {
  assert.equal(absoluteTime(at(2026, 12, 8, 11, 17), NOW), '12-08 11:17');
  assert.equal(absoluteTimeSeconds(at(2026, 12, 8, 11, 17, 42), NOW), '12-08 11:17:42');
  assert.equal(shortDate(at(2026, 12, 8, 11, 17), NOW), '12-08');
});

test('time-format: absolute keeps the year across years', () => {
  assert.equal(absoluteTime(at(2025, 12, 31, 23, 59), NOW), '2025-12-31 23:59');
  assert.equal(absoluteTimeSeconds(at(2025, 1, 2, 3, 4, 5), NOW), '2025-01-02 03:04:05');
  assert.equal(shortDate(at(2025, 12, 31, 23, 59), NOW), '2025-12-31');
});

test('time-format: friendly buckets', () => {
  assert.equal(friendlyTime(NOW - 30 * 1000, NOW).kind, 'just_now');
  assert.deepEqual(
    { kind: friendlyTime(NOW - 5 * 60 * 1000, NOW).kind, amount: friendlyTime(NOW - 5 * 60 * 1000, NOW).amount },
    { kind: 'minutes', amount: 5 },
  );
  assert.deepEqual(
    { kind: friendlyTime(NOW - 3 * 60 * 60 * 1000, NOW).kind, amount: friendlyTime(NOW - 3 * 60 * 60 * 1000, NOW).amount },
    { kind: 'hours', amount: 3 },
  );
  assert.equal(friendlyTime(at(2026, 12, 7, 9, 0), NOW).kind, 'yesterday');
  assert.equal(friendlyTime(at(2026, 12, 7, 9, 0), NOW).clock, '09:00');
  assert.deepEqual(
    { kind: friendlyTime(at(2026, 12, 5, 9, 0), NOW).kind, amount: friendlyTime(at(2026, 12, 5, 9, 0), NOW).amount },
    { kind: 'days', amount: 3 },
  );
});

test('time-format: friendly falls back to absolute for old or future instants', () => {
  const old = friendlyTime(at(2026, 11, 1, 8, 0), NOW);
  assert.equal(old.kind, 'absolute');
  assert.equal(old.absolute, '11-01 08:00');
  assert.equal(friendlyTime(NOW + 60 * 1000, NOW).kind, 'absolute');
});

test('time-format: every descriptor carries an absolute clock for the hover title', () => {
  for (const ts of [NOW, NOW - 5 * 60 * 1000, NOW - 3 * 60 * 60 * 1000, at(2026, 12, 7, 9, 0), at(2026, 12, 5, 9, 0), at(2026, 1, 1, 0, 0)]) {
    const f = friendlyTime(ts, NOW);
    assert.match(f.absolute, /^\d{2}-\d{2} \d{2}:\d{2}$|^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  }
});

/* 2026-12-08 Lead：note 保存触发的静默刷新里 state.agents 曾为 undefined，
   agentById(undefined) 抛 ".map of undefined" 把整个面板打成崩溃边界。
   这里锁住单点兜底：任何非数组输入都返回空 Map，不再抛。 */
import { readClientSource } from '../fixtures/client-source.mjs';
const clientSrc = () => readClientSource();

test('agentById tolerates a partial state payload (no .map of undefined)', () => {
  const src = clientSrc();
  assert.ok(
    /function agentById\(agents(?::\s*any)?\) \{\s*const m = new Map\(\(Array\.isArray\(agents\) \? agents : \[\]\)\.map\(/.test(src),
    'agentById must guard non-array input',
  );
});

/* 2026-12-08 Lead：postAction 曾把动作响应无条件当作完整 state，
   task.note.set 只回 {taskId, note}，保存笔记后面板因 ".find of undefined" 崩掉。
   锁住：postAction 与 load 都必须走 normalizeState。 */
test('every state write goes through normalizeState', () => {
  const src = clientSrc();
  assert.ok(/function normalizeState\(prev(?::\s*any)?, incoming(?::\s*any)?, scope(?::\s*any)?\)/.test(src), 'normalizeState must exist');
  assert.ok(/c\.state = normalizeState\(c\.state, res\.data, target\)/.test(src), 'postAction must normalize action responses');
  assert.ok(/c\.state = normalizeState\(c\.state, res\.data, scope\)/.test(src), 'load must normalize fetched state');
  assert.ok(!/c\.state = res\.data;/.test(src), 'no raw state assignment may remain');
});
