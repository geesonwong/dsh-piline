import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runnerAnchor, runnerX, trackCardLayout, trackCells, trackFlora, trackToneClass, trackToneOf } from '../../lib/client/lib/node-track.js';

const statusOf = n => String(n.displayStatus || n.status || '');
const node = (id, displayId, status, extra = {}) => ({ id, displayId, name: 'n-' + id, kind: 'agent', nodeRole: 'normal', status, ...extra });

test('trackCells ①: only normal nodes, ordered by node seq, status resolver used', () => {
  const task = {
    nodes: [
      node('s', '0', 'completed', { nodeRole: 'start' }),
      node('c', '3', 'completed'),
      node('a', '1', 'running'),
      node('e', '9', 'not_started', { nodeRole: 'end' }),
      node('b', '2', 'ready', { displayStatus: 'awaiting' }),
    ],
  };
  const cells = trackCells(task, statusOf);
  assert.deepEqual(cells.map(c => c.id), ['a', 'b', 'c']);
  assert.deepEqual(cells.map(c => c.seq), ['1', '2', '3']);
  assert.deepEqual(cells.map(c => c.status), ['running', 'awaiting', 'completed']);
  assert.equal(cells[1].node.id, 'b');
});

test('trackCells ②: missing displayId falls back to normal-node order and empty input is safe', () => {
  const cells = trackCells({ nodes: [node('x', undefined, 'running'), node('y', '', 'completed')] }, statusOf);
  assert.deepEqual(cells.map(c => c.seq), ['1', '2']);
  assert.deepEqual(cells.map(c => c.id), ['x', 'y']);
  assert.deepEqual(trackCells(null, statusOf), []);
  assert.deepEqual(trackCells({ nodes: [node('s', '0', 'completed', { nodeRole: 'start' })] }, statusOf), []);
});

test('trackToneClass: 只有进行中的四种状态带 is-live（卡片才高亮），已完成亮灯但不带', () => {
  for (const st of ['running', 'paused', 'awaiting', 'blocked']) assert.match(trackToneClass(st), /\bis-live\b/, st);
  for (const st of ['completed', 'not_started', 'ready', 'unexecuted', null]) assert.doesNotMatch(trackToneClass(st), /is-live/, String(st));
  assert.match(trackToneClass('completed'), /tone-success lit/);
});

test('trackToneOf: every display status maps to the shared color tier (lit vs off/skip)', () => {
  assert.deepEqual(trackToneOf('completed'), { tone: 'success', lit: true, dim: false });
  assert.deepEqual(trackToneOf('running'), { tone: 'current', lit: true, dim: false });
  assert.deepEqual(trackToneOf('paused'), { tone: 'current', lit: true, dim: true });
  assert.deepEqual(trackToneOf('awaiting'), { tone: 'warn', lit: true, dim: false });
  assert.deepEqual(trackToneOf('blocked'), { tone: 'danger', lit: true, dim: false });
  assert.deepEqual(trackToneOf('not_started'), { tone: 'off', lit: false, dim: false });
  assert.deepEqual(trackToneOf('ready'), { tone: 'off', lit: false, dim: false });
  assert.deepEqual(trackToneOf('unexecuted'), { tone: 'skip', lit: false, dim: false });
  assert.deepEqual(trackToneOf(''), { tone: 'off', lit: false, dim: false });
  assert.deepEqual(trackToneOf(null), { tone: 'off', lit: false, dim: false });
  assert.equal(trackToneClass('paused'), 'tone-current lit is-dim is-live');
  assert.equal(trackToneClass('unexecuted'), 'tone-skip');
});

test('trackCardLayout: wide container splits evenly with no overlap', () => {
  const out = trackCardLayout(900, 4, 200);
  assert.equal(out.overlap, false);
  assert.equal(out.topZ, 5);
  assert.deepEqual(out.boxes, [
    { width: 225, left: 0, z: 1 },
    { width: 225, left: 225, z: 2 },
    { width: 225, left: 450, z: 3 },
    { width: 225, left: 675, z: 4 },
  ]);
});

test('trackCardLayout: narrow container stacks 200px cards with increasing z and last right edge at row end', () => {
  const out = trackCardLayout(600, 4, 200);
  assert.equal(out.overlap, true);
  assert.equal(out.topZ, 5);
  assert.deepEqual(out.boxes.map(b => b.width), [200, 200, 200, 200]);
  assert.deepEqual(out.boxes.map(b => b.z), [1, 2, 3, 4]);
  const step = (600 - 200) / 3;
  out.boxes.forEach((b, i) => assert.ok(Math.abs(b.left - step * i) < 1e-9, `left ${i}`));
  assert.ok(Math.abs(out.boxes[3].left + out.boxes[3].width - 600) < 1e-9, 'last card right edge aligns to row end');
});

