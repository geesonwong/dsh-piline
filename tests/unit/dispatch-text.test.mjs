// 派工单正文格式化（v0.4.0，Geeson D1-A）：formatDispatchText 是纯函数——只看信封与 tasks 行。
// 守卫三件事：① 8 种类型的标题行与「一句人话」齐全；② 只输出真实存在的字段（绝不打印 undefined）；
// ③ 机器块是完整信封的 JSON，Agent 能从中取 dispatchId/nodeId/messageId 调工具。

import test from 'node:test';
import assert from 'node:assert/strict';

import { formatDispatchText, MACHINE_BLOCK_MARK } from '../../lib/host/domain/dispatch-message.js';

const TASK = { display_id: 'T012', title: '派工单正文' };
const envOf = (type, payload = {}, extra = {}) => ({
  protocol: 'piline/1', dispatchId: 'd-0001', type, taskId: 'task-1', nodeId: extra.nodeId === undefined ? 'node-1' : extra.nodeId,
  revision: 7, actor: 'engine', target: { sessionId: 'l1-s', role: 'L1' }, payload, createdAt: 1765000000000,
});
const humanPart = text => text.slice(0, text.indexOf(MACHINE_BLOCK_MARK));
const machinePart = text => text.slice(text.indexOf(MACHINE_BLOCK_MARK) + MACHINE_BLOCK_MARK.length).trim();
const lineOf = (text, prefix) => text.split('\n').find(l => l.startsWith(prefix));

const PLAIN = {
  'node.ready': '环节就绪，请领取并完成。',
  'ask.answered': '用户已回答你的提问。',
  'consult.incoming': '另一个 Agent 向你询问。',
  'consult.answered': '你的询问已得到回复。',
  'task.terminated': '任务已终止，本会话不再推进任何环节。',
  'task.create': '任务已创建。',
  'task.complete': '任务已完成。',
  'task.reconciled': '重启恢复：引擎已重新对账，就绪环节请按派工单继续推进。',
};
const ALL_TYPES = Object.keys(PLAIN);

test('all 8 dispatch types: header + plain-language line + complete round-trippable machine block', () => {
  for (const type of ALL_TYPES) {
    const env = envOf(type, { nodeName: '筛选与澄清' });
    const text = formatDispatchText(env, TASK);
    const head = text.split('\n');
    assert.equal(head[0], `[PiLine ${type}]（筛选与澄清）`, `${type}: 标题行`);
    assert.equal(head[1], PLAIN[type], `${type}: 一句人话`);
    assert.equal(lineOf(text, '任务 '), '任务 T012 派工单正文', `${type}: 任务行`);
    assert.equal(lineOf(text, '环节 '), '环节 筛选与澄清', `${type}: 环节行`);
    assert.ok(text.includes(MACHINE_BLOCK_MARK), `${type}: 机器块分隔线`);
    assert.deepEqual(JSON.parse(machinePart(text)), env, `${type}: 机器块 deep-equals 信封`);
    assert.ok(!humanPart(text).includes('undefined'), `${type}: 人读部分不出现 undefined`);
  }
});

test('node.ready surfaces what the agent acts on, keeps the prompt whole, and skips duplicate ids', () => {
  const env = envOf('node.ready', {
    nodeName: '实现', nodeRole: 'normal', requires: 'self', prompt: '按契约实现并自测。\n注意：不要改 db/schema.sql。',
    skills: ['写作', '审查'], model: 'zai/glm-5.4', modelProvider: 'zai', modelId: 'glm-5.4', nodeSkills: ['写作'], sessionKey: 'l1',
  });
  const text = formatDispatchText(env, TASK);
  assert.ok(text.startsWith('[PiLine node.ready]（实现）'));
  assert.equal(lineOf(text, 'requires='), 'requires=self');
  assert.ok(text.includes('prompt:\n按契约实现并自测。\n注意：不要改 db/schema.sql。'), '多行提示词全文保留');
  assert.equal(lineOf(text, 'skills='), 'skills=写作、审查', 'skills 用「、」连接');
  assert.equal(lineOf(text, 'model='), 'model=zai/glm-5.4');
  /* nodeName 由「环节」行承载、taskTitle 由「任务」行承载：字段区不重复。 */
  assert.equal(lineOf(text, 'nodeName='), undefined);
  assert.equal(lineOf(text, 'taskTitle='), undefined);
  assert.equal(lineOf(text, 'modelProvider='), undefined, '只输出约定字段');
});

