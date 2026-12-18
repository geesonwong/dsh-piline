import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACK_CELL_MIN_WIDTH, TRACK_CELL_OVERLAP, TRACK_TILT_DIP_RISE, TRACK_TILT_RISE, trackNodeTiming, trackTiltDipDeg, runnerAnchor, runnerX, trackCardLayout, trackCells, trackDuration, trackGrassPercent, trackTiltDeg, trackToneClass, trackToneOf } from '../../lib/client/lib/node-track.js';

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
    { width: 225 + TRACK_CELL_OVERLAP, left: 0, z: 1, tiltDeg: trackTiltDeg(225 + TRACK_CELL_OVERLAP), dipDeg: trackTiltDipDeg(225 + TRACK_CELL_OVERLAP) },
    { width: 225 + TRACK_CELL_OVERLAP, left: 225, z: 2, tiltDeg: trackTiltDeg(225 + TRACK_CELL_OVERLAP), dipDeg: trackTiltDipDeg(225 + TRACK_CELL_OVERLAP) },
    { width: 225 + TRACK_CELL_OVERLAP, left: 450, z: 3, tiltDeg: trackTiltDeg(225 + TRACK_CELL_OVERLAP), dipDeg: trackTiltDipDeg(225 + TRACK_CELL_OVERLAP) },
    { width: 225, left: 675, z: 4, tiltDeg: trackTiltDeg(225), dipDeg: trackTiltDipDeg(225) },
  ]);
  const last = out.boxes[out.boxes.length - 1];
  assert.ok(Math.abs(last.left + last.width - 900) < 1e-9, '调整 20：末张右缘 = 容器宽');
  for (let i = 0; i < out.boxes.length - 1; i++) {
    const overlap = out.boxes[i].left + out.boxes[i].width - out.boxes[i + 1].left;
    assert.ok(overlap >= 20, `wide adjacent cards ${i}/${i + 1} overlap=${overlap}`);
  }
});

test('trackCardLayout: narrow container steps 200px left edges, keeps +20px widths and increasing z', () => {
  const out = trackCardLayout(600, 4, 200);
  assert.equal(out.overlap, true);
  assert.equal(out.topZ, 5);
  assert.deepEqual(out.boxes.map(b => b.width), [200 + TRACK_CELL_OVERLAP, 200 + TRACK_CELL_OVERLAP, 200 + TRACK_CELL_OVERLAP, 200]);
  assert.deepEqual(out.boxes.map(b => b.z), [1, 2, 3, 4]);
  const step = (600 - 200) / 3;
  out.boxes.forEach((b, i) => assert.ok(Math.abs(b.left - step * i) < 1e-9, `left ${i}`));
  assert.ok(Math.abs(out.boxes[3].left + out.boxes[3].width - 600) < 1e-9, '调整 20：末张右缘 = 容器宽，不再超出 overlap');
  for (let i = 0; i < out.boxes.length - 1; i++) {
    const overlap = out.boxes[i].left + out.boxes[i].width - out.boxes[i + 1].left;
    assert.ok(overlap >= 20, `narrow adjacent cards ${i}/${i + 1} overlap=${overlap}`);
  }
});

test('trackCardLayout: single card and empty/unmeasured edges', () => {
  assert.deepEqual(trackCardLayout(320, 1, 200), { boxes: [{ width: 320, left: 0, z: 1, tiltDeg: trackTiltDeg(320), dipDeg: trackTiltDipDeg(320) }], topZ: 2, overlap: false });
  assert.deepEqual(trackCardLayout(100, 1, 200), { boxes: [{ width: 200, left: 0, z: 1, tiltDeg: trackTiltDeg(200), dipDeg: trackTiltDipDeg(200) }], topZ: 2, overlap: false }, '单卡不加 overlap');
  assert.equal(trackCardLayout(0, 3, 200).overlap, true, 'unmeasured width still overlaps adjacent cards');
  assert.deepEqual(trackCardLayout(900, 0, 200), { boxes: [], topZ: 1, overlap: false });
});

