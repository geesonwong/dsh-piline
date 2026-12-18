// v0.5 调整轮 38（2026-12-18 下午）：序号块左距计入色带、小人三态入场、Agent 头像/名字宽度、任务标题加大加粗、默认环境标题改小不加粗。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const here = new URL('../..', import.meta.url).pathname;
const read = (p) => readFileSync(`${here}${p}`, 'utf8');
const tasksCss = read('src/client/styles/tasks.css');
const tokensCss = read('src/client/styles/tokens.css');
const primitivesCss = read('src/client/styles/primitives.css');
const nodeTrackTsx = read('src/client/features/tasks/NodeTrack.tsx');

test('轮 38 源码口径：标题提权与字号、头像/名字宽度、序号块左距、环节标题默认 sm/400', () => {
  const tt = /(?:^|\n)\.pl-root \.pl-tt-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const tc = /(?:^|\n)\.pl-root \.pl-tc-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const pipe = /(?:^|\n)\.pl-pipe-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const cell = /(?:^|\n)\.pl-track-cell\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const hover = /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const name = /(?:^|\n)\.pl-track-name\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const seq = /(?:^|\n)\.pl-track-seq-ava\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(tt, /font-size:var\(--pl-font-lg\);font-weight:700/, '调整 39：任务列表标题 lg/700，且 .pl-root 提权压过 button 基础样式');
  assert.match(tc, /font-size:var\(--pl-font-md\);font-weight:650/, '任务卡片视图任务名 md/650，且 .pl-root 提权真正生效');
  assert.match(pipe, /font-size:var\(--pl-font-xs\);font-weight:650/, '流水线卡片任务名 xs/650');
  assert.match(cell, /--pl-track-name-fs:var\(--pl-font-sm\);--pl-track-name-fw:400/, '默认环节标题 sm/400（改小、不加粗）');
  assert.match(hover, /--pl-track-name-fs:var\(--pl-font-lg\);--pl-track-name-fw:700/, '展示态环节标题 lg/700');
  assert.match(name, /font-size:var\(--pl-track-name-fs\);font-weight:var\(--pl-track-name-fw\)/, '环节标题引用分状态变量');
  assert.match(tokensCss, /--pl-track-left-w:40px; --pl-track-avatar:40px/, '调整 40：展示态左栏宽 40px、头像 40px');
  assert.match(tokensCss, /--pl-track-card-h-expanded:117px/, '展开高度 117px');
  assert.match(seq, /left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\)/, '序号块左距让开色带与边框');
  assert.match(tasksCss, /\.pl-track-runner\.is-enter-start\{transition:none\}/, '起点阶段关闭常规过渡');
  assert.match(tasksCss, /\.pl-track-owner\{[^}]*text-overflow:ellipsis/, '调整 40：第二行 Agent 名字超长省略');
  assert.match(nodeTrackTsx, /<div className="pl-track-sub">[\s\S]*?className="pl-track-owner"[\s\S]*?<span className="pl-track-status">/, '调整 40：名字在第二行、状态标签左侧');
  assert.match(tokensCss, /--pl-runner-terminal-enter-ease:linear\(0, 0\.75 60%,/, '调整 39：终态入场匀速再减速到 0');
  assert.equal((nodeTrackTsx.match(/<Avatar agent=\{(?:humanOwner|who)\} size=\{40\} \/>/g) || []).length, 2, '两处头像都改为 40px');
  assert.ok(!nodeTrackTsx.includes('size={28}') && !nodeTrackTsx.includes('size={32}'), '不再残留 28/32px 头像');
  assert.ok(!nodeTrackTsx.includes('className="nm2"'), '左栏不再渲染名字');
});

