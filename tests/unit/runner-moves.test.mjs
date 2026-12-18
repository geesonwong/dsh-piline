import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RUNNER_CLIP_FILES,
  RUNNER_MOVE_PARAMS,
  RUNNER_RUN_CYCLE_MS,
  nextRunnerMove,
  runnerAdvanceX,
  runnerClipAssetPath,
  runnerClipContainerClass,
  runnerClipStatusFor, runnerLoopMoveFor,
  runnerClipDurationMs,
  runnerClipLoadReduce,
  runnerClipParts,
  runnerClipPartsMatch,
  runnerClipSource,
  runnerMoveAdvancesX,
  runnerMoveDuration,
  runnerMoveIsHalt,
  runnerMoveState,
  runnerSpeedOf,
} from '../../lib/client/lib/runner-moves.js';
import { RUNNER_EXTERNAL_CLIP_NAMES } from '../../lib/shared/runner-assets.js';

const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const CLIPS = ['pant', 'cheer', 'wipe', 'drink'];
const ALL_CLIPS = [...CLIPS, 'summit', 'meditate'];
const fakeParts = (name) => ({ css: `.plrc-${name}-root{--plrc-dur:1s}.plrc-${name}-f{opacity:0}`, body: `<defs></defs><g class="plrc-${name}-f plrc-${name}-f0"></g>` });

test('runner moves ①: run is the default and fallback; the four clip moves all end back in run', () => {
  const init = runnerMoveState('run', rng(1));
  assert.equal(init.move, 'run');
  assert.ok(init.duration >= RUNNER_MOVE_PARAMS.runMin && init.duration <= RUNNER_MOVE_PARAMS.runMax);
  assert.deepEqual(nextRunnerMove(init, init.duration - 1, rng(2)), init, 'stays in state before duration elapses');
  for (const move of CLIPS) {
    const st = runnerMoveState(move, rng(3));
    assert.equal(st.move, move);
    assert.equal(st.duration, RUNNER_MOVE_PARAMS.clipMs[move], `${move} lasts exactly the asset duration`);
    assert.equal(st.duration, runnerMoveDuration(move));
    const next = nextRunnerMove(st, st.duration, rng(4));
    assert.equal(next.move, 'run', `${move} falls back to run`);
    assert.ok(next.duration >= RUNNER_MOVE_PARAMS.runMin && next.duration <= RUNNER_MOVE_PARAMS.runMax);
  }
});

test('runner moves ②: run/cheer advance horizontally; pant/wipe/drink halt in place', () => {
  for (const move of ['run', 'cheer']) {
    assert.equal(runnerMoveIsHalt(move), false, move);
    assert.equal(runnerMoveAdvancesX(move), true, move);
    assert.ok(runnerAdvanceX(move, 500, 80) > 0, `${move} advances`);
  }
  for (const move of ['pant', 'wipe', 'drink']) {
    assert.equal(runnerMoveIsHalt(move), true, move);
    assert.equal(runnerMoveAdvancesX(move), false, move);
    assert.equal(runnerAdvanceX(move, 500, 80), 0, `${move} stays in place`);
  }
  assert.equal(runnerAdvanceX('run', 500, 80), 40);
  assert.equal(runnerAdvanceX('cheer', 500, 80), 40);
});

test('runner moves ③: scheduling is not a fixed loop — all four clips are reachable', () => {
  const simulate = (seed, steps) => {
    const r = rng(seed);
    let st = runnerMoveState('run', r);
    const out = [];
    for (let i = 0; i < steps; i++) {
      st = nextRunnerMove(st, st.duration, r);
      out.push(st.move);
    }
    return out;
  };
  const a = simulate(42, 40), b = simulate(7, 40);
  assert.ok(a.every(m => ['run', ...CLIPS].includes(m)));
  assert.notDeepEqual(a, b, 'different random source produces a different state sequence');
  assert.ok(new Set(a).size >= 3, 'clips are not a single repeating choice');
  const picks = [0.01, 0.3, 0.55, 0.8, 0.99].map(r => nextRunnerMove({ move: 'run', duration: 100 }, 100, () => r).move);
  assert.deepEqual(picks, ['pant', 'cheer', 'wipe', 'drink', 'drink'], 'all four clips are reachable by the random pick');
  assert.equal(nextRunnerMove({ move: 'run', duration: 100 }, 99, () => 0).move, 'run', 'no clip before the run interval elapses');
});

