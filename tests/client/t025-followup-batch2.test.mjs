// T025 跟进第二批守卫（Geeson 2026-12-23 14:33 反馈）：真人 clone: 保存放行由集成测试覆盖，这里锁四处界面改动与字典键。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, tasksCss, dict, has } from './helpers/task-page-fixture.mjs';
const drawer = read('src/client/features/tasks/TaskDetailDrawer.tsx');
const timeline = read('src/client/features/tasks/TaskTimeline.tsx');
const tasksView = read('src/client/features/tasks/TasksView.tsx');
const agentPage = read('src/client/features/agents/AgentPage.tsx');

test('工作流有新版本：升级按钮读 act 返回的 data.confirmationNeeded（原读 r.confirmationNeeded 恒 undefined → 点了没反应），并关掉默认成功 toast', () => {
  has(drawer, /const openUpgrade = async \(\) => \{[\s\S]*?const r = await act\('task\.upgrade', \{ taskId: task\.id \}, false\);[\s\S]*?if \(!r\.ok\) return;[\s\S]*?const d = r\.data && typeof r\.data === 'object' \? r\.data : null;[\s\S]*?if \(d && d\.confirmationNeeded\) setUpgrade\(d\);/, 'openUpgrade 读 data.confirmationNeeded 并打开预览');
  assert.equal(/if \(r\.confirmationNeeded\)/.test(drawer), false, '不再直接读 r.confirmationNeeded');
  has(drawer, /const confirmUpgrade = async \(\) => \{[\s\S]*?await act\('task\.upgrade', \{ taskId: task\.id, confirm: true \}, false\);/, 'confirmUpgrade 也关默认 toast、按结果给提示');
  has(drawer, /if \(r\.ok\) setToast\(\{ text: tr\('toast\.taskUpgraded', \{ n: upgrade\.toVersion \}\) \}\);/, '确认成功后给升级提示');
});

test('动态页签：已作答的提问不再显示状态行（分隔线＋「已回答」）；待回答/过期保留', () => {
  has(timeline, /const statusKey = open \? 'tasks\.tl\.askPending' : expired \? 'tasks\.tl\.askExpired' : '';/, '已作答时 statusKey 为空');
  assert.equal(timeline.includes("'tasks.tl.askAnswered'"), false, '提问卡不再渲染「已回答」状态');
  has(timeline, /\{statusKey \? <div className="pl-tl-status" data-testid="pl-dyn-msg-status">\{tr\(statusKey\)\}/, '状态行按 statusKey 条件渲染');
});

test('点任务列表状态字段：打开任务侧边栏并激活动态页签（保存页签记忆），外观无边框无底色', () => {
  has(tasksView, /if \(id === 'status'\) return <button type="button" className="pl-status-open" data-testid="tasks-status-button" title=\{tr\('tasks\.statusOpen'\)\} aria-label=\{tr\('tasks\.statusOpen'\)\} onClick=\{e => \{ e\.stopPropagation\(\); saveDrawerTab\('e'\); openTask\(t, 'e'\); \}\}><StatusCell row=\{t\} size=\{16\} \/><\/button>;/, '状态格是按钮：打开动态页签并记住');
  has(tasksCss, /\.pl-root \.pl-status-open\{display:inline-flex;align-items:center;max-width:100%;min-width:0;padding:0;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer\}/, '按钮保持外观（无边框无底色）');
  has(tasksCss, /\.pl-root \.pl-status-open:hover \.pl-tt-status \.txt\{color:var\(--dsw-alias-brand-primary\)\}/, '悬停有反馈');
});

test('Agent 头像种子：显示在头像旁，点击复制（写剪贴板＋已复制反馈）；共享/无种子不显示', () => {
  has(agentPage, /import \{ copyToClipboard \} from '\.\.\/\.\.\/bridge\/resource';/, '引入统一复制工具');
  has(agentPage, /data-testid="agent-avatar-seed"[\s\S]*?onClick=\{copyAvatarSeed\}/, '种子按钮点位与点击');
  has(agentPage, /const copyAvatarSeed = async \(\) => \{ if \(!f\.avatarSeed\) return; const ok = await copyToClipboard\(String\(f\.avatarSeed\)\); if \(ok\) setSeedCopied\(true\); \};/, '点击把种子写入剪贴板并给已复制反馈');
  has(agentPage, /\{readOnly \|\| !f\.avatarSeed \? null : <button type="button" className="pl-mini pl-avatar-seed" data-testid="agent-avatar-seed"/, '只读或无种子时不渲染');
  has(agentPage, /\{seedCopied \? tr\('agents\.avatarSeedCopied', \{ s: f\.avatarSeed \}\) : tr\('agents\.avatarSeed', \{ s: f\.avatarSeed \}\)\}/, '显示种子文本与已复制文案');
});

test('新增字典键 zh/en 成对非空且占位符一致', () => {
  for (const k of ['tasks.statusOpen', 'agents.avatarSeed', 'agents.avatarSeedHint', 'agents.avatarSeedCopied']) {
    assert.ok(dict.zh[k] && dict.en[k], `${k} 在 zh/en 都有`);
    assert.equal(dict.zh[k], dict.zh[k].trim()); assert.equal(dict.en[k], dict.en[k].trim());
  }
  for (const k of ['agents.avatarSeed', 'agents.avatarSeedCopied']) {
    assert.ok(/\{s\}/.test(dict.zh[k]) && /\{s\}/.test(dict.en[k]), `${k} 保留 {s} 占位符`);
  }
});
