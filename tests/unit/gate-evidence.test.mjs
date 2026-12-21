// 决策弹框取值的纯逻辑（lib/client/features/gate/gateEvidence.js）：裁决证据回退链、通用备注行、受阻原因的结构化取值。
// 原则：不认任何工作流自定义的 Task Note 键，不解析任何文案。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gateSummary, deliveredEvidence, noteRows, blockedNotice, blockedReason, NOTE_ROWS_MAX, gateChoices, gateSubmitError, gateDefaultChoice } from '../../lib/client/features/gate/gateEvidence.js';

const ev = (nodeId, type, evidence) => ({ nodeId, type, payload: { evidence } });

test('裁决结论回退链：本环节交付证据（collab-wait / complete）→ 环节提示词 → 空；别的环节与无证据事件不算', () => {
  const events = [ev('n1', 'node.complete', '旧证据'), ev('n2', 'node.complete', ''), ev('n2', 'node.block', 'x'), { nodeId: 'n2', type: 'task.start' }, ev('n2', 'node.collab-wait', '  交付说明  '), { nodeId: 'n2', type: 'node.complete', payload: {} }];
  assert.equal(deliveredEvidence(events, 'n2'), '交付说明');
  assert.equal(gateSummary(events, 'n2', '提示词'), '交付说明');
  assert.equal(gateSummary([{ nodeId: 'n2', type: 'node.complete', payload: { evidence: '   ' } }], 'n2', '提示词'), '提示词', '无证据退回环节提示词');
  assert.equal(gateSummary([], 'n2', ''), '', '全空');
  assert.equal(gateSummary(undefined, undefined, undefined), '');
});

test('Task Note 只做通用 key / value 行：键名排序、取首个非空行、截断、上限条数；不认任何固定键', () => {
  const rows = noteRows({ verdict: '结论', 验收结论: '通过', z: '第一行\n第二行', a: '', 整体报告: 'x'.repeat(200), n: 42 });
  assert.deepEqual(rows.map(r => r.key), ['verdict', 'z', '整体报告', '验收结论'], '按键名排序；空值与非字符串剔除');
  assert.equal(rows.find(r => r.key === 'z').value, '第一行');
  assert.equal(rows.find(r => r.key === '整体报告').value.length, 161, '超长值截断并带省略号');
  assert.equal(noteRows({ 验收结论: 'x' })[0].key, '验收结论', '中文键与英文键同等对待，只是原样列出');
  const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, 'v']));
  assert.equal(noteRows(many).length, NOTE_ROWS_MAX);
  assert.deepEqual(noteRows(null), []); assert.deepEqual(noteRows('x'), []); assert.deepEqual(noteRows([]), []);
});

test('受阻原因只认 kind=escalate：按 nodeId 关联，优先 body；notify 无论文案都不命中', () => {
  const notices = [
    { id: '1', kind: 'notify', nodeId: 'n1', summary: '环节「甲」受阻：伪装的通知' },
    { id: '2', kind: 'escalate', nodeId: 'n1', summary: '环节「甲」受阻（external）：接口未开通', body: '接口未开通' },
    { id: '3', kind: 'escalate', nodeId: 'n2', summary: '别的环节的升级', body: '别的' },
  ];
  assert.equal(blockedReason(notices, 'n1', 1), '接口未开通', '取本环节 escalate 的 body 原文');
  assert.equal(blockedReason(notices, 'n2', 1), '别的');
  assert.equal(blockedReason(notices, 'nX', 1), '', '没有本环节通知 → 空，界面用受阻码兜底');
  const notifyOnly = [{ kind: 'notify', nodeId: 'n1', summary: '环节「甲」受阻：文案带受阻二字' }];
  assert.equal(blockedNotice(notifyOnly, 'n1', 1), null, '普通通知不得被当成受阻原因');
  assert.equal(blockedReason([{ kind: 'escalate', nodeId: 'n1', summary: '旧数据只有标题' }], 'n1', 1), '旧数据只有标题', '没有 body 用整句标题，不裁剪');
});