test('轮 38/40 渲染实测：计算字号字重、展示态左栏 40px / 头像 40px 且左=上边距、Geeson 名字在第二行状态左侧不截断、runner 入场过渡时长', (t) => {
  const candidates = [
    process.env.CHROME_HEADLESS_PATH,
    '/Users/geeson/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  const chromium = candidates.find((p) => existsSync(p));
  if (!chromium) { t.skip('未找到 headless Chromium，跳过渲染实测'); return; }
  const dir = mkdtempSync(join(tmpdir(), 'piline-round38-'));
  try {
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>${tokensCss}\n${primitivesCss}\n${tasksCss}
.pl-track-cell.is-active{animation:none!important}</style>
<style>html,body{margin:0;padding:0}</style></head>
<body><div class="pl-root" data-pl-theme="light" style="height:auto">
  <button class="pl-tt-title" id="tt">T015 整体代码量压缩重构</button>
  <button class="pl-tc-title" id="tc">T015 整体代码量压缩重构</button>
  <span class="pl-pipe-title" id="pipe">T015 整体代码量压缩重构</span>
  <div class="pl-track"><div class="pl-track-scroll"><div class="pl-track-inner"><div class="pl-track-cells" style="width:900px">
    <div class="pl-track-cell tone-current" id="card-default" style="width:200px;left:0px">
      <div class="pl-track-left">
        <span class="pl-track-seq-ava" aria-hidden="true">1</span>
        <button type="button" class="pl-track-person"><span class="pl-track-ava"><span></span></span></button>
      </div>
      <div class="pl-track-right"><div class="pl-track-head"><span class="pl-track-name" id="name-default">环节一</span></div></div>
    </div>
    <div class="pl-track-cell tone-current is-active" id="card-active" style="width:300px;left:220px">
      <div class="pl-track-left">
        <span class="pl-track-seq-ava" aria-hidden="true">1</span>
        <button type="button" class="pl-track-person">
          <span class="pl-track-ava" id="ava-active"><span></span></span>
        </button>
      </div>
      <div class="pl-track-right">
        <div class="pl-track-head"><span class="pl-track-name" id="name-active">环节一</span></div>
        <div class="pl-track-sub">
          <button type="button" class="pl-track-owner" id="owner">Geeson</button>
          <span class="pl-track-status" id="status"><span class="pl-track-dot"></span><span class="pl-track-status-txt">未执行</span></span>
        </div>
      </div>
    </div>
  </div></div></div></div>
  <div class="pl-track-runner is-entering" id="runner-run"></div>
  <div class="pl-track-runner is-entering-terminal" id="runner-term"></div>
  <div class="pl-track-runner is-enter-start" id="runner-start"></div>
</div><pre id="out"></pre>
<script>
const g = (id) => getComputedStyle(document.getElementById(id));
const owner = document.getElementById('owner');
const statusEl = document.getElementById('status');
const cardActive = document.getElementById('card-active');
const cardRect = cardActive.getBoundingClientRect();
const leftActive = document.getElementById('card-active').querySelector('.pl-track-left').getBoundingClientRect();
const ava = document.getElementById('ava-active').getBoundingClientRect();
const ownerRect = owner.getBoundingClientRect();
const statusRect = statusEl.getBoundingClientRect();
document.getElementById('out').textContent = JSON.stringify({
  tt: { size: g('tt').fontSize, weight: g('tt').fontWeight },
  tc: { size: g('tc').fontSize, weight: g('tc').fontWeight },
  pipe: { size: g('pipe').fontSize, weight: g('pipe').fontWeight },
  nameDefault: { size: g('name-default').fontSize, weight: g('name-default').fontWeight },
  nameActive: { size: g('name-active').fontSize, weight: g('name-active').fontWeight },
  leftWidth: leftActive.width,
  avatar: { width: ava.width, height: ava.height, leftGap: ava.left - cardRect.left, topGap: ava.top - cardRect.top },
  owner: { text: owner.textContent, width: ownerRect.width, scrollWidth: owner.scrollWidth, clientWidth: owner.clientWidth, left: ownerRect.left - cardRect.left, top: ownerRect.top - cardRect.top },
  status: { left: statusRect.left - cardRect.left, top: statusRect.top - cardRect.top },
  expandedHeight: document.getElementById('card-active').getBoundingClientRect().height,
  runnerRun: g('runner-run').transitionDuration,
  runnerTerm: g('runner-term').transitionDuration,
  runnerTermEase: g('runner-term').transitionTimingFunction,
  runnerStart: g('runner-start').transitionDuration,
});
</script></body></html>`;
    const file = join(dir, 'round38.html');
    writeFileSync(file, html);
    const dump = execFileSync(chromium, ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--dump-dom', pathToFileURL(file).href], { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] });
    const raw = /<pre id="out">([\s\S]*?)<\/pre>/.exec(dump)?.[1];
    assert.ok(raw && raw.trim(), `未能从 Chromium dump-dom 取到读数（输出长度 ${dump.length}）`);
    const r = JSON.parse(raw);
    assert.deepEqual(r.tt, { size: '14px', weight: '700' }, '调整 39：任务列表标题计算值 14px/700');
    assert.deepEqual(r.tc, { size: '12.5px', weight: '650' }, '任务卡片视图任务名计算值 12.5px/650');
    assert.deepEqual(r.pipe, { size: '10.5px', weight: '650' }, '流水线任务名计算值 10.5px/650');
    assert.deepEqual(r.nameDefault, { size: '11.5px', weight: '400' }, '默认环节标题计算值 11.5px/400');
    assert.deepEqual(r.nameActive, { size: '14px', weight: '700' }, '展示态环节标题计算值 14px/700');
    assert.ok(Math.abs(r.leftWidth - 40) < 0.01, `展示态左栏宽 40px，实测 ${r.leftWidth}`);
    assert.ok(Math.abs(r.avatar.width - 40) < 0.01 && Math.abs(r.avatar.height - 40) < 0.01, `头像 40×40，实测 ${r.avatar.width}×${r.avatar.height}`);
    assert.ok(Math.abs(r.avatar.leftGap - r.avatar.topGap) < 0.5, `展示态头像左边距 = 上边距（left=${r.avatar.leftGap}, top=${r.avatar.topGap}）`);
    assert.ok(Math.abs(r.avatar.leftGap - 11) < 0.5, `展示态头像到卡片左外缘 11px（内边距 10 + 边框 1），实测 ${r.avatar.leftGap}`);
    assert.equal(r.owner.text, 'Geeson');
    assert.ok(r.owner.scrollWidth <= r.owner.clientWidth + 0.5, `名字 Geeson 不被截断（scrollWidth=${r.owner.scrollWidth} clientWidth=${r.owner.clientWidth} width=${r.owner.width}）`);
    assert.ok(r.owner.left > r.avatar.leftGap + 40, `调整 40：名字位于头像右侧的右栏，实测 name.left=${r.owner.left}`);
    assert.ok(r.owner.left < r.status.left, `调整 40：名字在状态标签左侧（name=${r.owner.left}, status=${r.status.left}）`);
    assert.ok(r.owner.top > 30 && Math.abs(r.owner.top - r.status.top) < 2, `名字与状态标签同在第二行（name.top=${r.owner.top}, status.top=${r.status.top}）`);
    assert.ok(Math.abs(r.expandedHeight - 117) < 0.01, `展示态高度 117px，实测 ${r.expandedHeight}`);
    assert.equal(r.runnerRun, '1s', '奔跑入场过渡 1 秒');
    assert.equal(r.runnerTerm, '0.2s', '终态入场过渡 0.2 秒');
    assert.ok(r.runnerTermEase.startsWith('linear('), `终态入场使用 linear() 分段缓动，实测 ${r.runnerTermEase}`);
    assert.equal(r.runnerStart, '0s', '起点阶段关闭过渡');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
