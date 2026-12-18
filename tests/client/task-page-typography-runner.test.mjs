// 任务页 · 令牌字号、runner 与渲染实测（调整 17④ / 26④ / 37 a / 轮 41 / 轮 26④⑤ / 轮 38）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  read, tasksCss, tokensCss, primitivesCss, rule, hoverRule, has, renderReadings,
} from './helpers/task-page-fixture.mjs';
const nodeTrackTsx = read('src/client/features/tasks/NodeTrack.tsx');
const runnerHook = read('src/client/features/tasks/useTrackRunner.ts');
const nodeTrackLib = read('src/client/lib/node-track.ts');
const storeTsx = read('src/client/store/piline-store.tsx');
const statusTs = read('src/shared/status.ts');
const runnerClip = read('src/client/features/tasks/RunnerClip.tsx');
const runnerMovesTs = read('src/client/lib/runner-moves.ts');
const hover = hoverRule();
const ACTIVE_SUB = `<div class="pl-track-sub">
          <button type="button" class="pl-track-owner" id="owner">Geeson</button>
          <span class="pl-track-status" id="status"><span class="pl-track-dot"></span><span class="pl-track-status-txt">未执行</span></span>
        </div>`;
const trackCard = ({ id, active = false, width, left, seqId = '', avaId = '', nameId = '', nameTitle = '', sub = '' }) => `
    <div class="pl-track-cell tone-current${active ? ' is-active' : ''}" id="${id}" style="width:${width}px;left:${left}px">
      <div class="pl-track-left">
        <span class="pl-track-seq-ava"${seqId ? ` id="${seqId}"` : ''} aria-hidden="true">1</span>
        <button type="button" class="pl-track-person"><span class="pl-track-ava"${avaId ? ` id="${avaId}"` : ''}><span></span></span></button>
      </div>
      <div class="pl-track-right">
        <div class="pl-track-head"><span class="pl-track-name"${nameId ? ` id="${nameId}"` : ''}${nameTitle ? ` title="${nameTitle}"` : ''}>${nameTitle || '环节一'}</span></div>
        ${sub}
      </div>
    </div>`;
const trackWrap = (width, cards, rest = '') => `<div class="pl-track"><div class="pl-track-scroll"><div class="pl-track-inner"><div class="pl-track-cells" style="width:${width}px">${cards}
  </div></div></div></div>${rest}`;
