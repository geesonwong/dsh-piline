// v0.5 调整 14 守卫：样张 C 版式迁入生产 + 样张 A 的说明默认隐藏/悬停向下展开，默认倾斜 5deg 悬停摆正；文案与颜色全走字典/令牌。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('../..', import.meta.url).pathname;
const nodeTrackTsx = readFileSync(`${here}src/client/features/tasks/NodeTrack.tsx`, 'utf8');
const tasksCss = readFileSync(`${here}src/client/styles/tasks.css`, 'utf8');
const tokensCss = readFileSync(`${here}src/client/styles/tokens.css`, 'utf8');
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

const rule = (name) => {
  const m = new RegExp(`\\.${name}\\{([^}]*)\\}`).exec(tasksCss);
  assert.ok(m, `.${name} rule exists`);
  return m[1];
};

test('调整 14：卡片高度由 83 降到不含说明的 65px；展开 88px；倾斜 5deg 与色带 3px 均有令牌', () => {
  const hm = /--pl-track-card-h:(\d+(?:\.\d+)?)px/.exec(tokensCss);
  const em = /--pl-track-card-h-expanded:(\d+(?:\.\d+)?)px/.exec(tokensCss);
  assert.ok(hm && Number(hm[1]) === 65, '静止高度 65px（C 栅格去掉说明后的实际值）');
  assert.ok(em && Number(em[1]) === 88, '悬停/聚焦展开到 C 的完整 88px');
  assert.match(tokensCss, /--pl-track-tilt:5deg/, '默认倾斜角令牌 5deg');
  assert.match(tokensCss, /--pl-track-band-width:3px/, '状态色带宽度 3px');
  assert.match(tokensCss, /--pl-track-avatar:32px/);
  assert.match(tokensCss, /--pl-track-gap:8px/);
  assert.match(tokensCss, /--pl-track-left-w:32px/);
  assert.match(tokensCss, /--pl-track-text-quiet:color-mix\(in srgb,var\(--dsw-alias-label-secondary\)/, '缺失的 tertiary 文字色由现有次级文字色派生');
  assert.match(tokensCss, /--pl-track-card-shadow:0 4px 14px color-mix\(in srgb,var\(--dsw-alias-label-primary\)/, '卡片悬停阴影由现有主文字色派生');
  assert.match(tasksCss, /\.pl-track-cells\{[^}]*height:var\(--pl-track-card-h\)/);
});

test('调整 14：卡片默认 rotate(5deg)、底边中点为原点；悬停/聚焦/激活只向下增高并摆正，顶部不动', () => {
  const base = rule('pl-track-cell');
  assert.match(base, /position:absolute;top:0;/, '容器上沿固定在 top:0');
  assert.match(base, /height:var\(--pl-track-card-h\)/, '默认高度走 65px 令牌');
  assert.match(base, /padding:10px calc\(var\(--pl-track-cover,0px\) \+ 8px\) 8px 10px/, 'C 的 10/8 内边距与右侧让位区；左/上同为 10px');
  assert.match(base, /border:1px solid var\(--dsw-alias-border-l1\)/);
  assert.match(base, /border-radius:var\(--pl-radius-3\)/, 'C 的 12px 圆角走现有 radius-3');
  assert.match(base, /overflow:hidden/);
  assert.match(base, /transform:rotate\(var\(--pl-track-tilt\)\)/, '默认倾斜使用令牌');
  assert.match(base, /transform-origin:50% 100%/, '变换原点为卡片底边中点');
  assert.match(base, /transition:[^}]*height var\(--pl-dur-2\)/, '高度按 200ms 过渡');
  assert.ok(!/(^|;)opacity\s*:/.test(base), '卡片不使用 opacity');
  assert.match(tasksCss, /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*height:var\(--pl-track-card-h-expanded\)[^}]*box-shadow:var\(--pl-track-card-shadow\)[^}]*transform:rotate\(0deg\)/, '悬停/聚焦/激活增高并摆正');
  assert.match(tasksCss, /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*padding-right:8px/, '悬停/聚焦/激活时不再预留叠压让位区');
  assert.ok(!/\.pl-track-cell:hover[^{]*\{[^}]*translateY/.test(tasksCss), '悬停不得向上平移（展开只向下）');
  assert.match(tasksCss, /\.pl-track-cell::before\{[^}]*width:var\(--pl-track-band-width\)/, '左侧 3px 色带');
  assert.match(tasksCss, /\.pl-track-cell:hover \.pl-track-desc,\.pl-track-cell:focus-within \.pl-track-desc,\.pl-track-cell\.is-active \.pl-track-desc\{[^}]*max-height:26px;margin:1px 0 0/, '说明在悬停/聚焦/激活时露出两行');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-desc\{transition:none\}\}/, '减少动效时关闭过渡');
});

