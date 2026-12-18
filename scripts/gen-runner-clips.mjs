#!/usr/bin/env node
/* v0.5 调整 15：把墨笔奔跑小人素材（Geeson 2026-12-18 产出的逐帧 SVG）后处理成 PiLine 可用的片段。
   - 奔跑循环（run）→ src/client/runner-clips.ts（内联常量：样式 + 帧体），另附站姿帧与欢呼腾空顶点帧两张单帧。
   - 6 个外部片段（调度动作 pant/cheer/wipe/drink + 终态循环 summit/meditate）→ assets/runner/ink-runner-<clip>.svg（静态资源，经 Host 路由按需加载）。
     外部片段的文件名/顺序唯一真身在 src/shared/runner-assets.ts；本脚本是独立 .mjs 不能 import TS，一致性由 tests/unit/runner-clips-assets.test.mjs 守卫。
   后处理全部是确定性的字符串变换（零依赖、不跑浏览器）：裁掉首尾奔跑段、按目标帧率重采样、相对坐标压缩、
   裁 viewBox、去背景/地面线/隐形扬灰粒子/墨迹滤镜、色值换成 PiLine 令牌、类名与 keyframes 加前缀。
   用法：npm run gen:runner [-- --in <素材目录>] [--fps 10] [--no-dust] [--report]
   输入目录默认取环境变量 PILINE_RUNNER_SRC，再回退到 --in 参数。同一输入必然得到同一输出。 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const argv = process.argv.slice(2);
const argOf = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : undefined; };
const DEFAULT_SRC = process.env.PILINE_RUNNER_SRC || '/Volumes/WorkSpace/WorkShop/Inbox/[261218]奔跑小人SVG动画';
const SRC = resolve(argOf('--in') || DEFAULT_SRC);
const FPS = Number(argOf('--fps') || 10);
const REPORT = argv.includes('--report');
/* --no-dust：连可见扬灰一起丢弃（64px 下扬灰只是几个灰点；关掉可再省 10–15%）。默认保留并改成令牌色。 */
const NO_DUST = argv.includes('--no-dust');
if (!(FPS >= 4 && FPS <= 30)) throw new Error(`--fps out of range: ${FPS}`);

/* ---------- 素材事实（来自 demo.html 的 evaluateTimeline 与导出器） ---------- */
/* CLIPS 是源素材元数据（输入文件、时长、帧数、保留区间）；外部片段文件名真相在 src/shared/runner-assets.ts，
   CLIPS 的 key/file 与共享清单不漂移由 tests/unit/runner-clips-assets.test.mjs 守卫。 */
const CLIPS = {
  run:   { file: 'ink-runner-run.svg',   duration: 0.847, frames: 24, keep: null },
  /* keep = 保留的时间区间 [start, end)：去掉首尾的全速奔跑段，只留动作本体（起于急刹、止于恢复全速之前）。 */
  pant:  { file: 'ink-runner-pant.svg',  duration: 5.8, frames: 72, keep: [1.05, 4.75] },
  cheer: { file: 'ink-runner-cheer.svg', duration: 4.8, frames: 67, keep: [1.05, 3.75] },
  wipe:  { file: 'ink-runner-wipe.svg',  duration: 5.4, frames: 72, keep: [1.00, 4.40] },
  drink: { file: 'ink-runner-drink.svg', duration: 6.4, frames: 72, keep: [1.00, 5.40] },
  /* 调整 31：终态循环——summit（终点插旗，旗帜与丝巾飘动）/ meditate（起点盘腿打坐呼吸）。原片本身就是 24 帧整循环，无需裁剪。 */
  summit: { file: 'ink-runner-summit.svg', duration: 1.65, frames: 24, keep: null },
  meditate: { file: 'ink-runner-meditate.svg', duration: 2.6, frames: 24, keep: null },
};
/* 终态片段带的背景矩形（底色渐变 + 日光晕）不进产物：PiLine 卡片自带底色。 */
const BG_PAINTS = new Set(['url(#bgGrad)', 'url(#sunGlow)']);
/* 站姿帧取 wipe 片段急刹立定后的第一帧（t≥1.55s，抬手之前）；腾空顶点帧由脚本按人体最高点自动挑。 */
const STAND_SOURCE = { clip: 'wipe', t: 1.55 };
const APEX_SOURCE = { clip: 'cheer' };

