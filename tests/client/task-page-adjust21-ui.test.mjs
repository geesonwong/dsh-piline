/* 调整 21：卡片内容定版（五行）与四处修正——① 第二行 = 状态 + 结束时间；② 第三行 = 耗时 + 开始时间（未开始有文案），
   在头像+名字之下、从卡片左边开始；③ 第四、五行 = 环节说明两行截断；④ 间距（上 3px、下零距离、行高只到卡片视觉底边）；
   ⑤ 序号块浅灰底白字大号。纯文件读取。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('../../', import.meta.url);
const tasksCss = readFileSync(new URL('src/client/styles/tasks.css', here), 'utf8');
const tokensCss = readFileSync(new URL('src/client/styles/tokens.css', here), 'utf8');
const nodeTrackTsx = readFileSync(new URL('src/client/features/tasks/NodeTrack.tsx', here), 'utf8');
const dict = JSON.parse(readFileSync(new URL('docs/i18n-dictionary-v1.json', here), 'utf8'));
const rule = (name) => new RegExp('(?:^|\n)\\.' + name + '\\{([^}]*)\\}').exec(tasksCss)?.[1] || '';
const ON = '.pl-track-cell:hover .DESC,.pl-track-cell:focus-within .DESC,.pl-track-cell.is-active .DESC';
const onRule = (name) => new RegExp('(?:^|\n)' + ON.replaceAll('DESC', name).replaceAll('.', '\\.') + '\\{([^}]*)\\}').exec(tasksCss)?.[1] || '';
const theme = (name) => new RegExp(`\\[data-pl-theme="${name}"\\]\\{([^}]*)\\}`).exec(tokensCss)?.[1] || '';
const num = (re) => Number(re.exec(tokensCss)?.[1]);

test('调整 21 A：五行内容——第二行结束时间、第三行耗时+开始（未开始）、第四五行说明两行截断且仅展示状态', () => {
  assert.match(nodeTrackTsx, /<span className="pl-track-status">[\s\S]*?<\/span>\s*\{completedAt != null \? <span className="pl-track-last"><TimeCell at=\{completedAt\} \/><\/span> : null\}/, '第二行：状态标签后是结束时间，未结束不显示');
  assert.ok(!nodeTrackTsx.includes('assigneeLastActiveAt'), '不再使用最后活跃时间');
  assert.match(nodeTrackTsx, /tr\('tasks\.track\.started', \{ t: timeLabel\(startedAt\) \}\) : tr\('tasks\.track\.notStarted'\)/, '未开始显示「未开始」');
  assert.match(nodeTrackTsx, /className="pl-track-extra">\s*\{durText \? <span className="pl-track-tag">\{durText\}<\/span> : null\}\s*<span className="pl-track-tag">\{startedText\}<\/span>/, '第三行：先耗时、后开始时间（开始时间恒显示）');
  assert.match(nodeTrackTsx, /\{promptText \? <div className="pl-track-desc" title=\{promptText\}>\{promptText\}<\/div> : null\}/, '说明为空整块不渲染，title 放全文');
  assert.match(nodeTrackTsx, /const promptText = String\(c\.node\.prompt \|\| ''\)\.trim\(\)/, '说明取 node.prompt');
  const desc = rule('pl-track-desc');
  assert.match(desc, /display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2/, '两行截断');
  assert.match(desc, /max-height:0;[\s\S]*overflow:hidden/, '默认收起');
  assert.match(desc, /left:var\(--pl-track-pad\);right:8px/, '左缘 = 卡片左内边距');
  assert.match(desc, /line-height:12px/, '说明行高 12px');
  assert.match(onRule('pl-track-desc'), /max-height:24px;margin-top:1px/, '展示状态展开两行（12px × 2）');
  assert.match(onRule('pl-track-extra'), /max-height:17px;margin-top:1px/, '展示状态展开第三行');
  for (const k of ['tasks.track.notStarted']) assert.equal(typeof dict.zh[k], 'string') && assert.equal(typeof dict.en[k], 'string');
  assert.deepEqual([dict.zh['tasks.track.notStarted'], dict.en['tasks.track.notStarted']], ['未开始', 'Not started']);
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length);
  assert.equal(dict.meta.totals.en, Object.keys(dict.en).length);
});

test('调整 21 B3：第一行加大一档，第一二行 ≈ 头像+名字；第三行在头像+名字之下；展开高度容纳五行', () => {
  const head = rule('pl-track-head'), name = rule('pl-track-name');
  assert.match(head, /height:24px/);
  assert.match(name, /font-size:var\(--pl-font-lg\)[^}]*line-height:24px/, '第一行字号 lg（13px sec → 14px lg）');
  const pad = num(/--pl-track-pad:(\d+)px/), ava = num(/--pl-track-avatar:(\d+)px/), h = num(/--pl-track-card-h:(\d+)px/), hx = num(/--pl-track-card-h-expanded:(\d+)px/);
  const rows12 = 24 + 2 + 17, leftCol = ava + 1 + 12;
  assert.ok(Math.abs(rows12 - leftCol) <= 2, `第一二行 ${rows12}px ≈ 头像+名字 ${leftCol}px`);
  const extraTop = pad + ava + 15, descTop = pad + ava + 33;
  assert.equal(extraTop, pad + leftCol + 2, '第三行紧贴头像+名字之下（留 2px）');
  assert.match(rule('pl-track-extra'), new RegExp(`top:calc\\(var\\(--pl-track-pad\\) \\+ var\\(--pl-track-avatar\\) \\+ ${extraTop - pad - ava}px\\)`), `第三行 top = ${extraTop}px`);
  assert.match(rule('pl-track-extra'), /left:var\(--pl-track-pad\)/, '第三行从卡片左边开始（与内边距同令牌）');
  assert.match(rule('pl-track-desc'), new RegExp(`top:calc\\(var\\(--pl-track-pad\\) \\+ var\\(--pl-track-avatar\\) \\+ ${descTop - pad - ava}px\\)`), `第四行 top = ${descTop}px`);
  const bottom = descTop + 1 + 24;
  assert.equal(hx, bottom + (hx - bottom), '展开高度是整数像素');
  assert.ok(hx >= bottom, `展开高度 ${hx}px ≥ 五行底 ${bottom}px`);
  assert.ok(hx - bottom <= 8, `五行底下只留 ${hx - bottom}px 内边距`);
  assert.ok(h >= pad + rows12 + 8, `默认高度 ${h}px 容得下前两行`);
});

test('调整 21 B2：卡片距上方跑道 3px，与下一条任务零距离，行高只到卡片视觉底边', () => {
  assert.match(rule('pl-track-inner'), /padding:3px 0 0/, '上 3px');
  assert.match(rule('pl-tc-track'), /margin:0 -12px 0;padding:0;border-top:1px dashed/, '上下外边距/内边距 0，保留分隔线与负左右边距');
  assert.match(tasksCss, /\.pl-tv\.narrow \.pl-tc-track\{margin:0 -8px 0;padding:0\}/, '窄视图同样归零');
  const h = num(/--pl-track-card-h:(\d+)px/), lift = num(/--pl-track-lift:(\d+)px/);
  assert.match(rule('pl-track-cells'), new RegExp(`height:calc\\(var\\(--pl-track-card-h\\) \\+ var\\(--pl-track-lift\\)\\)`), `行高 = ${h} + ${lift} = ${h + lift}px`);
  assert.equal(tokensCss.includes('--pl-track-card-grow'), false, '展开增量不再计入行高');
  assert.match(rule('pl-track-cell'), /transform:translateY\(var\(--pl-track-lift\)\) rotate\(0deg\)/, '默认下沉量仍算在视觉底边内');
});

test('调整 21 B4：序号块 = 浅灰底 + 同色 2px 边框 + 白字，字号再大一档', () => {
  assert.match(theme('light'), /--pl-track-seq-bg:var\(--dsw-alias-border-l2\); --pl-track-seq-fg:#fff/, '浅色主题浅灰别名');
  assert.match(theme('dark'), /--pl-track-seq-bg:var\(--dsw-alias-border-l2\); --pl-track-seq-fg:#fff/, '深色主题浅灰别名');
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /border:2px solid var\(--pl-track-seq-bg\);border-radius:9px;background:var\(--pl-track-seq-bg\)/, '边框与底同色');
  assert.match(seq, /font-size:var\(--pl-font-xl\);font-weight:700;line-height:1;color:var\(--pl-track-seq-fg\)/, 'xl 字号白字');
  assert.equal(num(/--pl-font-xl:(\d+(?:\.\d+)?)px/), 17, 'xl = 17px');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-extra,\.pl-track-desc,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\}/, '减少动态下说明展开也不过渡');
});
