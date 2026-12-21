// v0.5 里程碑 5：决策弹框成功提示纯逻辑守卫（询问卡 / 忽略 / 人工裁决 / 受阻处理 / 已在别处回答）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BLOCKED_ACTION_KEYS, GATE_VERDICT_KEYS, decisionSuccessToast } from '../../lib/client/features/gate/decisionMessage.js';

const t = (key, vars) => (vars ? key + JSON.stringify(vars) : key);
const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));

test('v0.5 成功提示：询问卡带提问组编号与稳定回执、忽略带编号与提问者', () => {
  assert.equal(decisionSuccessToast({ kind: 'ask', label: 'T004-1', receipt: '已记录 T004-1：1-A' }, t),
    'toast.askSubmitted{"label":"T004-1","receipt":"已记录 T004-1：1-A"}');
  assert.equal(decisionSuccessToast({ kind: 'ask', label: 'T004-2', receipt: 'T004-2 1-B' }, t),
    'toast.askSubmitted{"label":"T004-2","receipt":"T004-2 1-B"}');
  assert.equal(decisionSuccessToast({ kind: 'ignored', label: 'T004-1', name: 'Larry' }, t),
    'toast.askIgnored{"label":"T004-1","name":"Larry"}');
});

test('v0.5 成功提示：人工裁决按实际结论写、受阻处理按实际动作写（含 respawn），未知值原样透传', () => {
  assert.deepEqual(Object.keys(GATE_VERDICT_KEYS).sort(), ['abort', 'approve', 'rework']);
  assert.equal(decisionSuccessToast({ kind: 'gate', verdict: 'approve' }, t), 'toast.gateDecided{"verdict":"gate.approve"}');
  assert.equal(decisionSuccessToast({ kind: 'gate', verdict: 'rework' }, t), 'toast.gateDecided{"verdict":"gate.rework"}');
  assert.equal(decisionSuccessToast({ kind: 'gate', verdict: 'abort' }, t), 'toast.gateDecided{"verdict":"gate.abort"}');
  assert.equal(decisionSuccessToast({ kind: 'gate', verdict: 'rework', label: '再试一次' }, t), 'toast.gateDecided{"verdict":"再试一次"}', 'direct branch shows the chosen branch label');
  assert.equal(decisionSuccessToast({ kind: 'gate', verdict: 'custom' }, t), 'toast.gateDecided{"verdict":"custom"}');
  assert.deepEqual(Object.keys(BLOCKED_ACTION_KEYS).sort(), ['reassign', 'respawn', 'resume', 'skip', 'terminate']);
  for (const [action, key] of Object.entries(BLOCKED_ACTION_KEYS)) {
    assert.equal(decisionSuccessToast({ kind: 'blocked', action }, t), `toast.blockResolved{"action":"${key}"}`);
  }
  assert.equal(decisionSuccessToast({ kind: 'blocked', action: 'custom' }, t), 'toast.blockResolved{"action":"custom"}');
});

test('v0.5 成功提示：已在别处回答单独提示；新 toast 键齐备，旧「已完成」页专用键已删除', () => {
  assert.equal(decisionSuccessToast({ kind: 'answeredElsewhere' }, t), 'toast.askAnsweredElsewhere');
  for (const k of ['dp.goToChat', 'toast.askSubmitted', 'toast.askIgnored', 'toast.gateDecided', 'toast.blockResolved', 'toast.askAnsweredElsewhere']) {
    assert.ok(dict.zh[k] && String(dict.zh[k]).trim(), `zh missing: ${k}`);
    assert.ok(dict.en[k] && String(dict.en[k]).trim(), `en missing: ${k}`);
  }
  for (const k of ['dp.batchDone', 'dp.decided', 'dp.ignoredDone', 'dp.resolved', 'dp.batchAnsweredElsewhere']) {
    assert.equal(dict.zh[k], undefined, `old done-page key must be deleted: ${k}`);
    assert.equal(dict.en[k], undefined, `old done-page key must be deleted: ${k}`);
  }
});

test('collab 补充意见的成功提示：verdict=feedback 走专用文案，不是「已裁决」', () => {
  const t = (k, v) => `${k}${v ? ':' + Object.values(v).join(',') : ''}`;
  assert.equal(decisionSuccessToast({ kind: 'gate', verdict: 'feedback' }, t), 'toast.collabFeedback');
  assert.equal(decisionSuccessToast({ kind: 'gate', verdict: 'approve' }, t), 'toast.gateDecided:gate.approve');
});
