// 状态色调与字典总数守卫（Agent 树 UI 已取消；保留仍在使用的状态配色与词典计数契约）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SESSION_STATUSES, STATUS_TONE, statusTone } from '../../lib/shared/status.js';
import { readFileSync } from 'node:fs';

const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));

test('status icon ①: statusTone maps the five session states to distinct tone classes; closed green check vs failed red cross', () => {
  for (const s of SESSION_STATUSES) assert.equal(statusTone(s), s, `statusTone(${s}) keeps a session tone class`);
  assert.equal(new Set([...SESSION_STATUSES].map(s => statusTone(s))).size, 5, 'every session state has its own tone class');
  assert.ok(STATUS_TONE.planned === 'planned' && STATUS_TONE.idle === 'idle' && STATUS_TONE.closed === 'closed' && STATUS_TONE.failed === 'failed',
    'STATUS_TONE carries only added session mappings (enum untouched)');
  assert.notEqual(statusTone('closed'), statusTone('failed'));
});

/* v0.4.0 同步：v0.4.0 的 i18n ① 只把 totals 期望由 1029 改为 1033（其余为已退役的源码形状断言）。
   2026-12-16：启动按钮改为直达 task.run，清理不再引用的 tasks.startInstruction / toast.taskStartFilled 两键，totals 同步为 1031。
   2026-12-17：删除 skills.wsRootHint（项目根不再探测 .git），totals 同步为 1030。
   2026-12-18：v0.5 任务页筛选改造——删除 tasks.zen / tasks.zenMode.todo / tasks.zenMode.focus / tasks.zenHintTitle / tasks.filter.lockedHint / tasks.emptyFocus（-6），新增 tasks.filter.incomplete / tasks.filter.focusOnly / tasks.filter.restoreAll（+3），totals 同步为 1027。
   2026-12-18：v0.5 里程碑 2（Agent 树标签页与联动）——删除 tasks.collapseToTasks（-1），新增 agents.tree.tab.tasks / agents.tree.tab.solo / agents.tree.scopeEmpty / agents.tree.groupTasks（+4），totals 同步为 1030。
   2026-12-18：v0.5 里程碑 2 验收补删 common.expandAll（「全部展开」按钮已随行手风琴移除，-1），totals 同步为 1029。
   2026-12-18：v0.5 里程碑 3（跑道格子 + 进度条）——新增 tasks.track.cellAria / tasks.track.runnerAria（+2），totals 同步为 1031。
   2026-12-18：v0.5 里程碑 4（Agent 树标签页完善 + 双行条目）——新增 agents.tree.chatCount / moreNodes / nodePair / badgeCount / badgeExpanded（+5），totals 同步为 1079。
   2026-12-18：v0.5 里程碑 5（决策弹框）——新增 dp.goToChat / toast.askSubmitted / toast.askIgnored / toast.gateDecided / toast.blockResolved / toast.askAnsweredElsewhere（+6），删除旧「已完成」页专用 dp.batchDone / dp.decided / dp.ignoredDone / dp.resolved / dp.batchAnsweredElsewhere（-5），totals 同步为 1037。
   2026-12-18：v0.5 调整 7（亮灯进度条与平铺叠放环节卡片）——新增 tasks.track.humanSelf / tasks.track.noSession（+2），totals 同步为 1039。
   2026-12-18：v0.5 调整 9（取消 Agent 树与 Solo 入口）——删除树专用 46 键（agents.tree.* 除 5 个会话状态词外全部、empty.tree、empty.treeHint），新增 tasks.ownerNoSession（+1），totals 同步为 994。
   2026-12-18：v0.5 调整 12（卡片展示内容）——新增 tasks.track.started / durationSec / durationMin / durationHour / durationDay / sessionStatus（+6），totals 同步为 1000。
   2026-12-18：v0.5 调整 10 高度压缩——新增 tasks.track.elapsedSec / elapsedMin / elapsedHour / elapsedDay（+4），totals 同步为 1004。
   2026-12-18：v0.5 调整 14（环节卡片定为样张 C + A 的说明收起）——新增 tasks.track.lastActive（+1）；卡片状态词改走共享词表，不自造键；totals 同步为 1005。
   2026-12-18：v0.5 调整 16（环节卡片定版）——删除 tasks.track.humanSelf / sessionStatus / lastActive（-3），新增 session.status.closed（+1），totals 同步为 1079。
   2026-12-18：v0.5 调整 18（删除 Agent 角色字段）——删除 agents.noRole / roleField / rolePlaceholder / workflows.inspector.noRole（-4），totals 同步为 999。
   2026-12-18：v0.5 调整 20（耗时复合单位）——删除 tasks.track.duration 与 elapsed 两族共 8 键，新增 tasks.track.durDay/durHour/durMin/durSec（净 -4），totals 同步为 995。
   2026-12-18：v0.5 调整 21（卡片内容定版）——新增 tasks.track.notStarted（+1），totals 同步为 996。
   2026-12-18：v0.5 调整 23（待决策停靠栏）——新增 inbox.dock.* 7 键，totals 同步为 1036。
  2026-12-22：T020 任务列表筛选与分组——新增 tasks.filter.cycle / module / priority / listTitle / listN / unfilled / priorityOption（+7），totals 同步为 1043。
  2026-12-22：T020 M2–M5——新增 tasks.group.* 11 键、settings.localMapping* 3 键、toast.linkBlocked / linkOpenFailed（+16），totals 同步为 1104。
  2026-12-22：T020 S4 B 模式小修——新增 toast.linkTypeBlocked（+1），totals 同步为 1104。
  2026-12-22：T022 M1——新增 agents.paletteLabel / agents.paletteSwatch（+2），totals 同步为 1106。
  2026-12-22：T022 M6——新增 inbox.chatBtnAria / dp.detailToggle（+2），totals 同步为 1108。
  2026-12-22：T022 返工（S4 反馈 R3）——新增 tasks.tl.targetYou（+1），totals 同步为 1109。
  2026-12-22：T022 §9.A Phase A——新增 dp.section* 与 dp.field* 9 键（+9），totals 同步为 1118。
  2026-12-22：T022 §10 C-44.5——新增 tasks.tl.tagDelivery（+1），totals 同步为 1119。
  2026-12-22：T022 §13 C-47——新增 tasks.tl.expandFull/collapseFull/replyTitle/consultReplyTitle（+4），totals 同步为 1123。
   保留其行为侧契约：字典键数与 meta.totals 同步。 */
