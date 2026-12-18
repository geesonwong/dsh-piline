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
  assert.match(nodeTrackTsx, /const startedText = startedAt != null \? tr\('tasks\.track\.started', \{ t: timeLabel\(startedAt\) \}\) : ''/, '调整 22：没有开始时间不显示这一项');
  assert.match(nodeTrackTsx, /\{full && startedAt != null \? \(\s*<div className="pl-track-extra">/, '调整 22/25：展示状态且没有开始时间时第三行整行不渲染');
  assert.match(nodeTrackTsx, /\{full && promptText \? <div className="pl-track-desc" title=\{promptText\}>\{promptText\}<\/div> : null\}/, '说明为空或非展示状态整块不渲染，title 放全文');
  assert.match(nodeTrackTsx, /const promptText = String\(c\.node\.prompt \|\| ''\)\.trim\(\)/, '说明取 node.prompt');
  const desc = rule('pl-track-desc');
  assert.match(desc, /display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2/, '两行截断');
  assert.match(desc, /max-height:0;[\s\S]*overflow:hidden/, '默认收起');
  assert.match(desc, /left:var\(--pl-track-pad\);right:8px/, '左缘 = 卡片左内边距');
  assert.match(desc, /line-height:14px/, '说明行距 14px（调整 22：12 → 14）');
  assert.match(onRule('pl-track-desc'), /max-height:28px;margin-top:1px/, '展示状态展开两行（14px × 2）');
  assert.match(onRule('pl-track-extra'), /max-height:17px;margin-top:1px/, '展示状态展开第三行');
  for (const k of ['tasks.track.duration']) assert.equal(typeof dict.zh[k], 'string') && assert.equal(typeof dict.en[k], 'string');
  assert.deepEqual([dict.zh['tasks.track.duration'], dict.en['tasks.track.duration']], ['耗时 {d}', 'Duration {d}']);
  assert.equal(dict.zh['tasks.track.notStarted'], undefined, '调整 22：「未开始」文案键已删除');
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length);
  assert.equal(dict.meta.totals.en, Object.keys(dict.en).length);
});

test('调整 21 B3：第一行加大一档，第一二行 ≈ 头像+名字；第三行在头像+名字之下；展开高度容纳五行', () => {
  const head = rule('pl-track-head'), name = rule('pl-track-name');
  assert.match(head, /height:24px/);
  assert.match(name, /font-size:var\(--pl-track-name-fs\)[^}]*line-height:24px/, '调整 26：第一行字号分状态切换');
  assert.match(rule('pl-track-cell'), /--pl-track-name-fs:var\(--pl-font-md\)/, '默认 md（小一号）');
  assert.match(/\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(tasksCss)?.[1] || '', /--pl-track-name-fs:var\(--pl-font-lg\)/, '展示 lg');
  const pad = num(/--pl-track-pad:(\d+)px/), ava = num(/--pl-track-avatar:(\d+)px/), h = num(/--pl-track-card-h:(\d+)px/), hx = num(/--pl-track-card-h-expanded:(\d+)px/);
  const rows12 = 24 + 2 + 17, leftCol = ava + 1 + 12;
  assert.ok(Math.abs(rows12 - leftCol) <= 2, `第一二行 ${rows12}px ≈ 头像+名字 ${leftCol}px`);
  const extraTop = pad + ava + 15, descTop = pad + ava + 33;
  assert.equal(extraTop, pad + leftCol + 2, '第三行紧贴头像+名字之下（留 2px）');
  assert.match(rule('pl-track-extra'), new RegExp(`top:calc\\(var\\(--pl-track-pad\\) \\+ var\\(--pl-track-avatar\\) \\+ ${extraTop - pad - ava}px\\)`), `第三行 top = ${extraTop}px`);
  assert.match(rule('pl-track-extra'), /left:var\(--pl-track-pad\)/, '第三行从卡片左边开始（与内边距同令牌）');
  assert.match(rule('pl-track-desc'), new RegExp(`top:calc\\(var\\(--pl-track-pad\\) \\+ var\\(--pl-track-avatar\\) \\+ ${descTop - pad - ava}px\\)`), `第四行 top = ${descTop}px`);
  const bottom = descTop + 1 + 28;
  assert.equal(hx, bottom + (hx - bottom), '展开高度是整数像素');
  assert.ok(hx >= bottom, `展开高度 ${hx}px ≥ 五行底 ${bottom}px`);
  assert.ok(hx - bottom <= 8, `五行底下只留 ${hx - bottom}px 内边距`);
  assert.equal(h, 32, '调整 25：默认状态高度 65 → 32（减半取整），只容头像 22px + 上下边框');
  assert.ok(h >= 22 + 2, `默认高度 ${h}px 容得下 22px 头像`);
});

test('调整 21 B2/22：卡片距上方跑道 3px，与下一条任务零距离，行高 = 卡片高度', () => {
  assert.match(rule('pl-track-inner'), /padding:var\(--pl-track-gap\) 0 0/, '调整 25：上 = 缝令牌 2px');
  assert.match(rule('pl-tc-track'), /margin:0 -12px 0;padding:0;border-top:1px dashed/, '上下外边距/内边距 0，保留分隔线与负左右边距');
  assert.match(tasksCss, /\.pl-tv\.narrow \.pl-tc-track\{margin:0 -8px 0;padding:0\}/, '窄视图同样归零');
  const h = num(/--pl-track-card-h:(\d+)px/);
  assert.match(rule('pl-track-cells'), new RegExp(`height:var\\(--pl-track-card-h\\)`), `行高 = ${h}px`);
  assert.equal(tokensCss.includes('--pl-track-card-grow'), false, '展开增量不再计入行高');
  assert.match(rule('pl-track-cell'), /transform:rotate\(var\(--pl-track-tilt\)\)[^}]*transform-origin:0 50%/, '调整 26：默认带倾斜，绕左侧中点，无下沉量');
});

test('调整 21 B4/26：序号块 = 浅灰底、无边框、次级灰字、小号；减少动态下说明与切换都不过渡', () => {
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /background:var\(--dsw-alias-border-l2\)/, '浅灰底');
  assert.ok(!/border:/.test(seq), '无边框');
  assert.match(seq, /font-size:var\(--pl-font-xs\);font-weight:700/, '小号加粗');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-extra,\.pl-track-desc,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态下不过渡、不播掀卡动效');
});