test('runner moves ④: random run interval stays within configured bounds and scales with speed', () => {
  for (const r of [0, 0.25, 0.5, 0.75, 1, 1.5, -0.2, NaN]) {
    const st = runnerMoveState('run', () => r);
    assert.ok(st.duration >= RUNNER_MOVE_PARAMS.runMin, `lower bound for r=${r}: ${st.duration}`);
    assert.ok(st.duration <= RUNNER_MOVE_PARAMS.runMax, `upper bound for r=${r}: ${st.duration}`);
  }
  const samples = Array.from({ length: 50 }, (_, i) => runnerMoveState('run', rng(i + 10)).duration);
  assert.ok(Math.min(...samples) < Math.max(...samples), 'intervals vary');
  assert.equal(runnerMoveState('run', () => 0).duration, RUNNER_MOVE_PARAMS.runMin);
  assert.equal(runnerMoveState('run', () => 1).duration, RUNNER_MOVE_PARAMS.runMax);
  assert.equal(runnerSpeedOf(2), 2);
  assert.equal(runnerSpeedOf(0), 1, 'zero speed is not a freeze');
  assert.equal(runnerSpeedOf(-1), 1);
  assert.equal(runnerSpeedOf(NaN), 1);
  assert.equal(runnerSpeedOf(undefined), 1);
  assert.equal(runnerClipDurationMs('pant', 2), 1850, '2× speed halves the clip');
  assert.equal(runnerClipDurationMs('pant', 0.5), 7400, '0.5× speed doubles the clip');
  assert.equal(runnerClipDurationMs('run', 1), RUNNER_RUN_CYCLE_MS, 'run cycle drives --plrc-dur of the inlined loop');
  assert.equal(runnerClipDurationMs('cheer', 1), RUNNER_MOVE_PARAMS.clipMs.cheer);
  assert.equal(runnerMoveState('wipe', rng(1), RUNNER_MOVE_PARAMS, 2).duration, 1700, 'state duration is speed-scaled');
});

test('runner clips ⑤: sources — run is inline, the six external clips come from the static route', () => {
  assert.deepEqual(runnerClipSource('run'), { name: 'run', inline: true, path: null });
  assert.deepEqual([...RUNNER_EXTERNAL_CLIP_NAMES], ALL_CLIPS, 'shared manifest = four actions + two terminal loops');
  for (const move of ALL_CLIPS) {
    assert.deepEqual(runnerClipSource(move), { name: move, inline: false, path: `/api/piline/assets/runner/ink-runner-${move}.svg` });
  }
  assert.deepEqual([...RUNNER_CLIP_FILES], ALL_CLIPS.map(m => `ink-runner-${m}.svg`));
  assert.equal(runnerClipAssetPath('run'), null);
  assert.equal(runnerClipAssetPath('drink'), '/api/piline/assets/runner/ink-runner-drink.svg');
});

test('runner clips ⑥: runnerClipParts accepts only a well-formed clip document with the matching prefix', () => {
  const good = `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Generated -->\n<svg xmlns="http://www.w3.org/2000/svg" class="plrc-pant-root" viewBox="392 100 308 290" width="308" height="290">\n<style>${fakeParts('pant').css}</style>\n<defs></defs><g class="plrc-pant-f plrc-pant-f0"></g>\n</svg>\n`;
  const parts = runnerClipParts(good, 'pant');
  assert.ok(parts, 'well-formed document splits');
  assert.equal(parts.css, fakeParts('pant').css);
  assert.equal(parts.body.trim(), '<defs></defs><g class="plrc-pant-f plrc-pant-f0"></g>');
  assert.equal(runnerClipParts(good, 'wipe'), null, 'prefix of another clip is rejected');
  assert.equal(runnerClipParts(good.replace('<style>', '').replace('</style>', ''), 'pant'), null, 'no style → reject');
  assert.equal(runnerClipParts(good + '<svg></svg>', 'pant'), null, 'a second <svg> → reject');
  assert.equal(runnerClipParts(good.replace('plrc-pant-f0', 'plrc-pant-f1'), 'pant'), null, 'frame 0 missing → reject');
  assert.equal(runnerClipParts('', 'pant'), null);
  assert.equal(runnerClipParts(null, 'pant'), null);
  assert.equal(runnerClipParts('x'.repeat(2_000_001), 'pant'), null, 'oversized payload → reject');
  assert.equal(runnerClipPartsMatch(null, 'pant'), false);
  assert.equal(runnerClipPartsMatch({ css: '', body: '' }, 'pant'), false);
  assert.equal(runnerClipPartsMatch(fakeParts('pant'), 'pant'), true);
  assert.equal(runnerClipPartsMatch(fakeParts('pant'), 'cheer'), false);
});

