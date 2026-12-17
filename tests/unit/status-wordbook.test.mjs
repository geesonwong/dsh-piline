/* v0.4.0 M0 状态词表守卫：
   - 词表里每个 i18n 键在字典 zh/en 都有非空值；
   - Task 状态集合 = schema.sql tasks.status CHECK；Node 库状态集合 = nodes.status CHECK；
   - 允许流转表每个 from/to 都是合法状态，且与方案正本 §3.2 / §4.3 一一对应；
   - 界面状态词与枚举一一对应（任务 / 环节 / 会话 三张中英映射表），已核对的 6 处偏差不再出现。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as status from '../../lib/shared/status.js';

const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));
const schema = readFileSync(new URL('../../db/workspace/schema.sql', import.meta.url), 'utf8');

function tableBlock(name) {
  const m = new RegExp(`CREATE TABLE ${name} \\(([\\s\\S]*?)\\n\\) STRICT;`).exec(schema);
  assert.ok(m, `schema.sql has CREATE TABLE ${name}`);
  return m[1];
}
function statusCheckValues(table, column = 'status') {
  const block = tableBlock(table);
  const m = new RegExp(`${column}\\s+TEXT[^\\n]*CHECK\\s*\\(\\s*${column}\\s+IN\\s*\\(([^)]*)\\)\\s*\\)`).exec(block);
  assert.ok(m, `${table}.${column} has an IN (...) CHECK`);
  return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]).sort();
}

test('wordbook: label maps cover exactly the declared status sets', () => {
  assert.deepEqual(Object.keys(status.TASK_STATUS_LABEL).sort(), [...status.TASK_STATUSES].sort());
  assert.deepEqual(Object.keys(status.NODE_STATUS_LABEL).sort(), [...status.NODE_STATUSES].sort());
  assert.deepEqual(Object.keys(status.SESSION_STATUS_LABEL).sort(), [...status.SESSION_STATUSES].sort());
  /* 筛选条 = 「全部 / 运行中 / 已完成」：筛选键是会话枚举的真子集（planned / idle 不进筛选），行文字词表仍覆盖全部 5 个会话状态。 */
  assert.deepEqual([...status.TREE_FILTER_STATES], ['running', 'closed']);
  assert.ok([...status.TREE_FILTER_STATES].every(s => status.SESSION_STATUSES.includes(s)));
  assert.deepEqual(Object.keys(status.LEGACY_TASK_VIEW_STATUS).sort(), [...status.TASK_STATUSES].sort());
  assert.deepEqual(Object.keys(status.ATTENTION_LABEL).sort(), [...status.ATTENTION_FLAGS].sort());
  assert.equal(status.ATTENTION_FLAGS.length, 5, 'five orthogonal attention flags');
});

test('wordbook: every i18n key exists in zh and en with a non-empty value', () => {
  const keys = new Set();
  for (const map of [status.TASK_STATUS_LABEL, status.NODE_STATUS_LABEL, status.SESSION_STATUS_LABEL, status.ATTENTION_LABEL, status.LEGACY_STATUS_LABEL, status.TASK_OUTCOME_LABEL, status.PAUSE_PHASE_LABEL]) {
    for (const k of Object.values(map)) keys.add(k);
  }
  for (const k of ['tasks.filter.status', 'tasks.filter.statusN', 'tasks.filter.statusTitle', 'tasks.filter.keepOne', 'tasks.filter.selectAll', 'tasks.filter.incomplete', 'tasks.filter.focusOnly', 'tasks.filter.restoreAll', 'tasks.emptyFilter']) keys.add(k);
  assert.ok(keys.size >= 20, 'wordbook should carry its own label keys');
  for (const key of keys) {
    assert.equal(typeof dict.zh[key], 'string', `missing zh i18n key: ${key}`);
    assert.equal(typeof dict.en[key], 'string', `missing en i18n key: ${key}`);
    assert.ok(dict.zh[key].trim().length > 0, `empty zh value: ${key}`);
    assert.ok(dict.en[key].trim().length > 0, `empty en value: ${key}`);
  }
  /* 聚焦按钮删除后，旧文案键必须一并消失（空态统一走 tasks.emptyFilter）。 */
  for (const key of ['tasks.zen', 'tasks.zenMode.todo', 'tasks.zenMode.focus', 'tasks.zenHintTitle', 'tasks.filter.lockedHint', 'tasks.emptyFocus']) {
    assert.ok(!Object.hasOwn(dict.zh, key) && !Object.hasOwn(dict.en, key), `removed key must stay deleted: ${key}`);
  }
});

test('wordbook: Task status set equals tasks.status CHECK in schema.sql', () => {
  /* M2 起迁移 027 重建 tasks 表，CHECK 与词表严格一致（不再含 blocked）。 */
  assert.deepEqual(statusCheckValues('tasks'), [...status.TASK_STATUSES].sort());
});

