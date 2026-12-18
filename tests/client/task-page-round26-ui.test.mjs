// v0.5 调整轮 26（2026-12-18 下午，轮 38 更新）：表格不被裁、底部留白进滚动区、展示态左栏不再撑满、RunnerClip 稳态层不交叉淡入、列表标题加大加粗。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const here = new URL('../..', import.meta.url).pathname;
const tasksCss = readFileSync(`${here}src/client/styles/tasks.css`, 'utf8');
const tokensCss = readFileSync(`${here}src/client/styles/tokens.css`, 'utf8');
const primitivesCss = readFileSync(`${here}src/client/styles/primitives.css`, 'utf8');
const tasksView = readFileSync(`${here}src/client/features/tasks/TasksView.tsx`, 'utf8');
const runnerClip = readFileSync(`${here}src/client/features/tasks/RunnerClip.tsx`, 'utf8');

test('轮 26 ①：任务表格外层放开裁切，表格后是同高留白元素（滚动容器内真实内容）', () => {
  assert.match(tasksView, /className="pl-card pl-ttable-card"/, '表格外层带 pl-ttable-card');
  assert.match(tasksCss, /\.pl-card\.pl-ttable-card\{overflow:visible\}/, '表格外层不再 overflow:hidden');
  assert.match(tasksCss, /\.pl-ttable-reserve\{flex:0 0 auto;height:var\(--pl-track-bottom-reserve\);pointer-events:none\}/, '表格后留白 = 底部预留令牌');
  assert.match(tasksView, /<div className="pl-ttable-reserve" aria-hidden="true" \/>/, '留白元素渲染在表格后');
  assert.match(tasksCss, /\.pl-task-group\{padding-bottom:var\(--pl-track-bottom-reserve\)/, '卡片视图分组仍留出底部空间');
  assert.ok(!/\.pl-tv\{padding-bottom:var\(--pl-track-bottom-reserve\)\}/.test(tasksCss), '受约束的 .pl-tv 不再用 padding 充当滚动留白');
});

test('轮 26/38 ②③：默认态序号块绝对定位钉在卡片 padding box（左距让开色带与边框）；展示态左内边距 = 上内边距、左栏回内容高度且靠左上', () => {
  const base = /\.pl-track-cell\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(base, /padding:var\(--pl-track-pad-compact\) 8px var\(--pl-track-pad-compact\) var\(--pl-track-pad-compact\)/, '默认态上/下/左同一个令牌');
  assert.match(base, /height:var\(--pl-track-card-h\)/, '默认高度 32px');
  assert.match(tasksCss, /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{[^}]*padding:var\(--pl-track-pad\) 8px 8px var\(--pl-track-pad\)/, '展示态左 = 上 = --pl-track-pad');
  assert.match(tasksCss, /\.pl-track-cell:hover \.pl-track-left,\.pl-track-cell:focus-within \.pl-track-left,\.pl-track-cell\.is-active \.pl-track-left\{justify-content:flex-start;height:auto;align-self:flex-start\}/, '展示态左栏按内容高度排、靠左上');
  assert.match(tokensCss, /--pl-track-card-h-expanded:117px/, '展开高度 117px（首行 43px + 第三行 + 两行说明）');
  const seq = /(?:^|\n)\.pl-track-seq-ava\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(seq, /position:absolute;left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\);box-sizing:border-box;flex:none;width:var\(--pl-badge-h\);height:var\(--pl-badge-h\)/, '序号块绝对定位钉在卡片 padding box 左上，左距让开色带与边框，宽高 = 徽标令牌');
  const left = /(?:^|\n)\.pl-track-left\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.ok(!/position:relative/.test(left), '左栏去掉 position:relative，不再作绝对定位基准');
  assert.match(left, /flex:0 0 var\(--pl-track-left-w\)/, '左栏保留 flex-basis 占位，标题仍从它右边开始');
  assert.match(tasksCss, /\.pl-track-cell:not\(:hover\):not\(:focus-within\):not\(\.is-active\) \.pl-track-left\{flex-basis:var\(--pl-track-seq-size\)\}/, '默认态左栏占位 20px');
});