/* 画布裁到人体区（960×480 画布里人体实际只占 x≈400–700、y≈100–390；cheer 腾空会越出上沿，靠 overflow:visible 画出去）。 */
const VIEW_BOX = { x: 392, y: 100, w: 308, h: 290 };

/* ---------- 色值 → 令牌（R10：不写死色值）。素材未知的色值一律报错，不静默放过。 ---------- */
const COLOR_MAP = new Map([
  ['#191512', 'currentColor'],                       /* 人体近侧 / 头发 */
  ['#1e1915', 'currentColor'],                       /* 弧线残影主线 */
  ['#231b15', 'currentColor'],                       /* 速度线 */
  ['#312a24', 'var(--pl-runner-far)'],               /* 人体远侧 */
  ['#574d44', 'var(--pl-runner-far)'],               /* 弧线残影副线 */
  ['#cf4824', 'var(--pl-runner-accent)'],            /* 弧线残影点缀 / 瓶盖带 */
  ['#c83d1d', 'var(--pl-runner-accent)'],            /* 围巾 */
  ['#dc5a2a', 'var(--pl-runner-accent)'],
  ['#ee9358', 'var(--pl-runner-accent)'],
  ['#d87020', 'var(--pl-runner-accent)'],            /* 欢呼彩星 */
  ['#fbf7ee', 'var(--dsw-alias-bg-layer-1)'],        /* 拳部高光 / 瓶身 / 人体高光 */
  ['#b8a993', 'var(--pl-runner-dust)'],              /* 扬灰 */
  ['#7a6c5a', 'var(--pl-runner-dust)'],
  ['#dfd5c3', 'var(--pl-runner-dust)'],
  ['#8f8476', 'var(--pl-runner-dust)'],              /* 喘气白雾 */
  ['#3489b8', 'var(--dsw-alias-state-success-primary)'], /* 瓶中水 */
  ['#1f1a16', 'currentColor'], ['#1d1814', 'currentColor'],   /* 旗杆 / 石上暗部 */
  ['#221c18', 'var(--pl-runner-far)'], ['#3a322b', 'var(--pl-runner-far)'], /* 远侧石头 */
  ['#908476', 'var(--pl-runner-dust)'], ['#7c6f5e', 'var(--pl-runner-dust)'], /* 石纹 */
  ['#d4451f', 'var(--pl-runner-accent)'],                      /* 旗面点缀 */
]);
const mapColor = (hex) => { const v = COLOR_MAP.get(hex.toLowerCase()); if (!v) throw new Error(`unmapped colour ${hex}`); return v; };

