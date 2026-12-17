/* 调整 24：① 环节卡片点头像/名字没跳会话（缺陷）——已完成环节 Host 不给运行时会话 id，卡片退回实例上的会话 id，宿主桥缺失或打开失败要出提示；
   ② 细栏加粗 36px 且文字垂直居中；③ 整条底栏可点（折叠态任意位置展开，展开态头部空白处收起，按钮不冒泡，键盘可达，减少动态不过渡）；
   ④ 两组筛选同一行；⑤ 卡片左对齐流式排列（最小/最大宽度令牌，窄视图占满整行）。纯文件读取。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, here), 'utf8');
const nodeTrackTsx = read('src/client/features/tasks/NodeTrack.tsx');
const tasksView = read('src/client/features/tasks/TasksView.tsx');
const nodeTrackLib = read('src/client/lib/node-track.ts');
const dockTsx = read('src/client/features/gate/InboxDock.tsx');
const tasksCss = read('src/client/styles/tasks.css');
const tokensCss = read('src/client/styles/tokens.css');
const rule = (name, css = tasksCss) => new RegExp('\\.' + name + '\\{([^}]*)\\}').exec(css)?.[1] || '';
const has = (s, re, what) => assert.ok(re.test(s), `缺少：${what}`);

test('调整 24 ①：环节卡片可打开的会话 id 来自纯函数 trackSessionIdOf；已完成环节退回实例上的会话；宿主桥缺失或打开失败出提示', () => {
  has(nodeTrackLib, /export function trackSessionIdOf\(/, '纯函数');
  has(nodeTrackLib, /if \(direct\) return direct;/, '正在执行的环节用 Host 给的 id');
  has(nodeTrackLib, /if \(!instId \|\| n\.startedAt == null \|\| !Array\.isArray\(instances\)\) return null;/, '没开工的环节没有会话');
  has(nodeTrackLib, /if \(!inst \|\| String\(inst\.id \?\? ''\) !== instId\) continue;/, '按节点自己的实例取，不串到别的实例');
  /* 组件：两处调用都把实例列表传进去 */
  has(tasksView, /<NodeTrack task=\{t\} agents=\{agents\} ctx=\{ctx\} openTask=\{openTask\} setToast=\{setToast\} instances=\{state\.instances\} \/><\/td>/, '列表视图传 instances');
  has(tasksView, /<NodeTrack task=\{t\} agents=\{agents\} ctx=\{ctx\} openTask=\{openTask\} setToast=\{setToast\} instances=\{state\.instances\} \/><\/div>/, '卡片视图传 instances');
  has(nodeTrackTsx, /instances\?: unknown;/, 'NodeTrack 接 instances');
  has(nodeTrackTsx, /const sid = trackSessionIdOf\(/, 'sid 来自纯函数');
  assert.equal(/assigneeRuntimeSessionId \|\| ''/.test(nodeTrackTsx), false, '不得再只认 Host 的运行时会话 id');
  /* 有会话就渲染可点击按钮，点击处理里调用打开会话 */
  has(nodeTrackTsx, /<button type="button" className=\{'pl-track-person' \+ \(sid \? '' : ' no-session'\)\}/, '有会话 id 即渲染可点击按钮');
  has(nodeTrackTsx, /if \(!ctx \|\| !openAgentSession\(ctx, sid\)\) setToast\?\.\(\{ text: tr\('tasks\.file\.openFailed'\), kind: 'warn' \}\);/, '宿主桥缺失或打开失败给可见提示');
  assert.equal(/if \(ctx\) openAgentSession\(ctx, sid\);/.test(nodeTrackTsx), false, '旧的静默写法须删除');
  has(nodeTrackTsx, /if \(!sid\) \{ setToast\?\.\(\{ text: tr\('tasks\.track\.noSession'\) \}\); return; \}/, '确实没有会话时提示而不是静默');
});

test('调整 24 ②：细栏加粗到 36px（两主题同值），内容垂直居中', () => {
  assert.equal(/--pl-inbox-bar-h:36px/.test(tokensCss), true);
  assert.equal(/--pl-inbox-bar-h:28px/.test(tokensCss), false);
  const bar = rule('pl-inbox-bar');
  has(bar, /align-items:center/, '垂直居中');
  has(bar, /height:var\(--pl-inbox-bar-h\)/, '高度走令牌');
});

