// v0.4.0 同步后保留的新行为守卫（T015 R3 合入同步）。
// T015 S1 已把原 inbox-blocked-card.test.mjs 的 12 条源码形状断言整体退役（见 R3/shape-guard-ledger.md）；
// v0.4.0 在 cf7c2bf 之后只新增两条行为：ask/answered 按已处理收尾（c413943）与重决策弹框「验收结论」回退到交付证据（47fea59）。
// - ask/answered：v0.4.0 自带的 tests/client/refresh-granularity.test.mjs（自动合入，未改）已覆盖两条失败路径与缓存补刷；
// - 验收结论回退链：组件内部表达式没有可 import 的纯函数，保留最小必要断言；可见效果由 R4 页面走查复核。
// 其余退役的旧形状断言不再恢复。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));
const panelSrc = readFileSync(new URL('../../src/client/features/gate/DecisionPanel.tsx', import.meta.url), 'utf8');

test('v0.4.0 重决策弹框「验收结论」回退链：note.verdict → 执行者交付证据（node.collab-wait / node.complete）→ node.prompt，全空给明确提示', () => {
  assert.match(panelSrc, /const delivered = \(task\?\.events \|\| \[\]\)\.find\(\(e: any\) => e\?\.nodeId === target\.nodeId && \['node\.collab-wait', 'node\.complete'\]\.includes\(e\.type\) && String\(e\?\.payload\?\.evidence \|\| ''\)\.trim\(\)\);/, 'falls back to the delivery evidence of this node');
  assert.match(panelSrc, /const verdict = String\(task\?\.note\?\.verdict \|\| delivered\?\.payload\?\.evidence \|\| node\?\.prompt \|\| ''\)\.trim\(\)/, 'verdict → evidence → node prompt');
  assert.match(panelSrc, /<div className="pl-dp-note">\{tr\('dp\.verdictEmpty'\)\}<\/div>/, 'an explicit hint when nothing was recorded');
});

test('v0.5 里程碑 5：verdictEmpty / askAnsweredElsewhere 文案 zh/en 成对非空', () => {
  for (const k of ['dp.verdictEmpty', 'toast.askAnsweredElsewhere']) {
    assert.ok(dict.zh[k] && String(dict.zh[k]).trim(), `${k} zh missing`);
    assert.ok(dict.en[k] && String(dict.en[k]).trim(), `${k} en missing`);
  }
});

test('v0.6 配对防护：同一环节有未答/过期提问时，决策面板不派生受阻卡', () => {
  assert.match(panelSrc, /const openAskNode = new Set<string>\(\);/, '先收集当前等待回答的 task:node');
  assert.match(panelSrc, /if \(!m \|\| m\.status === 'answered'\) continue;/, '已答提问不计入等待');
  assert.match(panelSrc, /openAskNode\.add\(`\$\{m\.taskId\}:\$\{m\.nodeId\}`\);/, '按 taskId:nodeId 关联');
  assert.match(panelSrc, /for \(const n of taskNodesStuck\(t\)\) \{\s*if \(openAskNode\.has\(`\$\{t\.id\}:\$\{n\.id\}`\)\) continue;/, '同一环节已有提问卡时跳过受阻卡');
});