/* ---------- path 压缩：绝对 → 相对坐标，隐式重复命令，去多余空格（无损：坐标先按 0.1 取整，再取精确差值） ---------- */
const r1 = (v) => { const s = (Math.round(v * 10) / 10).toFixed(1); return s.endsWith('.0') ? s.slice(0, -2) : (s === '-0' ? '0' : s); };
/* 相邻数字只在后一个以负号开头时才能省掉空格；以小数点开头（如 .6）或正数都必须隔开，否则 -7.8 与 .6 会粘成 -7.80.6。 */
const joinNums = (nums) => nums.reduce((acc, n, i) => (i === 0 ? n : acc + (n.startsWith('-') ? '' : ' ') + n), '');
export function compactPath(d) {
  const toks = d.match(/[A-Za-z]|-?\d*\.?\d+/g) || [];
  const out = []; let i = 0; let cmd = null; let last = null; let cx = 0; let cy = 0; let sx = 0; let sy = 0;
  /* 段与段之间同样要隔开：上一段末尾是数字、下一段以数字或小数点开头时补一个空格（负号开头可省）。 */
  const push = (c, nums) => {
    const s = joinNums(nums);
    const prev = out.length ? out[out.length - 1] : '';
    const sep = /[0-9.]$/.test(prev) && /^[0-9.]/.test(s) ? ' ' : '';
    out.push(sep + (c === last ? s : c + s)); last = c;
  };
  while (i < toks.length) {
    const t = toks[i];
    if (/^[A-Za-z]$/.test(t)) {
      cmd = t; i += 1;
      if (cmd === 'Z' || cmd === 'z') { out.push('z'); cx = sx; cy = sy; last = null; cmd = null; }
      else if (!'MmLlQqCc'.includes(cmd)) throw new Error(`unsupported path command ${cmd}`);
      continue;
    }
    if (cmd === 'M' || cmd === 'm') {
      let x = +toks[i]; let y = +toks[i + 1]; i += 2;
      if (cmd === 'm') { x += cx; y += cy; }
      push('m', [r1(x - cx), r1(y - cy)]); cx = sx = x; cy = sy = y; cmd = cmd === 'M' ? 'L' : 'l'; last = null; continue;
    }
    if (cmd === 'L' || cmd === 'l') {
      let x = +toks[i]; let y = +toks[i + 1]; i += 2;
      if (cmd === 'l') { x += cx; y += cy; }
      push('l', [r1(x - cx), r1(y - cy)]); cx = x; cy = y; continue;
    }
    if (cmd === 'Q' || cmd === 'q') {
      let a = +toks[i]; let b = +toks[i + 1]; let x = +toks[i + 2]; let y = +toks[i + 3]; i += 4;
      if (cmd === 'q') { a += cx; b += cy; x += cx; y += cy; }
      push('q', [r1(a - cx), r1(b - cy), r1(x - cx), r1(y - cy)]); cx = x; cy = y; continue;
    }
    if (cmd === 'C' || cmd === 'c') {
      let a = +toks[i]; let b = +toks[i + 1]; let c = +toks[i + 2]; let e = +toks[i + 3]; let x = +toks[i + 4]; let y = +toks[i + 5]; i += 6;
      if (cmd === 'c') { a += cx; b += cy; c += cx; e += cy; x += cx; y += cy; }
      push('c', [r1(a - cx), r1(b - cy), r1(c - cx), r1(e - cy), r1(x - cx), r1(y - cy)]); cx = x; cy = y; continue;
    }
    throw new Error(`dangling numbers in path near ${toks.slice(i, i + 4).join(' ')}`);
  }
  return out.join('');
}