test('调整 24 ③：整条底栏可点——折叠态整条是按钮；展开态头部 role=button、空白处收起、按钮不冒泡、Enter/空格；减少动态不过渡', () => {
  has(dockTsx, /<button type="button" className="pl-inbox-bar" onClick=\{\(\) => setOpen\(true\)\} aria-expanded=\{false\} disabled=\{!total\}/, '折叠态整条是展开按钮');
  const collapsedBranch = dockTsx.slice(dockTsx.indexOf('if (!expanded) return'), dockTsx.indexOf('return (<section className={cls} ref={rootRef} style={{ height: `${height}px` }}'));
  assert.ok(collapsedBranch.length > 0 && !/pl-inbox-grip/.test(collapsedBranch), '折叠态没有把手（整条都可点）');
  has(dockTsx, /<div className="pl-inbox-bar" role="button" tabIndex=\{0\} aria-expanded title=\{tr\('inbox\.collapse'\)\}/, '头部栏键盘可达');
  has(dockTsx, /onClick=\{e => \{ if \(e\.target !== e\.currentTarget && \(e\.target as HTMLElement\)\.closest\?\.\('button'\)\) return; setOpen\(false\); \}\}/, '头部空白处收起；来自按钮的点击不处理');
  has(dockTsx, /onKeyDown=\{e => \{ if \(e\.target !== e\.currentTarget\) return; if \(e\.key === 'Enter' \|\| e\.key === ' '\) \{ e\.preventDefault\(\); setOpen\(false\); \} \}\}/, 'Enter / 空格收起；按钮上的按键不重复处理');
  has(dockTsx, /className="pl-inbox-collapse" onClick=\{e => \{ e\.stopPropagation\(\); setOpen\(false\); \}\}/, '收起按钮阻止冒泡');
  has(tasksCss, /div\.pl-inbox-bar\[role="button"\]\{cursor:pointer;transition:background var\(--pl-dur-1\)\}/, '头部有悬停反馈，时长走令牌');
  has(tasksCss, /div\.pl-inbox-bar:focus-visible\{outline:2px solid/, '头部键盘焦点可见');
  has(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{button\.pl-inbox-bar,div\.pl-inbox-bar\[role="button"\]\{transition:none\}\}/, '减少动态效果下不过渡');
});

test('调整 24 ④：两组筛选同一行——类型、分隔、任务编号在同一个容器里，左对齐，放不下时行内换行', () => {
  const open = dockTsx.slice(dockTsx.indexOf('className="pl-inbox-filters"'), dockTsx.indexOf('className="pl-inbox-dock-cards"'));
  assert.ok(open.length > 0);
  has(open, /KIND_FILTERS\.map\(/, '类型筛选');
  has(open, /<span className="pl-inbox-sep" role="separator"/, '中间有分隔');
  has(open, /tr\('inbox\.dock\.tasksAll'\)/, '任务编号');
  has(open, /tasks\.map\(\(t\) =>/, '任务编号按钮');
  assert.equal(/pl-inbox-tasks/.test(dockTsx), false, '不再有单独的任务编号行');
  const r = rule('pl-inbox-filters');
  has(r, /justify-content:flex-start/, '左对齐'); has(r, /flex-wrap:wrap/, '行内自然换行');
  assert.equal(/overflow-x:auto|overflow-x:scroll/.test(r), false, '不横向滚动');
  const sep = rule('pl-inbox-sep'); has(sep, /width:1px;height:16px/, '分隔是竖线');
});

test('调整 24 ⑤：卡片左对齐流式排列——最小/最大宽度令牌，flex:1 1 min + max-width；窄视图最小宽度占满整行', () => {
  assert.equal(/--pl-inbox-card-min:280px; --pl-inbox-card-max:360px/.test(tokensCss), true);
  const card = /\.pl-inbox-dock \.pl-inbox-card\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  has(card, /flex:1 1 var\(--pl-inbox-card-min\)/, '以最小宽度为基准拉伸'); has(card, /min-width:var\(--pl-inbox-card-min\)/, '最小宽度'); has(card, /max-width:var\(--pl-inbox-card-max\)/, '最大宽度');
  assert.equal(/width:100%;max-width:none/.test(card), false, '不再一行一张');
  const cards = rule('pl-inbox-dock-cards');
  has(cards, /flex-direction:row|flex-wrap:wrap/, '流式换行'); has(cards, /align-content:flex-start/, '多行靠上'); has(cards, /justify-content:flex-start/, '左对齐');
  const narrow = rule('pl-inbox-dock.narrow');
  has(narrow, /--pl-inbox-card-min:100%;--pl-inbox-card-max:100%/, '窄视图卡片占满整行');
  /* 最小高度重算：细栏 36 + 筛选行 30 + 卡片区上下内边距 20 + 两张卡 194 */
  has(read('src/client/lib/inbox-dock.ts'), /barHeight: 36, minHeight: 280, defaultHeight: 372, maxHeightRatio: 0\.6/, '关键数值');
});