test('node.ready rework sub-case: object adds the iteration/reason line, bare true adds nothing', () => {
  const reworked = formatDispatchText(envOf('node.ready', { nodeName: '实现', requires: 'self', rework: { reworkReason: '验收点没覆盖', reworkIteration: 3, reworkedAt: 1765000000000 } }), TASK);
  assert.equal(reworked.split('\n')[2], '被打回，第 3 次，原因：验收点没覆盖');
  const noReason = formatDispatchText(envOf('node.ready', { rework: { reworkIteration: 2 } }), TASK);
  assert.equal(noReason.split('\n')[2], '被打回，第 2 次。');
  /* 真实 payload 可能是 rework: true（applyReworkDomain 的兜底）——不是对象就不加打回行。 */
  const bare = formatDispatchText(envOf('node.ready', { nodeName: '实现', rework: true }), TASK);
  assert.ok(!bare.includes('被打回'), 'rework:true 不加打回行');
  const noIteration = formatDispatchText(envOf('node.ready', { rework: { reworkReason: '只给了原因' } }), TASK);
  assert.equal(noIteration.split('\n')[2], '被打回，原因：只给了原因');
});

test('task.nearing-end (real production type) gets its own line and the node fields', () => {
  /* 收尾节点就绪时引擎发的是 task.nearing-end（不是 node.ready），同样是顶层 L1 的派工单。 */
  const env = envOf('task.nearing-end', { nodeName: '完成', requires: 'L1', prompt: '确认交付物齐备后收口' });
  const text = formatDispatchText(env, TASK);
  assert.ok(text.startsWith('[PiLine task.nearing-end]（完成）'));
  assert.equal(text.split('\n')[1], '任务即将收口：收尾环节已就绪，请完成并收口。');
  assert.equal(lineOf(text, 'requires='), 'requires=L1');
  assert.equal(lineOf(text, 'prompt='), 'prompt=确认交付物齐备后收口');
  assert.deepEqual(JSON.parse(machinePart(text)), env);
});

test('ask.answered: normal path surfaces batchLabel/receipt, ignore path says so and surfaces count', () => {
  const normal = formatDispatchText(envOf('ask.answered', {
    messageId: 'batch-9', batchLabel: 'T012-1', receipt: 'T012-1 1-A\n2-同意', via: 'panel',
    instruction: '用户已在 PiLine 插件页回答，请据此继续工作，不要转述。', answers: [{ seq: 1, title: '走哪条', answer: 'A' }],
  }), TASK);
  assert.ok(normal.includes('用户已回答你的提问。'));
  assert.equal(lineOf(normal, 'batchLabel='), 'batchLabel=T012-1');
  assert.ok(normal.includes('receipt:\nT012-1 1-A\n2-同意'), '多行回执全文保留');
  assert.ok(!normal.includes('忽略'));

  /* 忽略路径（ignoreAskBatchDomain）：有 batchId、没有 batchLabel；body 必须明说不要再追问。 */
  const ignored = formatDispatchText(envOf('ask.answered', {
    messageId: 'ask-1', ignored: true, batchId: 'batch-9', answer: '（人工忽略：已当面聊开）', note: '已当面聊开', count: 2,
    instruction: '用户在插件页忽略了这组提问（没有作答）。不要再追问这组问题；',
  }), TASK);
  assert.ok(ignored.includes('用户忽略了这组提问，不要再追问。'));
  assert.ok(!ignored.includes('用户已回答你的提问。'), '忽略不说成已回答');
  assert.equal(lineOf(ignored, 'count='), 'count=2');
  assert.equal(lineOf(ignored, 'batchLabel='), undefined, '忽略路径没有 batchLabel 就不打印该行');
});

