// v0.4.0 Pi Agent 消息机制：「任务受阻」卡片。
// 执行者受阻后引擎不再叫醒 L1，改为在插件页「待决策」篮子里给人一张卡：写清哪个任务、哪个环节、为什么。
// 本文件守三件事：① 受阻环节出一张独立的卡（不与人工裁决卡混淆）且排最前；② 原因按 nodeId 精确匹配，不串台；
//                 ③ 文案走 i18n 字典、样式只用令牌。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readClientSource } from '../fixtures/client-source.mjs';

const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));
const source = readClientSource();
const inboxSrc = readFileSync(new URL('../../src/client/features/gate/DecisionInbox.tsx', import.meta.url), 'utf8');

/* 从真实源码里把纯函数抠出来跑（client bundle 不导出内部函数，所以不能 import；这里执行的是同一份代码而非副本）。 */
function loadDecisionCards() {
  const start = inboxSrc.indexOf('export type DecisionCard');
  /* 只抠纯函数区：到 KIND 表（含 TSX 组件之前的分界）为止，避免把组件一起抠进来。 */
  const end = inboxSrc.indexOf('/** 每类卡片');
  assert.ok(start >= 0 && end > start, 'decisionCards region found in source');
  const region = inboxSrc.slice(start, end)
    .replace(/^export type DecisionCard = .*$/m, '')
    .replace(/export (const|function)/g, '$1')
    .replace(/\(c: DecisionCard\)/g, '(c)').replace(/: DecisionCard\[\]/g, '')
    .replace(/\((\w+): any\)/g, '($1)')
    .replace(/new Map<string, any>\(\)/g, 'new Map()')   /* 组件里的泛型写法 */
    .replace(/: Record<[^>]*>/g, '')                      /* 受阻码映射表的类型标注 */
    .replace(/: string/g, '');
  /* region 自带 ts 助手；taskHumanBlocked 定义在 lib/format.tsx，这里同样从它的真实源码里取（同一份实现，不是副本）。 */
  const fmtSrc = readFileSync(new URL('../../src/client/lib/format.tsx', import.meta.url), 'utf8');
  const m = fmtSrc.match(/export const taskHumanBlocked = ([^\n]+);/);
  assert.ok(m, 'taskHumanBlocked found in format.tsx');
  const taskHumanBlocked = new Function('return (' + m[1].replace(/: any/g, '') + ');')();
  /* region 里现在会调 tr() 做原因兜底，给它真实的字典查值。 */
  /* 与真实 tr() 一致：取字典值并替换 {var} 占位符，否则带占位符的文案（如 waitingOn）测不出真行为。 */
  const tr = (k, vars = {}) => String(dict.zh[k] ?? dict.en[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => (n in vars ? String(vars[n]) : `{${n}}`));
  return new Function('taskHumanBlocked', 'tr', region + '\nreturn decisionCards;')(taskHumanBlocked, tr);
}
const decisionCards = loadDecisionCards();

const task = (over = {}) => ({
  id: 't1', displayId: 'T011', title: '消息机制验证', ownerName: 'Neo', updatedAt: 1700000000000,
  nodes: [
    { id: 'n-start', name: '开始', status: 'done', updatedAt: 1700000000000 },
    { id: 'n-work', name: '实现', status: 'blocked', blockedReason: 'external', assigneeName: 'Larry', updatedAt: 1700000100000 },
  ],
  notices: [
    { id: 'x1', nodeId: 'n-work', summary: '环节「实现」受阻（external）：等待外部接口', createdAt: 1700000100000 },
    { id: 'x0', nodeId: 'n-start', summary: '开始节点已领取', createdAt: 1700000005000 },
  ],
  ...over,
});

test('① 受阻环节出一张独立卡片：排在最前、带原因、不被当成人工裁决或轻询问', () => {
  /* 受阻环节故意比另一张卡更旧：这样「按时间排序」不能冒充「受阻优先」。 */
  const t = task(); t.nodes[1].updatedAt = 1699990000000;
  const cards = decisionCards({ tasks: [t], asks: [{ id: 'q1', batchId: 'B1', taskId: 't1', status: 'pending', createdAt: 1700000900000, taskDisplayId: 'T011', taskTitle: 'x', question: 'q' }] });
  assert.equal(cards.length, 2, 'a blocked card and an ask card coexist');
  assert.equal(cards[1].batchId, 'B1', 'the ask card is the newer one');
  assert.ok(tsOf(cards[0]) < tsOf(cards[1]), 'precondition: the blocked card is the OLDER one');
  {
  const blocked = cards.filter((c) => c.kind === 'blocked');
  assert.equal(blocked.length, 1, 'exactly one blocked card');
  const c = blocked[0];
  assert.equal(c.taskId, 't1'); assert.equal(c.nodeId, 'n-work');
  assert.equal(c.nodeName, '实现'); assert.equal(c.fromName, 'Larry');
  assert.equal(c.reason, '等待外部接口', 'reason = the notice text minus the「环节…受阻」prefix');
  assert.ok(!c.batchId, 'a blocked card is not an ask batch');
  assert.equal(cards[0].key, 'b:n-work', 'blocked sorts first despite being older (the flow has stopped)');
  }
});
const tsOf = (c) => Number(c.at) || 0;

test('② 受阻排在人工裁决之前；两者并存时各出一张、互不吞并', () => {
  const t = task({ nodes: [
    { id: 'n-gate', name: 'S1 需求共创', status: 'blocked', blockedReason: 'human', updatedAt: 1700000050000 },
    ...task().nodes.filter((n) => n.id === 'n-work'),
  ] });
  const cards = decisionCards({ tasks: [t] });
  assert.deepEqual(cards.map((c) => c.key), ['b:n-work', 'g:n-gate'], 'blocked first, then the human gate; both present');
  assert.equal(cards[1].kind, 'heavy', 'the human-gate card is its own kind');
  assert.equal(cards[1].reason, undefined, 'and carries no blocked reason');
});

test('③ 原因按 nodeId 精确匹配：多个受阻环节时不会都显示同一条原因', () => {
  const t = task({ nodes: [
    { id: 'n-a', name: '实现', status: 'blocked', blockedReason: 'external', updatedAt: 1700000100000 },
    { id: 'n-b', name: '复核', status: 'blocked', blockedReason: 'external', assigneeName: 'Grace', updatedAt: 1700000200000 },
  ], notices: [
    { id: 'x1', nodeId: 'n-a', summary: '环节「实现」受阻：等外部接口' },
    { id: 'x2', nodeId: 'n-b', summary: '环节「复核」受阻：执行者两次停下后环节仍未完成' },
  ] });
  const byNode = Object.fromEntries(decisionCards({ tasks: [t] }).map((c) => [c.nodeId, c]));
  assert.equal(byNode['n-a'].reason, '等外部接口');
  assert.equal(byNode['n-b'].reason, '执行者两次停下后环节仍未完成');
});

test('④ 没有受阻环节时不出卡；已终止任务里的历史受阻也不出（终止≠待处理）', () => {
  assert.equal(decisionCards({ tasks: [{ ...task(), nodes: [{ id: 'n', name: 'x', status: 'done', updatedAt: 1 }] }] }).length, 0);
  // a done task is not in the inbox's business: cards derive from status only, so an open task with a resolved node yields nothing
  const resolved = task(); resolved.nodes[1].status = 'done';
  assert.equal(decisionCards({ tasks: [resolved] }).length, 0);
});

test('⑤ 文案与样式守卫：四个新键 zh/en 成对；卡片类名真的会输出 blocked（否则样式是死规则）；样式只用令牌', () => {
  for (const k of ['inbox.kindBlocked', 'inbox.blockedBy', 'inbox.needsHuman', 'inbox.openTask']) {
    assert.ok(dict.zh[k] && dict.en[k], `${k} present in both languages`);
  }
  assert.deepEqual(Object.keys(dict.zh).filter((k) => !(k in dict.en)), [], 'zh/en key sets identical');
  // 单一变体契约：className 只由 kind 决定，不再逐类拼字符串
  assert.match(inboxSrc, /className=\{'pl-inbox-card kind-' \+ card\.kind\}/, "the card's className is derived from kind alone");
  assert.doesNotMatch(inboxSrc, /c\.heavy \?|c\.blocked \?|card\.heavy \?|card\.blocked \?/, 'no per-variant className ternaries (one component, one style source)');
  // 三类差异只允许出现在 KIND 表里
  const kindTable = inboxSrc.match(/const KIND: Record<DecisionKind,[\s\S]*?\n\};/);
  assert.ok(kindTable, 'a single KIND table drives the per-type differences');
  for (const k of ['light', 'heavy', 'blocked']) assert.ok(new RegExp('^  ' + k + ':', 'm').test(kindTable[0]), 'KIND has a ' + k + ' row');
  assert.match(kindTable[0], /badge:|source:|foot:|action:/, 'KIND holds only copy + click behaviour');
  assert.equal((inboxSrc.match(/tr\('inbox\./g) || []).length > 0, true);
  const css = readFileSync(new URL('../../src/client/styles/tasks.css', import.meta.url), 'utf8');
  assert.match(css, /\.pl-inbox-card\.kind-blocked\{/, 'the blocked variant is a single rule that sets the accent');
  assert.match(css, /\.pl-inbox-card\.kind-heavy\{/, 'the heavy variant likewise');
  assert.match(css, /--pl-inbox-accent:var\(--dsw-alias-state-error-primary\)/, 'blocked → error token');
  assert.match(css, /--pl-inbox-accent:var\(--dsw-alias-state-warn-primary\)/, 'heavy → warn token');
  const blockedRules = css.split('\n').filter((l) => /kind-blocked|kind-heavy|pl-inbox-row|pl-inbox-card\{|pl-inbox-card-kind/.test(l)).join('\n');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(blockedRules), 'no hard-coded hex colours in the card rules');
  assert.ok(!/font-size:\s*\d/.test(blockedRules), 'no hard-coded font sizes');
  assert.match(blockedRules, /--dsw-alias-state-error-primary/, 'blocked uses the error state token (stronger than the warn used for decisions)');
  // 结构性防重叠：每一行都是不可伸长的 flex 行，卡片是可收缩的列
  assert.match(css, /\.pl-inbox-row\{[^}]*flex:0 0 auto/, 'rows never grow, so none can squeeze another');
  assert.match(css, /\.pl-inbox-card\{[^}]*min-height:0/, 'the card column may shrink instead of overlapping');
  assert.match(inboxSrc, /className="pl-inbox-row reason"/, 'the reason is a proper row (it used to be a block span wedged between flex rows)');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(blockedRules), 'no hard-coded hex colours in blocked rules');
  assert.ok(!/\b\d{2,3}px\b(?![ ,;)]*(?:max-)?width)/.test(blockedRules.split('font-size')[0]) || !/font-size:\s*\d/.test(blockedRules), 'no hard-coded font sizes');
  assert.match(blockedRules, /--dsw-alias-state-error-primary/, 'blocked uses the error state token (stronger than the warn used for decisions)');
});

test('⑥ 原因永远不为空：有通知用通知，没有通知（早于「受阻写通知」逻辑被阻塞的节点）用受阻码兜底成人话', () => {
  /* 真实现场：T004 的 S1 在消息机制上线前就被阻塞，只有一条普通 notify、没有受阻通知。卡片必须照样出、且原因不空。 */
  const legacy = task({ notices: [{ id: 'n0', nodeId: 'd9d799d5', summary: '[warn] T004 需求共创待拍板（D2/D3）', createdAt: 1700000000000 }] });
  const [c] = decisionCards({ tasks: [legacy] });
  assert.equal(c?.kind, 'blocked', 'the card is still produced for a legacy blocked node');
  assert.ok(c.reason && c.reason.trim().length > 0, `reason must not be blank (got ${JSON.stringify(c.reason)})`);
  assert.ok(!/external/.test(c.reason), 'the internal reason code is never shown to the user');
  assert.equal(c.reason, dict.zh['inbox.blockedExternal'], 'falls back to a human sentence derived from blockedReason=external');
  // unknown code → generic sentence, still non-empty
  const unknown = task(); unknown.nodes[1].blockedReason = 'some-future-code'; unknown.notices = [];
  assert.equal(decisionCards({ tasks: [unknown] })[0].reason, dict.zh['inbox.blockedGeneric']);
  // when a notice exists it wins over the fallback
  assert.equal(decisionCards({ tasks: [task()] })[0].reason, '等待外部接口');
  for (const k of ['inbox.blockedGeneric', 'inbox.blockedExternal', 'inbox.blockedHuman']) assert.ok(dict.zh[k] && dict.en[k], `${k} in both languages`);
});

test('⑦ 任务已关（终止/完成/归档）不再出任何卡：它的问题无人可答、环节无需解除；开着的任务不受影响', () => {
  /* 真实现场：T010 被 piline_stop 终止后，两条提问仍是 pending，卡片一直悬着。 */
  const asksOf = (taskId) => [{ id: 'q1', batchId: 'B1', taskId, status: 'pending', createdAt: 1700000000000, taskDisplayId: 'T010', taskTitle: '消息机制实测', title: '你现在停下后，是否还会去派生 L2？', question: '你现在停下后，是否还会去派生 L2？' }];
  const mk = (status, extra = {}) => ({ id: 't10', displayId: 'T010', title: '消息机制实测', ownerName: 'Neo', updatedAt: 1700000000000, status, nodes: [], ...extra });
  assert.equal(decisionCards({ tasks: [mk('terminated')], asks: asksOf('t10') }).length, 0, 'a terminated task yields no ask card');
  assert.equal(decisionCards({ tasks: [mk('completed')], asks: asksOf('t10') }).length, 0, 'nor a completed one');
  assert.equal(decisionCards({ tasks: [mk('running', { archivedAt: 1700000001000 })], asks: asksOf('t10') }).length, 0, 'nor an archived one');
  assert.equal(decisionCards({ tasks: [mk('running')], asks: asksOf('t10') }).length, 1, 'an open task still shows its ask (D7: timeout/expired stays answerable)');
  // a blocked node on a closed task is likewise not actionable
  const closedBlocked = mk('terminated', { nodes: [{ id: 'n1', name: '实现', status: 'blocked', blockedReason: 'external', updatedAt: 1 }] });
  assert.equal(decisionCards({ tasks: [closedBlocked] }).length, 0, 'a blocked node on a terminated task yields no card');
});

test('⑧ 三类卡片都有中间一行（高度一致，不再悬空）；询问取第一题、等待取环节、受阻取原因', () => {
  const state = { tasks: [
    { id: 't1', displayId: 'T1', title: '甲', ownerName: 'Neo', status: 'running', updatedAt: 1, nodes: [{ id: 'n1', name: 'S1 需求共创', status: 'blocked', blockedReason: 'human', updatedAt: 1 }] },
    { id: 't2', displayId: 'T2', title: '乙', ownerName: 'Neo', status: 'running', updatedAt: 1, nodes: [{ id: 'n2', name: '实现', status: 'blocked', blockedReason: 'external', assigneeName: 'Larry', updatedAt: 1 }] },
  ], asks: [{ id: 'q1', batchId: 'B1', taskId: 't1', status: 'pending', createdAt: 2, taskDisplayId: 'T1', taskTitle: '甲', title: '要不要支持暗色模式？' }] };
  const by = Object.fromEntries(decisionCards(state).map((c) => [c.kind + ':' + c.key, c]));
  const ask = Object.values(by).find((c) => c.kind === 'light'), wait = Object.values(by).find((c) => c.kind === 'heavy'), blocked = Object.values(by).find((c) => c.kind === 'blocked');
  assert.equal(ask.brief, '要不要支持暗色模式？', 'ask → the first question');
  assert.ok(wait.brief && /S1 需求共创/.test(wait.brief), 'waiting → names the node it waits on');
  assert.ok(blocked.reason && blocked.reason.length > 0, 'blocked → its reason');
  for (const c of [ask, wait, blocked]) assert.ok((c.kind === 'blocked' ? c.reason : c.brief), `${c.kind} has a middle line`);
  // and the component always renders the row (an empty placeholder keeps the height when there is no text)
  assert.match(inboxSrc, /pl-inbox-row reason empty/, 'the middle row is always rendered');
  assert.match(inboxSrc, /card\.kind === 'blocked' \? card\.reason : card\.brief/, 'the row shows reason for blocked, brief otherwise');
});

test('⑨ 三类命名：受阻 / 询问 / 等待（英文 Blocked / Ask / Waiting），旧名不再出现', () => {
  assert.equal(dict.zh['inbox.kindBlocked'], '受阻'); assert.equal(dict.en['inbox.kindBlocked'], 'Blocked');
  assert.equal(dict.zh['inbox.kindLight'], '询问');   assert.equal(dict.en['inbox.kindLight'], 'Ask');
  assert.equal(dict.zh['inbox.kindHeavy'], '等待');   assert.equal(dict.en['inbox.kindHeavy'], 'Waiting');
  assert.doesNotMatch(dict.zh['inbox.kindLight'] + dict.zh['inbox.kindHeavy'], /轻询问|重决策/, 'old kind names are gone');
  assert.equal(dict.zh['inbox.openGate'], '去确认', 'waiting is confirmed, not "decided"');
  // 代码也必须指向这些键：只改字典不改引用，界面会显示原始 key
  const kindTable2 = inboxSrc.match(/const KIND: Record<DecisionKind,[\s\S]*?\n\};/); assert.ok(kindTable2, 'KIND table');
  assert.match(kindTable2[0], /light:\s*\{ badge: 'inbox\.kindLight'/, 'light → kindLight');
  assert.match(kindTable2[0], /heavy:\s*\{ badge: 'inbox\.kindHeavy'/, 'heavy → kindHeavy');
  assert.match(kindTable2[0], /blocked:\s*\{ badge: 'inbox\.kindBlocked'/, 'blocked → kindBlocked');
  assert.match(kindTable2[0], /action: 'inbox\.openGate'/, 'waiting → openGate');
});

/* ── 受阻卡「解除」弹框与询问卡「忽略」（D1-A / D2-A）────────────────────────── */
const panelSrc = readFileSync(new URL('../../src/client/features/gate/DecisionPanel.tsx', import.meta.url), 'utf8');
const panelBundle = readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8');

test('⑩ 受阻卡点开进「解除」弹框，不再只是跳任务；弹框有四类动作并派发到 node.resolveBlocked', () => {
  // the card opens the blocked dialog through the same bus as the other two kinds (one dialog, three modes)
  assert.match(inboxSrc, /decisionBus\.open\(card\.kind === 'blocked'\s*\?\s*\{ kind: 'blocked', taskId: card\.taskId, nodeId: card\.nodeId, reason: card\.reason \}/, 'the blocked card opens a blocked dialog carrying its reason');
  assert.doesNotMatch(inboxSrc, /openTask\(\(state\?\.tasks/, 'it no longer just jumps to the task');
  // the dialog knows the mode and dispatches the right action
  assert.match(panelSrc, /isBlocked = target\.kind === 'blocked'/, 'panel recognises the blocked mode');
  assert.match(panelSrc, /type = 'node\.resolveBlocked'; payload = \{ taskId: target\.taskId, nodeId: target\.nodeId, action: choice/, 'dispatches to node.resolveBlocked with the chosen action');
  for (const a of ['resume', 'reassign', 'skip', 'terminate']) assert.ok(panelSrc.includes(`id: '${a}'`), `offers the ${a} action`);
  // skip / terminate are destructive: the confirm button must wear the warn style
  assert.match(panelSrc, /isBlocked && \(choice === 'skip' \|\| choice === 'terminate'\)\) \? ' warn' : ''/, 'skip and terminate are styled as destructive');
  // reassign requires a pick and the picker is sourced from real instances, not workflow session definitions
  assert.match(panelSrc, /if \(choice === 'reassign' && !dest\) \{ setError\(tr\('dp\.pickAgent'\)\); return; \}/, 'reassign without a pick is refused');
  assert.match(panelSrc, /\(task\.instances \|\| \[\]\)\.filter\(\(i: any\) => i\.kind === 'L2'/, 'picker is built from task.instances (live instances)');
  // a node that is no longer blocked shows a gone notice instead of the actions
  assert.match(panelSrc, /node\.status !== 'blocked' \? <div className="pl-dp-bg"><span className="pl-dp-q">\{tr\('dp\.resolveGone'\)\}/, 'already-resolved node shows a gone notice');
  assert.ok(panelBundle.includes(dict.zh['dp.resolveSkip']) && panelBundle.includes(dict.en['dp.resolveSkip']), 'built bundle embeds the resolve copy');
});

test('⑪ 「忽略」不在卡片上，只在询问弹框底部；点了先二次确认，确认后才派发 ask.ignore', () => {
  // 1) the card is click-to-open only — no ignore control anywhere on it
  assert.doesNotMatch(inboxSrc, /pl-inbox-ignore/, 'no ignore control on the card');
  assert.doesNotMatch(inboxSrc, /ask\.ignore/, 'the card never dispatches ask.ignore');
  assert.doesNotMatch(inboxSrc, /postAction/, 'the card never posts actions — all acting happens in the dialog');
  assert.doesNotMatch(inboxSrc, /onError|sessionId/, 'the card no longer needs session/error plumbing');
  assert.match(inboxSrc, /const onClick = \(\) => decisionBus\.open\(card\.kind === 'blocked'/, 'the card just opens its dialog');
  // 2) the dialog owns it: a button in the ask footer, a confirmation view, then the action
  assert.match(panelSrc, /\{isBatch && !done && !confirmIgnore \? <button className="pl-button ghost danger" onClick=\{\(\) => setConfirmIgnore\(true\)\}/, 'the ask dialog footer offers Ignore');
  assert.match(panelSrc, /: confirmIgnore && isBatch \? \(<div className="pl-dp-body">/, 'clicking it opens a confirmation view');
  assert.match(panelSrc, /tr\('dp\.ignoreConfirmBody', \{ name: [^}]*n: batch\.length \}\)/, 'the confirmation explains what ignoring means, naming the asker and the count');
  assert.match(panelSrc, /<button className="pl-button warn" onClick=\{ignore\}/, 'only the confirm button performs the ignore');
  assert.match(panelSrc, /postAction\('workspace', 'ask\.ignore', \{ batchId: target\.batchId, note: comment\.trim\(\) \|\| tr\('inbox\.ignoredNote'\) \}, sessionId\)/, 'it dispatches ask.ignore for that batch');
  assert.match(panelSrc, /if \(!r\.ok\) \{ if \(!answeredElsewhere\(r\.code\)\) setError\(errText\(r\.error, r\.code\)\); return; \}/, 'a failed ignore is reported, not swallowed (ask/answered elsewhere is handled gracefully)');
  assert.match(panelSrc, /setIgnored\(true\); setDone\(/, 'a successful ignore is recorded as an ignore (distinct from an answer)');
  assert.match(panelSrc, /ignored \? tr\('dp\.ignoredDone'/, 'the success screen says it was ignored');
  assert.match(panelSrc, /onClick=\{\(\) => \{ setConfirmIgnore\(false\); setError\(null\); \}\}/, 'and can be backed out of');
  // 3) the copy is complete in both languages and says what ignore means
  for (const k of ['dp.ignoreConfirmTitle', 'dp.ignoreConfirmBody', 'dp.ignoreNoteLabel', 'dp.ignoreConfirm', 'dp.ignoreCancel', 'dp.ignoredDone']) assert.ok(dict.zh[k] && dict.en[k], k + ' in both languages');
  assert.match(dict.zh['dp.ignoreConfirmBody'], /不要再追问/, 'the confirmation states the Agent will be told not to ask again');
  assert.match(dict.zh['dp.ignoreConfirmBody'], /稍后再说/, 'and steers a merely-later user to the right action');
});

test('⑫ 答完显示回执，不显示「已处理或不存在」：提交成功后 asks 立刻变 answered、batch 为空，done 必须优先判', () => {
  // the bug: batch filters out answered asks, so right after a successful submit batch.length === 0 and the render fell into dp.gone
  assert.match(panelSrc, /\{done \? \(<div className="pl-dp-body">/, 'a done state is rendered FIRST, before the gone check');
  const doneIdx = panelSrc.indexOf('{done ? (<div className="pl-dp-body">'), goneIdx = panelSrc.indexOf("isBatch && !batch.length ? <div className=\"pl-dp-body\">{tr('dp.gone')}");
  assert.ok(doneIdx >= 0 && goneIdx > doneIdx, 'the done branch comes before the gone branch');
  assert.match(panelSrc, /tr\('dp\.batchDone', \{ name: target\.fromName \|\| cur\?\.batchFromName/, "the receipt names the asker from the dialog target, because the live batch row is gone after submitting");
  assert.match(inboxSrc, /open: \(c\) => \(\{ kind: 'askBatch', batchId: c\.batchId, taskId: c\.taskId, fromName: c\.fromName \}\)/, 'the ask card passes the asker name into the dialog');
});

test('⑬ 重决策弹框的「验收结论」不再空白：优先 note.verdict，其次执行者交付环节的证据，最后给出明确提示', () => {
  assert.match(panelSrc, /const delivered = \(task\?\.events \|\| \[\]\)\.find\(\(e: any\) => e\?\.nodeId === target\.nodeId && \['node\.collab-wait', 'node\.complete'\]\.includes\(e\.type\) && String\(e\?\.payload\?\.evidence \|\| ''\)\.trim\(\)\);/, 'falls back to the delivery evidence of this node');
  assert.match(panelSrc, /const verdict = String\(task\?\.note\?\.verdict \|\| delivered\?\.payload\?\.evidence \|\| node\?\.prompt \|\| ''\)\.trim\(\)/, 'verdict → evidence → node prompt');
  assert.match(panelSrc, /<div className="pl-dp-note">\{tr\('dp\.verdictEmpty'\)\}<\/div>/, 'an explicit hint when nothing was recorded');
  for (const k of ['dp.verdictEmpty']) assert.ok(dict.zh[k] && dict.en[k], k + ' in both languages');
  const repo = readFileSync(new URL('../../src/host/repo/task-repo.ts', import.meta.url), 'utf8');
  assert.match(repo, /node_id nodeId,type,note,payload_json payload,actor_kind actorKind/, 'state events carry nodeId + payload so the dialog can find the delivery evidence');
});