test('调整 14：说明默认隐藏（max-height:0），两行截断；卡片颜色全部来自令牌/color-mix', () => {
  const desc = rule('pl-track-desc');
  assert.match(desc, /max-height:0/, '默认不占高度');
  assert.match(desc, /-webkit-line-clamp:2/);
  assert.match(desc, /line-height:13px/);
  assert.match(desc, /font-size:var\(--pl-font-xs\)/);
  assert.ok(!/(^|;)opacity\s*:/.test(desc), '说明收起也不用 opacity');
  const cellRules = (tasksCss.match(/\.pl-track-cell[^{]*\{[^}]*\}/g) || []).join('\n');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(cellRules), '卡片规则不得硬编码颜色');
  const cardBlock = tasksCss.slice(tasksCss.indexOf('.pl-track-cell{'), tasksCss.indexOf('.pl-track-runway{'));
  assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(cardBlock), '卡片样式块不得硬编码颜色');
  assert.match(cardBlock, /var\(--dsw-alias-label-primary\)/, '激活文字走主文字色');
  assert.match(cardBlock, /var\(--pl-track-text-quiet\)/, '非活跃文字走派生令牌');
  assert.match(cardBlock, /var\(--pl-track-card-muted-bg\)/, '非活跃底色走现有派生令牌');
});

