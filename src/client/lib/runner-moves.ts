/* v0.5 调整 8：跑道小人的动作调度纯逻辑（零依赖，随机源由调用方注入以便测试）。
   随机动作：连续跳跃两次 / 擦汗 / 喝水 / 停下来休息 / 蹲着；
   奔跑是常态；停下类动作原地约一秒，跳跃与奔跑照常前进。 */

export type RunnerMoveName = 'run' | 'doubleJump' | 'wipe' | 'drink' | 'rest' | 'squat';

export type RandomSource = () => number;

export interface RunnerMoveParams {
  /** 奔跑常态持续时间的随机下界（ms）。 */
  runMin: number;
  /** 奔跑常态持续时间的随机上界（ms）。 */
  runMax: number;
  /** 连续跳跃两次（两段跳跃）的总时长（ms）。 */
  doubleJumpMs: number;
  /** 擦汗 / 喝水 / 休息 / 蹲着的原地停下时长（ms）。 */
  haltMs: number;
}

export const RUNNER_MOVE_PARAMS: RunnerMoveParams = { runMin: 2600, runMax: 5800, doubleJumpMs: 840, haltMs: 1000 };

export interface RunnerMoveState {
  move: RunnerMoveName;
  /** 当前动作总时长（ms）；奔跑时为下一次随机动作前的间隔。 */
  duration: number;
}

const SPECIAL_MOVES: readonly RunnerMoveName[] = ['doubleJump', 'wipe', 'drink', 'rest', 'squat'];

const clamp01 = (v: number): number => (!Number.isFinite(v) ? 0 : v < 0 ? 0 : v > 1 ? 1 : v);

export function runnerMoveDuration(move: RunnerMoveName, params: RunnerMoveParams = RUNNER_MOVE_PARAMS): number {
  if (move === 'doubleJump') return params.doubleJumpMs;
  if (move === 'run') return params.runMin;
  return params.haltMs;
}

/** 生成某个动作的初始状态；奔跑的间隔从 [runMin, runMax] 随机取。 */
export function runnerMoveState(move: RunnerMoveName, random: RandomSource, params: RunnerMoveParams = RUNNER_MOVE_PARAMS): RunnerMoveState {
  if (move === 'run') {
    const t = clamp01(random());
    const duration = params.runMin + Math.round(t * (params.runMax - params.runMin));
    return { move, duration };
  }
  return { move, duration: runnerMoveDuration(move, params) };
}

/** 调度一步：未到时长保持；奔跑到点随机挑一个特殊动作；特殊动作到点回落奔跑。 */
export function nextRunnerMove(state: RunnerMoveState, elapsed: number, random: RandomSource, params: RunnerMoveParams = RUNNER_MOVE_PARAMS): RunnerMoveState {
  const t = Number.isFinite(elapsed) ? elapsed : 0;
  if (t < state.duration) return state;
  if (state.move === 'run') {
    const idx = Math.min(SPECIAL_MOVES.length - 1, Math.floor(clamp01(random()) * SPECIAL_MOVES.length));
    const move = SPECIAL_MOVES[idx];
    return { move, duration: runnerMoveDuration(move, params) };
  }
  return runnerMoveState('run', random, params);
}

/** 擦汗 / 喝水 / 休息 / 蹲着：原地停下，水平位置不前进。 */
export function runnerMoveIsHalt(move: RunnerMoveName): boolean {
  return move === 'wipe' || move === 'drink' || move === 'rest' || move === 'squat';
}

/** 奔跑、跳跃与连续跳跃照常前进；停下类动作不前进。 */
export function runnerMoveAdvancesX(move: RunnerMoveName): boolean {
  return !runnerMoveIsHalt(move);
}

/** 给定时间片内小人的水平推进量（px）；停下类动作恒为 0。 */
export function runnerAdvanceX(move: RunnerMoveName, dtMs: number, speedPxPerSec = 80): number {
  if (runnerMoveIsHalt(move)) return 0;
  const dt = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
  return speedPxPerSec * dt / 1000;
}