test('consult.incoming surfaces the asker, the question and the messageId', () => {
  const text = formatDispatchText(envOf('consult.incoming', {
    messageId: 'consult-7', question: '这个字段能删吗？', fromNodeName: '实现', targetNodeName: '评审',
  }), TASK);
  assert.ok(text.includes('另一个 Agent 向你询问。'));
  assert.equal(lineOf(text, 'question='), 'question=这个字段能删吗？');
  assert.equal(lineOf(text, 'fromNodeName='), 'fromNodeName=实现');
  assert.equal(lineOf(text, 'targetNodeName='), 'targetNodeName=评审');
  assert.equal(lineOf(text, 'messageId='), 'messageId=consult-7');
});

test('consult.answered renders reply (never answer) and keeps the asked question', () => {
  const text = formatDispatchText(envOf('consult.answered', {
    messageId: 'consult-7', question: '这个字段能删吗？', reply: '可以删，见 #12 的迁移。', targetNodeName: '实现',
  }), TASK);
  assert.ok(text.includes('你的询问已得到回复。'));
  assert.equal(lineOf(text, 'reply='), 'reply=可以删，见 #12 的迁移。');
  assert.ok(!text.includes('answer='), '回复字段叫 reply，不是 answer');
});

test('task.terminated/create/complete carry the task identity; title falls back to the payload', () => {
  const terminated = formatDispatchText(envOf('task.terminated', { taskTitle: '派工单正文', terminatedBy: 'user' }), TASK);
  assert.ok(terminated.includes('任务已终止，本会话不再推进任何环节。'));
  assert.equal(lineOf(terminated, '任务 '), '任务 T012 派工单正文');
  assert.equal(lineOf(terminated, 'terminatedBy='), 'terminatedBy=user');

  /* 没有 tasks 行（或行里没有 title）时用 payload.taskTitle，绝不打 undefined。 */
  const noTaskRow = formatDispatchText(envOf('task.terminated', { taskTitle: '只有标题', terminatedBy: 'engine' }));
  assert.equal(lineOf(noTaskRow, '任务 '), '任务 只有标题');
  assert.ok(!humanPart(noTaskRow).includes('undefined'));

  for (const type of ['task.create', 'task.complete']) {
    const text = formatDispatchText(envOf(type, { taskTitle: '派工单正文' }), TASK);
    assert.ok(text.includes(PLAIN[type]), `${type}: 一句人话`);
    assert.equal(lineOf(text, '任务 '), '任务 T012 派工单正文');
    assert.equal(lineOf(text, 'taskTitle='), undefined, '标题不重复成字段行');
  }
});

test('task.reconciled and unknown types flatten whatever payload carries', () => {
  const env = envOf('task.reconciled', { nodeName: '收尾', messageId: 'rec-1', count: 2, nested: { a: 1 }, flags: ['x', 'y'] });
  const text = formatDispatchText(env, TASK);
  assert.ok(text.includes('重启恢复：'));
  assert.equal(lineOf(text, 'messageId='), 'messageId=rec-1');
  assert.equal(lineOf(text, 'count='), 'count=2');
  assert.equal(lineOf(text, 'nested='), 'nested={"a":1}');
  assert.equal(lineOf(text, 'flags='), 'flags=x、y');

  const unknown = formatDispatchText(envOf('node.progress', { note: 'ok' }), TASK);
  assert.ok(unknown.startsWith('[PiLine node.progress]'), '未知类型也有标题行');
  assert.ok(unknown.includes('请按任务与环节继续推进'));
  assert.equal(lineOf(unknown, 'note='), 'note=ok');
  assert.deepEqual(JSON.parse(machinePart(unknown)), envOf('node.progress', { note: 'ok' }));
});

test('null or missing payload still yields a valid message with header and machine block', () => {
  for (const payload of [null, undefined]) {
    const env = envOf('node.ready', payload);
    if (payload === undefined) delete env.payload;
    const text = formatDispatchText(env, TASK);
    assert.equal(text.split('\n')[0], '[PiLine node.ready]');
    assert.equal(text.split('\n')[1], '环节就绪，请领取并完成。');
    assert.equal(lineOf(text, '环节 '), '环节 node-1', '没有 nodeName 时用 env.nodeId 指认环节');
    assert.equal(lineOf(text, 'requires='), undefined);
    assert.ok(!humanPart(text).includes('undefined') && !humanPart(text).includes('null'));
    assert.deepEqual(JSON.parse(machinePart(text)), JSON.parse(JSON.stringify(env)), '机器块仍是完整信封');
  }
  /* 连 nodeId 也没有：环节行整行不输出。 */
  const bare = formatDispatchText(envOf('task.create', {}, { nodeId: null }), TASK);
  assert.equal(lineOf(bare, '环节 '), undefined);
  assert.ok(bare.includes('任务 T012 派工单正文'));
});

