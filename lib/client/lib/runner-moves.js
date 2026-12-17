const RUNNER_MOVE_PARAMS = { runMin: 2600, runMax: 5800, doubleJumpMs: 840, haltMs: 1e3 };
const SPECIAL_MOVES = ["doubleJump", "wipe", "drink", "rest", "squat"];
const clamp01 = (v) => !Number.isFinite(v) ? 0 : v < 0 ? 0 : v > 1 ? 1 : v;
function runnerMoveDuration(move, params = RUNNER_MOVE_PARAMS) {
  if (move === "doubleJump") return params.doubleJumpMs;
  if (move === "run") return params.runMin;
  return params.haltMs;
}
function runnerMoveState(move, random, params = RUNNER_MOVE_PARAMS) {
  if (move === "run") {
    const t = clamp01(random());
    const duration = params.runMin + Math.round(t * (params.runMax - params.runMin));
    return { move, duration };
  }
  return { move, duration: runnerMoveDuration(move, params) };
}
function nextRunnerMove(state, elapsed, random, params = RUNNER_MOVE_PARAMS) {
  const t = Number.isFinite(elapsed) ? elapsed : 0;
  if (t < state.duration) return state;
  if (state.move === "run") {
    const idx = Math.min(SPECIAL_MOVES.length - 1, Math.floor(clamp01(random()) * SPECIAL_MOVES.length));
    const move = SPECIAL_MOVES[idx];
    return { move, duration: runnerMoveDuration(move, params) };
  }
  return runnerMoveState("run", random, params);
}
function runnerMoveIsHalt(move) {
  return move === "wipe" || move === "drink" || move === "rest" || move === "squat";
}
function runnerMoveAdvancesX(move) {
  return !runnerMoveIsHalt(move);
}
function runnerAdvanceX(move, dtMs, speedPxPerSec = 80) {
  if (runnerMoveIsHalt(move)) return 0;
  const dt = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
  return speedPxPerSec * dt / 1e3;
}
export {
  RUNNER_MOVE_PARAMS,
  nextRunnerMove,
  runnerAdvanceX,
  runnerMoveAdvancesX,
  runnerMoveDuration,
  runnerMoveIsHalt,
  runnerMoveState
};
