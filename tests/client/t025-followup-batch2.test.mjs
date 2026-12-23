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

test('Agent 头像种子：「换一个」左侧的输入框；换一个写入新种子、手改实时换头像、保存随 agent.save 落库；只读不显示', () => {
  has(agentPage, /<span className="pl-avatar-side">\s*<input className="pl-avatar-seed" data-testid="agent-avatar-seed" value=\{f\.avatarSeed \|\| ''\} maxLength=\{64\} placeholder=\{tr\('agents\.avatarSeedPlaceholder'\)\} aria-label=\{tr\('agents\.avatarSeedLabel'\)\} onChange=\{e => set\('avatarSeed', e\.target\.value\)\} \/>\s*<button className="pl-mini" data-testid="agent-btn-random-avatar" onClick=\{shuffleAvatar\}>\{tr\('common\.shuffle'\)\}<\/button>\s*<\/span>/, '输入框在换一个左侧；onChange 写 avatarSeed');
  has(agentPage, /const shuffleAvatar = \(\) => \{ setF\(p => \(\{ \.\.\.p, avatarSeed: randomSeed\(\) \}\)\); setDirty\(true\); \};/, '换一个把随机种子写入输入框');
  has(agentPage, /avatarSeed: f\.avatarSeed \|\| agentKeyOf\(f\.displayName\), avatarColor:/, '保存载荷带 avatarSeed（随 agent.save 落库）');
  has(agentPage, /<Avatar agent=\{\{ \.\.\.agent, \.\.\.f, avatarSeed: f\.avatarSeed, avatarColor: f\.avatarColor \}\} size="big" \/>/, '头像实时用 f.avatarSeed 渲染');
  has(agentPage, /\{readOnly \? null : <span className="pl-avatar-side">/, '只读时不显示输入框与换一个');
  assert.equal(/agent-avatar-seed[^>]*onDoubleClick/.test(agentPage), false, '不再用双击复制');
  const agentsCss = read('src/client/styles/agents-skills.css');
  has(agentsCss, /\.pl-agent-identity \.pl-avatar-side\{display:flex;flex-direction:row;align-items:center;gap:6px;flex:none\}/, '输入框与换一个横排（输入框在左）');
  has(agentsCss, /\.pl-agent-identity \.pl-avatar-seed\{width:96px;height:22px;padding:0 8px;border:1px solid var\(--dsw-alias-border-l1\);border-radius:var\(--pl-radius-1\);background:var\(--dsw-alias-bg-layer-1\);color:var\(--dsw-alias-label-primary\);font-family:inherit;font-size:var\(--pl-font-xs\);min-width:0;outline:none\}/, '输入框样式走令牌');
  has(agentsCss, /\.pl-agent-identity \.pl-avatar-seed:focus\{border-color:var\(--dsw-alias-brand-primary\)\}/, '聚焦有反馈');
});

test('新增字典键 zh/en 成对非空且占位符一致', () => {
  for (const k of ['tasks.statusOpen', 'agents.avatarSeedLabel', 'agents.avatarSeedPlaceholder']) {
    assert.ok(dict.zh[k] && dict.en[k], `${k} 在 zh/en 都有`);
    assert.equal(dict.zh[k], dict.zh[k].trim()); assert.equal(dict.en[k], dict.en[k].trim());
  }
  assert.equal(dict.zh['agents.avatarSeedLabel'], '头像种子');
  assert.equal(dict.en['agents.avatarSeedLabel'], 'Avatar seed');
  assert.equal(dict.zh['agents.avatarSeedPlaceholder'], '输入头像种子');
  assert.equal(dict.en['agents.avatarSeedPlaceholder'], 'Avatar seed');
  for (const k of ['agents.avatarSeed', 'agents.avatarSeedHint', 'agents.avatarSeedCopied']) {
    assert.equal(dict.zh[k], undefined, `${k} 不再使用`);
  }
});
