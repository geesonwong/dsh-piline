/* v0.5 调整 15：跑道小人的动作调度纯逻辑（零依赖，随机源由调用方注入以便测试）。
   动作集合对齐墨笔小人素材（scripts/gen-runner-clips.mjs 的产物）：
   奔跑（run）是常态；pant（半蹲喘气）/ wipe（站立擦汗）/ drink（停下喝水）是停下类原地动作，cheer（欢呼跳起）照常前进；
   四个调度动作片段各自是「急刹 → 动作 → 恢复奔跑」的闭环，播完一次即回奔跑。随机出现、不是固定循环。
   外部片段清单（六个：四个调度动作 + summit/meditate 两个终态循环）唯一真身在 src/shared/runner-assets.ts。 */
import {
  RUNNER_ACTION_CLIP_NAMES,
  RUNNER_EXTERNAL_CLIP_FILES,
  RUNNER_LOOP_CLIP_NAMES,
  runnerAssetPath,
  type RunnerActionClipName,
  type RunnerLoopClipName,
} from '../../shared/runner-assets.js';

export type RunnerMoveName = 'run' | RunnerActionClipName;
/** 调整 31：任务终态的稳态循环片段（外取静态资源，不参与调度）。 */
export type RunnerLoopName = RunnerLoopClipName;
export type RunnerClipName = RunnerMoveName | RunnerLoopName;

export type RandomSource = () => number;

export interface RunnerMoveParams {
  /** 奔跑常态持续时间的随机下界（ms，速度系数为 1 时）。 */
  runMin: number;
  /** 奔跑常态持续时间的随机上界（ms，速度系数为 1 时）。 */
  runMax: number;
  /** 四个动作片段一次完整播放的时长（ms，速度系数为 1 时）；必须与素材时长一致（见 tests/unit/runner-clips-assets 守卫）。 */
  clipMs: Record<Exclude<RunnerMoveName, 'run'>, number>;
}

export const RUNNER_MOVE_PARAMS: RunnerMoveParams = {
  runMin: 2600,
  runMax: 5800,
  clipMs: { pant: 3700, cheer: 2700, wipe: 3400, drink: 4400 },
};

/** 奔跑循环一个周期（ms，速度系数为 1 时），供内联奔跑片段的 --plrc-dur 使用。 */
export const RUNNER_RUN_CYCLE_MS = 847;

export interface RunnerMoveState {
  move: RunnerMoveName;
  /** 当前动作总时长（ms，已按速度系数缩放）；奔跑时为下一次随机动作前的间隔。 */
  duration: number;
}

const SPECIAL_MOVES: readonly RunnerActionClipName[] = RUNNER_ACTION_CLIP_NAMES;

const clamp01 = (v: number): number => (!Number.isFinite(v) ? 0 : v < 0 ? 0 : v > 1 ? 1 : v);

/** 速度系数归一：非法或非正数一律按 1 处理。 */
export const runnerSpeedOf = (speed: number | undefined | null): number => (Number.isFinite(speed as number) && (speed as number) > 0 ? (speed as number) : 1);

/** 动作在速度系数 1 下的基础时长（ms）；奔跑返回随机下界。 */
export function runnerMoveDuration(move: RunnerMoveName, params: RunnerMoveParams = RUNNER_MOVE_PARAMS): number {
  if (move === 'run') return params.runMin;
  return params.clipMs[move];
}

/** 按速度系数缩放后的片段时长（ms），即渲染层 --plrc-dur 的取值来源。 */
export function runnerClipDurationMs(move: RunnerMoveName, speed = 1, params: RunnerMoveParams = RUNNER_MOVE_PARAMS): number {
  const base = move === 'run' ? RUNNER_RUN_CYCLE_MS : runnerMoveDuration(move, params);
  return Math.max(1, Math.round(base / runnerSpeedOf(speed)));
}

