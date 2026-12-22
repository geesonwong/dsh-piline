/* 任务展开跑道（NodeTrack）的 runner 运行时：CSS 令牌测量、布局重算、入场 phase 状态机、动作随机调度、
   视口观察（离开视口暂停）与 30s 时间 tick。DOM / 类名 / CSS 变量仍由 NodeTrack 渲染，行为与轮 40 完全一致。 */
import { useEffect, useRef, useState } from 'react';
import { useInViewport, useResize, prefersReducedMotion } from '../../store/piline-store';
import {
  RUNNER_ENTER_MS, RUNNER_TERMINAL_ENTER_MS, RUNNER_TERMINAL_ENTER_OFFSET,
  TRACK_ARM_MS, TRACK_CELL_MIN_EXPANDED, TRACK_CELL_MIN_WIDTH, TRACK_CELL_OVERLAP, TRACK_DISARM_MS,
  TRACK_FLIP_BACK_MS,
  parseTrackMs, parseTrackPx, runnerAnchor, runnerX,
} from '../../lib/node-track';
import type { CellBox, RunnerAnchor, TrackCell } from '../../lib/node-track';
import { nextRunnerMove, runnerMoveState } from '../../lib/runner-moves';
import type { RunnerMoveState } from '../../lib/runner-moves';

/** 跑道几何与动效参数：运行时从 .pl-track-cells（继承 .pl-root 令牌）的 computed style 读取；
 *  node-track.ts 的同名常量只在首帧 / 令牌缺失时兜底。 */
export interface TrackViewport {
  width: number;
  min: number;
  overlap: number;
  minExpanded: number;
  flipBackMs: number;
  runnerEnterMs: number;
  runnerTerminalEnterMs: number;
  runnerTerminalEnterOffset: number;
  armMs: number;
  disarmMs: number;
}

const INITIAL_VIEWPORT: TrackViewport = {
  width: 0,
  min: TRACK_CELL_MIN_WIDTH,
  overlap: TRACK_CELL_OVERLAP,
  minExpanded: TRACK_CELL_MIN_EXPANDED,
  flipBackMs: TRACK_FLIP_BACK_MS,
  runnerEnterMs: RUNNER_ENTER_MS,
  runnerTerminalEnterMs: RUNNER_TERMINAL_ENTER_MS,
  runnerTerminalEnterOffset: RUNNER_TERMINAL_ENTER_OFFSET,
  armMs: TRACK_ARM_MS,
  disarmMs: TRACK_DISARM_MS,
};

const positive = (n: number, fallback: number): number => (Number.isFinite(n) && n > 0 ? n : fallback);
const nonNegative = (n: number, fallback: number): number => (Number.isFinite(n) && n >= 0 ? n : fallback);

function readViewport(el: HTMLElement): TrackViewport {
  const cs = getComputedStyle(el);
  const px = (name: string, fallback: number, positiveOnly = false): number => {
    const n = parseTrackPx(cs.getPropertyValue(name), fallback);
    return positiveOnly ? positive(n, fallback) : nonNegative(n, fallback);
  };
  const ms = (name: string, fallback: number): number => nonNegative(parseTrackMs(cs.getPropertyValue(name), fallback), fallback);
  return {
    width: el.clientWidth,
    min: px('--pl-track-cell-min', TRACK_CELL_MIN_WIDTH, true),
    overlap: px('--pl-track-cell-overlap', TRACK_CELL_OVERLAP),
    minExpanded: px('--pl-track-cell-min-expanded', TRACK_CELL_MIN_EXPANDED, true),
    flipBackMs: ms('--pl-track-flip-back-dur', TRACK_FLIP_BACK_MS),
    runnerEnterMs: ms('--pl-runner-enter-dur', RUNNER_ENTER_MS),
    runnerTerminalEnterMs: ms('--pl-runner-terminal-enter-dur', RUNNER_TERMINAL_ENTER_MS),
    runnerTerminalEnterOffset: px('--pl-runner-terminal-enter-offset', RUNNER_TERMINAL_ENTER_OFFSET),
    armMs: ms('--pl-track-arm-ms', TRACK_ARM_MS),
    disarmMs: ms('--pl-track-disarm-ms', TRACK_DISARM_MS),
  };
}

const sameViewport = (a: TrackViewport, b: TrackViewport): boolean =>
  a.width === b.width && a.min === b.min && a.overlap === b.overlap && a.minExpanded === b.minExpanded &&
  a.flipBackMs === b.flipBackMs && a.runnerEnterMs === b.runnerEnterMs &&
  a.runnerTerminalEnterMs === b.runnerTerminalEnterMs && a.runnerTerminalEnterOffset === b.runnerTerminalEnterOffset &&
  a.armMs === b.armMs && a.disarmMs === b.disarmMs;

