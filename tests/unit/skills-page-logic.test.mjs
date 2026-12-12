/* 技能统计页（SS/WS）纯逻辑守卫（src/shared/owned-skills.ts → lib/shared/owned-skills.js）。
   四来源模型：A 系统全局 / B 工作区 / C 节点技能 / D Agent 技能。
   覆盖：多标签归一（B+C+D）、来源筛选与搜索的「且」、按名字与按引用数排序、
   引用清单剔除主人（skillRefsExceptOwners，预览「引用」小节的取数口径）、来源计数。
   原按「全局／工作区」分组的两条用例改为测同一数据上的主人剔除（断言对象按
   Geeson 拍板的 D1 A 口径重定，用例不删）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSkillSources, skillMatchesSource, filterSkillEntriesBySource, searchSkillEntries,
  sortSkillEntries, skillRefsExceptOwners, skillRefIdentity, countSkillSources,
} from '../../lib/shared/owned-skills.js';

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

test('skills page: 引用清单剔除主人——主人同时出现在 refs 里时被剔除，其余保持原顺序', () => {
  const refs = [
    { scope: 'workspace', kind: 'node', graphName: '迭代', nodeKey: 's3', nodeName: 'S3 里程碑施工' },
    { scope: 'global', kind: 'agent', name: 'Neo' },
    { scope: 'workspace', kind: 'agent', name: 'Larry' },
    { scope: 'global', kind: 'node', graphName: '发布', nodeKey: 'r1', nodeName: 'R1' },
  ];
  const owners = [
    { scope: 'workspace', kind: 'node', graphName: '迭代', nodeKey: 's3' },
    { scope: 'global', kind: 'agent', name: 'Neo' },
  ];
  const rest = skillRefsExceptOwners(refs, owners);
  assert.deepEqual(rest.map(r => r.name || r.nodeName), ['Larry', 'R1'], '主人条目剔除，非主人条目原样保留');
  assert.deepEqual(skillRefsExceptOwners(refs, []), refs, '没有主人时引用清单原样保留');
  assert.deepEqual(skillRefsExceptOwners([], owners), [], 'refs 为空时清单为空');
});

test('skills page: 主人不在 refs 里时引用清单为空；多主人各剔除（同名不同身份不算主人）', () => {
  const ownerNode = { scope: 'workspace', kind: 'node', graphName: '迭代', nodeKey: 's3' };
  const ownerAgent = { scope: 'workspace', kind: 'agent', name: 'Larry' };
  assert.deepEqual(skillRefsExceptOwners([ownerNode], [ownerNode]), [], 'refs 里只有主人时清单为空');
  assert.deepEqual(skillRefsExceptOwners([ownerNode, ownerAgent], [ownerNode, ownerAgent]), [], '多主人逐条剔除');
  assert.deepEqual(skillRefsExceptOwners([{ scope: 'global', kind: 'node', graphName: '迭代', nodeKey: 's3' }], [ownerNode]),
    [{ scope: 'global', kind: 'node', graphName: '迭代', nodeKey: 's3' }], 'scope 不同不算同一主人');
  assert.equal(skillRefIdentity(ownerNode), 'workspace:node:迭代/s3');
  assert.equal(skillRefIdentity(ownerAgent), 'workspace:agent:Larry');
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
