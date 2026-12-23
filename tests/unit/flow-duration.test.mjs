// T025 S4 反馈（时间写法统一）：节点流程卡片专用中文时长格式化——正例＋边界（<1 分、<1 小时、≥1 天）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flowDurationZh } from '../../lib/client/lib/row-track.js';
const tr = (k, v) => k + (v ? ':' + JSON.stringify(v) : '');
test('flowDurationZh：边界与分档', () => {
  assert.equal(flowDurationZh(0, tr), 'tasks.flow.dur.ltMin'); // 0 是合法时长（<1 分）
  assert.equal(flowDurationZh(59_999, tr), 'tasks.flow.dur.ltMin'); // <1 分
  assert.equal(flowDurationZh(60_000, tr), 'tasks.flow.dur.min:{"n":1}');
  assert.equal(flowDurationZh(3 * 60_000, tr), 'tasks.flow.dur.min:{"n":3}');
  assert.equal(flowDurationZh(59 * 60_000 + 59_000, tr), 'tasks.flow.dur.min:{"n":59}');
  assert.equal(flowDurationZh(3_600_000, tr), 'tasks.flow.dur.hour:{"h":1}', '整小时不带分');
  assert.equal(flowDurationZh(11 * 3_600_000 + 47 * 60_000, tr), 'tasks.flow.dur.hourMin:{"h":11,"m":47}');
  assert.equal(flowDurationZh(23 * 3_600_000, tr), 'tasks.flow.dur.hour:{"h":23}');
  assert.equal(flowDurationZh(24 * 3_600_000, tr), 'tasks.flow.dur.day:{"d":1}', '整天不带小时');
  assert.equal(flowDurationZh(2 * 86_400_000 + 3 * 3_600_000, tr), 'tasks.flow.dur.dayHour:{"d":2,"h":3}');
  assert.equal(flowDurationZh(null, tr), '', 'null → 空'); assert.equal(flowDurationZh(undefined, tr), ''); assert.equal(flowDurationZh(-5, tr), '', '负数 → 空'); assert.equal(flowDurationZh(NaN, tr), '', 'NaN → 空');
});
test('flowDurationZh：输出不含 h/m 缩写形态（走 i18n 键而非硬编码）', () => {
  const real = (k, v) => ({ 'tasks.flow.dur.hourMin': `${v.h} 小时 ${v.m} 分`, 'tasks.flow.dur.min': `${v.n} 分`, 'tasks.flow.dur.ltMin': '不到 1 分' }[k] || k);
  const out = flowDurationZh(11 * 3_600_000 + 47 * 60_000, real);
  assert.equal(/\d+h(\s|\d)/.test(out), false, '不得出现 11h 形态'); assert.equal(out, '11 小时 47 分');
});
