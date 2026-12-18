/* 调整 17：环节卡片最后三条——① 卡片内容始终完整（不为遮挡预留空白）；② 默认正面、悬停才倾斜；
   ③ 环节状态回到「圆点 + 文字」标签（状态色浅底）。纯文件读取。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('../../', import.meta.url);
const tasksCss = readFileSync(new URL('src/client/styles/tasks.css', here), 'utf8');
const nodeTrackTsx = readFileSync(new URL('src/client/features/tasks/NodeTrack.tsx', here), 'utf8');
const runnerClipTsx = readFileSync(new URL('src/client/features/tasks/RunnerClip.tsx', here), 'utf8');
const runnerMovesTs = readFileSync(new URL('src/client/lib/runner-moves.ts', here), 'utf8');
const nodeTrackLib = readFileSync(new URL('src/client/lib/node-track.ts', here), 'utf8');
const rule = (name) => new RegExp('(?:^|\n)\\.' + name + '\\{([^}]*)\\}').exec(tasksCss)?.[1] || '';

test('调整 17 ①：卡片不再为遮挡预留空白，trackCardCover 连同导出一起删除', () => {
  assert.equal(tasksCss.includes('--pl-track-cover'), false, '样式里没有 --pl-track-cover');
  assert.equal(nodeTrackTsx.includes('--pl-track-cover'), false, '组件不再设置 --pl-track-cover');
  assert.equal(nodeTrackTsx.includes('trackCardCover'), false, '组件不再调用 trackCardCover');
  assert.equal(nodeTrackLib.includes('trackCardCover'), false, '纯函数已删除');
  /* 调整 25/37：默认状态上/下走令牌，左 = 令牌 + 色带宽；完整内边距在展示状态规则里，右内边距仍是固定 8px */
  assert.match(rule('pl-track-cell'), /padding:var\(--pl-track-pad-compact\) 8px var\(--pl-track-pad-compact\) var\(--pl-track-pad-compact\);/, '调整 26：默认状态上/下/左同一个令牌');
  assert.match(/\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(tasksCss)?.[1] || '', /padding:var\(--pl-track-pad\) 8px 8px var\(--pl-track-pad\)/, '展示状态右内边距是固定 8px');
  assert.doesNotMatch(rule('pl-track-cell'), /padding-right:(var|calc)/, '没有为遮挡预留的右内边距');
});

test('调整 17 ②：默认规则不带 rotate(var(--pl-track-tilt))；悬停/聚焦/激活才倾斜；过渡与减少动态', () => {
  const base = rule('pl-track-cell');
  assert.match(base, /transform:rotate\(0deg\)/, '默认摆正');
  assert.doesNotMatch(base, /rotate\(var\(--pl-track-tilt\)\)/, '默认不倾斜');
  assert.doesNotMatch(base, /translateY\([^)]*\)(?![^}]*var)/, '默认没有整体下沉量');
  const hover = /\.pl-track-cell:hover,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(tasksCss)?.[1] || '';
  assert.match(hover, /transform:rotate\(0deg\)/, '调整 26：悬停/聚焦/激活摆正');
  assert.match(base, /transition:[^}]*transform var\(--pl-track-expand-dur\) var\(--pl-track-flip-ease\)/, '调整 29：展开与位置变化同一时长令牌过渡');
  assert.match(tasksCss, /@media \(prefers-reduced-motion: reduce\)\{\.pl-track-cell,\.pl-track-ava,\.pl-track-seq-ava\{transition:none\}\.pl-track-cell,\.pl-track-cell\.is-active,\.pl-track-cell\.is-leaving:not\(\.is-active\)\{animation:none\}\}/, '减少动态不过渡、不播动效');
  assert.match(nodeTrackTsx, /'--pl-track-tilt': `\$\{box\.tiltDeg\}deg`/, '角度仍来自 trackCardLayout');
  assert.match(nodeTrackTsx, /zIndex: front \? layout\.topZ : box\.z/, '悬停/聚焦卡片带到前台');
});