test('wordbook: Node db status set equals nodes.status CHECK in schema.sql', () => {
  assert.deepEqual(statusCheckValues('nodes'), [...status.NODE_DB_STATUSES].sort());
  assert.equal(status.NODE_DISPLAY_STATUSES.length, 7, 'seven node display states');
  assert.deepEqual([...status.NODE_OVERLAY_STATUSES], ['paused']);
});

test('wordbook: transition tables only use legal states and match the design tables', () => {
  const taskStates = new Set(status.TASK_STATUSES);
  for (const [from, tos] of Object.entries(status.TASK_TRANSITIONS)) {
    assert.ok(taskStates.has(from), `task transition from ${from} is legal`);
    for (const to of tos) assert.ok(taskStates.has(to), `task transition ${from} -> ${to} is legal`);
  }
  const nodeStates = new Set([...status.NODE_DB_STATUSES, ...status.NODE_DISPLAY_STATUSES]);
  for (const [from, tos] of Object.entries(status.NODE_TRANSITIONS)) {
    assert.ok(nodeStates.has(from), `node transition from ${from} is legal`);
    for (const to of tos) assert.ok(nodeStates.has(to), `node transition ${from} -> ${to} is legal`);
  }
  const sorted = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [...v].sort()]));
  assert.deepEqual(sorted(status.TASK_TRANSITIONS), {
    not_started: ['running'],
    running: ['completed', 'paused', 'terminated'],
    paused: ['completed', 'running', 'terminated'],
    completed: ['running'],
    terminated: [],
  });
  assert.deepEqual(sorted(status.NODE_TRANSITIONS), {
    not_started: ['awaiting', 'ready', 'unexecuted'],
    ready: ['running', 'unexecuted'],
    running: ['awaiting', 'blocked', 'completed', 'ready', 'unexecuted'],
    awaiting: ['completed', 'not_started', 'unexecuted'],
    blocked: ['completed', 'ready', 'unexecuted'],
    completed: ['ready'],
    unexecuted: [],
  });
});

/* 界面状态词 ↔ 枚举一一对应：一个枚举值一个键、一个中文词、一个英文词（zh / en 各一张表）。 */
const WORDS = {
  task: {
    not_started: ['未开始', 'Not started'], running: ['进行中', 'Running'], paused: ['暂停中', 'Paused'],
    completed: ['已完成', 'Completed'], terminated: ['已终止', 'Terminated'],
  },
  node: {
    not_started: ['未开始', 'Not started'], ready: ['待领取', 'Ready to claim'], running: ['进行中', 'Running'],
    awaiting: ['待确认', 'Awaiting confirmation'], blocked: ['受阻', 'Blocked'], completed: ['已完成', 'Completed'],
    unexecuted: ['未执行', 'Not executed'], paused: ['已暂停', 'Paused'],
  },
  session: {
    planned: ['计划中', 'Planned'], running: ['运行中', 'Running'], idle: ['空闲', 'Idle'],
    closed: ['已完成', 'Completed'], failed: ['失败', 'Failed'],
  },
};
const LABEL_MAPS = { task: status.TASK_STATUS_LABEL, node: status.NODE_STATUS_LABEL, session: status.SESSION_STATUS_LABEL };

test('wordbook: every status word maps one enum value to one key, one zh word and one en word', () => {
  for (const [entity, words] of Object.entries(WORDS)) {
    const labels = LABEL_MAPS[entity];
    assert.deepEqual(Object.keys(words).sort(), Object.keys(labels).sort(), `${entity}: word table covers exactly the label map`);
    const zhSeen = new Map(), enSeen = new Map();
    for (const [value, [zh, en]] of Object.entries(words)) {
      const key = labels[value];
      assert.equal(dict.zh[key], zh, `${entity}.${value} zh word must be exactly one value`);
      assert.equal(dict.en[key], en, `${entity}.${value} en word must be exactly one value`);
      if (zhSeen.has(zh)) assert.equal(zhSeen.get(zh), key, `${entity}: zh word「${zh}」is reused by ${zhSeen.get(zh)} and ${key}`);
      if (enSeen.has(en)) assert.equal(enSeen.get(en), key, `${entity}: en word「${en}」is reused by ${enSeen.get(en)} and ${key}`);
      zhSeen.set(zh, key); enSeen.set(en, key);
    }
  }
});

