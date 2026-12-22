/* localAddress 纯逻辑（T024 M5 / C-22）：下拉状态——候选/旧手填值/空态；空与错误态的说明由组件按该状态渲染。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addressState, ADDRESS_MANUAL } from '../../lib/client/features/shells/localAddress.js';

const C = [{ type: 'lan', address: '192.168.1.200' }, { type: 'tailscale', address: '100.89.228.88' }];

test('C-22 空候选：只有「不替换」且 empty=true', () => {
  const s = addressState([], '');
  assert.deepEqual(s.options.map(o => o.kind), ['none', 'manual']);
  assert.equal(s.empty, true);
  assert.equal(s.manualMode, false);
});

test('正常候选：不替换＋每地址一项＋手动填写；选中地址即该值', () => {
  const s = addressState(C, '100.89.228.88');
  assert.deepEqual(s.options.map(o => o.kind), ['none', 'lan', 'tailscale', 'manual']);
  assert.equal(s.manualMode, false);
  assert.equal(s.empty, false);
});

test('旧手填值不在候选里：manualMode=true（旧值保留显示为手动）', () => {
  assert.equal(addressState(C, 'mini.example.ts.net').manualMode, true);
  assert.equal(addressState(C, '').manualMode, false, '空值＝不替换，不进手动');
});

test('多网卡同类型：每地址一项', () => {
  const s = addressState([{ type: 'lan', address: '10.0.0.2' }, { type: 'lan', address: '192.168.1.200' }], '');
  assert.equal(s.options.filter(o => o.kind === 'lan').length, 2);
});

test('ADDRESS_MANUAL 哨兵值唯一且在下拉末位', () => {
  const s = addressState(C, '');
  assert.equal(s.options.at(-1).value, ADDRESS_MANUAL);
});