test('调整 14：C 的三行结构与悬停/键盘焦点状态切换均已接入 NodeTrack', () => {
  assert.match(nodeTrackTsx, /const \[focusedId, setFocusedId\] = useState<string \| null>\(null\)/);
  assert.match(nodeTrackTsx, /const activeId = hoveredId \?\? focusedId/);
  assert.match(nodeTrackTsx, /activeId === c\.id \? ' is-active' : ''/, '说明/样式展开由悬停或焦点状态切换 is-active');
  assert.match(nodeTrackTsx, /onMouseEnter=\{\(\) => setHoveredId\(c\.id\)\}/);
  assert.match(nodeTrackTsx, /onMouseLeave=\{\(\) => setHoveredId\(prev => \(prev === c\.id \? null : prev\)\)\}/);
  assert.match(nodeTrackTsx, /onFocus=\{\(\) => setFocusedId\(c\.id\)\}/);
  assert.match(nodeTrackTsx, /onBlur=\{e => \{[\s\S]*?e\.currentTarget\.contains\(e\.relatedTarget as Node \| null\)[\s\S]*?setFocusedId/, '键盘焦点离开卡片才收起');
  assert.match(nodeTrackTsx, /zIndex: activeId === c\.id \? layout\.topZ : box\.z/, '悬停/聚焦升到最高层');
  assert.match(nodeTrackTsx, /const cover = trackCardCover\(layout\.boxes, i\)/);
  assert.match(nodeTrackTsx, /'--pl-track-cover': `\$\{cover\}px`/);
  assert.match(nodeTrackTsx, /className="pl-track-left">\{person\}<\/div>/, '保持左栏头像+名字');
  assert.match(nodeTrackTsx, /<Avatar agent=\{who\} size=\{32\} \/>/);
  assert.match(nodeTrackTsx, /className="pl-track-head"[\s\S]*?pl-track-seq[\s\S]*?pl-track-name[\s\S]*?pl-track-role[\s\S]*?pl-track-pill[\s\S]*?pl-track-dot[\s\S]*?pl-track-status-txt/, '头行：阶段码/阶段名/角色/状态药丸');
  assert.match(nodeTrackTsx, /className="pl-track-meta"[\s\S]*?pl-track-sess[\s\S]*?pl-track-tag pl-track-facts[\s\S]*?pl-track-tag pl-track-last[\s\S]*?<TimeCell/, '元信息：会话小标/开工耗时/最近活跃');
  assert.match(nodeTrackTsx, /className="pl-track-sess-ico"[\s\S]*?M2 1\.2 6\.6 4 2 6\.8Z/, '执行中会话三角图标');
  assert.match(nodeTrackTsx, /strokeDasharray=\{sessionStatus === 'planned' \? '1\.5 1\.5' : undefined\}/, '待开始会话虚线圆图标');
  assert.match(nodeTrackTsx, /className="pl-track-tag pl-track-last"[\s\S]*?tr\('tasks\.track\.lastActive'\)[\s\S]*?<TimeCell/, '最近活跃文案走字典');
  assert.ok(nodeTrackTsx.includes('tasks.track.humanSelf') && nodeTrackTsx.includes('tasks.track.noSession'), '保留人工自处理与无会话提示');
  assert.ok(!nodeTrackTsx.includes('02:14') && !nodeTrackTsx.includes('已用 6 分钟'), '不照搬样张假数据');
  assert.ok(!/\b(?:执行中|待回复|已阻塞|已暂停|已完成|待开始|不执行|执行中会话|轮次间|待开始会话|最近活跃)\b/.test(nodeTrackTsx.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), '组件代码不硬编码中文文案');
});

test('调整 14：卡片状态词与会话状态词走共享词表，不自造同义词；开工与最近活跃文案逐字进中英字典', () => {
  // Lead 验收修正：卡片曾自造一套状态词（执行中/待回复/已阻塞/不执行…），与共享词表（进行中/待确认/受阻/未执行…）不一致，已改回共享词表。
  const sharedNode = {
    not_started: 'canvas.nodeStatus.todo', todo: 'canvas.nodeStatus.todo', ready: 'canvas.nodeStatus.ready',
    running: 'canvas.nodeStatus.running', awaiting: 'canvas.nodeStatus.awaiting', blocked: 'canvas.nodeStatus.stuck',
    stuck: 'canvas.nodeStatus.stuck', paused: 'canvas.nodeStatus.paused', completed: 'canvas.nodeStatus.done',
    done: 'canvas.nodeStatus.done', unexecuted: 'canvas.nodeStatus.unexecuted', terminated: 'canvas.nodeStatus.terminated',
  };
  for (const [st, key] of Object.entries(sharedNode)) {
    assert.ok(dict.zh[key] && dict.en[key], `shared word ${key} exists`);
    assert.match(nodeTrackTsx, new RegExp(`${st}: '${key.replace(/\./g, '\\.')}'`), `card status ${st} uses shared word`);
  }
  assert.match(nodeTrackTsx, /const sessionKey = SESSION_STATUS_LABEL\[sessionStatus as keyof typeof SESSION_STATUS_LABEL\]/, 'session word comes from the shared map only');
  for (const gone of ['tasks.track.statusRunning', 'tasks.track.statusAwaiting', 'tasks.track.statusBlocked', 'tasks.track.statusPaused',
    'tasks.track.statusCompleted', 'tasks.track.statusNotStarted', 'tasks.track.statusUnexecuted',
    'tasks.track.sessionRunning', 'tasks.track.sessionIdle', 'tasks.track.sessionPlanned']) {
    assert.equal(dict.zh[gone], undefined, `${gone} removed`);
    assert.ok(!nodeTrackTsx.includes(gone), `${gone} not referenced`);
  }
  assert.equal(dict.zh['tasks.track.started'], '{t} 开工');
  assert.equal(dict.zh['tasks.track.lastActive'], '最近活跃');
  assert.equal(dict.meta.totals.zh, 1005);
  assert.equal(dict.meta.totals.en, 1005);
});