test('runner clips ⑦: load reducer — start/loaded/failed, late results for a switched-away move are dropped', () => {
  const idle = { move: 'run', status: 'inline', parts: null };
  const loading = runnerClipLoadReduce(idle, { type: 'start', move: 'pant' });
  assert.deepEqual(loading, { move: 'pant', status: 'loading', parts: null });
  assert.equal(runnerClipLoadReduce(loading, { type: 'start', move: 'pant' }), loading, 're-start while loading is a no-op (no duplicate fetch)');
  const late = runnerClipLoadReduce(loading, { type: 'loaded', move: 'wipe', parts: fakeParts('wipe') });
  assert.equal(late, loading, 'a result for another move is dropped');
  const failedOther = runnerClipLoadReduce(loading, { type: 'failed', move: 'wipe' });
  assert.equal(failedOther, loading);
  const ready = runnerClipLoadReduce(loading, { type: 'loaded', move: 'pant', parts: fakeParts('pant') });
  assert.deepEqual(ready, { move: 'pant', status: 'ready', parts: fakeParts('pant') });
  assert.deepEqual(runnerClipLoadReduce(loading, { type: 'loaded', move: 'pant', parts: fakeParts('wipe') }), { move: 'pant', status: 'failed', parts: null }, 'mismatched parts → failed, never injected');
  assert.deepEqual(runnerClipLoadReduce(loading, { type: 'failed', move: 'pant' }), { move: 'pant', status: 'failed', parts: null });
  const retry = runnerClipLoadReduce({ move: 'pant', status: 'failed', parts: null }, { type: 'start', move: 'pant' });
  assert.deepEqual(retry, { move: 'pant', status: 'loading', parts: null }, 'a failed clip can be retried');
  assert.deepEqual(runnerClipLoadReduce(ready, { type: 'start', move: 'run' }), { move: 'run', status: 'inline', parts: null }, 'run is inline again');
  assert.equal(runnerClipLoadReduce(ready, { type: 'start', move: 'pant' }), ready, 'already ready → keep');
});

test('runner clips ⑧: task status → clip status; only a running task plays, everything else is a still frame', () => {
  assert.equal(runnerClipStatusFor('running'), 'running');
  assert.equal(runnerClipStatusFor('completed'), 'completed', 'completed shows the summit still frame');
  assert.equal(runnerClipStatusFor('terminated'), 'terminated');
  assert.deepEqual([runnerLoopMoveFor('completed'), runnerLoopMoveFor('terminated'), runnerLoopMoveFor('running'), runnerLoopMoveFor('paused')], ['summit', 'meditate', null, null], '调整 31：完成在终点插旗、终止在起点打坐、其余无稳态循环');
  for (const st of ['not_started', 'todo', 'ready', 'awaiting', 'blocked', 'paused', 'stuck', '', null, undefined]) assert.equal(runnerClipStatusFor(st), 'paused', `${st} → paused (stand frame)`);
});

test('runner clips ⑨: off-screen pause only toggles the paused class (no unmount, no state change)', () => {
  assert.equal(runnerClipContainerClass(false), 'pl-runclip');
  assert.equal(runnerClipContainerClass(true), 'pl-runclip pl-runclip-paused');
  assert.equal(runnerClipContainerClass(true, 'x'), 'pl-runclip pl-runclip-paused x');
  assert.equal(runnerClipContainerClass(false, '  '), 'pl-runclip');
});
