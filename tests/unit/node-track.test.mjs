import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultExpandedCellIds, runnerAnchor, runnerX, trackCells, trackPhaseOf } from '../../lib/client/lib/node-track.js';

const statusOf = n => String(n.displayStatus || n.status || '');
const node = (id, displayId, status, extra = {}) => ({ id, displayId, name: 'n-' + id, kind: 'agent', nodeRole: 'normal', status, ...extra });

test('trackCells ①: only normal nodes, ordered by node seq, status resolver used, phases mapped', () => {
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
  assert.deepEqual(cells.map(c => c.phase), ['current', 'current', 'before']);
  assert.equal(cells[1].node.id, 'b');
});

test('trackCells ②: missing displayId falls back to normal-node order and empty input is safe', () => {
  const cells = trackCells({ nodes: [node('x', undefined, 'running'), node('y', '', 'completed')] }, statusOf);
  assert.deepEqual(cells.map(c => c.seq), ['1', '2']);
  assert.deepEqual(cells.map(c => c.id), ['x', 'y']);
  assert.deepEqual(trackCells(null, statusOf), []);
  assert.deepEqual(trackCells({ nodes: [node('s', '0', 'completed', { nodeRole: 'start' })] }, statusOf), []);
});

test('trackPhaseOf: before green / current blue / after gray partitions', () => {
  for (const s of ['completed', 'unexecuted']) assert.equal(trackPhaseOf(s), 'before');
  for (const s of ['running', 'awaiting', 'blocked']) assert.equal(trackPhaseOf(s), 'current');
  for (const s of ['ready', 'not_started', 'paused', '', null, 'weird']) assert.equal(trackPhaseOf(s), 'after');
});

test('defaultExpandedCellIds: not_started first, completed/terminated last', () => {
  const cells = trackCells({ nodes: [node('a', '1', 'not_started'), node('b', '2', 'not_started'), node('c', '3', 'not_started')] }, statusOf);
  assert.deepEqual(defaultExpandedCellIds('not_started', cells), ['a']);
  assert.deepEqual(defaultExpandedCellIds('completed', cells), ['c']);
  assert.deepEqual(defaultExpandedCellIds('terminated', cells), ['c']);
  assert.deepEqual(defaultExpandedCellIds('not_started', []), []);
});

test('defaultExpandedCellIds: all running cells expand; without running, first awaiting/blocked', () => {
  const multi = trackCells({ nodes: [node('a', '1', 'running'), node('b', '2', 'completed'), node('c', '3', 'running')] }, statusOf);
  assert.deepEqual(defaultExpandedCellIds('running', multi), ['a', 'c']);
  const stuck = trackCells({ nodes: [node('a', '1', 'ready'), node('b', '2', 'blocked'), node('c', '3', 'awaiting')] }, statusOf);
  assert.deepEqual(defaultExpandedCellIds('running', stuck), ['b']);
  const awaitingFirst = trackCells({ nodes: [node('a', '1', 'completed'), node('b', '2', 'awaiting'), node('c', '3', 'blocked')] }, statusOf);
  assert.deepEqual(defaultExpandedCellIds('running', awaitingFirst), ['b']);
});

test('defaultExpandedCellIds: paused keeps one open; running without current falls back to first', () => {
  const pausedOnly = trackCells({ nodes: [node('a', '1', 'completed'), node('b', '2', 'paused'), node('c', '3', 'paused')] }, statusOf);
  assert.deepEqual(defaultExpandedCellIds('paused', pausedOnly), ['b']);
  const pausedNoCell = trackCells({ nodes: [node('a', '1', 'completed'), node('b', '2', 'ready')] }, statusOf);
  assert.deepEqual(defaultExpandedCellIds('paused', pausedNoCell), ['a']);
  const readyOnly = trackCells({ nodes: [node('a', '1', 'ready'), node('b', '2', 'ready')] }, statusOf);
  assert.deepEqual(defaultExpandedCellIds('running', readyOnly), ['a']);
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
