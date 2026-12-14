/* v0.4.0 M0 状态词表守卫：
   - 词表里每个 i18n 键在字典 zh/en 都有非空值；
   - Task 状态集合 = schema.sql tasks.status CHECK；Node 库状态集合 = nodes.status CHECK；
   - 允许流转表每个 from/to 都是合法状态，且与方案正本 §3.2 / §4.3 一一对应。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
  assert.deepEqual(Object.keys(status.TREE_STATE_LABEL).sort(), [...status.TREE_STATES].sort());
  assert.deepEqual(Object.keys(status.ATTENTION_LABEL).sort(), [...status.ATTENTION_FLAGS].sort());
  assert.equal(status.ATTENTION_FLAGS.length, 5, 'five orthogonal attention flags');
});

test('wordbook: every i18n key exists in zh and en with a non-empty value', () => {
  const keys = new Set();
  for (const map of [status.TASK_STATUS_LABEL, status.NODE_STATUS_LABEL, status.SESSION_STATUS_LABEL, status.TREE_STATE_LABEL, status.ATTENTION_LABEL, status.LEGACY_STATUS_LABEL]) {
    for (const k of Object.values(map)) keys.add(k);
  }
  for (const [key, label] of [...status.TASK_FILTERS, ...status.TASK_STATUS_FILTERS]) keys.add(label);
  for (const [key] of status.TASK_STATUS_FILTERS) {
    assert.ok(key === 'all' || status.TASK_STATUSES.includes(key), `filter key ${key} is a task status or all`);
  }
  assert.ok(keys.size >= 20, 'wordbook should carry its own label keys');
  for (const key of keys) {
    assert.equal(typeof dict.zh[key], 'string', `missing zh i18n key: ${key}`);
    assert.equal(typeof dict.en[key], 'string', `missing en i18n key: ${key}`);
    assert.ok(dict.zh[key].trim().length > 0, `empty zh value: ${key}`);
    assert.ok(dict.en[key].trim().length > 0, `empty en value: ${key}`);
  }
});

test('wordbook: Task status set equals tasks.status CHECK in schema.sql', () => {
  /* 过渡期说明：旧暂停写成 status='blocked' + status_reason='paused'，M1 结束前 host 仍这么写；
     所以 M0 只把 'paused' 加进 schema CHECK，'blocked' 留给迁移 027（M2）移除后再收紧为严格相等。 */
  const schemaStates = statusCheckValues('tasks');
  assert.ok(schemaStates.includes('blocked'), 'legacy blocked stays valid until migration 027');
  assert.deepEqual(schemaStates.filter(s => s !== 'blocked'), [...status.TASK_STATUSES].sort());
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