/* ---------- 元素级处理 ---------- */
const attrRe = /([\w-]+)="([^"]*)"/g;
function processElement(tag, attrs) {
  const a = Object.fromEntries([...attrs.matchAll(attrRe)].map((m) => [m[1], m[2]]));
  const opacity = a.opacity === undefined ? 1 : +a.opacity;
  if (tag === 'rect' && BG_PAINTS.has(a.fill)) return '';
  if (tag === 'path') {
    if (a.d === undefined) return '';
    if (!(opacity > 0)) return '';                                                   /* 隐形扬灰粒子：导出器烘进去的 opacity=0 */
    if (a.fill === '#2b231c' && a.opacity === '0.32') return '';                    /* 地面横线 */
    if (NO_DUST && a.filter === 'url(#dustBlur)') return '';                        /* 可见扬灰（--no-dust） */
  }
  const out = [];
  for (const [k, v] of Object.entries(a)) {
    if (k === 'filter') { if (v !== 'url(#inkRough)' && v !== 'url(#dustBlur)') throw new Error(`unknown filter ${v}`); continue; }
    if (k === 'opacity' && v === '1') continue;
    if (k === 'd') { out.push(`d="${compactPath(v)}"`); continue; }
    if (k === 'fill' || k === 'stroke') {
      if (v.startsWith('#')) { out.push(`${k}="${mapColor(v)}"`); continue; }
      if (v === 'url(#scarfGrad)') { out.push(`${k}="url(#SCARF_ID)"`); continue; }
      if (v === 'url(#shadowGrad)') { out.push(`${k}="url(#SHADOW_ID)"`); continue; }
      if (v === 'url(#flagGrad)') { out.push(`${k}="url(#FLAG_ID)"`); continue; }
      if (v === 'url(#rockGrad)') { out.push(`${k}="url(#ROCK_ID)"`); continue; }
      if (v.startsWith('url(')) throw new Error(`unknown paint ${v}`);
      out.push(`${k}="${v}"`); continue;
    }
    if (v.includes('#') && /#[0-9a-fA-F]{3,8}\b/.test(v)) throw new Error(`unmapped colour in ${k}="${v}"`);
    out.push(`${k}="${v}"`);
  }
  return `<${tag} ${out.join(' ')}/>`;
}
function processMarkup(body) {
  return body
    .replace(/<(path|rect|circle|ellipse|line)\b([^>]*?)\/>/g, (_, tag, attrs) => processElement(tag, attrs))
    .replace(/<(path|rect|circle|ellipse|line)\b([^>]*?)><\/\1>/g, (_, tag, attrs) => processElement(tag, attrs))
    .replace(/<g\b([^>]*)>/g, (_, attrs) => `<g${attrs.replace(/ filter="url\(#inkRough\)"/, '').replace(/ filter="url\(#dustBlur\)"/, '')}>`)
    .replace(/<g>\s*<\/g>/g, '')
    .replace(/\s*\n\s*/g, '');
}

/* ---------- 读帧 ---------- */
function readFrames(name) {
  const clip = CLIPS[name];
  const raw = readFileSync(join(SRC, clip.file), 'utf8');
  const vb = raw.match(/viewBox="([^"]+)"/)[1];
  if (vb !== '0 0 960 480') throw new Error(`${clip.file}: unexpected viewBox ${vb}`);
  const opens = [...raw.matchAll(/<g class="f f(\d+)">/g)];
  const frames = opens.map((m, i) => {
    const end = i + 1 < opens.length ? opens[i + 1].index : raw.indexOf('</svg>');
    const body = raw.slice(m.index + m[0].length, end);
    const close = body.lastIndexOf('</g>');
    return { idx: +m[1], t: (+m[1]) * clip.duration / clip.frames, markup: body.slice(0, close) };
  });
  if (frames.length !== clip.frames) throw new Error(`${clip.file}: expected ${clip.frames} frames, got ${frames.length}`);
  return { raw, frames };
}

/* 人体包围盒（只看人体近侧色，用于挑腾空顶点帧与核对裁剪框）。 */
function bodyTop(frame) {
  let min = Infinity;
  for (const m of frame.markup.matchAll(/<path d="([^"]+)" fill="#191512"/g)) {
    const n = m[1].match(/-?\d*\.?\d+/g).map(Number);
    for (let i = 1; i < n.length; i += 2) if (n[i] < min) min = n[i];
  }
  return min;
}

/* ---------- 组装片段 ---------- */
function defsFor(prefix) {
  return `<defs><linearGradient id="${prefix}-scarf" x1="1" y1="0" x2="0" y2="0.3">`
    + `<stop offset="0%" stop-color="var(--pl-runner-accent)"/><stop offset="65%" stop-color="var(--pl-runner-accent)" stop-opacity=".85"/><stop offset="100%" stop-color="var(--pl-runner-accent)" stop-opacity=".7"/></linearGradient>`
    + `<radialGradient id="${prefix}-shadow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="var(--dsw-alias-label-primary)" stop-opacity=".28"/><stop offset="70%" stop-color="var(--dsw-alias-label-primary)" stop-opacity=".09"/><stop offset="100%" stop-color="var(--dsw-alias-label-primary)" stop-opacity="0"/></radialGradient></defs>`;
}
const flagDefs = (prefix) => `<linearGradient id="${prefix}-flag" x1="1" y1="0" x2="0" y2="0.22"><stop offset="0%" stop-color="var(--pl-runner-accent)"/><stop offset="100%" stop-color="var(--pl-runner-accent)" stop-opacity=".8"/></linearGradient>`
  + `<linearGradient id="${prefix}-rock" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0%" stop-color="var(--pl-runner-dust)"/><stop offset="48%" stop-color="var(--pl-runner-far)"/><stop offset="100%" stop-color="currentColor"/></linearGradient>`;