test('调整 17 ③：状态标签 = 圆点 + 文字两个元素，浅底用状态色混底色，非活跃不置灰', () => {
  const m = /<span className="pl-track-status">[\s\S]*?<\/span>\s*\{completedAt != null \? <span className="pl-track-last"><TimeCell at=\{completedAt\}/.exec(nodeTrackTsx);
  assert.ok(m, '标签容器后面紧跟结束时间（调整 21）');
  const label = m[0];
  assert.match(label, /<span className="pl-track-dot" aria-hidden="true" \/>/, '圆点');
  assert.match(label, /<span className="pl-track-status-txt">\{statusWord\}<\/span>/, '文字不带括号');
  assert.doesNotMatch(label, /〔|〕|\(|\)/, '不再用括号围字');
  const status = rule('pl-track-status');
  assert.match(status, /background:color-mix\(in srgb,var\(--pl-track-tone\) 14%,var\(--dsw-alias-bg-layer-1\)\)/, '底色 = 状态色 14% 混底色');
  assert.match(status, /border-radius:999px/, '标签是药丸形');
  assert.match(status, /color:var\(--pl-track-tone\)/, '文字走状态色');
  assert.match(rule('pl-track-dot'), /background:var\(--pl-track-tone\)/, '圆点走完整状态色');
  assert.match(rule('pl-track-status-txt'), /color:var\(--pl-track-tone\)/, '状态文字走状态色');
  assert.doesNotMatch(tasksCss, /\.pl-track-cell\.tone-\w+ \.pl-track-(status|dot)/, '非活跃卡片上标签不置灰');
});

test('调整 7：小人稳态循环（完成循环欢呼、终止起点循环喘气）经 RunnerClip 的 loop 接入，稳态直接替换不交叉淡入', () => {
  assert.match(nodeTrackTsx, /<RunnerClip move=\{move\.move\} status=\{clipStatus\} loop=\{runnerLoopMoveFor\(clipStatus\)\} paused=\{!runnerInView\} \/>/, '接线：loop 由 runnerLoopMoveFor(status) 给出，视口外暂停仍生效');
  assert.match(runnerMovesTs, /export function runnerLoopMoveFor\(status: RunnerClipStatus\)[^}]*'completed'\) return 'summit';[^}]*'terminated'\) return 'meditate';[^}]*return null;/, '调整 31：完成 → summit（插旗）、终止 → meditate（打坐）、其余 null');
  assert.match(runnerClipTsx, /loop\?: RunnerClipName \| null;/, 'RunnerClip 暴露 loop 接口');
  assert.match(runnerClipTsx, /const name = \(loop \?\? move\) as RunnerClipName;/, '稳态片段同样按需加载');
  assert.match(runnerClipTsx, /load\.move === loop && load\.status === 'ready'[^\n]*variant: `loop:\$\{loop\}`[^\n]*steady: true/, '片段就绪后成为稳态循环层');
  assert.match(runnerClipTsx, /variant: `loop:\$\{loop\}:still`[^\n]*body: runnerLoopStillFrame\(loop\)[^\n]*steady: true/, '未就绪或减少动态效果时显示代表单帧');
  assert.match(runnerClipTsx, /if \(loop === 'summit'\) return RUNNER_SUMMIT_STILL_FRAME;\s*if \(loop === 'meditate'\) return RUNNER_MEDITATE_STILL_FRAME;/, '调整 31：终态代表单帧取插旗 / 打坐的首帧');
  assert.match(runnerClipTsx, /const transient = \(l: Layer \| null\) => !!l && l\.kind === 'clip' && !l\.steady;[\s\S]*const cross = mountedRef\.current && \(transient\(target\) \|\| transient\(prevLayerRef\.current\)\);[\s\S]*if \(!cross\) \{ setVisible\(\{ current: next, previous: null \}\); return; \}/, '调整 26：稳态层与首帧直接替换，只有随机动作片段层才交叉淡入');
  assert.equal(/status === 'completed' \? RUNNER_CHEER_APEX_FRAME/.test(runnerClipTsx), false, '完成不再停在腾空单帧');
});