test('无环节 id 的旧通知兜底：仅当唯一受阻环节 + 唯一无环节 escalate；多条或不知道 kind 时都不命中', () => {
  const nodeless = [{ kind: 'escalate', nodeId: null, summary: '环节「甲」受阻：旧数据' }];
  assert.equal(blockedReason(nodeless, 'n1', 1), '环节「甲」受阻：旧数据');
  assert.equal(blockedReason(nodeless, 'n1', 2), '', '受阻环节不止一个 → 不猜');
  assert.equal(blockedReason([...nodeless, { kind: 'escalate', summary: '第二条' }], 'n1', 1), '', '无环节 escalate 不唯一 → 不猜');
  assert.equal(blockedReason([{ summary: '环节「甲」受阻：没有 kind 的极旧投影' }], 'n1', 1), '', '没有 kind 字段不命中');
  assert.equal(blockedReason([...nodeless, { kind: 'notify', summary: 'x' }], 'n1', 1), '环节「甲」受阻：旧数据', 'notify 不参与唯一性判断');
  assert.equal(blockedReason(undefined, 'n1', 1), ''); assert.equal(blockedReason('bad', 'n1', 1), '');
});

test('最终确认卡的选择集：collab 两选项（完成 / 补充意见），有无返工边都一样；human 有返工边才显示打回；提交前校验', () => {
  for (const n of [0, 1, 2]) assert.deepEqual(gateChoices('collab', n), { collab: true, choices: ['approve', 'feedback'] }, `collab with ${n} rework edges`);
  assert.deepEqual(gateChoices('human', 0), { collab: false, choices: ['approve', 'abort'] }, 'human without a rework target: no rework');
  assert.deepEqual(gateChoices('human', 2), { collab: false, choices: ['approve', 'rework', 'abort'] });
  assert.deepEqual(gateChoices(undefined, 0).choices, ['approve', 'abort']);
  /* 没有 flow 后继的人工节点（如只有返工出口的失败裁决）：不给「通过」；默认落到打回，没有打回则只剩终止 */
  assert.deepEqual(gateChoices('human', 2, 0), { collab: false, choices: ['rework', 'abort'] });
  assert.deepEqual(gateChoices('human', 0, 0), { collab: false, choices: ['abort'] });
  assert.deepEqual(gateChoices('human', 1, 1).choices, ['approve', 'rework', 'abort'], 'with a flow successor approve stays');
  assert.equal(gateDefaultChoice(gateChoices('human', 2, 0).choices), 'rework');
  assert.equal(gateDefaultChoice(gateChoices('human', 0, 0).choices), 'abort');
  assert.equal(gateDefaultChoice(gateChoices('human', 1, 1).choices), 'approve');
  assert.equal(gateDefaultChoice(gateChoices('collab', 0).choices), 'approve');
  assert.equal(gateSubmitError('approve', ['rework', 'abort'], ''), 'dp.noTarget', 'approve is not submittable without a flow successor');
  assert.equal(gateSubmitError('feedback', ['approve', 'feedback'], '  '), 'dp.feedbackNeed', 'notes required');
  assert.equal(gateSubmitError('feedback', ['approve', 'feedback'], '补充：加排序'), null);
  assert.equal(gateSubmitError('approve', ['approve', 'feedback'], ''), null, 'approve needs no note');
  assert.equal(gateSubmitError('rework', ['approve', 'feedback'], 'x'), 'dp.noTarget', 'rework is not a collab choice');
  assert.equal(gateSubmitError('rework', ['approve', 'abort'], 'x'), 'dp.noTarget', 'human node without rework target cannot submit rework');
  assert.equal(gateSubmitError('abort', ['approve', 'feedback'], ''), 'dp.noTarget', 'abort is not a collab choice');
  assert.equal(gateSubmitError('rework', ['rework', 'abort'], '', false), 'dp.commentNeed', 'generic rework still needs a note');
  assert.equal(gateSubmitError('rework', ['rework', 'abort'], '', true), null, 'direct branch option is the decision itself; note optional');
});
