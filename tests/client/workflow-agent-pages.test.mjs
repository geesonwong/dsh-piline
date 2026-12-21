// 工作流/Agent 页复数行为守卫（A6 校准：源码形状断言已退役，见 R3/shape-guard-ledger.md）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pluralText } from '../../lib/client/lib/text-utils.js';

const here = new URL('../..', import.meta.url).pathname;
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

test('W4: pluralText is the single plural source in both pages (0/1/2/5 asserted)', () => {
  for (const [n, en] of [[0, '0 tasks'], [1, '1 task'], [2, '2 tasks'], [5, '5 tasks']]) {
    assert.equal(pluralText(n, '1 task', '{n} tasks'), en);
  }
  assert.equal(pluralText(1, '1 rework edge', '{n} rework edges'), '1 rework edge');
  assert.doesNotMatch(readFileSync(`${here}src/client/features/workflows/WorkflowWorkspace.tsx`, 'utf8'), /taskCount \|\| 0\) > 0\)\s*return|disabled=\{busy \|\| blocked\}/, 'v0.6：有任务的工作流也能随时删除，按钮不因 taskCount 禁用');
  for (const k of ['workflows.archivedWithTasks', 'workflows.archiveHint', 'workflows.archiveConfirm']) assert.ok(dict.zh[k] && dict.en[k], `${k} zh/en 成对`);
  assert.match(dict.zh['workflows.archiveConfirm'], /已有任务不受影响/);
  const draft = readFileSync(`${here}src/client/features/workflows/useWorkflowDraft.tsx`, 'utf8'), wsSrc = readFileSync(`${here}src/client/features/workflows/WorkflowWorkspace.tsx`, 'utf8');
  assert.match(draft, /export function wfValidate\(draft: UiRow, agents: UiRow\[\], scope\?: string\)/, 'v0.6：校验接收 scope');
  assert.match(draft, /scope: scope \|\| draft\?\.scope \|\| 'workspace',/, '全局模板的人工节点不要求选真人 Agent（全局库不允许真人）');
  assert.match(wsSrc, /agents \|\| \[\], isGlobal \? 'global' : 'workspace'\);/, '工作流页按面板范围传 scope');
  assert.match(wsSrc, /const pv: UiRow = await act\('graph\.archive', \{ graphId: g\.id \}, false\);/, 'v0.6：删除前先取预览');
  assert.match(wsSrc, /data-testid="pl-wf-del-preview"/, 'v0.6：预览面板列清将删除的内容');
  assert.match(wsSrc, /delPreview\.skillsToDelete/, '预览包含将删除的专属 Skill');
  for (const k of ['workflows.delPreviewTitle', 'workflows.delPreviewSkills', 'workflows.delPreviewTasks', 'workflows.delPreviewConfirm']) assert.ok(dict.zh[k] && dict.en[k], `${k} zh/en 成对`);
  assert.equal(pluralText(2, '1 rework edge', '{n} rework edges'), '2 rework edges');
  for (const k of ['plural.taskOne', 'plural.task', 'plural.skillOne', 'plural.skill', 'plural.usedByOne', 'plural.usedBy']) {
    assert.ok(dict.zh[k] && dict.en[k], `plural key missing: ${k}`);
  }
  assert.equal(dict.en['plural.taskOne'], '1 task');
  assert.equal(dict.en['plural.task'], '{n} tasks');
  assert.equal(dict.en['plural.usedByOne'], 'used by 1 node');
  assert.equal(dict.en['plural.usedBy'], 'used by {n} nodes');
});