test('the machine block round-trips a deep envelope byte-for-honest (JSON.parse deep-equal)', () => {
  const env = envOf('node.ready', {
    nodeName: '实现', requires: 'self', prompt: '第一行\n第二行', skills: ['a', 'b'], model: 'zai/glm-5.4',
    rework: { reworkReason: '返工原因："引号" 与 \\ 反斜杠', reworkIteration: 4, reworkedAt: 1765000000000 },
    nested: { list: [1, 2, { deep: true }], nil: null },
  }, { nodeId: 'node-9' });
  const text = formatDispatchText(env, TASK);
  const parsed = JSON.parse(machinePart(text));
  assert.deepEqual(parsed, env);
  assert.equal(parsed.dispatchId, env.dispatchId, 'Agent 用 dispatchId 调工具');
  assert.equal(parsed.nodeId, 'node-9');
  assert.equal(parsed.payload.rework.reworkIteration, 4);
});

test('ask.answered 把逐题答案放在人读得懂的区域，不只是藏在机器块里（Lead 补：这是 Agent 最需要据此行动的消息）', async () => {
  const { formatDispatchText, MACHINE_BLOCK_MARK } = await import('../../lib/host/domain/dispatch-message.js');
  const env = { protocol: 'piline/1', dispatchId: 'd1', type: 'ask.answered', taskId: 't1', nodeId: 'n1', revision: 3, actor: 'engine', target: { sessionId: 's', role: 'L1' }, createdAt: 1 };
  const answers = [{ seq: 1, title: '界面配色用深色还是浅色？', selected: ['深色'], text: '' }, { seq: 2, title: '卡片宽度合适吗？', selected: ['合适'], text: '稍微再宽一点' }];
  // the REAL answers[] shape from interaction.ts notifyAsker: { seq, title, answer }，answer = askAnswerText(selected, text)
  const real = { messageId: 'b1', batchLabel: 'T011-1', receipt: '已记录 T011-1：1-A、2-A', via: 'panel', answers: answers.map(({ seq, title, selected, text }) => ({ seq, title, answer: [selected.join('；'), text ? `补充：${text}` : ''].filter(Boolean).join('｜') })) };
  const legacy = { ...real, answers };
  for (const [label, payload] of [['answer 键（生产方实际写法）', real], ['selected/text 键（旧形态兼容）', legacy]]) {
    const text = formatDispatchText({ ...env, payload }, { display_id: 'T011', title: '预览' });
    const human = text.split(MACHINE_BLOCK_MARK)[0];
    assert.ok(human.includes('第 1 题「界面配色用深色还是浅色？」：深色'), `${label}: question 1 with its title and selected option is in the readable block`);
    assert.ok(human.includes(label.startsWith('answer') ? '第 2 题「卡片宽度合适吗？」：合适｜补充：稍微再宽一点' : '第 2 题「卡片宽度合适吗？」：合适；稍微再宽一点'), `${label}: question 2 joins the option and the free-text supplement`);
    assert.ok(!human.includes('（未作答）'), `${label}: answered questions are never shown as unanswered`);
    assert.deepEqual(JSON.parse(text.split(MACHINE_BLOCK_MARK)[1]).payload.answers, payload.answers);
  }
  // a malformed answers entry is skipped, not printed as garbage
  const bad = formatDispatchText({ ...env, payload: { ...real, answers: [null, { seq: 3 }, 'x'] } }, null);
  assert.ok(!/null|undefined|\[object/.test(bad.split(MACHINE_BLOCK_MARK)[0]), 'no null/undefined/[object Object] leaks into the readable block');
});