/** 生成某个动作的初始状态；奔跑的间隔从 [runMin, runMax] 随机取；时长按速度系数缩放。 */
export function runnerMoveState(move: RunnerMoveName, random: RandomSource, params: RunnerMoveParams = RUNNER_MOVE_PARAMS, speed = 1): RunnerMoveState {
  const k = runnerSpeedOf(speed);
  if (move === 'run') {
    const t = clamp01(random());
    const duration = params.runMin + Math.round(t * (params.runMax - params.runMin));
    return { move, duration: Math.max(1, Math.round(duration / k)) };
  }
  return { move, duration: Math.max(1, Math.round(runnerMoveDuration(move, params) / k)) };
}

/** 调度一步：未到时长保持；奔跑到点随机挑一个动作片段；片段播完回落奔跑。 */
export function nextRunnerMove(state: RunnerMoveState, elapsed: number, random: RandomSource, params: RunnerMoveParams = RUNNER_MOVE_PARAMS, speed = 1): RunnerMoveState {
  const t = Number.isFinite(elapsed) ? elapsed : 0;
  if (t < state.duration) return state;
  if (state.move === 'run') {
    const idx = Math.min(SPECIAL_MOVES.length - 1, Math.floor(clamp01(random()) * SPECIAL_MOVES.length));
    return runnerMoveState(SPECIAL_MOVES[idx], random, params, speed);
  }
  return runnerMoveState('run', random, params, speed);
}

/** 半蹲喘气 / 站立擦汗 / 停下喝水：原地停下，水平位置不前进。 */
export function runnerMoveIsHalt(move: RunnerMoveName): boolean {
  return move === 'pant' || move === 'wipe' || move === 'drink';
}

/** 奔跑与欢呼跳起照常前进；停下类动作不前进。 */
export function runnerMoveAdvancesX(move: RunnerMoveName): boolean {
  return !runnerMoveIsHalt(move);
}

/** 给定时间片内小人的水平推进量（px）；停下类动作恒为 0。 */
export function runnerAdvanceX(move: RunnerMoveName, dtMs: number, speedPxPerSec = 80): number {
  if (runnerMoveIsHalt(move)) return 0;
  const dt = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
  return speedPxPerSec * dt / 1000;
}

/* ---------- 片段资源：奔跑循环内联在 bundle，其余 6 个外部片段经 Host 静态路由按需取 ---------- */

export interface RunnerClipSource {
  name: RunnerClipName;
  /** true = 已内联在 bundle（runner-clips.ts），无需网络。 */
  inline: boolean;
  /** 静态路由路径；内联片段为 null。 */
  path: string | null;
}

export function runnerClipSource(move: RunnerClipName): RunnerClipSource {
  if (move === 'run') return { name: move, inline: true, path: null };
  return { name: move, inline: false, path: runnerAssetPath(move) };
}

/** 片段的静态路由路径；内联片段为 null。 */
export function runnerClipAssetPath(move: RunnerClipName): string | null {
  return runnerClipSource(move).path;
}

/** 全部 6 个外部片段文件名（来源 shared/runner-assets.ts；Host 白名单与路由注册同源，内联的 run 不在其中）。 */
export const RUNNER_CLIP_FILES: readonly string[] = RUNNER_EXTERNAL_CLIP_FILES;

export interface RunnerClipParts {
  /** <style> 文本：类名前缀、--plrc-dur 默认值、keyframes 与逐帧 animation-delay。 */
  css: string;
  /** <svg> 内除 <style> 外的全部内容（defs + 帧组）。 */
  body: string;
}

const STYLE_RE = /<style>([\s\S]*?)<\/style>/;
const OPEN_SVG_RE = /^\s*<\?xml[^>]*>\s*(?:<!--[\s\S]*?-->\s*)?<svg\b[^>]*>/;
const CLOSE_SVG_RE = /<\/svg>\s*$/;

/**
 * 把静态路由取回的整份 SVG 文档拆成可注入的两段（样式单独上提，避免同一片段被多个实例重复注入 <style>）。
 * 只接受「含 <style>、恰好一对 <svg>…</svg>、样式里带该片段类名前缀」的文档；结构不对返回 null，调用方按加载失败处理，绝不注入。
 */
