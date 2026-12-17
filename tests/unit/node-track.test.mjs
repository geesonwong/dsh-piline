import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACK_CELL_OVERLAP, TRACK_TILT_RISE, runnerAnchor, runnerX, trackCardCover, trackCardLayout, trackCells, trackDuration, trackGrassPercent, trackTiltDeg, trackToneClass, trackToneOf } from '../../lib/client/lib/node-track.js';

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

test('trackCardLayout: wide container splits evenly and every adjacent pair overlaps at least 20px', () => {
  const out = trackCardLayout(900, 4, 200);
  assert.equal(out.overlap, true);
  assert.equal(out.topZ, 5);
  assert.deepEqual(out.boxes, [
    { width: 225 + TRACK_CELL_OVERLAP, left: 0, z: 1, tiltDeg: trackTiltDeg(225 + TRACK_CELL_OVERLAP) },
    { width: 225 + TRACK_CELL_OVERLAP, left: 225, z: 2, tiltDeg: trackTiltDeg(225 + TRACK_CELL_OVERLAP) },
    { width: 225 + TRACK_CELL_OVERLAP, left: 450, z: 3, tiltDeg: trackTiltDeg(225 + TRACK_CELL_OVERLAP) },
    { width: 225 + TRACK_CELL_OVERLAP, left: 675, z: 4, tiltDeg: trackTiltDeg(225 + TRACK_CELL_OVERLAP) },
  ]);
  for (let i = 0; i < out.boxes.length - 1; i++) {
    const overlap = out.boxes[i].left + out.boxes[i].width - out.boxes[i + 1].left;
    assert.ok(overlap >= 20, `wide adjacent cards ${i}/${i + 1} overlap=${overlap}`);
  }
});

test('trackCardLayout: narrow container steps 200px left edges, keeps +20px widths and increasing z', () => {
  const out = trackCardLayout(600, 4, 200);
  assert.equal(out.overlap, true);
  assert.equal(out.topZ, 5);
  assert.deepEqual(out.boxes.map(b => b.width), [200 + TRACK_CELL_OVERLAP, 200 + TRACK_CELL_OVERLAP, 200 + TRACK_CELL_OVERLAP, 200 + TRACK_CELL_OVERLAP]);
  assert.deepEqual(out.boxes.map(b => b.z), [1, 2, 3, 4]);
  const step = (600 - 200) / 3;
  out.boxes.forEach((b, i) => assert.ok(Math.abs(b.left - step * i) < 1e-9, `left ${i}`));
  assert.ok(Math.abs(out.boxes[3].left + out.boxes[3].width - 600 - TRACK_CELL_OVERLAP) < 1e-9, 'last card right edge extends by overlap');
  for (let i = 0; i < out.boxes.length - 1; i++) {
    const overlap = out.boxes[i].left + out.boxes[i].width - out.boxes[i + 1].left;
    assert.ok(overlap >= 20, `narrow adjacent cards ${i}/${i + 1} overlap=${overlap}`);
  }
});

test('trackCardLayout: single card and empty/unmeasured edges', () => {
  assert.deepEqual(trackCardLayout(320, 1, 200), { boxes: [{ width: 320 + TRACK_CELL_OVERLAP, left: 0, z: 1, tiltDeg: trackTiltDeg(320 + TRACK_CELL_OVERLAP) }], topZ: 2, overlap: false });
  assert.equal(trackCardLayout(0, 3, 200).overlap, true, 'unmeasured width still overlaps adjacent cards');
  assert.deepEqual(trackCardLayout(900, 0, 200), { boxes: [], topZ: 1, overlap: false });
});

test('trackTiltDeg: fixed 10px end-to-end rise, angle shrinks as card grows', () => {
  const deg200 = trackTiltDeg(200), deg400 = trackTiltDeg(400);
  assert.ok(Math.abs(deg200 - 2.8624) < 0.001, `200px card is about 2.86deg, got ${deg200}`);
  assert.ok(Math.abs(deg400 - 1.4321) < 0.001, `400px card is about 1.43deg, got ${deg400}`);
  for (const width of [200, 245, 340, 400, 900]) {
    const deg = trackTiltDeg(width);
    const rise = width * Math.tan(deg * Math.PI / 180);
    assert.ok(Math.abs(rise - TRACK_TILT_RISE) < 1e-9, `${width}px card rises ${rise}px`);
  }
  assert.ok(Math.abs(trackCardLayout(900, 4, 200).boxes[0].tiltDeg - trackTiltDeg(245)) < 1e-12);
  assert.equal(trackTiltDeg(0), 0);
  assert.equal(trackTiltDeg(Number.NaN), 0);
});

test('trackCardCover: reserves only the width covered by the next card; last card has none', () => {
  const boxes = trackCardLayout(900, 4, 200).boxes;
  for (let i = 0; i < boxes.length - 1; i++) assert.equal(trackCardCover(boxes, i), 20);
  assert.equal(trackCardCover(boxes, boxes.length - 1), 0);
  assert.equal(trackCardCover([{ left: 0, width: 240 }], 0), 0);
  assert.equal(trackCardCover([], 0), 0);
  const narrow = trackCardLayout(600, 4, 200).boxes;
  const expected = narrow[0].width - (narrow[1].left - narrow[0].left);
  assert.equal(trackCardCover(narrow, 0), expected);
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

test('trackDuration: picks the smallest full unit and rejects invalid input', () => {
  assert.deepEqual(trackDuration(0), { unit: 'sec', n: 0 });
  assert.deepEqual(trackDuration(59_999), { unit: 'sec', n: 59 });
  assert.deepEqual(trackDuration(60_000), { unit: 'min', n: 1 });
  assert.deepEqual(trackDuration(3_599_999), { unit: 'min', n: 59 });
  assert.deepEqual(trackDuration(3_600_000), { unit: 'hour', n: 1 });
  assert.deepEqual(trackDuration(86_400_000), { unit: 'day', n: 1 });
  assert.equal(trackDuration(-1), null);
  assert.equal(trackDuration(Number.NaN), null);
});

test('trackGrassPercent: full grass on completion/termination, boundary follows runner, else sand', () => {
  assert.equal(trackGrassPercent(400, 180, false), 45);
  assert.equal(trackGrassPercent(400, 180, true), 100);
  assert.equal(trackGrassPercent(400, -10, false), 0);
  assert.equal(trackGrassPercent(400, 500, false), 100);
  assert.equal(trackGrassPercent(0, 180, false), 0);
  assert.equal(trackGrassPercent(400, null, false), 0);
});