const finalize = (markup, prefix) => processMarkup(markup).replaceAll('SCARF_ID', `${prefix}-scarf`).replaceAll('SHADOW_ID', `${prefix}-shadow`).replaceAll('FLAG_ID', `${prefix}-flag`).replaceAll('ROCK_ID', `${prefix}-rock`);
/* summit 片段多两面渐变（旗面、巨石），其余片段不带。 */
const extraDefs = (name) => (name === 'summit' ? flagDefs(`plrc-${name}`) : '');

function buildClip(name, frames, fps) {
  const clip = CLIPS[name];
  let kept; let durationS;
  if (!clip.keep) { kept = frames.map((f, i) => ({ ...f, out: i })); durationS = clip.duration; }
  else {
    const span = clip.keep[1] - clip.keep[0];
    const count = Math.round(span * fps);
    durationS = count / fps;
    /* 按目标帧率在保留区间内等距取时刻，各取离得最近的原始帧（原片 11–14fps，重采样到 10fps 只会丢帧不重复）。 */
    kept = Array.from({ length: count }, (_, i) => {
      const t = clip.keep[0] + (i / count) * span;
      let best = frames[0];
      for (const f of frames) if (Math.abs(f.t - t) < Math.abs(best.t - t)) best = f;
      return { ...best, out: i };
    });
  }
  const n = kept.length;
  const prefix = `plrc-${name}`;
  const durVar = `var(--plrc-dur,${durationS.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}s)`;
  const delays = kept.map((f) => { const k = -((n - f.out) / n); return `.${prefix}-f${f.out}{animation-delay:calc(${durVar}*${k.toFixed(4)})}`; }).join('');
  const step = (100 / n).toFixed(4);
  const css = `.${prefix}-root{--plrc-dur:${durationS.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}s}`
    + `.${prefix}-f{opacity:0;animation:${prefix}-kf ${durVar} steps(1,end) infinite}`
    + `@keyframes ${prefix}-kf{0%{opacity:1}${step}%{opacity:0}100%{opacity:0}}${delays}`;
  const body = defsFor(prefix) + extraDefs(name) + kept.map((f) => `<g class="${prefix}-f ${prefix}-f${f.out}">${finalize(f.markup, prefix)}</g>`).join('');
  return { name, prefix, css, body, frames: n, durationMs: Math.round(durationS * 1000), sourceFrames: kept.map((f) => f.idx) };
}

/* ---------- 单帧 ---------- */
function buildStill(prefix, frame, extras = '') {
  return { prefix, body: defsFor(prefix) + extras + `<g class="${prefix}-still">${finalize(frame.markup, prefix)}</g>` };
}

/* ---------- 主流程 ---------- */
const report = {};
const loaded = Object.fromEntries(Object.keys(CLIPS).map((k) => [k, readFrames(k)]));
const run = buildClip('run', loaded.run.frames, FPS);
const LOOPS = ['summit', 'meditate'];
const clips = Object.fromEntries([...['pant', 'cheer', 'wipe', 'drink'], ...LOOPS].map((k) => [k, buildClip(k, loaded[k].frames, FPS)]));

const wipeFrames = loaded.wipe.frames;
const standFrame = wipeFrames.find((f) => f.t >= STAND_SOURCE.t) || wipeFrames[wipeFrames.length - 1];
const apexFrame = loaded.cheer.frames.filter((f) => f.t >= CLIPS.cheer.keep[0] && f.t < CLIPS.cheer.keep[1])
  .reduce((best, f) => (bodyTop(f) < bodyTop(best) ? f : best));