test('i18n totals: zh/en 键数与 meta.totals 一致，当前定稿值 1123', () => {
  assert.equal(Object.keys(dict.zh).length, dict.meta.totals.zh, 'zh totals synced');
  assert.equal(Object.keys(dict.en).length, dict.meta.totals.en, 'en totals synced');
  assert.equal(dict.meta.totals.zh, 1123);
  assert.equal(dict.meta.totals.en, 1123);
});

test('tree-only dictionary keys are gone; session status labels stay for shared status maps', () => {
  for (const key of ['agents.tree.title', 'agents.tree.tab.solo', 'agents.tree.archive', 'empty.tree', 'empty.treeHint']) {
    assert.ok(!Object.hasOwn(dict.zh, key) && !Object.hasOwn(dict.en, key), `deleted tree key must stay deleted: ${key}`);
  }
  for (const key of ['agents.tree.st.planned', 'agents.tree.st.running', 'agents.tree.st.idle', 'agents.tree.st.completed', 'agents.tree.st.failed']) {
    assert.ok(Object.hasOwn(dict.zh, key) && Object.hasOwn(dict.en, key), `session status label key must remain: ${key}`);
  }
  assert.equal(typeof dict.zh['tasks.ownerNoSession'], 'string');
  assert.equal(typeof dict.en['tasks.ownerNoSession'], 'string');
});
