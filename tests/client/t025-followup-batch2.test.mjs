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

test('Agent 头像种子：「换一个」下方的纯文本，无框无按钮；双击复制并给已复制提示；只读或无种子不显示', () => {
  has(agentPage, /import \{ copyToClipboard \} from '\.\.\/\.\.\/bridge\/resource';/, '引入统一复制工具');
  has(agentPage, /<div className="pl-avatar-side">[\s\S]*?data-testid="agent-btn-random-avatar"[\s\S]*?data-testid="agent-avatar-seed"[\s\S]*?onDoubleClick=\{copyAvatarSeed\}[\s\S]*?\{f\.avatarSeed\}<\/span>[\s\S]*?<\/div>/, '种子是「换一个」下方的纯文本，双击复制');
  has(agentPage, /<span className="pl-avatar-seed" data-testid="agent-avatar-seed" title=\{tr\('agents\.avatarSeedHint'\)\} onDoubleClick=\{copyAvatarSeed\}>\{f\.avatarSeed\}<\/span>/, '展示的就是种子本身（纯文本、无「种子」前缀）');
  assert.equal(/className="pl-mini pl-avatar-seed"/.test(agentPage), false, '不再是按钮样式');
  has(agentPage, /const copyAvatarSeed = async \(\) => \{ if \(!f\.avatarSeed\) return; const ok = await copyToClipboard\(String\(f\.avatarSeed\)\); if \(ok\) setToast\?\.\(\{ text: tr\('agents\.avatarSeedCopied', \{ s: f\.avatarSeed \}\) \}\); \};/, '双击复制写剪贴板并给已复制 toast');
  has(agentPage, /\{readOnly \? null : <div className="pl-avatar-side">/, '只读时不显示换一个与种子');
  const agentsCss = read('src/client/styles/agents-skills.css');
  has(agentsCss, /\.pl-agent-identity \.pl-avatar-side\{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex:none\}/, '侧栏纵向排列（按钮在上、种子在下）');
  has(agentsCss, /\.pl-agent-identity \.pl-avatar-seed\{font-size:var\(--pl-font-xs\);line-height:1\.3;color:var\(--dsw-alias-label-secondary\);cursor:text;user-select:text;-webkit-user-select:text;white-space:nowrap\}/, '种子是可选中的纯文本（无边框无底色）');
});

test('新增字典键 zh/en 成对非空且占位符一致', () => {
  for (const k of ['tasks.statusOpen', 'agents.avatarSeedHint', 'agents.avatarSeedCopied']) {
    assert.ok(dict.zh[k] && dict.en[k], `${k} 在 zh/en 都有`);
    assert.equal(dict.zh[k], dict.zh[k].trim()); assert.equal(dict.en[k], dict.en[k].trim());
  }
  assert.equal(dict.zh['agents.avatarSeedHint'], '双击复制');
  assert.equal(dict.en['agents.avatarSeedHint'], 'Double-click to copy');
  assert.equal(dict.zh['agents.avatarSeedCopied'], '已复制 {s}');
  assert.equal(dict.en['agents.avatarSeedCopied'], 'Copied {s}');
  assert.equal(dict.zh['agents.avatarSeed'], undefined, '种子直接展示，不再有「种子 {s}」前缀键');
});