export function runnerClipParts(svgText: string, move: RunnerClipName): RunnerClipParts | null {
  if (typeof svgText !== 'string' || svgText.length > 2_000_000) return null;
  const style = svgText.match(STYLE_RE);
  if (!style || svgText.indexOf('<style>') !== svgText.lastIndexOf('<style>')) return null;
  const head = svgText.match(OPEN_SVG_RE);
  if (!head || (svgText.match(/<svg\b/g) || []).length !== 1) return null;
  const parts = { css: style[1], body: svgText.slice(head[0].length, svgText.search(CLOSE_SVG_RE)).replace(style[0], '') };
  return runnerClipPartsMatch(parts, move) ? parts : null;
}

/** 已拆好的两段是否确实属于该片段（样式与第 0 帧都带该片段的类名前缀）。 */
export function runnerClipPartsMatch(parts: RunnerClipParts | null | undefined, move: RunnerClipName): boolean {
  if (!parts || typeof parts.css !== 'string' || typeof parts.body !== 'string') return false;
  const prefix = `plrc-${move}`;
  return parts.css.includes(`.${prefix}-root{`) && parts.css.includes(`.${prefix}-f{`) && parts.body.includes(`class="${prefix}-f ${prefix}-f0"`);
}

/* ---------- 片段加载状态机（渲染层据此决定显示哪一层） ---------- */

export type RunnerClipLoadStatus = 'inline' | 'idle' | 'loading' | 'ready' | 'failed';

export interface RunnerClipLoadState {
  move: RunnerClipName;
  status: RunnerClipLoadStatus;
  /** 已拆好的片段内容；status=ready 时非空。 */
  parts: RunnerClipParts | null;
}

export type RunnerClipLoadEvent =
  | { type: 'start'; move: RunnerClipName }
  | { type: 'loaded'; move: RunnerClipName; parts: RunnerClipParts }
  | { type: 'failed'; move: RunnerClipName };

/** 纯归约：加载事件只对应当前 move 才生效，迟到的结果（片段已切走）一律丢弃。 */
export function runnerClipLoadReduce(state: RunnerClipLoadState, event: RunnerClipLoadEvent): RunnerClipLoadState {
  if (event.type === 'start') {
    if (event.move === state.move && state.status !== 'idle' && state.status !== 'failed') return state;
    return runnerClipSource(event.move).inline ? { move: event.move, status: 'inline', parts: null } : { move: event.move, status: 'loading', parts: null };
  }
  if (event.move !== state.move || state.status !== 'loading') return state;
  if (event.type === 'loaded') return runnerClipPartsMatch(event.parts, state.move) ? { move: state.move, status: 'ready', parts: event.parts } : { move: state.move, status: 'failed', parts: null };
  return { move: state.move, status: 'failed', parts: null };
}

/* ---------- 任务状态 → 片段层状态（唯一的映射口径） ---------- */

export type RunnerClipStatus = 'running' | 'paused' | 'completed' | 'terminated';

/** 任务 running 才按调度播片段；completed / terminated 的稳态由 runnerLoopMoveFor 给出；其余（未开始/待办/就绪/等待/阻塞/暂停）一律站姿停帧。 */
export function runnerClipStatusFor(taskStatus: string | null | undefined): RunnerClipStatus {
  const st = String(taskStatus || '');
  if (st === 'completed') return 'completed';
  if (st === 'terminated') return 'terminated';
  if (st === 'running') return 'running';
  return 'paused';
}

/** 稳态循环片段（调整 31，覆盖调整 7）：completed 在终点插旗、terminated 回第一张卡片打坐；其余状态没有循环片段（null）。 */
export function runnerLoopMoveFor(status: RunnerClipStatus): RunnerLoopName | null {
  if (status === 'completed') return 'summit';
  if (status === 'terminated') return 'meditate';
  return null;
}

/** 片段层容器类名：paused 只加 `pl-runclip-paused`（CSS 只暂停帧轮播，不卸载）。 */
export function runnerClipContainerClass(paused: boolean, className?: string): string {
  const own = 'pl-runclip' + (paused ? ' pl-runclip-paused' : '');
  const extra = typeof className === 'string' ? className.trim() : '';
  return extra ? own + ' ' + extra : own;
}