test('wordbook: the six known status-word deviations no longer exist', () => {
  const allZh = Object.values(dict.zh).join('\n'), allEn = Object.values(dict.en).join('\n');
  // ① 「被阻塞」旧词删除，受阻只有一个键
  assert.ok(!Object.hasOwn(dict.zh, 'canvas.nodeStatus.blocked') && !Object.hasOwn(dict.en, 'canvas.nodeStatus.blocked'), 'canvas.nodeStatus.blocked key deleted');
  assert.ok(!allZh.includes('被阻塞'), '「被阻塞」must not appear anywhere in zh');
  assert.equal(dict.zh[status.NODE_STATUS_LABEL.blocked], '受阻');
  assert.equal(dict.en[status.NODE_STATUS_LABEL.blocked], 'Blocked');
  // ② 计划中
  assert.equal(dict.zh[status.SESSION_STATUS_LABEL.planned], '计划中');
  assert.equal(dict.en[status.SESSION_STATUS_LABEL.planned], 'Planned');
  // ③ Agent 树不再用 done 作筛选键；closed 显示已完成、failed 单列失败
  const tree = readFileSync(new URL('../../src/client/features/agents/AgentTree.tsx', import.meta.url), 'utf8');
  assert.ok(!/done: 0|TREE_STATES|'idle', 'done'/.test(tree), "AgentTree must not use 'done' as a state or filter key");
  assert.deepEqual(Object.values(status.SESSION_STATUS_LABEL).map(k => dict.zh[k]), ['计划中', '运行中', '空闲', '已完成', '失败'], 'row status words keep the aligned vocabulary');
  assert.deepEqual(Object.values(status.SESSION_STATUS_LABEL).map(k => dict.en[k]), ['Planned', 'Running', 'Idle', 'Completed', 'Failed']);
  assert.deepEqual([...status.TREE_FILTER_STATES], ['running', 'closed'], 'the tree status filter is All + Running + Completed (closed)');
  assert.equal(dict.zh[status.SESSION_STATUS_LABEL.closed], '已完成');
  assert.equal(dict.en[status.SESSION_STATUS_LABEL.closed], 'Completed');
  assert.equal(dict.zh[status.SESSION_STATUS_LABEL.failed], '失败');
  // ④ todo / done 只允许出现在 shared/status.ts 的 LEGACY 边界
  const client = readdirSync(new URL('../../src/client', import.meta.url), { recursive: true })
    .filter(p => /\.(ts|tsx)$/.test(String(p))).map(p => readFileSync(new URL(`../../src/client/${p}`, import.meta.url), 'utf8')).join('\n');
  /* 只管任务：环节的 Host 视图仍输出旧名（todo/done），显示一律走 displayStatus。 */
  const taskCompare = /\b(t|task)\.status\)?\s*(===|!==)\s*'(todo|done)'|'(todo|done)'\s*(===|!==)\s*(t|task)\.status/;
  const clientFiles = readdirSync(new URL('../../src/client', import.meta.url), { recursive: true }).filter(p => /\.(ts|tsx)$/.test(String(p)));
  const offenders = clientFiles.filter(p => taskCompare.test(readFileSync(new URL(`../../src/client/${p}`, import.meta.url), 'utf8')));
  assert.deepEqual(offenders, [], `client must not compare task status against todo/done: ${offenders.join(', ')}`);
  assert.ok(client.includes('taskStatusOf('), 'sanity: client uses the boundary helper');
  assert.ok(!/TASK_UI_STATUS/.test(client), 'TASK_UI_STATUS (enum -> legacy names) must not be used by the client');
  // ⑤ 英文用词统一
  for (const key of ['canvas.nodeStatus.done', 'agents.tree.st.completed']) assert.equal(dict.en[key], 'Completed', `${key} en`);
  // ⑥ Agent 树残留的枚举外状态键删除
  for (const key of ['agents.tree.st.blocked', 'agents.tree.st.terminated', 'agents.tree.st.unbound', 'tasks.filterPending', 'tasks.attention.label']) {
    assert.ok(!Object.hasOwn(dict.zh, key) && !Object.hasOwn(dict.en, key), `enum-external key must be deleted: ${key}`);
  }
  assert.deepEqual(Object.keys(dict.zh).filter(k => k.startsWith('agents.tree.st.')).sort(), [...status.SESSION_STATUSES].map(s => status.SESSION_STATUS_LABEL[s]).sort(), 'agents.tree.st.* holds exactly the five session enum words');
  assert.ok(!Object.values(dict.zh).includes('等待中'), 'no enum-external status words');
});

test('wordbook: legacy boundary maps Host view names to enum values and is the only place that knows todo/done', () => {
  assert.equal(status.taskStatusOf({ status: 'todo' }), 'not_started');
  assert.equal(status.taskStatusOf({ status: 'done' }), 'completed');
  assert.equal(status.taskStatusOf({ status: 'completed' }), 'completed');
  assert.equal(status.taskStatusOf({ status: 'weird' }), 'weird');
  assert.equal(status.taskStatusOf(null), '');
  const sharedDir = readdirSync(new URL('../../src/shared', import.meta.url)).filter(n => /\.ts$/.test(n));
  const legacyCompare = /status'\)?\s*(===|!==)\s*'(todo|done)'|'(todo|done)'\s*(===|!==)|TASK_UI_STATUS/;
  const offenders = sharedDir.filter(n => n !== 'status.ts' && legacyCompare.test(readFileSync(new URL(`../../src/shared/${n}`, import.meta.url), 'utf8')));
  assert.deepEqual(offenders, [], `legacy todo/done literals outside the boundary: ${offenders.join(', ')}`);
});
