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
  assert.match(desc, /flex:0 0 100%/, '调整 29：文档流里占满一行，左缘 = 卡片内边距');
  assert.match(desc, /line-height:var\(--pl-track-desc-lh\)/, '调整 29：行高走令牌（1.5）');
  assert.match(tokensCss, /--pl-track-desc-lh:1\.5/, '调整 29：说明行高 1.5');
  assert.match(desc, /font-size:var\(--pl-font-sm\)/, '调整 29：说明字号 sm');
  assert.ok(!/max-height/.test(desc), '调整 29：不再用 max-height 收起');
  assert.match(rule('pl-track-extra'), /flex:0 0 100%/, '调整 29：追加行同为文档流一行');
  for (const k of ['tasks.track.duration']) assert.equal(typeof dict.zh[k], 'string') && assert.equal(typeof dict.en[k], 'string');
  assert.deepEqual([dict.zh['tasks.track.duration'], dict.en['tasks.track.duration']], ['耗时 {d}', 'Duration {d}']);
  assert.equal(dict.zh['tasks.track.notStarted'], undefined, '调整 22：「未开始」文案键已删除');
  assert.equal(dict.meta.totals.zh, Object.keys(dict.zh).length);
  assert.equal(dict.meta.totals.en, Object.keys(dict.en).length);
});

test('调整 21 B3：第一行加大一档，第一二行 ≈ 头像+名字；第三行在头像+名字之下；展开高度容纳五行', () => {
  const head = rule('pl-track-head'), name = rule('pl-track-name');
  assert.match(head, /height:24px/);
  assert.match(name, /font-size:var\(--pl-track-name-fs\);font-weight:var\(--pl-track-name-fw\)[^}]*line-height:24px/, '调整 38：第一行字号与字重分状态切换');
  assert.match(rule('pl-track-cell'), /--pl-track-name-fs:var\(--pl-font-sm\);--pl-track-name-fw:400/, '调整 38：默认 sm/400（改小、不加粗）');
  assert.match(/\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(tasksCss)?.[1] || '', /--pl-track-name-fs:var\(--pl-font-lg\);--pl-track-name-fw:700/, '展示 lg/700');
  const pad = num(/--pl-track-pad:(\d+)px/), ava = num(/--pl-track-avatar:(\d+)px/), h = num(/--pl-track-card-h:(\d+)px/), hx = num(/--pl-track-card-h-expanded:(\d+)px/);
  const rows12 = 24 + 2 + 17, leftCol = ava + 1 + 12;
  assert.ok(Math.abs(rows12 - leftCol) <= 2, `第一二行 ${rows12}px ≈ 头像+名字 ${leftCol}px`);
  /* 调整 29：第三行与说明改为文档流，落在左右两栏之下、卡片内边距之内 */
  assert.match(rule('pl-track-cell'), /flex-wrap:wrap;gap:1px var\(--pl-track-col-gap\)/, '调整 29/37：可折行，折行行距 1px');
  assert.match(rule('pl-track-extra'), /flex:0 0 100%/, '第三行占满一行');
  assert.match(rule('pl-track-desc'), /flex:0 0 100%/, '说明占满一行');
  /* 调整 38：第一行高度取左右两栏较高者（左栏 28px 头像 + 名字 41px < 右栏两行 43px），并计入 2px 上下边框。 */
  const firstH = Math.max(rows12, leftCol), extraH = 1 + 17, descH = 1 + 34.5, border = 2, bottom = pad + firstH + extraH + descH + 8 + border;
  assert.ok(hx >= bottom, `展开高度 ${hx}px ≥ 五行底 ${bottom}px`);
  assert.ok(hx - bottom <= 1, `五行底下只留 ${hx - bottom}px（向上取整到整数像素）`);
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
  assert.match(rule('pl-track-cell'), /transform:rotate\(0deg\)[^}]*transform-origin:0 50%/, '默认摆正，原点在左侧中点，无下沉量');
});

test('调整 21 B4/26（调整 34/36）：序号块透明底、1px 边框、字色随主题，字号加粗走令牌；减少动态下说明与切换都不过渡', () => {
  const seq = rule('pl-track-seq-ava');
  assert.match(seq, /background:transparent/, '调整 34：透明底');
  assert.match(seq, /border:var\(--pl-badge-border\) solid currentColor/, '调整 34/35：1px 边框 = 字色');
  assert.match(seq, /font-size:var\(--pl-badge-fs\);font-weight:700/, '加粗，字号走共用令牌');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态下不过渡、不播掀卡动效');
});