const stand = buildStill('plrc-stand', standFrame);
const apex = buildStill('plrc-apex', apexFrame);
/* 喘气代表帧（减少动态效果下终止态用）：保留段内头最低（蹲得最深）的那一帧。 */
const pantFrame = loaded.pant.frames.filter((f) => f.t >= CLIPS.pant.keep[0] && f.t < CLIPS.pant.keep[1])
  .reduce((best, f) => (bodyTop(f) > bodyTop(best) ? f : best));
const pant = buildStill('plrc-crouch', pantFrame);
/* 调整 31：终态代表帧（减少动态效果下用）——插旗、打坐各取循环首帧。 */
const summitStill = buildStill('plrc-summit', loaded.summit.frames[0], flagDefs('plrc-summit'));
const meditateStill = buildStill('plrc-meditate', loaded.meditate.frames[0]);

/* 裁剪框核对：人体包围盒必须落在 viewBox 内（腾空帧允许越出上沿）。 */
const box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
for (const k of Object.keys(loaded)) for (const f of loaded[k].frames) {
  /* 拳头等部件画在 transform 组里用局部坐标（以 "M -" 开头），不计入包围盒。 */
  for (const m of f.markup.matchAll(/<path d="(M [^-][^"]+)" fill="#(?:191512|312a24)"/g)) {
    const n = m[1].match(/-?\d*\.?\d+/g).map(Number);
    for (let i = 0; i < n.length; i += 2) { if (n[i] < box.minX) box.minX = n[i]; if (n[i] > box.maxX) box.maxX = n[i]; if (n[i + 1] < box.minY) box.minY = n[i + 1]; if (n[i + 1] > box.maxY) box.maxY = n[i + 1]; }
  }
}
/* 腾空帧允许越出上沿（y 最小值不检查）。 */
if (box.minX < VIEW_BOX.x || box.maxX > VIEW_BOX.x + VIEW_BOX.w || box.maxY > VIEW_BOX.y + VIEW_BOX.h) throw new Error(`viewBox ${JSON.stringify(VIEW_BOX)} clips the runner body ${JSON.stringify(box)}`);

const q = (s) => JSON.stringify(s);
const tsOut = `/* Generated by scripts/gen-runner-clips.mjs — do not edit by hand.
   Source: Geeson's ink-brush runner SVG set (Inbox 261218, self-owned, no third-party attribution), post-processed:
   head/tail run segments trimmed where applicable, resampled, path data compacted, viewBox cropped to the body,
   colours mapped to PiLine tokens (currentColor / --pl-runner-* / --dsw-alias-*). Regenerate: npm run gen:runner */
import type { RunnerClipName } from './lib/runner-moves';

export type { RunnerClipName };

/** 与调度层共用同一集合（runner-moves.ts 是唯一真身）：调度动作 + 终态循环片段。 */

/** Shared viewBox of every runner clip (cropped to the figure; the figure may overflow the top while airborne). */
export const RUNNER_VIEW_BOX = ${q(`${VIEW_BOX.x} ${VIEW_BOX.y} ${VIEW_BOX.w} ${VIEW_BOX.h}`)} as const;

export interface RunnerClipAsset {
  name: RunnerClipName;
  /** Frame count after trimming/resampling. */
  frames: number;
  /** Natural duration of one full play-through (ms) at speed 1. */
  durationMs: number;
  /** \\<style> text: class prefix, --plrc-dur default, keyframes and per-frame delays. Hoist once per name. */
  css: string;
  /** Everything inside the \\<svg> element except the style: defs + frame groups. */
  body: string;
}

/** Run loop: inlined into the client bundle (always needed, plays by default). */
export const RUNNER_RUN_CLIP: RunnerClipAsset = { name: 'run', frames: ${run.frames}, durationMs: ${run.durationMs}, css: ${q(run.css)}, body: ${q(run.body)} };

/** Still frames: paused → stand, completed → cheer apex. */
export const RUNNER_STAND_FRAME = ${q(stand.body)} as const;
export const RUNNER_CHEER_APEX_FRAME = ${q(apex.body)} as const;
export const RUNNER_STAND_STYLE = ${q(`.${stand.prefix}-still{opacity:1}`)} as const;
/** 调整 7：终止态在减少动态效果下的喘气代表帧。 */
export const RUNNER_PANT_CROUCH_FRAME = ${q(pant.body)} as const;
export const RUNNER_PANT_STILL_STYLE = ${q(`.${pant.prefix}-still{opacity:1}`)} as const;
export const RUNNER_APEX_STYLE = ${q(`.${apex.prefix}-still{opacity:1}`)} as const;
/** 调整 31：终态代表帧（减少动态效果）——completed 插旗、terminated 打坐。 */
export const RUNNER_SUMMIT_STILL_FRAME = ${q(summitStill.body)} as const;
export const RUNNER_MEDITATE_STILL_FRAME = ${q(meditateStill.body)} as const;
export const RUNNER_SUMMIT_STILL_STYLE = ${q(`.${summitStill.prefix}-still{opacity:1}`)} as const;
export const RUNNER_MEDITATE_STILL_STYLE = ${q(`.${meditateStill.prefix}-still{opacity:1}`)} as const;
`;
writeFileSync(join(root, 'src/client/runner-clips.ts'), tsOut);

