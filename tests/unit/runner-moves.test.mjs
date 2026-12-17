import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RUNNER_MOVE_PARAMS,
  nextRunnerMove,
  runnerAdvanceX,
  runnerMoveAdvancesX,
  runnerMoveDuration,
  runnerMoveIsHalt,
  runnerMoveState,
} from '../../lib/client/lib/runner-moves.js';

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

test('runner moves ①: run is the default and fallback; five random moves end back in run', () => {
  const init = runnerMoveState('run', rng(1));
  assert.equal(init.move, 'run');
  assert.ok(init.duration >= RUNNER_MOVE_PARAMS.runMin && init.duration <= RUNNER_MOVE_PARAMS.runMax);
  assert.deepEqual(nextRunnerMove(init, init.duration - 1, rng(2)), init, 'stays in state before duration elapses');
  assert.ok(RUNNER_MOVE_PARAMS.doubleJumpMs >= 700 && RUNNER_MOVE_PARAMS.doubleJumpMs <= 900, 'double jump total 700–900ms');
  for (const move of ['doubleJump', 'wipe', 'drink', 'rest', 'squat']) {
    const st = runnerMoveState(move, rng(3));
    assert.equal(st.move, move);
    assert.equal(st.duration, move === 'doubleJump' ? RUNNER_MOVE_PARAMS.doubleJumpMs : RUNNER_MOVE_PARAMS.haltMs);
    assert.equal(st.duration, runnerMoveDuration(move));
    const next = nextRunnerMove(st, st.duration, rng(4));
    assert.equal(next.move, 'run', `${move} falls back to run`);
    assert.ok(next.duration >= RUNNER_MOVE_PARAMS.runMin && next.duration <= RUNNER_MOVE_PARAMS.runMax);
  }
});

test('runner moves ②: run/doubleJump advance horizontally; wipe/drink/rest/squat halt ~1s in place', () => {
  for (const move of ['run', 'doubleJump']) {
    assert.equal(runnerMoveIsHalt(move), false, move);
    assert.equal(runnerMoveAdvancesX(move), true, move);
    assert.ok(runnerAdvanceX(move, 500, 80) > 0, `${move} advances`);
  }
  for (const move of ['wipe', 'drink', 'rest', 'squat']) {
    assert.equal(runnerMoveIsHalt(move), true, move);
    assert.equal(runnerMoveAdvancesX(move), false, move);
    assert.equal(runnerAdvanceX(move, 500, 80), 0, `${move} stays in place`);
    assert.equal(runnerMoveDuration(move), RUNNER_MOVE_PARAMS.haltMs, `${move} lasts about one second`);
  }
  assert.equal(runnerAdvanceX('run', 500, 80), 40);
  assert.equal(runnerAdvanceX('doubleJump', 500, 80), 40);
});

test('runner moves ③: scheduling is not a fixed loop — five random moves are all reachable', () => {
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
  assert.ok(a.every(m => ['run', 'doubleJump', 'wipe', 'drink', 'rest', 'squat'].includes(m)));
  assert.notDeepEqual(a, b, 'different random source produces a different state sequence');
  assert.ok(new Set(a).size >= 3, 'special moves are not a single repeating choice');
  const picks = [0.01, 0.25, 0.45, 0.65, 0.85].map(r => nextRunnerMove({ move: 'run', duration: 100 }, 100, () => r).move);
  assert.deepEqual(picks, ['doubleJump', 'wipe', 'drink', 'rest', 'squat'], 'all five random moves are reachable');
  assert.ok(!picks.includes('pant') && !picks.includes('jump'), 'pant merged into rest and jump replaced by doubleJump');
});

test('runner moves ④: random run interval stays within configured bounds', () => {
  for (const r of [0, 0.25, 0.5, 0.75, 1, 1.5, -0.2, NaN]) {
    const st = runnerMoveState('run', () => r);
    assert.ok(st.duration >= RUNNER_MOVE_PARAMS.runMin, `lower bound for r=${r}: ${st.duration}`);
    assert.ok(st.duration <= RUNNER_MOVE_PARAMS.runMax, `upper bound for r=${r}: ${st.duration}`);
  }
  const samples = Array.from({ length: 50 }, (_, i) => runnerMoveState('run', rng(i + 10)).duration);
  assert.ok(Math.min(...samples) < Math.max(...samples), 'intervals vary');
  assert.equal(runnerMoveState('run', () => 0).duration, RUNNER_MOVE_PARAMS.runMin);
  assert.equal(runnerMoveState('run', () => 1).duration, RUNNER_MOVE_PARAMS.runMax);
});
