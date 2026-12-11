/* 技能统计页（SS/WS）纯逻辑守卫（src/shared/owned-skills.ts → lib/shared/owned-skills.js）。
   四来源模型：A 系统全局 / B 工作区 / C 节点技能 / D Agent 技能。
   覆盖：多标签归一（B+C+D）、来源筛选与搜索的「且」、按名字与按引用数排序、
   引用者与归属者按全局／工作区分组、来源计数。上一版按类型筛选的用例改测同一行为的
   四来源等价物（断言对象按 Geeson 定稿口径重定，用例不删）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSkillSources, skillMatchesSource, filterSkillEntriesBySource, searchSkillEntries,
  sortSkillEntries, groupSkillRefs, groupSkillOwners, countSkillSources,
} from '../lib/shared/owned-skills.js';

const skill = (name, sources, over = {}) => ({ name, description: `desc of ${name}`, sources, refs: [], ...over });

test('skills page: 来源归一——去重、只留合法代号、按 A/B/C/D 排序（多标签叠加 B+C+D）', () => {
  assert.deepEqual(normalizeSkillSources(['B', 'C', 'D']), ['B', 'C', 'D'], '归属落到目录条目上的三标签');
  assert.deepEqual(normalizeSkillSources(['D', 'B', 'C', 'B']), ['B', 'C', 'D'], '重复与乱序都归一');
  assert.deepEqual(normalizeSkillSources(['A']), ['A']);
  assert.deepEqual(normalizeSkillSources([]), []);
  assert.deepEqual(normalizeSkillSources(['x', null, 42]), [], '非法代号一律剔除');
  assert.deepEqual(normalizeSkillSources('b'), ['B'], '单值也接受');
});

test('skills page: 来源筛选——单选，带该标签的条目都出现（多标签命中即列出）', () => {
  const entries = [
    skill('a-only', ['A']),
    skill('b-node', ['B', 'C']),
    skill('b-agent', ['B', 'D']),
    skill('all-three', ['B', 'C', 'D']),
    skill('c-only', ['C']),
  ];
  const pick = s => filterSkillEntriesBySource(entries, s).map(e => e.name);
  assert.deepEqual(pick('all'), ['a-only', 'b-node', 'b-agent', 'all-three', 'c-only']);
  assert.deepEqual(pick('A'), ['a-only']);
  assert.deepEqual(pick('B'), ['b-node', 'b-agent', 'all-three']);
  assert.deepEqual(pick('C'), ['b-node', 'all-three', 'c-only']);
  assert.deepEqual(pick('D'), ['b-agent', 'all-three']);
  assert.deepEqual(entries.filter(e => skillMatchesSource(e, 'all')).length, 5, "skillMatchesSource('all')＝全部");
  assert.equal(entries.filter(e => skillMatchesSource(e, 'B')).length, 3);
});

test('skills page: 来源筛选与搜索是「且」——先筛来源再按名字与简介搜索', () => {
  const entries = [
    skill('kit-git', ['A'], { description: 'Git 操作' }),
    skill('ws-git', ['B', 'C'], { description: '工作区 Git' }),
    skill('other', ['B'], { description: 'Browser QA toolkit' }),
  ];
  const and = (source, q) => searchSkillEntries(filterSkillEntriesBySource(entries, source), q).map(e => e.name);
  assert.deepEqual(and('B', 'git'), ['ws-git'], 'B 来源里搜 git 只剩工作区条目');
  assert.deepEqual(and('A', 'git'), ['kit-git']);
  assert.deepEqual(and('C', 'git'), ['ws-git']);
  assert.deepEqual(and('D', 'git'), []);
  assert.deepEqual(searchSkillEntries(entries, 'BROWSER').map(e => e.name), ['other'], '搜索大小写不敏感');
  assert.equal(searchSkillEntries(entries, '  ').length, 3, '空白查询＝全部');
  assert.deepEqual(searchSkillEntries(entries, '不存在'), []);
});

test('skills page: 排序——按名字／按引用数（多到少，同数按名字）', () => {
  const entries = [skill('b', ['A'], { refs: [1] }), skill('a', ['A'], { refs: [1, 2, 3] }), skill('c', ['A'])];
  assert.deepEqual(sortSkillEntries(entries, 'name').map(e => e.name), ['a', 'b', 'c']);
  assert.deepEqual(sortSkillEntries(entries, 'refs').map(e => e.name), ['a', 'b', 'c']);
  const ties = [skill('z', ['A'], { refs: [1] }), skill('a', ['A'], { refs: [1] })];
  assert.deepEqual(sortSkillEntries(ties, 'refs').map(e => e.name), ['a', 'z'], '引用数相同按名字');
});

test('skills page: 引用者按全局／工作区分组，保持原顺序', () => {
  const refs = [
    { scope: 'workspace', kind: 'node', graphName: '迭代', nodeName: 'S3' },
    { scope: 'global', kind: 'agent', name: 'Neo' },
    { scope: 'workspace', kind: 'agent', name: 'Larry' },
    { scope: 'global', kind: 'node', graphName: '发布', nodeName: 'R1' },
  ];
  const g = groupSkillRefs(refs);
  assert.deepEqual(g.global.map(r => r.name || r.graphName), ['Neo', '发布']);
  assert.deepEqual(g.workspace.map(r => r.name || r.graphName), ['迭代', 'Larry']);
  assert.deepEqual(groupSkillRefs([]), { global: [], workspace: [] });
});

test('skills page: 归属者按全局／工作区分组（一个技能多个主人都保留）', () => {
  const owners = [
    { scope: 'workspace', kind: 'node', graphName: '迭代', nodeName: 'S3' },
    { scope: 'global', kind: 'agent', name: 'Neo' },
    { scope: 'workspace', kind: 'agent', name: 'Larry' },
  ];
  const g = groupSkillOwners(owners);
  assert.deepEqual(g.global.map(r => r.name || r.graphName), ['Neo']);
  assert.deepEqual(g.workspace.map(r => r.name || r.graphName), ['迭代', 'Larry']);
  assert.deepEqual(groupSkillOwners([]), { global: [], workspace: [] });
});

test('skills page: 来源计数——WS 页含 B，SS 页不含；all＝总数', () => {
  const entries = [
    skill('a-only', ['A']),
    skill('b-node', ['B', 'C']),
    skill('all-three', ['B', 'C', 'D']),
  ];
  const ws = countSkillSources(entries, 'workspace');
  assert.deepEqual(Object.keys(ws), ['all', 'A', 'B', 'C', 'D']);
  assert.deepEqual(ws, { all: 3, A: 1, B: 2, C: 2, D: 1 });
  const ss = countSkillSources(entries, 'global');
  assert.deepEqual(Object.keys(ss), ['all', 'A', 'C', 'D']);
  assert.deepEqual(ss, { all: 3, A: 1, C: 2, D: 1 });
});