const outDir = join(root, 'assets/runner');
mkdirSync(outDir, { recursive: true });
/* 写出 6 个外部片段文件名，须与 src/shared/runner-assets.ts 的 RUNNER_EXTERNAL_CLIP_NAMES / runnerAssetFileName 一致（守卫测试锁定）。 */
for (const k of ['pant', 'cheer', 'wipe', 'drink', ...LOOPS]) {
  const c = clips[k];
  const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Generated by scripts/gen-runner-clips.mjs (source: Geeson's ink-brush runner set, Inbox 261218). Do not edit by hand. -->\n`
    + `<svg xmlns="http://www.w3.org/2000/svg" class="${c.prefix}-root" viewBox="${VIEW_BOX.x} ${VIEW_BOX.y} ${VIEW_BOX.w} ${VIEW_BOX.h}" width="${VIEW_BOX.w}" height="${VIEW_BOX.h}">\n<style>${c.css}</style>\n${c.body}\n</svg>\n`;
  writeFileSync(join(outDir, `ink-runner-${k}.svg`), svg);
}

if (REPORT) {
  const sz = (s) => Buffer.byteLength(s, 'utf8');
  for (const k of Object.keys(loaded)) report[k] = { source: sz(loaded[k].raw), framesIn: loaded[k].frames.length };
  report.run = { ...report.run, bytes: sz(tsOut), framesOut: run.frames, durationMs: run.durationMs };
  for (const k of ['pant', 'cheer', 'wipe', 'drink', ...LOOPS]) report[k] = { ...report[k], bytes: sz(readFileSync(join(outDir, `ink-runner-${k}.svg`))), framesOut: clips[k].frames, durationMs: clips[k].durationMs, sourceFrames: clips[k].sourceFrames.join(',') };
  report.stand = { sourceFrame: `wipe#${standFrame.idx}`, bytes: sz(stand.body) };
  report.apex = { sourceFrame: `cheer#${apexFrame.idx}`, bytes: sz(apex.body) };
report.pantStill = { sourceFrame: `pant#${pantFrame.idx}`, bytes: sz(pant.body) };
  report.summitStill = { sourceFrame: 'summit#0', bytes: sz(summitStill.body) }; report.meditateStill = { sourceFrame: 'meditate#0', bytes: sz(meditateStill.body) };
  report.bodyBox = box; report.viewBox = VIEW_BOX;
  console.log(JSON.stringify(report, null, 1));
}