test('trackTiltDeg: fixed 5px end-to-end rise (调整 19), angle shrinks as card grows', () => {
  const deg200 = trackTiltDeg(200), deg400 = trackTiltDeg(400);
  assert.ok(Math.abs(deg200 - 1.4321) < 0.001, `200px card is about 1.43deg, got ${deg200}`);
  assert.ok(Math.abs(deg400 - 0.7162) < 0.001, `400px card is about 0.72deg, got ${deg400}`);
  for (const width of [200, 245, 340, 400, 900]) {
    const deg = trackTiltDeg(width);
    const rise = width * Math.tan(deg * Math.PI / 180);
    assert.ok(Math.abs(rise - TRACK_TILT_RISE) < 1e-9, `${width}px card rises ${rise}px`);
  }
  assert.ok(Math.abs(trackCardLayout(900, 4, 200).boxes[0].tiltDeg - trackTiltDeg(245)) < 1e-12);
  assert.equal(trackTiltDeg(0), 0);
  assert.equal(trackTiltDeg(Number.NaN), 0);
});

test('runnerAnchor: not_started runs at start; completed stands at end line; terminated returns to start line (调整 7)', () => {
  const cells = trackCells({ nodes: [node('a', '1', 'not_started'), node('b', '2', 'not_started')] }, statusOf);
  assert.deepEqual(runnerAnchor('not_started', cells), { mode: 'start', cellIndex: -1, cellId: null, running: true });
  assert.deepEqual(runnerAnchor('completed', cells), { mode: 'end', cellIndex: 2, cellId: null, running: false });
  assert.deepEqual(runnerAnchor('terminated', cells), { mode: 'start', cellIndex: -1, cellId: null, running: false }, '终止：回到起点线、不再位移');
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

test('runnerAnchor (调整 41 缺陷守卫): ready 格算当前；无当前格时对准就绪/下一未完成/最后环节，不回退第一卡', () => {
  /* T005 现场：S3 返工就绪、S6 已重置未开始，任务仍为进行中——应落在 S3，不是 S1。 */
  const rework = trackCells({ nodes: [
    node('a', '1', 'completed'), node('b', '2', 'completed'), node('c', '3', 'ready'),
    node('d', '4', 'completed'), node('e', '5', 'completed'), node('f', '6', 'not_started'),
  ] }, statusOf);
  assert.deepEqual(runnerAnchor('running', rework), { mode: 'cell', cellIndex: 2, cellId: 'c', running: true });
  /* 所有普通环节已结束、结束节点还在执行（任务状态仍为 running）——应停在最后环节，不是 S1。 */
  const finalizing = trackCells({ nodes: [node('a', '1', 'completed'), node('b', '2', 'completed')] }, statusOf);
  assert.deepEqual(runnerAnchor('running', finalizing), { mode: 'cell', cellIndex: 1, cellId: 'b', running: true });
  /* 全部未开始：仍从第一环节开始。 */
  const fresh = trackCells({ nodes: [node('a', '1', 'not_started'), node('b', '2', 'not_started')] }, statusOf);
  assert.deepEqual(runnerAnchor('running', fresh), { mode: 'cell', cellIndex: 0, cellId: 'a', running: true });
  /* 有跳跃未完成：落到第一个未完成环节，不越级到后面的不相关格。 */
  const gap = trackCells({ nodes: [node('a', '1', 'completed'), node('b', '2', 'not_started'), node('c', '3', 'not_started')] }, statusOf);
  assert.deepEqual(runnerAnchor('running', gap), { mode: 'cell', cellIndex: 1, cellId: 'b', running: true });
  /* 暂停任务没有 paused 格且全部完成：停在最后一格且不跑。 */
  const pausedDone = trackCells({ nodes: [node('a', '1', 'completed'), node('b', '2', 'completed')] }, statusOf);
  assert.deepEqual(runnerAnchor('paused', pausedDone), { mode: 'cell', cellIndex: 1, cellId: 'b', running: false });
});

test('runnerX: aligns to cell center; start/end lines are the centers of the first/last card (调整 19)', () => {
  const boxes = [{ left: 20, width: 80 }, { left: 110, width: 200 }, { left: 320, width: 80 }];
  assert.equal(runnerX({ mode: 'start', cellIndex: -1, cellId: null, running: true }, boxes), 60, '起点 = 第一张卡片水平中心');
  assert.equal(runnerX({ mode: 'cell', cellIndex: 1, cellId: 'b', running: true }, boxes), 210);
  assert.equal(runnerX({ mode: 'end', cellIndex: 3, cellId: null, running: false }, boxes), 360, '终点 = 最后一张卡片水平中心');
  assert.equal(runnerX(null, boxes), null);
  assert.equal(runnerX({ mode: 'cell', cellIndex: 9, cellId: 'x', running: true }, boxes), null);
  assert.equal(runnerX({ mode: 'start', cellIndex: -1, cellId: null, running: true }, []), null);
  assert.equal(TRACK_CELL_MIN_WIDTH, 170, '调整 19：最小宽度 170px');
  assert.equal(TRACK_TILT_RISE, 5, '调整 19：倾斜高低差 5px');
  assert.equal(trackToneClass('running'), 'tone-current lit is-live is-running', '进行中带 is-running');
  for (const st of ['paused', 'awaiting', 'blocked']) assert.doesNotMatch(trackToneClass(st), /is-running/, st);
});

test('trackDuration (调整 20): 复合单位——≥1 天 d+h、≥1 小时 h+m、≥1 分钟 m、<1 分钟 s；非法返回 null', () => {
  const u = (unit, n) => ({ unit, n });
  assert.deepEqual(trackDuration(0), { major: u('sec', 0), minor: null });
  assert.deepEqual(trackDuration(37_000), { major: u('sec', 37), minor: null });
  assert.deepEqual(trackDuration(59_999), { major: u('sec', 59), minor: null });
  assert.deepEqual(trackDuration(48 * 60_000), { major: u('min', 48), minor: null });
  assert.deepEqual(trackDuration(3_600_000), { major: u('hour', 1), minor: u('min', 0) });
  const t008 = trackDuration((2 * 60 + 48) * 60_000);
  assert.deepEqual(t008, { major: u('hour', 2), minor: u('min', 48) }, 'T008 的 S3：2h 48m');
  assert.deepEqual(trackDuration(86_400_000 + 5 * 3_600_000), { major: u('day', 1), minor: u('hour', 5) });
  assert.deepEqual(trackDuration(2 * 86_400_000 + 5 * 3_600_000 + 30 * 60_000), { major: u('day', 2), minor: u('hour', 5) }, '天档只到小时');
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

test('trackNodeTiming (调整 22 缺陷守卫)：是否已完成只看显示状态——原始状态词是 done 时耗时 = 完成 − 开工，不再随现在上涨', () => {
  const startedAt = Date.UTC(2026, 11, 17, 11, 17, 44), completedAt = Date.UTC(2026, 11, 17, 14, 30, 5);
  const now = completedAt + 7 * 3_600_000; /* 七小时后才打开页面 */
  const doneNode = { status: 'done', displayStatus: 'completed', startedAt, completedAt };
  const t = trackNodeTiming(doneNode, now);
  assert.equal(t.isCompleted, true, '原始状态词 done + 显示状态 completed → 已完成');
  assert.equal(t.durationMs, completedAt - startedAt, '耗时 = 完成 − 开工（3h 12m 21s），与 now 无关');
  assert.deepEqual(trackDuration(t.durationMs), { major: { unit: 'hour', n: 3 }, minor: { unit: 'min', n: 12 } }, '显示 3h 12m');
  assert.equal(trackNodeTiming({ status: 'completed', startedAt, completedAt }, now).durationMs, completedAt - startedAt, '没有 displayStatus 时回退原始状态词');
  assert.equal(trackNodeTiming({ status: 'running', displayStatus: 'running', startedAt }, now).durationMs, now - startedAt, '进行中 = 现在 − 开工');
  assert.equal(trackNodeTiming({ status: 'todo', displayStatus: 'not_started' }, now).durationMs, null, '未开工没有耗时');
  assert.equal(trackNodeTiming({ status: 'done', displayStatus: 'completed', startedAt }, now).durationMs, null, '已完成但没有结束时间时不乱涨');
});

test('trackTiltDipDeg (调整 22)：峰值角由高低差 12px 派生，恒大于目标倾斜角；布局每张卡都带 dipDeg', () => {
  assert.equal(TRACK_TILT_DIP_RISE, 12);
  for (const width of [170, 190, 245, 340, 900]) {
    const dip = trackTiltDipDeg(width), tilt = trackTiltDeg(width);
    assert.ok(Math.abs(width * Math.tan((dip * Math.PI) / 180) - 12) < 1e-9, `${width}px 峰值高低差 12px`);
    assert.ok(dip > tilt, `${width}px 峰值角 ${dip} > 目标角 ${tilt}`);
  }
  assert.equal(trackTiltDipDeg(0), 0);
  assert.equal(trackTiltDipDeg(Number.NaN), 0);
  for (const box of trackCardLayout(900, 4, 200).boxes) assert.equal(box.dipDeg, trackTiltDipDeg(box.width));
});

/* 调整 24（缺陷守卫）：已完成环节 Host 不给运行时会话 id（现网取证的夹具形状），卡片要能从实例上取到会话 id。 */
test('trackSessionIdOf: 已完成环节退回实例上的会话 id；正在执行用 Host 给的；没开工 / 真人 / 实例无会话 → null', async () => {
  const { trackSessionIdOf } = await import('../../lib/client/lib/node-track.js');
  const instances = [
    { id: '70bb361a', sessionId: 'aa7d424f-c42e-4529-a2f6-9c317ce885a2', status: 'closed' },
    { id: '31b38299', sessionId: null, status: 'closed' },
  ];
  /* 现网 T015 R3：status done、displayStatus completed、assigneeRuntimeSessionId null、assigneeSessionId 指向有会话的实例 */
  const doneNode = { kind: 'agent', status: 'done', displayStatus: 'completed', startedAt: '2026-12-16T01:00:00Z', completedAt: '2026-12-16T04:12:21Z', assigneeRuntimeSessionId: null, assigneeSessionId: '70bb361a' };
  assert.equal(trackSessionIdOf(doneNode, instances), 'aa7d424f-c42e-4529-a2f6-9c317ce885a2', '已完成环节要能打开它的会话');
  assert.equal(trackSessionIdOf(doneNode), null, '没有实例列表就不猜');
  assert.equal(trackSessionIdOf({ ...doneNode, assigneeRuntimeSessionId: 'sess-live' }, []), 'sess-live', '正在执行的环节用 Host 给的 id');
  assert.equal(trackSessionIdOf({ ...doneNode, displayStatus: 'unexecuted', startedAt: null }, instances), null, '没开工的环节没有会话');
  assert.equal(trackSessionIdOf({ ...doneNode, assigneeSessionId: '31b38299' }, instances), null, '实例没有会话 id → null');
  assert.equal(trackSessionIdOf({ ...doneNode, kind: 'human' }, instances), null, '真人环节不打开 Agent 会话');
  assert.equal(trackSessionIdOf({ ...doneNode, assigneeKind: 'human' }, instances), null);
  assert.equal(trackSessionIdOf(null, instances), null);
});

/* 轮 41 重构：CSS 令牌解析（运行时从 computed style 读取 px/ms），缺失/非法回退到 fallback。 */
test('parseTrackPx / parseTrackMs：接受 px / ms / s，非法与缺失回退 fallback', async () => {
  const { parseTrackPx, parseTrackMs } = await import('../../lib/client/lib/node-track.js');
  assert.equal(parseTrackPx('170px', 1), 170);
  assert.equal(parseTrackPx(' 20px ', 1), 20);
  assert.equal(parseTrackPx('2.5px', 1), 2.5);
  assert.equal(parseTrackPx('170', 1), 1, '缺单位回退');
  assert.equal(parseTrackPx('', 1), 1);
  assert.equal(parseTrackPx(null, 1), 1);
  assert.equal(parseTrackPx('auto', 1), 1);
  assert.equal(parseTrackPx('NaNpx', 1), 1);
  assert.equal(parseTrackMs('300ms', 1), 300);
  assert.equal(parseTrackMs(' 1000ms ', 1), 1000);
  assert.equal(parseTrackMs('0.2s', 1), 200, 's 换算成毫秒');
  assert.equal(parseTrackMs('1s', 1), 1000);
  assert.equal(parseTrackMs('300', 1), 1, '缺单位回退');
  assert.equal(parseTrackMs('', 1), 1);
  assert.equal(parseTrackMs(null, 1), 1);
});

/* 轮 41 状态词表：NodeTrack 改走共享 nodeStatusText 后，12 个输入状态词必须仍显示为原来的词。 */
test('共享状态词表：stuck 旧状态别名补齐，12 个输入状态词落回既有 canvas.nodeStatus.* 键', async () => {
  const status = await import('../../lib/shared/status.js');
  const expected = {
    not_started: 'canvas.nodeStatus.todo',
    todo: 'canvas.nodeStatus.todo',
    ready: 'canvas.nodeStatus.ready',
    running: 'canvas.nodeStatus.running',
    awaiting: 'canvas.nodeStatus.awaiting',
    blocked: 'canvas.nodeStatus.stuck',
    stuck: 'canvas.nodeStatus.stuck',
    paused: 'canvas.nodeStatus.paused',
    completed: 'canvas.nodeStatus.done',
    done: 'canvas.nodeStatus.done',
    unexecuted: 'canvas.nodeStatus.unexecuted',
    terminated: 'canvas.nodeStatus.terminated',
  };
  const keyOf = (s) => status.NODE_STATUS_LABEL[s] || status.LEGACY_STATUS_LABEL[s];
  for (const [input, key] of Object.entries(expected)) assert.equal(keyOf(input), key, `${input} → 既有词表键`);
});
