import test from 'node:test';
import assert from 'node:assert/strict';

import { absoluteTime, absoluteTimeSeconds, friendlyTime, shortDate } from '../../src/client/lib/text-utils.ts';

const NOW = new Date(2026, 11, 8, 14, 30, 0).getTime(); // 2026-12-08 14:30 local
const at = (y, mo, d, h, mi, s = 0) => new Date(y, mo - 1, d, h, mi, s).getTime();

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