test('trackCardLayout: single card and empty/unmeasured edges', () => {
  assert.deepEqual(trackCardLayout(320, 1, 200), { boxes: [{ width: 320, left: 0, z: 1 }], topZ: 2, overlap: false });
  assert.deepEqual(trackCardLayout(0, 3, 200).overlap, false, 'unmeasured width falls back to non-overlap');
  assert.deepEqual(trackCardLayout(900, 0, 200), { boxes: [], topZ: 1, overlap: false });
});

test('runnerAnchor: start line runs in place; completed/terminated stand at end line', () => {
  const cells = trackCells({ nodes: [node('a', '1', 'not_started'), node('b', '2', 'not_started')] }, statusOf);
  assert.deepEqual(runnerAnchor('not_started', cells), { mode: 'start', cellIndex: -1, cellId: null, running: true });
  assert.deepEqual(runnerAnchor('completed', cells), { mode: 'end', cellIndex: 2, cellId: null, running: false });
  assert.deepEqual(runnerAnchor('terminated', cells), { mode: 'end', cellIndex: 2, cellId: null, running: false });
  assert.equal(runnerAnchor('running', []), null);
});

test('runnerAnchor: first current cell, multiple running picks first, paused stops running', () => {
  const cells = trackCells({ nodes: [node('a', '1', 'completed'), node('b', '2', 'running'), node('c', '3', 'running')] }, statusOf);
  assert.deepEqual(runnerAnchor('running', cells), { mode: 'cell', cellIndex: 1, cellId: 'b', running: true });
  assert.deepEqual(runnerAnchor('paused', cells), { mode: 'cell', cellIndex: 1, cellId: 'b', running: false });
  const stuck = trackCells({ nodes: [node('a', '1', 'completed'), node('b', '2', 'awaiting'), node('c', '3', 'blocked')] }, statusOf);
  assert.deepEqual(runnerAnchor('running', stuck), { mode: 'cell', cellIndex: 1, cellId: 'b', running: true });
  const paused = trackCells({ nodes: [node('a', '1', 'completed'), node('b', '2', 'paused'), node('c', '3', 'paused')] }, statusOf);
  assert.deepEqual(runnerAnchor('paused', paused), { mode: 'cell', cellIndex: 1, cellId: 'b', running: false });
});

test('runnerX: aligns to cell center and start/end lines with configurable edge gap', () => {
  const boxes = [{ left: 20, width: 80 }, { left: 110, width: 200 }, { left: 320, width: 80 }];
  assert.equal(runnerX({ mode: 'start', cellIndex: -1, cellId: null, running: true }, boxes), 10);
  assert.equal(runnerX({ mode: 'cell', cellIndex: 1, cellId: 'b', running: true }, boxes), 210);
  assert.equal(runnerX({ mode: 'end', cellIndex: 3, cellId: null, running: false }, boxes), 410);
  assert.equal(runnerX({ mode: 'cell', cellIndex: 2, cellId: 'c', running: true }, boxes, 4), 360);
  assert.equal(runnerX({ mode: 'start', cellIndex: -1, cellId: null, running: true }, boxes, 4), 16);
  assert.equal(runnerX(null, boxes), null);
  assert.equal(runnerX({ mode: 'cell', cellIndex: 9, cellId: 'x', running: true }, boxes), null);
  assert.equal(runnerX({ mode: 'start', cellIndex: -1, cellId: null, running: true }, []), null);
});

test('trackFlora: deterministic layout, varied kinds/heights, only passed segments and monotonic growth', () => {
  const full = trackFlora(400, 'task-abc', 400);
  assert.ok(full.length > 8, 'enough clusters across a wide track');
  assert.deepEqual(trackFlora(400, 'task-abc', 400), full, 'same input yields the same layout');
  for (let i = 1; i < full.length; i++) assert.ok(full[i].x > full[i - 1].x, 'clusters are strictly ordered');
  for (const f of full) {
    assert.ok(f.x >= 0 && f.x <= 400);
    assert.ok(f.height > 0);
    assert.ok(f.kind === 'grass' || f.kind === 'flower');
    assert.ok(f.blades >= 2 && f.blades <= 4);
  }
  assert.ok(new Set(full.map(f => f.height)).size > 1, 'heights vary');
  assert.ok(full.some(f => f.kind === 'grass') && full.some(f => f.kind === 'flower'), 'grass and flowers both exist');
  const passed = trackFlora(400, 'task-abc', 180);
  assert.ok(passed.length > 0 && passed.length < full.length);
  assert.ok(passed.every(f => f.x <= 180), 'nothing grows beyond the passed segment');
  assert.deepEqual(passed, full.filter(f => f.x <= 180), 'passed items are a prefix of the full layout');
  assert.deepEqual(trackFlora(400, 'task-abc', -5), []);
  assert.deepEqual(trackFlora(0, 'task-abc', 10), []);
  assert.notDeepEqual(trackFlora(400, 'task-xyz', 400), full, 'seed changes the layout');
});