test('轮 38 ② 渲染几何：真实卡片 DOM 下序号块到卡片上、下与色带右缘的视觉距离相等且为 6px', (t) => {
  const candidates = [
    process.env.CHROME_HEADLESS_PATH,
    '/Users/geeson/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  const chromium = candidates.find((p) => existsSync(p));
  if (!chromium) { t.skip('未找到 headless Chromium，跳过渲染几何检查'); return; }
  const dir = mkdtempSync(join(tmpdir(), 'piline-seq-geo-'));
  try {
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>${tokensCss}\n${primitivesCss}\n${tasksCss}</style>
<style>html,body{margin:0;padding:0}</style></head>
<body><div class="pl-root" data-pl-theme="light">
  <div class="pl-track"><div class="pl-track-scroll"><div class="pl-track-inner"><div class="pl-track-cells" style="width:600px">
    <div class="pl-track-cell tone-current" id="card" style="width:200px;left:0px">
      <div class="pl-track-left">
        <span class="pl-track-seq-ava" id="seq" aria-hidden="true">1</span>
        <button type="button" class="pl-track-person"><span class="pl-track-ava"><span></span></span></button>
      </div>
      <div class="pl-track-right">
        <div class="pl-track-head"><span class="pl-track-name" title="环节一">环节一</span></div>
      </div>
    </div>
  </div></div></div></div>
</div><pre id="geo"></pre>
<script>
const cardEl = document.getElementById('card');
const card = cardEl.getBoundingClientRect();
const seq = document.getElementById('seq').getBoundingClientRect();
const borderLeft = parseFloat(getComputedStyle(cardEl).borderLeftWidth);
const bandWidth = parseFloat(getComputedStyle(cardEl, '::before').width);
const bandRight = card.left + borderLeft + bandWidth;
document.getElementById('geo').textContent = JSON.stringify({
  card: { top: card.top, left: card.left, bottom: card.bottom, width: card.width, height: card.height, borderLeft, bandWidth },
  seq: { top: seq.top, left: seq.left, bottom: seq.bottom, width: seq.width, height: seq.height },
  top: seq.top - card.top,
  leftOuter: seq.left - card.left,
  left: seq.left - bandRight,
  bottom: card.bottom - seq.bottom,
});
</script></body></html>`;
    const file = join(dir, 'geo.html');
    writeFileSync(file, html);
    const dump = execFileSync(chromium, ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--dump-dom', pathToFileURL(file).href], { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] });
    const raw = /<pre id="geo">([\s\S]*?)<\/pre>/.exec(dump)?.[1];
    assert.ok(raw && raw.trim(), `未能从 Chromium dump-dom 取到几何读数（输出长度 ${dump.length}）`);
    const geo = JSON.parse(raw);
    assert.ok(Math.abs(geo.card.height - 32) < 0.01 && Math.abs(geo.seq.width - 20) < 0.01 && Math.abs(geo.seq.height - 20) < 0.01, `卡片高 32 / 序号块 20×20，实测 card.h=${geo.card.height} seq=${geo.seq.width}×${geo.seq.height}`);
    for (const [name, value] of [['上', geo.top], ['左（距色带）', geo.left], ['下', geo.bottom]]) {
      assert.ok(Math.abs(value - 6) <= 0.5, `序号块${name}的视觉边距应为 6px ± 0.5，实测 ${value}`);
    }
    assert.ok(Math.abs(geo.top - geo.left) < 0.01 && Math.abs(geo.top - geo.bottom) < 0.01, `三距必须相等，实测 上=${geo.top} 左=${geo.left} 下=${geo.bottom}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('轮 26 ④：只有运行中的随机动作片段层参与交叉淡入；终态 summit / meditate 稳态层直接显示（位置入场由 NodeTrack 负责）', () => {
  assert.match(runnerClip, /const transient = \(l: Layer \| null\) => !!l && l\.kind === 'clip' && !l\.steady;/, '只有非稳态 clip 算瞬时动作层');
  assert.match(runnerClip, /const cross = mountedRef\.current && \(transient\(target\) \|\| transient\(prevLayerRef\.current\)\);/, '首帧不交叉淡入；稳态循环与奔跑/站姿之间直接替换');
  assert.ok(!/const cross = !target\.steady \|\| !steadyRef\.current/.test(runnerClip), '旧的「旧层非稳态就淡入」逻辑已移除');
});

test('轮 26/39 ⑤：只有任务列表标题加大加粗（pl-tt-title lg 700）；任务卡片视图 md 650、流水线 xs 650；环节标题随状态切换', () => {
  const tt = /(?:^|\n)\.pl-root \.pl-tt-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const tc = /(?:^|\n)\.pl-root \.pl-tc-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const pipe = /(?:^|\n)\.pl-pipe-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const trackName = /(?:^|\n)\.pl-track-name\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(tt, /font-size:var\(--pl-font-lg\)/, '调整 39：任务列表标题 lg（14px）');
  assert.match(tt, /font-weight:700/, '任务列表标题 700');
  assert.match(tc, /font-size:var\(--pl-font-md\)/, '任务卡片视图任务名保持 md');
  assert.match(tc, /font-weight:650/, '任务卡片视图任务名保持 650');
  assert.match(pipe, /font-size:var\(--pl-font-xs\)/, '流水线卡片任务名恢复 xs');
  assert.match(pipe, /font-weight:650/, '流水线卡片任务名恢复 650');
  assert.match(trackName, /font-size:var\(--pl-track-name-fs\)/, '环节卡片标题走自己的分状态字号变量');
  assert.match(trackName, /font-weight:var\(--pl-track-name-fw\)/, '环节卡片标题走自己的分状态字重变量');
});