// ================= 调整 17 ④ =================
test('调整 7：小人稳态循环（完成循环欢呼、终止起点循环喘气）经 RunnerClip 的 loop 接入，稳态直接替换不交叉淡入', () => {
  assert.match(nodeTrackTsx, /<RunnerClip move=\{move\.move\} status=\{clipStatus\} loop=\{runnerLoopMoveFor\(clipStatus\)\} paused=\{!runnerInView\} \/>/, '接线：loop 由 runnerLoopMoveFor(status) 给出，视口外暂停仍生效');
  assert.match(runnerMovesTs, /export function runnerLoopMoveFor\(status: RunnerClipStatus\)[^}]*'completed'\) return 'summit';[^}]*'terminated'\) return 'meditate';[^}]*return null;/, '调整 31：完成 → summit（插旗）、终止 → meditate（打坐）、其余 null');
  assert.match(runnerClip, /loop\?: RunnerClipName \| null;/, 'RunnerClip 暴露 loop 接口'); assert.match(runnerClip, /const name = \(loop \?\? move\) as RunnerClipName;/, '稳态片段同样按需加载');
  assert.match(runnerClip, /load\.move === loop && load\.status === 'ready'[^\n]*variant: `loop:\$\{loop\}`[^\n]*steady: true/, '片段就绪后成为稳态循环层'); assert.match(runnerClip, /variant: `loop:\$\{loop\}:still`[^\n]*body: runnerLoopStillFrame\(loop\)[^\n]*steady: true/, '未就绪或减少动态效果时显示代表单帧');
  assert.match(runnerClip, /if \(loop === 'summit'\) return RUNNER_SUMMIT_STILL_FRAME;\s*if \(loop === 'meditate'\) return RUNNER_MEDITATE_STILL_FRAME;/, '调整 31：终态代表单帧取插旗 / 打坐的首帧');
  assert.match(runnerClip, /const transient = \(l: Layer \| null\) => !!l && l\.kind === 'clip' && !l\.steady;[\s\S]*const cross = mountedRef\.current && \(transient\(target\) \|\| transient\(prevLayerRef\.current\)\);[\s\S]*if \(!cross\) \{ setVisible\(\{ current: next, previous: null \}\); return; \}/, '调整 26：稳态层与首帧直接替换，只有随机动作片段层才交叉淡入');
  assert.equal(/status === 'completed' \? RUNNER_CHEER_APEX_FRAME/.test(runnerClip), false, '完成不再停在腾空单帧');
});
// ================= 调整 26 ④ =================
test('调整 26 ④ 末行展开：进入展示状态把该行滚到完整可见，行上留出展开增量作滚动边距，减少动态时直接跳', () => {
  has(nodeTrackTsx, /row\.scrollIntoView\(\{ block: 'nearest', behavior: reduce \? 'auto' : 'smooth' \}\)/, '滚动到可见'); has(nodeTrackTsx, /const row = el\.closest\('\.pl-track'\);/, '取所在任务行');
  has(nodeTrackTsx, /const reduce = prefersReducedMotion\(\);/, '减少动态判断走共享实现'); has(storeTsx, /window\.matchMedia\('\(prefers-reduced-motion: reduce\)'\)/, '共享减少动态实现（piline-store，全仓唯一）');
  assert.equal(/matchMedia\(/.test(nodeTrackTsx), false, 'NodeTrack 不再内联 matchMedia'); has(nodeTrackTsx, /const raf = requestAnimationFrame\(/, '在下一帧调用');
  has(nodeTrackTsx, /return \(\) => cancelAnimationFrame\(raf\);/, '取消待执行的滚动'); has(rule('pl-track-cell'), /scroll-margin-bottom:calc\(var\(--pl-track-card-h-expanded\) - var\(--pl-track-card-h\) - var\(--pl-track-gap\) - var\(--pl-track-lift-y\)\)/, '滚动边距 = 展开增量 + 上浮量');
  assert.equal(/new ResizeObserver|addEventListener\('resize'/.test(nodeTrackTsx), false, '不新增尺寸监听实现'); assert.equal(/\.pl-track\{[^}]*overflow:\s*(hidden|auto|clip)/.test(tasksCss) || /\.pl-track-cells\{[^}]*overflow:\s*(hidden|auto|clip)/.test(tasksCss), false, '跑道容器本身不裁切展示卡片');
});
// ================= 调整 37 (a) 与轮 41 =================
test('调整 37/38 (a)：奔跑 1 秒与终态 0.2 秒出场缓动无过冲，到位后才摘出场类、不触发第二次位置过渡', () => {
  const ease = /--pl-runner-enter-ease:cubic-bezier\(([^)]*)\)/.exec(tokensCss)?.[1];
  assert.ok(ease, '存在 --pl-runner-enter-ease 令牌');
  const ys = ease.split(',').map(Number).filter((_, i) => i % 2 === 1);
  assert.ok(ys.every((y) => y >= 0 && y <= 1), `控制点 y 不超出 0..1（无过冲）：${ys.join(', ')}`);
  const termEase = /--pl-runner-terminal-enter-ease:(linear\([^)]*\))/.exec(tokensCss)?.[1];
  assert.ok(termEase, '存在 --pl-runner-terminal-enter-ease 令牌（linear() 分段缓动）');
  const stops = termEase.slice('linear('.length, -1).split(',').map((s) => {
    const [p, t] = s.trim().split(/\s+/);
    return { p: Number(p), t: t ? Number(t.replace('%', '')) / 100 : null };
  });
  assert.equal(stops[0].p, 0, 'linear() 起点 0'); assert.equal(stops[stops.length - 1].p, 1, 'linear() 终点 1');
  assert.equal(stops[1].t, 0.6, '前 60% 时间为匀速段'); assert.ok(Math.abs(stops[1].p / stops[1].t - 1.25) < 0.01, '匀速段归一化速度 1.25（覆盖 75% 距离）');
  const slopes = [];
  let prevT = 0;
  for (let i = 1; i < stops.length; i++) {
    const dt = (stops[i].t ?? 1) - prevT;
    slopes.push((stops[i].p - stops[i - 1].p) / dt);
    prevT = stops[i].t ?? 1;
  }
  assert.ok(slopes[0] > 0 && slopes.every((s, i) => i === 0 || s <= slopes[i - 1] + 1e-9), `终态速度单调不增（匀速后减速到 0）：${slopes.map((s) => s.toFixed(4)).join(', ')}`); assert.ok(slopes[slopes.length - 1] < 0.05, `末段速度趋近 0：${slopes[slopes.length - 1]}`);
  assert.match(tasksCss, /\.pl-track-runner\.is-entering\{transition:transform var\(--pl-runner-enter-dur\) var\(--pl-runner-enter-ease\)\}/, '出场过渡走无过冲缓动');
  assert.match(tasksCss, /\.pl-track-runner\.is-entering-terminal\{transition:transform var\(--pl-runner-terminal-enter-dur\) var\(--pl-runner-terminal-enter-ease\)\}/, '终态出场走 0.2 秒快速过渡'); assert.match(tasksCss, /\.pl-track-runner\.is-enter-start\{transition:none\}/, '起点阶段关闭常规过渡，避免布局重算把起点滑走');
  assert.match(tokensCss, /--pl-runner-enter-dur:1000ms/, '出场时长 1 秒'); assert.match(tokensCss, /--pl-runner-terminal-enter-dur:200ms/, '终态出场时长 0.2 秒');
  assert.match(tokensCss, /--pl-runner-terminal-enter-offset:200px/, '终态起点在目标左侧 200px'); assert.match(runnerHook, /ms\('--pl-runner-terminal-enter-dur', RUNNER_TERMINAL_ENTER_MS\)/, '终态兜底定时从 CSS 令牌读取');
  assert.match(runnerHook, /px\('--pl-runner-terminal-enter-offset', RUNNER_TERMINAL_ENTER_OFFSET\)/, '终态起点偏移从 CSS 令牌读取'); assert.match(runnerHook, /el\?\.addEventListener\('transitionend', onEnd\)/, '等出场过渡结束再摘类');
  assert.match(runnerHook, /if \(ev\.propertyName === 'transform'\) settle\(\)/, '只认 transform 的过渡结束');
  assert.match(nodeTrackTsx, /className=\{'pl-track-runner' \+ \(enterPhase === 0 \? ' is-enter-start' : enterPhase === 1 \? \(terminalState \? ' is-entering-terminal' : ' is-entering'\) : ''\)\}/, '起点挂 is-enter-start，出场阶段挂角色类：奔跑 is-entering，终态 is-entering-terminal');
  assert.match(runnerHook, /setEnterPhase\(2\);/, '到位后摘类（enterPhase 2）'); assert.match(nodeTrackTsx, /enterPhase === 0 && !prefersReducedMotion\(\) \? \(terminalState \? runnerPos - viewport\.runnerTerminalEnterOffset : 0\) : runnerPos/, '奔跑首帧在最左端 0，终态首帧在目标左侧 200px，减少动态直接到位');
  assert.match(runnerHook, /if \(prefersReducedMotion\(\)\) \{ setEnterPhase\(2\); return; \}/, '减少动态直接到位');
  assert.match(runnerHook, /if \(anchor == null\) \{ setEnterPhase\(0\); return; \}\s*if \(enterPhase !== 0\) return;\s*if \(prefersReducedMotion\(\)\) \{ setEnterPhase\(2\); return; \}/, '调整 38：终态不跳过入场，只有锚点为空才复位、减少动态才直接到位');
  assert.match(runnerHook, /const timer = setTimeout\(settle, \(terminalState \? viewport\.runnerTerminalEnterMs : viewport\.runnerEnterMs\) \+ 80\);/, '终态兜底定时 200ms、奔跑 1000ms（由令牌读入）');
});
test('轮 41 令牌单点：7 组 TS fallback 与 tokens.css 实际值一致，运行路径从 computed style 读取并显式传入', () => {
  const pairs = [
    ['TRACK_CELL_MIN_WIDTH', '--pl-track-cell-min', 'px'],
    ['TRACK_CELL_MIN_EXPANDED', '--pl-track-cell-min-expanded', 'px'],
    ['TRACK_CELL_OVERLAP', '--pl-track-cell-overlap', 'px'],
    ['TRACK_FLIP_BACK_MS', '--pl-track-flip-back-dur', 'ms'],
    ['RUNNER_ENTER_MS', '--pl-runner-enter-dur', 'ms'],
    ['RUNNER_TERMINAL_ENTER_MS', '--pl-runner-terminal-enter-dur', 'ms'],
    ['RUNNER_TERMINAL_ENTER_OFFSET', '--pl-runner-terminal-enter-offset', 'px'],
  ];
  for (const [name, token, unit] of pairs) {
    const tokenValue = new RegExp(`${token}:(\\d+(?:\\.\\d+)?)${unit}`).exec(tokensCss)?.[1];
    assert.ok(tokenValue != null, `tokens.css 存在令牌 ${token}`);
    const fallback = new RegExp(`export const ${name} = (\\d+(?:\\.\\d+)?);`).exec(nodeTrackLib)?.[1];
    assert.ok(fallback != null, `node-track.ts 保留唯一 fallback 常量 ${name}`); assert.equal(Number(fallback), Number(tokenValue), `${name} fallback 必须等于 ${token} 实际值`);
    assert.ok(runnerHook.includes(token), `useTrackRunner 运行时读取 ${token}`);
  }
  assert.match(runnerHook, /getComputedStyle\(el\)/, '运行时从 .pl-track-cells 的 computed style 读取'); assert.match(runnerHook, /parseTrackPx\(cs\.getPropertyValue\(name\)/, '长度令牌按 px 解析');
  assert.match(runnerHook, /parseTrackMs\(cs\.getPropertyValue\(name\)/, '时长令牌按 ms 解析');
  for (const [name] of pairs) {
    assert.equal(new RegExp(`const ${name}\\s*=\\s*\\d`).test(nodeTrackTsx), false, `NodeTrack 不重定义 ${name}`); assert.equal(new RegExp(`const ${name}\\s*=\\s*\\d`).test(runnerHook), false, `useTrackRunner 不重定义 ${name}`);
  }
  for (const n of [1000, 250, 300, 200]) {
    assert.equal(new RegExp(`\\b${n}\\b`).test(nodeTrackTsx), false, `NodeTrack 运行路径不写死 ${n}`); assert.equal(new RegExp(`\\b${n}\\b`).test(runnerHook), false, `useTrackRunner 运行路径不写死 ${n}`);
  }
  assert.match(nodeTrackTsx, /trackCardLayout\(viewport\.width, cells\.length, viewport\.min, viewport\.overlap\)/, '布局函数显式收到 min / overlap'); assert.match(nodeTrackTsx, /trackExpandedBox\(box, viewport\.width, viewport\.minExpanded\)/, '展开盒子显式收到 minExpanded');
  assert.match(nodeTrackTsx, /viewport\.flipBackMs/, '掀卡层级定时器用令牌读入值'); assert.match(nodeTrackTsx, /viewport\.runnerTerminalEnterOffset/, '终态起点 transform 偏移用令牌读入值');
  assert.match(runnerHook, /viewport\.runnerTerminalEnterMs : viewport\.runnerEnterMs/, 'runner 入场兜底定时器用令牌读入值');
});
test('轮 41 状态词表 / 减少动态收口：NodeTrack 删本地状态词表改走共享词表，减少动态统一走共享实现', () => {
  assert.ok(nodeTrackTsx.trimEnd().split('\n').length <= 230, 'NodeTrack.tsx ≤ 230 行（职责已拆入 useTrackRunner）'); assert.equal(nodeTrackTsx.includes('TRACK_STATUS_LABEL_KEY'), false, 'NodeTrack 不再保留本地状态词表');
  assert.match(nodeTrackTsx, /const statusWord = nodeStatusText\(c\.status\);/, '环节状态词走共享 nodeStatusText'); assert.match(statusTs, /stuck: 'canvas\.nodeStatus\.stuck'/, '共享词表补 stuck 别名');
  for (const s of ['not_started', 'todo', 'ready', 'running', 'awaiting', 'blocked', 'stuck', 'paused', 'completed', 'done', 'unexecuted', 'terminated']) {
    const hasKey = new RegExp(`(?:^|[\\s,{])(?:${s}): 'canvas\\.nodeStatus\\.(?:todo|ready|running|awaiting|stuck|paused|done|unexecuted|terminated)'`).test(statusTs);
    assert.ok(hasKey, `共享词表覆盖 ${s}`);
  }
  assert.match(storeTsx, /export const prefersReducedMotion = \(\): boolean => .*matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches/, '共享 prefersReducedMotion'); assert.match(storeTsx, /export function useReducedMotion\(\): boolean/, '共享 useReducedMotion');
  assert.match(nodeTrackTsx, /prefersReducedMotion\(\)/, 'NodeTrack 走共享 prefersReducedMotion'); assert.equal(/matchMedia\(/.test(nodeTrackTsx), false, 'NodeTrack 无内联 matchMedia');
  assert.match(runnerClip, /import \{ useReducedMotion \} from '\.\.\/\.\.\/store\/piline-store'/, 'RunnerClip 走共享 useReducedMotion'); assert.equal(/function useReducedMotion|window\.matchMedia/.test(runnerClip), false, 'RunnerClip 不再自写减少动态实现');
});
// ================= 轮 26 ④⑤ =================
test('轮 26 ④：只有运行中的随机动作片段层参与交叉淡入；终态 summit / meditate 稳态层直接显示（位置入场由 NodeTrack 负责）', () => {
  assert.match(runnerClip, /const transient = \(l: Layer \| null\) => !!l && l\.kind === 'clip' && !l\.steady;/, '只有非稳态 clip 算瞬时动作层'); assert.match(runnerClip, /const cross = mountedRef\.current && \(transient\(target\) \|\| transient\(prevLayerRef\.current\)\);/, '首帧不交叉淡入；稳态循环与奔跑/站姿之间直接替换');
  assert.ok(!/const cross = !target\.steady \|\| !steadyRef\.current/.test(runnerClip), '旧的「旧层非稳态就淡入」逻辑已移除');
});
test('轮 26/39 ⑤：只有任务列表标题加大加粗（pl-tt-title lg 700）；任务卡片视图 md 650、流水线 xs 650；环节标题随状态切换', () => {
  const tt = /(?:^|\n)\.pl-root \.pl-tt-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const tc = /(?:^|\n)\.pl-root \.pl-tc-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const pipe = /(?:^|\n)\.pl-pipe-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const trackName = /(?:^|\n)\.pl-track-name\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(tt, /font-size:var\(--pl-font-lg\)/, '调整 39：任务列表标题 lg（14px）'); assert.match(tt, /font-weight:700/, '任务列表标题 700');
  assert.match(tc, /font-size:var\(--pl-font-md\)/, '任务卡片视图任务名保持 md'); assert.match(tc, /font-weight:650/, '任务卡片视图任务名保持 650');
  assert.match(pipe, /font-size:var\(--pl-font-xs\)/, '流水线卡片任务名恢复 xs'); assert.match(pipe, /font-weight:650/, '流水线卡片任务名恢复 650');
  assert.match(trackName, /font-size:var\(--pl-track-name-fs\)/, '环节卡片标题走自己的分状态字号变量'); assert.match(trackName, /font-weight:var\(--pl-track-name-fw\)/, '环节卡片标题走自己的分状态字重变量');
});
// ================= 轮 38 =================
test('轮 38 源码口径：标题提权与字号、头像/名字宽度、序号块左距、环节标题默认 sm/400', () => {
  const tt = /(?:^|\n)\.pl-root \.pl-tt-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const tc = /(?:^|\n)\.pl-root \.pl-tc-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const pipe = /(?:^|\n)\.pl-pipe-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const cell = /(?:^|\n)\.pl-track-cell\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const name = /(?:^|\n)\.pl-track-name\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const seq = /(?:^|\n)\.pl-track-seq-ava\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(tt, /font-size:var\(--pl-font-lg\);font-weight:700/, '调整 39：任务列表标题 lg/700，且 .pl-root 提权压过 button 基础样式'); assert.match(tc, /font-size:var\(--pl-font-md\);font-weight:650/, '任务卡片视图任务名 md/650，且 .pl-root 提权真正生效');
  assert.match(pipe, /font-size:var\(--pl-font-xs\);font-weight:650/, '流水线卡片任务名 xs/650'); assert.match(cell, /--pl-track-name-fs:var\(--pl-font-sm\);--pl-track-name-fw:400/, '默认环节标题 sm/400（改小、不加粗）');
  assert.match(hover, /--pl-track-name-fs:var\(--pl-font-lg\);--pl-track-name-fw:700/, '展示态环节标题 lg/700'); assert.match(name, /font-size:var\(--pl-track-name-fs\);font-weight:var\(--pl-track-name-fw\)/, '环节标题引用分状态变量');
  assert.match(tokensCss, /--pl-track-left-w:40px; --pl-track-avatar:40px/, '调整 40：展示态左栏宽 40px、头像 40px'); assert.match(tokensCss, /--pl-track-card-h-expanded:117px/, '展开高度 117px');
  assert.match(seq, /left:calc\(var\(--pl-track-band-width\) \+ var\(--pl-track-pad-compact\) \+ 1px\);top:var\(--pl-track-pad-compact\)/, '序号块左距让开色带与边框'); assert.match(tasksCss, /\.pl-track-runner\.is-enter-start\{transition:none\}/, '起点阶段关闭常规过渡');
  assert.match(tasksCss, /\.pl-track-owner\{[^}]*text-overflow:ellipsis/, '调整 40：第二行 Agent 名字超长省略'); assert.match(nodeTrackTsx, /<div className="pl-track-sub">[\s\S]*?className="pl-track-owner"[\s\S]*?<span className="pl-track-status">/, '调整 40：名字在第二行、状态标签左侧');
  assert.match(tokensCss, /--pl-runner-terminal-enter-ease:linear\(0, 0\.75 60%,/, '调整 39：终态入场匀速再减速到 0'); assert.equal((nodeTrackTsx.match(/<Avatar agent=\{(?:humanOwner|who)\} size=\{40\} \/>/g) || []).length, 2, '两处头像都改为 40px');
  assert.ok(!nodeTrackTsx.includes('size={28}') && !nodeTrackTsx.includes('size={32}'), '不再残留 28/32px 头像'); assert.ok(!nodeTrackTsx.includes('className="nm2"'), '左栏不再渲染名字');
});
test('轮 38/40 渲染实测：计算字号字重、展示态左栏 40px / 头像 40px 且左=上边距、Geeson 名字在第二行状态左侧不截断、runner 入场过渡时长', (t) => {
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>${tokensCss}\n${primitivesCss}\n${tasksCss}
.pl-track-cell.is-active{animation:none!important}</style>
<style>html,body{margin:0;padding:0}</style></head>
<body><div class="pl-root" data-pl-theme="light" style="height:auto">
  <button class="pl-tt-title" id="tt">T015 整体代码量压缩重构</button>
  <button class="pl-tc-title" id="tc">T015 整体代码量压缩重构</button>
  <span class="pl-pipe-title" id="pipe">T015 整体代码量压缩重构</span>
  ${trackWrap(900, `${trackCard({ id: 'card-default', width: 200, left: 0, nameId: 'name-default' })}
    ${trackCard({ id: 'card-active', active: true, width: 300, left: 220, avaId: 'ava-active', nameId: 'name-active', sub: ACTIVE_SUB })}`)}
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
  const r = renderReadings(html, 'out', t, '渲染实测');
  if (!r) return;
  assert.deepEqual(r.tt, { size: '14px', weight: '700' }, '调整 39：任务列表标题计算值 14px/700'); assert.deepEqual(r.tc, { size: '12.5px', weight: '650' }, '任务卡片视图任务名计算值 12.5px/650');
  assert.deepEqual(r.pipe, { size: '10.5px', weight: '650' }, '流水线任务名计算值 10.5px/650'); assert.deepEqual(r.nameDefault, { size: '11.5px', weight: '400' }, '默认环节标题计算值 11.5px/400');
  assert.deepEqual(r.nameActive, { size: '14px', weight: '700' }, '展示态环节标题计算值 14px/700'); assert.ok(Math.abs(r.leftWidth - 40) < 0.01, `展示态左栏宽 40px，实测 ${r.leftWidth}`);
  assert.ok(Math.abs(r.avatar.width - 40) < 0.01 && Math.abs(r.avatar.height - 40) < 0.01, `头像 40×40，实测 ${r.avatar.width}×${r.avatar.height}`); assert.ok(Math.abs(r.avatar.leftGap - r.avatar.topGap) < 0.5, `展示态头像左边距 = 上边距（left=${r.avatar.leftGap}, top=${r.avatar.topGap}）`);
  assert.ok(Math.abs(r.avatar.leftGap - 11) < 0.5, `展示态头像到卡片左外缘 11px（内边距 10 + 边框 1），实测 ${r.avatar.leftGap}`); assert.equal(r.owner.text, 'Geeson');
  assert.ok(r.owner.scrollWidth <= r.owner.clientWidth + 0.5, `名字 Geeson 不被截断（scrollWidth=${r.owner.scrollWidth} clientWidth=${r.owner.clientWidth} width=${r.owner.width}）`); assert.ok(r.owner.left > r.avatar.leftGap + 40, `调整 40：名字位于头像右侧的右栏，实测 name.left=${r.owner.left}`);
  assert.ok(r.owner.left < r.status.left, `调整 40：名字在状态标签左侧（name=${r.owner.left}, status=${r.status.left}）`); assert.ok(r.owner.top > 30 && Math.abs(r.owner.top - r.status.top) < 2, `名字与状态标签同在第二行（name.top=${r.owner.top}, status.top=${r.status.top}）`);
  assert.ok(Math.abs(r.expandedHeight - 117) < 0.01, `展示态高度 117px，实测 ${r.expandedHeight}`); assert.equal(r.runnerRun, '1s', '奔跑入场过渡 1 秒');
  assert.equal(r.runnerTerm, '0.2s', '终态入场过渡 0.2 秒'); assert.ok(r.runnerTermEase.startsWith('linear('), `终态入场使用 linear() 分段缓动，实测 ${r.runnerTermEase}`);
  assert.equal(r.runnerStart, '0s', '起点阶段关闭过渡');
});
test('轮 38 ② 渲染几何：真实卡片 DOM 下序号块到卡片上、下与色带右缘的视觉距离相等且为 6px', (t) => {
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>${tokensCss}\n${primitivesCss}\n${tasksCss}</style>
<style>html,body{margin:0;padding:0}</style></head>
<body><div class="pl-root" data-pl-theme="light">
  ${trackWrap(600, trackCard({ id: 'card', width: 200, left: 0, seqId: 'seq', nameTitle: '环节一' }))}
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
  const geo = renderReadings(html, 'geo', t, '渲染几何检查');
  if (!geo) return;
  assert.ok(Math.abs(geo.card.height - 32) < 0.01 && Math.abs(geo.seq.width - 20) < 0.01 && Math.abs(geo.seq.height - 20) < 0.01, `卡片高 32 / 序号块 20×20，实测 card.h=${geo.card.height} seq=${geo.seq.width}×${geo.seq.height}`);
  for (const [name, value] of [['上', geo.top], ['左（距色带）', geo.left], ['下', geo.bottom]]) {
    assert.ok(Math.abs(value - 6) <= 0.5, `序号块${name}的视觉边距应为 6px ± 0.5，实测 ${value}`);
  }
  assert.ok(Math.abs(geo.top - geo.left) < 0.01 && Math.abs(geo.top - geo.bottom) < 0.01, `三距必须相等，实测 上=${geo.top} 左=${geo.left} 下=${geo.bottom}`);
});
