import {
  RUNNER_ACTION_CLIP_NAMES,
  RUNNER_EXTERNAL_CLIP_FILES,
  runnerAssetPath
} from "../../shared/runner-assets.js";
const RUNNER_MOVE_PARAMS = {
  runMin: 2600,
  runMax: 5800,
  clipMs: { pant: 3700, cheer: 2700, wipe: 3400, drink: 4400 }
};
const RUNNER_RUN_CYCLE_MS = 847;
const SPECIAL_MOVES = RUNNER_ACTION_CLIP_NAMES;
const clamp01 = (v) => !Number.isFinite(v) ? 0 : v < 0 ? 0 : v > 1 ? 1 : v;
const runnerSpeedOf = (speed) => Number.isFinite(speed) && speed > 0 ? speed : 1;
function runnerMoveDuration(move, params = RUNNER_MOVE_PARAMS) {
  if (move === "run") return params.runMin;
  return params.clipMs[move];
}
function runnerClipDurationMs(move, speed = 1, params = RUNNER_MOVE_PARAMS) {
  const base = move === "run" ? RUNNER_RUN_CYCLE_MS : runnerMoveDuration(move, params);
  return Math.max(1, Math.round(base / runnerSpeedOf(speed)));
}
function runnerMoveState(move, random, params = RUNNER_MOVE_PARAMS, speed = 1) {
  const k = runnerSpeedOf(speed);
  if (move === "run") {
    const t = clamp01(random());
    const duration = params.runMin + Math.round(t * (params.runMax - params.runMin));
    return { move, duration: Math.max(1, Math.round(duration / k)) };
  }
  return { move, duration: Math.max(1, Math.round(runnerMoveDuration(move, params) / k)) };
}
function nextRunnerMove(state, elapsed, random, params = RUNNER_MOVE_PARAMS, speed = 1) {
  const t = Number.isFinite(elapsed) ? elapsed : 0;
  if (t < state.duration) return state;
  if (state.move === "run") {
    const idx = Math.min(SPECIAL_MOVES.length - 1, Math.floor(clamp01(random()) * SPECIAL_MOVES.length));
    return runnerMoveState(SPECIAL_MOVES[idx], random, params, speed);
  }
  return runnerMoveState("run", random, params, speed);
}
function runnerMoveIsHalt(move) {
  return move === "pant" || move === "wipe" || move === "drink";
}
function runnerMoveAdvancesX(move) {
  return !runnerMoveIsHalt(move);
}
function runnerAdvanceX(move, dtMs, speedPxPerSec = 80) {
  if (runnerMoveIsHalt(move)) return 0;
  const dt = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
  return speedPxPerSec * dt / 1e3;
}
function runnerClipSource(move) {
  if (move === "run") return { name: move, inline: true, path: null };
  return { name: move, inline: false, path: runnerAssetPath(move) };
}
function runnerClipAssetPath(move) {
  return runnerClipSource(move).path;
}
const RUNNER_CLIP_FILES = RUNNER_EXTERNAL_CLIP_FILES;
const STYLE_RE = /<style>([\s\S]*?)<\/style>/;
const OPEN_SVG_RE = /^\s*<\?xml[^>]*>\s*(?:<!--[\s\S]*?-->\s*)?<svg\b[^>]*>/;
const CLOSE_SVG_RE = /<\/svg>\s*$/;
function runnerClipParts(svgText, move) {
  if (typeof svgText !== "string" || svgText.length > 2e6) return null;
  const style = svgText.match(STYLE_RE);
  if (!style || svgText.indexOf("<style>") !== svgText.lastIndexOf("<style>")) return null;
  const head = svgText.match(OPEN_SVG_RE);
  if (!head || (svgText.match(/<svg\b/g) || []).length !== 1) return null;
  const parts = { css: style[1], body: svgText.slice(head[0].length, svgText.search(CLOSE_SVG_RE)).replace(style[0], "") };
  return runnerClipPartsMatch(parts, move) ? parts : null;
}
function runnerClipPartsMatch(parts, move) {
  if (!parts || typeof parts.css !== "string" || typeof parts.body !== "string") return false;
  const prefix = `plrc-${move}`;
  return parts.css.includes(`.${prefix}-root{`) && parts.css.includes(`.${prefix}-f{`) && parts.body.includes(`class="${prefix}-f ${prefix}-f0"`);
}
function runnerClipLoadReduce(state, event) {
  if (event.type === "start") {
    if (event.move === state.move && state.status !== "idle" && state.status !== "failed") return state;
    return runnerClipSource(event.move).inline ? { move: event.move, status: "inline", parts: null } : { move: event.move, status: "loading", parts: null };
  }
  if (event.move !== state.move || state.status !== "loading") return state;
  if (event.type === "loaded") return runnerClipPartsMatch(event.parts, state.move) ? { move: state.move, status: "ready", parts: event.parts } : { move: state.move, status: "failed", parts: null };
  return { move: state.move, status: "failed", parts: null };
}
function runnerClipStatusFor(taskStatus) {
  const st = String(taskStatus || "");
  if (st === "completed") return "completed";
  if (st === "terminated") return "terminated";
  if (st === "running") return "running";
  return "paused";
}
function runnerLoopMoveFor(status) {
  if (status === "completed") return "summit";
  if (status === "terminated") return "meditate";
  return null;
}
function runnerClipContainerClass(paused, className) {
  const own = "pl-runclip" + (paused ? " pl-runclip-paused" : "");
  const extra = typeof className === "string" ? className.trim() : "";
  return extra ? own + " " + extra : own;
}
export {
  RUNNER_CLIP_FILES,
  RUNNER_MOVE_PARAMS,
  RUNNER_RUN_CYCLE_MS,
  nextRunnerMove,
  runnerAdvanceX,
  runnerClipAssetPath,
  runnerClipContainerClass,
  runnerClipDurationMs,
  runnerClipLoadReduce,
  runnerClipParts,
  runnerClipPartsMatch,
  runnerClipSource,
  runnerClipStatusFor,
  runnerLoopMoveFor,
  runnerMoveAdvancesX,
  runnerMoveDuration,
  runnerMoveIsHalt,
  runnerMoveState,
  runnerSpeedOf
};
