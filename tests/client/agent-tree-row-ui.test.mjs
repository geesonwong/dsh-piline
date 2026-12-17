// Agent 树状态色调行为守卫（A6 校准：源码/CSS 形状断言已退役，见 R3/shape-guard-ledger.md）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SESSION_STATUSES, STATUS_TONE, statusTone } from '../../lib/shared/status.js';
import { readFileSync } from 'node:fs';
import { matchesTreeState } from '../../lib/client/features/agents/treeFilter.js';

const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));

test('status icon ①: statusTone maps the five session states to distinct tone classes; closed green check vs failed red cross', () => {
  for (const s of SESSION_STATUSES) assert.equal(statusTone(s), s, `statusTone(${s}) keeps a session tone class`);
  assert.equal(new Set([...SESSION_STATUSES].map(s => statusTone(s))).size, 5, 'every session state has its own tone class');
  assert.ok(STATUS_TONE.planned === 'planned' && STATUS_TONE.idle === 'idle' && STATUS_TONE.closed === 'closed' && STATUS_TONE.failed === 'failed',
    'STATUS_TONE carries only added session mappings (enum untouched)');
  assert.equal(matchesTreeState('failed', 'closed'), true, 'the Completed filter still includes failed');
  assert.notEqual(statusTone('closed'), statusTone('failed'));
});

/* v0.4.0 同步：v0.4.0 的 i18n ① 只把 totals 期望由 1029 改为 1033（其余为已退役的源码形状断言）。
   2026-12-16：启动按钮改为直达 task.run，清理不再引用的 tasks.startInstruction / toast.taskStartFilled 两键，totals 同步为 1031。
   2026-12-17：删除 skills.wsRootHint（项目根不再探测 .git），totals 同步为 1030。
   2026-12-18：v0.5 任务页筛选改造——删除 tasks.zen / tasks.zenMode.todo / tasks.zenMode.focus / tasks.zenHintTitle / tasks.filter.lockedHint / tasks.emptyFocus（-6），新增 tasks.filter.incomplete / tasks.filter.focusOnly / tasks.filter.restoreAll（+3），totals 同步为 1027。
   2026-12-18：v0.5 里程碑 2（Agent 树标签页与联动）——删除 tasks.collapseToTasks（-1），新增 agents.tree.tab.tasks / agents.tree.tab.solo / agents.tree.scopeEmpty / agents.tree.groupTasks（+4），totals 同步为 1030。
   2026-12-18：v0.5 里程碑 2 验收补删 common.expandAll（「全部展开」按钮已随行手风琴移除，-1），totals 同步为 1029。
   2026-12-18：v0.5 里程碑 3（跑道格子 + 进度条）——新增 tasks.track.cellAria / tasks.track.runnerAria（+2），totals 同步为 1031。
   2026-12-18：v0.5 里程碑 4（Agent 树标签页完善 + 双行条目）——新增 agents.tree.chatCount / moreNodes / nodePair / badgeCount / badgeExpanded（+5），totals 同步为 1036。
   2026-12-18：v0.5 里程碑 5（决策弹框）——新增 dp.goToChat / toast.askSubmitted / toast.askIgnored / toast.gateDecided / toast.blockResolved / toast.askAnsweredElsewhere（+6），删除旧「已完成」页专用 dp.batchDone / dp.decided / dp.ignoredDone / dp.resolved / dp.batchAnsweredElsewhere（-5），totals 同步为 1037。
   2026-12-18：v0.5 调整 7（亮灯进度条与平铺叠放环节卡片）——新增 tasks.track.humanSelf / tasks.track.noSession（+2），totals 同步为 1039。
   保留其行为侧契约：字典键数与 meta.totals 同步。 */
test('i18n totals: zh/en 键数与 meta.totals 一致，当前定稿值 1039', () => {
  assert.equal(Object.keys(dict.zh).length, dict.meta.totals.zh, 'zh totals synced');
  assert.equal(Object.keys(dict.en).length, dict.meta.totals.en, 'en totals synced');
  assert.equal(dict.meta.totals.zh, 1039);
  assert.equal(dict.meta.totals.en, 1039);
});
