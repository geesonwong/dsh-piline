import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rowRunnerLeftPct, rowRunnerPose, rowTrackLoop } from '../../lib/client/lib/row-track.js';
import { trackCells, runnerAnchor } from '../../lib/client/lib/node-track.js';

const cellsOf = (statuses) => trackCells(
  { nodes: statuses.map((s, i) => ({ id: `n${i + 1}`, displayId: String(i + 1), nodeRole: 'normal', status: s })) },
  (n) => String(n.status || ''),
);

test('T025 M1 姿势：完成插旗、等人/受阻打坐、终止打坐、其余奔跑', () => {
  const five = cellsOf(['completed', 'running', 'not_started', 'not_started', 'not_started']);
  const wait = cellsOf(['completed', 'awaiting', 'not_started', 'not_started', 'not_started']);
  const blocked = cellsOf(['completed', 'blocked', 'not_started', 'not_started', 'not_started']);
  assert.equal(rowRunnerPose('completed', five), 'win');
  assert.equal(rowRunnerPose('terminated', five), 'sit');
  assert.equal(rowRunnerPose('running', wait), 'sit');
  assert.equal(rowRunnerPose('running', blocked), 'sit');
  assert.equal(rowRunnerPose('running', five), 'run');
  assert.equal(rowRunnerPose('not_started', five), 'run');
  assert.equal(rowRunnerPose('paused', five), 'run');
});

test('T025 M1 几何：小人中心落在当前环节段中点（按环节数等分），起点 0、终点 100', () => {
  const cells = cellsOf(['completed', 'running', 'not_started', 'not_started', 'not_started']);
  const anchor = runnerAnchor('running', cells);
  assert.ok(anchor && anchor.mode === 'cell' && anchor.cellIndex === 1);
  const pct = rowRunnerLeftPct(anchor, 5);
  assert.equal(pct, 30); // 第 2 段中点 = (1.5/5)*100，落在 [20, 40] 段内
  assert.ok(pct > 20 && pct < 40);
  assert.equal(rowRunnerLeftPct(runnerAnchor('not_started', cells), 5), 0);
  assert.equal(rowRunnerLeftPct(runnerAnchor('completed', cells), 5), 100);
  assert.equal(rowRunnerLeftPct(null, 5), 0);
});

test('T025 M1 稳态循环：win → summit、sit → meditate、run → null', () => {
  assert.equal(rowTrackLoop('win'), 'summit');
  assert.equal(rowTrackLoop('sit'), 'meditate');
  assert.equal(rowTrackLoop('run'), null);
});