export function useTrackRunner(
  task: { id?: unknown; status?: unknown; updatedAt?: unknown },
  taskStatus: string,
  cells: readonly TrackCell[],
) {
  const anchor: RunnerAnchor | null = runnerAnchor(taskStatus, cells);
  const terminalState = taskStatus === 'completed' || taskStatus === 'terminated';
  const [viewport, setViewport] = useState<TrackViewport>(INITIAL_VIEWPORT);
  const [runnerPos, setRunnerPos] = useState<number | null>(null);
  /* 调整 34/37/38：小人出场 phase 0 = 在起点（挂 is-enter-start 禁常规过渡）；1 = 正在出场；2 = 已到位。
     phase 只在锚点为 null 时复位，快速滚动与重渲染不重复播；减少动态效果下直接到位。 */
  const [enterPhase, setEnterPhase] = useState<0 | 1 | 2>(0);
  const [move, setMove] = useState<RunnerMoveState>(() => runnerMoveState('run', Math.random));
  const [now, setNow] = useState(() => Date.now());
  /* 墨笔小人容器的视口观察：离开视口只暂停动画不卸载（IntersectionObserver，见 useInViewport）。 */
  const [runnerRef, runnerInView] = useInViewport<HTMLDivElement>();
  const cellsRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    if (anchor == null) { setEnterPhase(0); return; }
    if (enterPhase !== 0) return;
    if (prefersReducedMotion()) { setEnterPhase(2); return; }
    let raf2 = 0; const raf1 = requestAnimationFrame(() => { raf2 = requestAnimationFrame(() => setEnterPhase(1)); });
    return () => { cancelAnimationFrame(raf1); cancelAnimationFrame(raf2); };
  }, [anchor == null, enterPhase]);

  useEffect(() => {
    if (enterPhase !== 1) return;
    const el = runnerRef.current; let done = false;
    const settle = () => { if (!done) { done = true; setEnterPhase(2); } };
    const onEnd = (ev: TransitionEvent) => { if (ev.propertyName === 'transform') settle(); };
    el?.addEventListener('transitionend', onEnd);
    const timer = setTimeout(settle, (terminalState ? viewport.runnerTerminalEnterMs : viewport.runnerEnterMs) + 80);
    return () => { el?.removeEventListener('transitionend', onEnd); clearTimeout(timer); };
  }, [enterPhase, runnerPos, terminalState, viewport.runnerEnterMs, viewport.runnerTerminalEnterMs]);

  const recalcRunner = () => {
    if (!anchor) { setRunnerPos(null); return; }
    const boxes: CellBox[] = [];
    for (let i = 0; i < cells.length; i++) {
      const el = cellRefs.current[i];
      if (!el) { setRunnerPos(null); return; }
      boxes.push({ left: el.offsetLeft, width: el.offsetWidth });
    }
    const next = runnerX(anchor, boxes);
    setRunnerPos(prev => (prev === next ? prev : next));
  };

  const applyLayout = () => {
    const el = cellsRef.current;
    if (el) {
      const next = readViewport(el);
      setViewport(prev => (sameViewport(prev, next) ? prev : next));
    }
    recalcRunner();
  };

  const cellsKey = cells.map(c => c.id + ':' + c.status).join('|');
  const anchorKey = anchor ? `${anchor.mode}:${anchor.cellIndex}:${anchor.running ? 'run' : 'stand'}` : '';
  useResize(cellsRef, applyLayout, [task.id, task.status, task.updatedAt, cellsKey, anchorKey, viewport.width, viewport.min, viewport.overlap]);

  const running = !!anchor?.running;
  /* 动作调度：奔跑常态 → 随机特殊动作 → 回落奔跑；暂停/结束回到奔跑初始态，定时器随卸载与切换清理。 */
  useEffect(() => {
    setMove(runnerMoveState('run', Math.random));
  }, [task.id]);

  useEffect(() => {
    if (!running) setMove(prev => (prev.move === 'run' ? prev : runnerMoveState('run', Math.random)));
  }, [running]);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => {
      setMove(prev => nextRunnerMove(prev, prev.duration, Math.random));
    }, move.duration);
    return () => clearTimeout(timer);
  }, [running, task.id, move.move, move.duration]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  /* T022 M4（需求 2.7 / AC-6）：卡带两态节奏——默认态 hover 只轻微高亮；进入卡带满 armMs 进入「一碰就展开」（armed）；
     卡带内换卡不重新计时；离开整条卡带满 disarmMs 回默认态；键盘聚焦不受计时限制（NodeTrack 里 focusedId 直连展开）。 */
  const [armed, setArmed] = useState(false);
  const armedRef = useRef(false); armedRef.current = armed;
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null), disarmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onBandEnter = () => {
    if (disarmTimer.current) { clearTimeout(disarmTimer.current); disarmTimer.current = null; }
    if (!armedRef.current && armTimer.current == null) armTimer.current = setTimeout(() => { armTimer.current = null; setArmed(true); }, viewport.armMs);
  };
  const onBandLeave = () => {
    if (armTimer.current) { clearTimeout(armTimer.current); armTimer.current = null; }
    if (armedRef.current && disarmTimer.current == null) disarmTimer.current = setTimeout(() => { disarmTimer.current = null; setArmed(false); }, viewport.disarmMs);
  };
  useEffect(() => () => { if (armTimer.current) clearTimeout(armTimer.current); if (disarmTimer.current) clearTimeout(disarmTimer.current); }, []);

  return { anchor, terminalState, viewport, runnerPos, enterPhase, move, now, cellsRef, cellRefs, runnerRef, runnerInView, armed, onBandEnter, onBandLeave };
}
