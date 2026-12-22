// 依据：docs/engineering/architecture.md §1.3 守卫规则成文条款「inbox-blocked-card」；字典成对部分依据 AGENTS.md §5-R9。
// 决策面板的行为守卫（2026-12-21 起不再锁源码形状）：
// - 裁决证据回退链、通用备注行、受阻原因取值都是 lib/client/features/gate/gateEvidence.js 的纯函数，行为由 tests/unit/gate-evidence.test.mjs 覆盖；
// - 这里只保留两条「不得回退」的源码探针：组件必须经该纯函数取值，且不得再直接读 Task Note 的固定键、不得用中文文案正则识别受阻。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dict = JSON.parse(readFileSync(new URL('../../docs/i18n-dictionary-v1.json', import.meta.url), 'utf8'));
const panelSrc = readFileSync(new URL('../../src/client/features/gate/DecisionPanel.tsx', import.meta.url), 'utf8');

test('裁决弹框经纯函数取值：结论 = gateSummary(events, nodeId, prompt)，备注 = noteRows(note)，受阻原因 = blockedReason(notices, nodeId, n)；全空给明确提示', () => {
  assert.match(panelSrc, /gateSummary\(task\?\.events, target\.nodeId, node\?\.prompt\)/, '结论走通用证据回退链');
  assert.match(panelSrc, /noteRows\(task\?\.note\)/, '备注只做通用 key / value 渲染');
  assert.match(panelSrc, /blockedReason\(t\.notices, n\.id, taskNodesStuck\(t\)\.length\)/, '受阻原因只取结构化 escalate 通知');
  assert.match(panelSrc, /<div className="pl-dp-note">\{tr\('dp\.verdictEmpty'\)\}<\/div>/, 'an explicit hint when nothing was recorded');
});

test('界面不绑定工作流数据：面板源码不得直接读 Task Note 的固定键（中英皆然），不得用中文文案正则识别或裁剪受阻', () => {
  const noteKeyAccess = /note\??\.(verdict|report|requirements|spec|worktree|goal|outcome|ac)\b|note\s*\[\s*['"`][^'"`]+['"`]\s*\]|\[['"`][^'"`]*[\u4e00-\u9fff][^'"`]*['"`]\]\s*\|\|/;
  assert.equal(noteKeyAccess.test(panelSrc), false, 'found a hard-coded Task Note key read');
  const cjkRegex = /\/\^?\[[^\]]*\u4e00-\u9fff|\/(?![\s=])[^^\/\n]*[\u4e00-\u9fff][^\/\n]*\/[gimsuy]*\.(test|replace)\(/;
  assert.equal(cjkRegex.test(panelSrc), false, 'found text parsing of Chinese copy');
  for (const k of ['dp.report', 'dp.requirements', 'dp.spec', 'dp.workspace']) assert.equal(panelSrc.includes(k), false, `${k} 不再被界面读取`);
  assert.ok(dict.zh['dp.noteTitle'] && dict.en['dp.noteTitle'], '通用备注标题 zh/en 成对');
});

test('最终确认卡按节点类型分叉：collab 只渲染「完成 / 补充意见」两选项；human 的打回行受选择集控制；collab 分支内不得出现打回与终止', () => {
  assert.match(panelSrc, /gateChoices\(node\?\.kind, targets\.length, flowSuccessors\)/, '选择集走纯函数（含 flow 后继数）');
  assert.match(panelSrc, /gateDefaultChoice\(gate\.choices\)/, '当前选项不落在不存在的选项上');
  assert.match(panelSrc, /const gateError = gateSubmitError\(/, '提交前校验走纯函数');
  const collabStart = panelSrc.indexOf('{isCollab ? (<React.Fragment>'), humanStart = panelSrc.indexOf('</React.Fragment>) : (<React.Fragment>', collabStart);
  assert.ok(collabStart > 0 && humanStart > collabStart, '两个分支都存在');
  const collabBranch = panelSrc.slice(collabStart, humanStart);
  assert.match(collabBranch, /tr\('dp\.collabApprove'\)/); assert.match(collabBranch, /tr\('dp\.collabFeedback'\)/);
  assert.doesNotMatch(collabBranch, /gate\.rework|gate\.abort|dp\.pickTarget|dp\.reworkComment/, 'collab card has no rework / abort / target picker');
  assert.match(panelSrc, /verdict: choice, .*choice === 'feedback' \? \{ feedback: comment\.trim\(\) \}/, 'submit goes through task.gate with the chosen verdict and the notes as feedback');
  const humanBranch = panelSrc.slice(humanStart);
  assert.match(humanBranch, /\{gate\?\.choices\.includes\('rework'\) \? \(directBranch \? targets\.map\(\(t: UiRow, i: number\) => <OptionRow/, 'rework row rendered only when the choice set allows it');
  assert.match(humanBranch, /\{gate\?\.choices\.includes\('approve'\) \? <OptionRow label=\{tr\('gate\.approve'\)\}/, 'approve row rendered only when the choice set allows it');
  const i = humanBranch.indexOf("tr('gate.rework')"), j = humanBranch.indexOf('</React.Fragment>)) : null}', i);
  assert.ok(j > i, 'rework fragment closes after its opener');
  
  assert.ok(j < humanBranch.indexOf("tr('gate.abort')"), 'abort stays outside the rework fragment');
  for (const k of ['dp.collabTitle', 'dp.collabApprove', 'dp.collabFeedback', 'dp.feedbackNeed', 'dp.submitFeedback', 'toast.collabFeedback', 'events.nodeCollabFeedback']) assert.ok(dict.zh[k] && dict.en[k], `${k} zh/en 成对`);
});

test('无 flow 人工裁决卡：每条 rework 边按边标签直接列成 A/B 选项，终止为下一项；备注可选，不再「打回 → 选目标」两段式', () => {
  assert.match(panelSrc, /const directBranch = !!gate && !isCollab && flowSuccessors === 0 && targets\.length > 0;/, 'only no-flow human gates with rework targets use direct branch mode');
  assert.match(panelSrc, /label: String\(e\.label \|\| ''\)\.trim\(\)/, 'rework edges carry their labels into the choices');
  assert.match(panelSrc, /directBranch \? targets\.map\(\(t: UiRow, i: number\) => <OptionRow/, 'each target renders as its own radio option');
  assert.match(panelSrc, /gateSubmitError\(choice as GateChoice, gate\?\.choices \|\| \[\], comment, directBranch\)/, 'direct branch passes the optional-note mode');
  assert.match(panelSrc, /choice === 'rework' \? \(directBranch \? tr\('dp\.submitDecision'\)/, 'submit label becomes 提交裁决 for direct branch');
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
