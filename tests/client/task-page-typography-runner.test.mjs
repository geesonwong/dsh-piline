// 任务页 · 令牌字号、runner 与渲染实测（T025 M1 改写：环节卡带已退役，仅保留仍有对象的 RunnerClip / 排版 / 渲染实测判据）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  read, tasksCss, tokensCss, primitivesCss, rule, has, renderReadings,
} from './helpers/task-page-fixture.mjs';
const rowTrackTsx = read('src/client/features/tasks/RowTrack.tsx');
const storeTsx = read('src/client/store/piline-store.tsx');
const statusTs = read('src/shared/status.ts');
const runnerClip = read('src/client/features/tasks/RunnerClip.tsx');
const runnerMovesTs = read('src/client/lib/runner-moves.ts');
// ================= 调整 7 / T025 M1 =================
test('调整 7：小人稳态循环（完成插旗 summit、等人/终止打坐 meditate）经 RunnerClip 的 loop 接入，稳态直接替换不交叉淡入', () => {
  assert.match(rowTrackTsx, /<RunnerClip move="run" status=\{runnerClipStatusFor\(taskStatus\)\} loop=\{rowTrackLoop\(pose\)\} \/>/, '接线：loop 由 rowTrackLoop(pose) 给出');
  assert.match(runnerMovesTs, /export function runnerLoopMoveFor\(status: RunnerClipStatus\)[^}]*'completed'\) return 'summit';[^}]*'terminated'\) return 'meditate';[^}]*return null;/, '调整 31：完成 → summit（插旗）、终止 → meditate（打坐）、其余 null');
  assert.match(runnerClip, /loop\?: RunnerClipName \| null;/, 'RunnerClip 暴露 loop 接口'); assert.match(runnerClip, /const name = \(loop \?\? move\) as RunnerClipName;/, '稳态片段同样按需加载');
  assert.match(runnerClip, /load\.move === loop && load\.status === 'ready'[^\n]*variant: `loop:\$\{loop\}`[^\n]*steady: true/, '片段就绪后成为稳态循环层'); assert.match(runnerClip, /variant: `loop:\$\{loop\}:still`[^\n]*body: runnerLoopStillFrame\(loop\)[^\n]*steady: true/, '未就绪或减少动态效果时显示代表单帧');
  assert.match(runnerClip, /if \(loop === 'summit'\) return RUNNER_SUMMIT_STILL_FRAME;\s*if \(loop === 'meditate'\) return RUNNER_MEDITATE_STILL_FRAME;/, '调整 31：终态代表单帧取插旗 / 打坐的首帧');
  assert.match(runnerClip, /const transient = \(l: Layer \| null\) => !!l && l\.kind === 'clip' && !l\.steady;[\s\S]*const cross = mountedRef\.current && \(transient\(target\) \|\| transient\(prevLayerRef\.current\)\);[\s\S]*if \(!cross\) \{ setVisible\(\{ current: next, previous: null \}\); return; \}/, '调整 26：稳态层与首帧直接替换，只有随机动作片段层才交叉淡入');
  assert.equal(/status === 'completed' \? RUNNER_CHEER_APEX_FRAME/.test(runnerClip), false, '完成不再停在腾空单帧');
});
// ================= 轮 41（改写） =================
test('轮 41 状态词表 / 减少动态收口：共享状态词表与减少动态实现保持唯一真源', () => {
  assert.match(statusTs, /stuck: 'canvas\.nodeStatus\.stuck'/, '共享词表补 stuck 别名');
  for (const s of ['not_started', 'todo', 'ready', 'running', 'awaiting', 'blocked', 'stuck', 'paused', 'completed', 'done', 'unexecuted', 'terminated']) {
    const hasKey = new RegExp(`(?:^|[\\s,{])(?:${s}): 'canvas\\.nodeStatus\\.(?:todo|ready|running|awaiting|stuck|paused|done|unexecuted|terminated)'`).test(statusTs);
    assert.ok(hasKey, `共享词表覆盖 ${s}`);
  }
  assert.match(storeTsx, /export const prefersReducedMotion = \(\): boolean => .*matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches/, '共享 prefersReducedMotion'); assert.match(storeTsx, /export function useReducedMotion\(\): boolean/, '共享 useReducedMotion');
  assert.match(runnerClip, /import \{ useReducedMotion \} from '\.\.\/\.\.\/store\/piline-store'/, 'RunnerClip 走共享 useReducedMotion'); assert.equal(/function useReducedMotion|window\.matchMedia/.test(runnerClip), false, 'RunnerClip 不再自写减少动态实现');
});
test('轮 26 ④：只有运行中的随机动作片段层参与交叉淡入；终态 summit / meditate 稳态层直接显示（T025 M1：位置由 RowTrack 直接定位）', () => {
  assert.match(runnerClip, /const transient = \(l: Layer \| null\) => !!l && l\.kind === 'clip' && !l\.steady;/, '只有非稳态 clip 算瞬时动作层'); assert.match(runnerClip, /const cross = mountedRef\.current && \(transient\(target\) \|\| transient\(prevLayerRef\.current\)\);/, '首帧不交叉淡入；稳态循环与奔跑/站姿之间直接替换');
  assert.ok(!/const cross = !target\.steady \|\| !steadyRef\.current/.test(runnerClip), '旧的「旧层非稳态就淡入」逻辑已移除');
});
test('轮 26/39 ⑤：只有任务列表标题加大加粗（pl-tt-title lg 700）；任务卡片视图 md 650、流水线 xs 650', () => {
  const tt = /(?:^|\n)\.pl-root \.pl-tt-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const tc = /(?:^|\n)\.pl-root \.pl-tc-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const pipe = /(?:^|\n)\.pl-pipe-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(tt, /font-size:var\(--pl-font-lg\)/, '调整 39：任务列表标题 lg（14px）'); assert.match(tt, /font-weight:700/, '任务列表标题 700');
  assert.match(tc, /font-size:var\(--pl-font-md\)/, '任务卡片视图任务名保持 md'); assert.match(tc, /font-weight:650/, '任务卡片视图任务名保持 650');
  assert.match(pipe, /font-size:var\(--pl-font-xs\)/, '流水线卡片任务名恢复 xs'); assert.match(pipe, /font-weight:650/, '流水线卡片任务名恢复 650');
});
// ================= 轮 41（M1 打回改写：卡带 4 组对象已不存在删除；runner 入场 3 组令牌仍在，判据保留并改判到 lib fallback ↔ tokens.css） =================
test('轮 41 令牌单点（改写）：RUNNER_ENTER_MS / RUNNER_TERMINAL_ENTER_MS / RUNNER_TERMINAL_ENTER_OFFSET 的 TS fallback 与 tokens.css 实际值一致', () => {
  const nodeTrackLib = read('src/client/lib/node-track.ts');
  const pairs = [
    ['RUNNER_ENTER_MS', '--pl-runner-enter-dur', 'ms'],
    ['RUNNER_TERMINAL_ENTER_MS', '--pl-runner-terminal-enter-dur', 'ms'],
    ['RUNNER_TERMINAL_ENTER_OFFSET', '--pl-runner-terminal-enter-offset', 'px'],
  ];
  for (const [name, token, unit] of pairs) {
    const tokenValue = new RegExp(`${token}:(\\d+(?:\\.\\d+)?)${unit}`).exec(tokensCss)?.[1];
    assert.ok(tokenValue != null, `tokens.css 存在令牌 ${token}`);
    const fallback = new RegExp(`export const ${name} = (\\d+(?:\\.\\d+)?);`).exec(nodeTrackLib)?.[1];
    assert.ok(fallback != null, `node-track.ts 保留唯一 fallback 常量 ${name}`);
    assert.equal(Number(fallback), Number(tokenValue), `${name} fallback 必须等于 ${token} 实际值`);
  }
});
// ================= 轮 38（改写：仅保留仍有对象的 CSS / 令牌判据） =================
test('轮 38 源码口径：标题提权与字号、行内跑道令牌与小白人缩放', () => {
  const tt = /(?:^|\n)\.pl-root \.pl-tt-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const tc = /(?:^|\n)\.pl-root \.pl-tc-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const pipe = /(?:^|\n)\.pl-pipe-title\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  const rowRunner = rule('pl-rowtrack-runner');
  assert.match(tt, /font-size:var\(--pl-font-lg\);font-weight:700/, '调整 39：任务列表标题 lg/700，且 .pl-root 提权压过 button 基础样式'); assert.match(tc, /font-size:var\(--pl-font-md\);font-weight:650/, '任务卡片视图任务名 md/650，且 .pl-root 提权真正生效');
  assert.match(pipe, /font-size:var\(--pl-font-xs\);font-weight:650/, '流水线卡片任务名 xs/650');
  assert.match(tokensCss, /--pl-runner-h:43px; --pl-runner-w:45\.6px/, '小白人素材基准尺寸仍在令牌');
  assert.match(rowRunner, /width:var\(--pl-runner-w\)/, '行内小人为基线全尺寸（S4 返工 2：Geeson 要求与改动前同大，允许压文字）');
  assert.match(rowRunner, /margin-left:calc\(var\(--pl-runner-w\) \/ -2\)/, '小人中心对齐定位点（基线左移半宽）');
});
test('轮 38/40 渲染实测：计算字号字重与 runner 入场过渡时长（卡带 DOM 已退役，实测对象改为标题与行内小人容器）', (t) => {
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>${tokensCss}\n${primitivesCss}\n${tasksCss}
.pl-track-cell.is-active{animation:none!important}</style>
<style>html,body{margin:0;padding:0}</style></head>
<body><div class="pl-root" data-pl-theme="light" style="height:auto">
  <button class="pl-tt-title" id="tt">T015 整体代码量压缩重构</button>
  <button class="pl-tc-title" id="tc">T015 整体代码量压缩重构</button>
  <span class="pl-pipe-title" id="pipe">T015 整体代码量压缩重构</span>
  <div class="pl-task-row" id="row" style="display:block;position:relative;height:40px;width:600px">
    <span class="pl-rowtrack" id="track"><i class="pl-rowtrack-seg tone-current lit" id="seg" style="left:20%;width:20%"></i>
      <span class="pl-rowtrack-runner" id="runner" style="left:30%"></span></span>
  </div>
</div><pre id="out"></pre>
<script>
const g = (id) => getComputedStyle(document.getElementById(id));
const row = document.getElementById('row').getBoundingClientRect();
const track = document.getElementById('track').getBoundingClientRect();
const seg = document.getElementById('seg').getBoundingClientRect();
const runner = document.getElementById('runner').getBoundingClientRect();
document.getElementById('out').textContent = JSON.stringify({
  tt: { size: g('tt').fontSize, weight: g('tt').fontWeight },
  tc: { size: g('tc').fontSize, weight: g('tc').fontWeight },
  pipe: { size: g('pipe').fontSize, weight: g('pipe').fontWeight },
  track: { height: track.height, bottomGap: row.bottom - (track.top + track.height / 2), leftInset: track.left - row.left, rightInset: row.right - track.right },
  seg: { tone: g('seg').backgroundColor },
  runner: { bottomGap: row.bottom - runner.bottom, height: runner.height, width: runner.width },
});
</script></body></html>`;
  const r = renderReadings(html, 'out', t, '渲染实测');
  if (!r) return;
  assert.deepEqual(r.tt, { size: '14px', weight: '700' }, '调整 39：任务列表标题计算值 14px/700'); assert.deepEqual(r.tc, { size: '12.5px', weight: '650' }, '任务卡片视图任务名计算值 12.5px/650');
  assert.deepEqual(r.pipe, { size: '10.5px', weight: '650' }, '流水线任务名计算值 10.5px/650');
  assert.ok(Math.abs(r.track.height - 2) < 0.01, `跑道厚度 2px（S4 反馈 2：更薄，上限 3px），实测 ${r.track.height}`);
  assert.ok(Math.abs(r.track.bottomGap - 1) <= 0.5, `跑道竖直中线距行底边 1px（≤3px），实测 ${r.track.bottomGap}`);
  assert.ok(Math.abs(r.track.leftInset - 14) < 0.01 && Math.abs(r.track.rightInset - 14) < 0.01, `跑道左右各内缩 14px，不超出该行（实测 ${r.track.leftInset}/${r.track.rightInset}）`);
  assert.ok(Math.abs(r.runner.height - 43) < 0.5 && Math.abs(r.runner.width - 45.6) < 0.5, `行内小人尺寸与基线一致 45.6×43（实测 ${r.runner.width}×${r.runner.height}）`);
  assert.ok(Math.abs(r.runner.bottomGap) < 0.01, `小人底边贴行底边（实测 ${r.runner.bottomGap}）`);
});
