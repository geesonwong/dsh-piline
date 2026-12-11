/* 技能统计页（SS/WS）纯逻辑守卫（src/shared/owned-skills.ts → lib/shared/owned-skills.js）。
   覆盖：类型判定（Agent／工作流可同时成立）、无主与缺失判定、底座技能按「被本工作区引用」
   过滤、来源筛选、按引用数排序、搜索匹配名字与简介、引用分组、筛选计数。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  skillKindOf, skillMatchesType, searchSkillEntries, filterSkillSources,
  sortSkillEntries, groupSkillRefs, countSkillTypes,
} from '../lib/shared/owned-skills.js';

const wsSkill = over => ({ name: 'kit-x', description: 'd', onDisk: true, path: '/p/.agents/skills/kit-x', owners: [], refs: [], ...over });
const sysSkill = over => ({ name: 'kit-y', description: 'd', source: 'user-agents', refs: [], ...over });

test('skills page: Agent 与工作流归属可同时成立', () => {
  const entry = wsSkill({ owners: [{ kind: 'agent', name: 'Mike' }, { kind: 'node', graphName: '迭代', nodeKey: 's3' }] });
  const kinds = skillKindOf(entry, 'workspace');
  assert.ok(kinds.includes('agent'), 'Agent 技能');
  assert.ok(kinds.includes('node'), '工作流技能');
  assert.equal(kinds.length, 2);
});

test('skills page: 无主＝有目录但没有任何归属者；缺失＝目录不在磁盘', () => {
  assert.deepEqual(skillKindOf(wsSkill({ owners: [] }), 'workspace'), ['unowned']);
  assert.deepEqual(skillKindOf(wsSkill({ onDisk: false, owners: [{ kind: 'agent', name: 'Mike' }] }), 'workspace'), ['agent', 'missing']);
  assert.deepEqual(skillKindOf({ ...sysSkill(), refs: [{ scope: 'workspace' }] }, 'workspace'), ['base'], '系统技能条目在 WS 页判为底座');
  assert.deepEqual(skillKindOf(sysSkill(), 'global'), ['base']);
});

test('skills page: WS 类型筛选——底座技能按「被本工作区引用」过滤', () => {
  const base = { ...sysSkill({ refs: [{ scope: 'workspace', kind: 'agent', name: 'Mike' }] }) };
  const baseGlobalOnly = { ...sysSkill({ name: 'kit-z', refs: [{ scope: 'global', kind: 'agent', name: 'Neo' }] }) };
  const owned = wsSkill({ owners: [{ kind: 'agent', name: 'Mike' }] });
  const entries = [base, baseGlobalOnly, owned, wsSkill()];
  assert.deepEqual(entries.filter(e => skillMatchesType(e, 'base', 'workspace')).map(e => e.name), ['kit-y'],
    '只被全局引用的系统技能不算「被本工作区引用的底座技能」');
  assert.deepEqual(entries.filter(e => skillMatchesType(e, 'agent', 'workspace')).map(e => e.name), ['kit-x']);
  assert.deepEqual(entries.filter(e => skillMatchesType(e, 'unowned', 'workspace')).map(e => e.name), ['kit-x']);
  assert.equal(entries.filter(e => skillMatchesType(e, 'all', 'workspace')).length, 4);
});

test('skills page: SS 类型筛选——全局引用／工作区引用／未被引用', () => {
  const entries = [
    sysSkill({ name: 'a', refs: [{ scope: 'global' }] }),
    sysSkill({ name: 'b', refs: [{ scope: 'workspace' }] }),
    sysSkill({ name: 'c', refs: [] }),
    sysSkill({ name: 'd', refs: [{ scope: 'global' }, { scope: 'workspace' }] }),
  ];
  assert.deepEqual(entries.filter(e => skillMatchesType(e, 'ref-global', 'global')).map(e => e.name), ['a', 'd']);
  assert.deepEqual(entries.filter(e => skillMatchesType(e, 'ref-workspace', 'global')).map(e => e.name), ['b', 'd']);
  assert.deepEqual(entries.filter(e => skillMatchesType(e, 'unreferenced', 'global')).map(e => e.name), ['c']);
  assert.equal(entries.filter(e => skillMatchesType(e, 'base', 'global')).length, 4, 'SS 页的「底座技能」＝本页全部');
});

test('skills page: 来源筛选（多选，空列表＝全部）', () => {
  const entries = [sysSkill({ source: 'user-agents' }), sysSkill({ source: 'user-dsh' }), sysSkill({ source: 'bundled' })];
  assert.equal(filterSkillSources(entries, []).length, 3);
  assert.deepEqual(filterSkillSources(entries, ['bundled']).map(e => e.source), ['bundled']);
  assert.deepEqual(filterSkillSources(entries, ['user-agents', 'user-dsh']).map(e => e.source), ['user-agents', 'user-dsh']);
});

test('skills page: 排序——按名字／按引用数（多到少，同数按名字）', () => {
  const entries = [sysSkill({ name: 'b', refs: [1] }), sysSkill({ name: 'a', refs: [1, 2, 3] }), sysSkill({ name: 'c' })];
  assert.deepEqual(sortSkillEntries(entries, 'name').map(e => e.name), ['a', 'b', 'c']);
  assert.deepEqual(sortSkillEntries(entries, 'refs').map(e => e.name), ['a', 'b', 'c']);
});

test('skills page: 搜索匹配名字与简介，大小写不敏感', () => {
  const entries = [sysSkill({ name: 'kit-git-ops', description: 'Git 操作' }), sysSkill({ name: 'other', description: 'Browser QA toolkit' })];
  assert.deepEqual(searchSkillEntries(entries, 'git').map(e => e.name), ['kit-git-ops']);
  assert.deepEqual(searchSkillEntries(entries, 'BROWSER').map(e => e.name), ['other']);
  assert.equal(searchSkillEntries(entries, '  ').length, 2, '空白查询＝全部');
  assert.deepEqual(searchSkillEntries(entries, '不存在'), []);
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

test('skills page: 筛选计数（分段按钮）与两页的筛选项集合', () => {
  const ws = [wsSkill({ owners: [{ kind: 'agent', name: 'M' }] }), wsSkill(), { ...sysSkill({ refs: [{ scope: 'workspace' }] }) }];
  const wc = countSkillTypes(ws, 'workspace');
  assert.deepEqual(Object.keys(wc), ['all', 'agent', 'node', 'unowned', 'base']);
  assert.deepEqual(wc, { all: 3, agent: 1, node: 0, unowned: 1, base: 1 });
  const ss = [sysSkill({ refs: [{ scope: 'global' }] }), sysSkill({ refs: [] })];
  const sc = countSkillTypes(ss, 'global');
  assert.deepEqual(Object.keys(sc), ['all', 'base', 'ref-global', 'ref-workspace', 'unreferenced']);
  assert.deepEqual(sc, { all: 2, base: 2, "ref-global": 1, "ref-workspace": 0, unreferenced: 1 });
});
