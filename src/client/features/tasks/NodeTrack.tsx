import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../../i18n';
import { Avatar } from '../../components/Avatar';
import { TimeCell, nodeDisplayStatus, nodeOwnerOf, nodeStatusText, taskSegments, timeLabel } from '../../lib/format';
import { openAgentSession } from '../../bridge/resource';
import { useInViewport, useResize } from '../../store/piline-store';
import { TRACK_CELL_MIN_WIDTH, TRACK_CELL_OVERLAP, runnerAnchor, runnerX, trackCardLayout, trackCells, trackDuration, trackGrassPercent, trackNodeTiming, trackTiltDeg, trackTiltDipDeg, trackToneClass, trackSessionIdOf, TRACK_FLIP_BACK_MS, trackExpandedBox } from '../../lib/node-track';
import type { TrackDuration, TrackDurationUnit } from '../../lib/node-track';
import type { CellBox, TrackCell } from '../../lib/node-track';
import { nextRunnerMove, runnerClipStatusFor, runnerLoopMoveFor, runnerMoveState } from '../../lib/runner-moves';
import type { RunnerMoveState } from '../../lib/runner-moves';
import { RunnerClip } from './RunnerClip';
import type { SetToast, UiRow } from '../../lib/types';
import { taskStatusOf } from '../../../shared/status';

const agentName = (a: { displayName?: unknown; name?: unknown } | null | undefined): string => String(a?.displayName || a?.name || '');

type AgentLike = { name?: string; displayName?: string; avatarSeed?: string; avatarColor?: string; [key: string]: unknown };

/** 调整 20：耗时用复合单位（trackDuration 的主量 + 可选次量），中英同一套紧凑写法（2d 5h / 3h 21m / 48m / 37s）。 */
const DURATION_LABEL: Record<TrackDurationUnit, string> = { sec: 'tasks.track.durSec', min: 'tasks.track.durMin', hour: 'tasks.track.durHour', day: 'tasks.track.durDay' };
const durationText = (d: TrackDuration | null): string => {
  if (!d) return '';
  const major = tr(DURATION_LABEL[d.major.unit], { n: d.major.n });
  const text = d.minor ? `${major} ${tr(DURATION_LABEL[d.minor.unit], { n: d.minor.n })}` : major;
  return tr('tasks.track.duration', { d: text });
};

/* 环节状态词与会话状态词一律取共享词表（src/shared/status.ts），卡片不自造同义词。 */
const TRACK_STATUS_LABEL_KEY: Record<string, string> = {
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

/** 调整 37/38：出场时长（须与令牌同值）；transitionend 的兜底定时用。 */
const RUNNER_ENTER_MS = 1000;
const RUNNER_TERMINAL_ENTER_MS = 200;
const RUNNER_TERMINAL_ENTER_OFFSET = 200;
const prefersReducedMotion = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function NodeTrack({ task, agents, ctx, openTask, setToast, instances }: {
  task: UiRow;
  agents: Map<string, AgentLike>;
  /** 调整 24：任务实例列表（state.instances）——已完成环节的会话 id 要从这里取。 */
  instances?: unknown;
  ctx?: UiRow;
  openTask?: (t: UiRow) => void;
  setToast?: SetToast;
}) {
  const cells = trackCells(task, nodeDisplayStatus);
  const taskStatus = taskStatusOf(task);
  const anchor = runnerAnchor(taskStatus, cells);
  const [runnerPos, setRunnerPos] = useState<number | null>(null);
  /* 调整 34/37/38：小人出场——首次出现（挂载，或从不存在变为存在）时播放对应状态的入场。
     奔跑：从跑道最左端（translateX(0)）用 1 秒、低速加速→中后段减速到停的缓动跑到锚点（.is-entering）。
     终态（插旗 / 打坐）：从目标位置左侧 200px 处突然出现，用 0.2 秒快速移到锚点后停住（.is-entering-terminal）。
     phase 0 = 在起点（挂 is-enter-start 禁掉常规过渡，避免布局重算把起点滑走）；1 = 正在出场；2 = 已到位（摘类，走常规位置过渡）。
     必须等出场过渡结束（transitionend）才摘类：同一帧里改目标值又摘类，实际跑的会是带过冲的常规过渡，看起来像反弹回撤。
     phase 只在锚点为 null 时复位，所以快速滚动与重渲染不会重复播；减少动态效果下直接到位。 */
  const [enterPhase, setEnterPhase] = useState<0 | 1 | 2>(0);
  const terminalState = taskStatus === 'completed' || taskStatus === 'terminated';

  const [move, setMove] = useState<RunnerMoveState>(() => runnerMoveState('run', Math.random));
  /* 墨笔小人容器的视口观察（hook 必须在任何提前 return 之前调用，见 hooks-order 守卫）。 */
  const [runnerRef, runnerInView] = useInViewport<HTMLDivElement>();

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
    const timer = setTimeout(settle, (terminalState ? RUNNER_TERMINAL_ENTER_MS : RUNNER_ENTER_MS) + 80);
    return () => { el?.removeEventListener('transitionend', onEnd); clearTimeout(timer); };
  }, [enterPhase, runnerPos, terminalState]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [viewport, setViewport] = useState({ width: 0, min: TRACK_CELL_MIN_WIDTH, overlap: TRACK_CELL_OVERLAP });
  const [now, setNow] = useState(() => Date.now());
  const cellsRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Array<HTMLDivElement | null>>([]);
  /* 调整 26：以下 state / effect 全部放在任何提前 return 之前（hooks-order 守卫）。 */
  const activeId = hoveredId ?? focusedId;
  /* 调整 26 掀卡：离开展示状态时卡片要「盖回去」——离开动画播完之前层级仍保持最前，播完（定时器，与令牌同长）才回落。
     快速来回悬停：重新进入会取消上一次定时器并清掉离开标记，用「上一个激活 id」做状态机，不留错乱层级。 */
  const [leavingId, setLeavingId] = useState<string | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null), prevActiveRef = useRef<string | null>(null);
  useEffect(() => {
    if (leaveTimer.current) { clearTimeout(leaveTimer.current); leaveTimer.current = null; }
    const prev = prevActiveRef.current;
    if (activeId == null && prev) { setLeavingId(prev); leaveTimer.current = setTimeout(() => { setLeavingId(null); leaveTimer.current = null; }, TRACK_FLIP_BACK_MS); }
    else if (activeId != null && leavingId != null) setLeavingId(null);
    prevActiveRef.current = activeId;
  }, [activeId]);
  useEffect(() => () => { if (leaveTimer.current) clearTimeout(leaveTimer.current); }, []);
  /* 调整 26：展开的任务在滚动容器末尾时，展示状态的卡片会被容器裁掉——进入展示状态时把这一行滚到完整可见（行上留出展开增量作为滚动边距）。 */
  useEffect(() => {
    if (activeId == null) return;
    const idx = cells.findIndex((c) => c.id === activeId);
    const el = idx >= 0 ? cellRefs.current[idx] : null;
    if (!el) return;
    const reduce = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const raf = requestAnimationFrame(() => {
      /* 只在展开后的卡片会超出最近滚动容器时才滚：滚动会让内容从静止的指针下穿过，触发 mouseleave / mouseenter 抖动，把正在播的动画打断。 */
      const row = el.closest('.pl-track'); if (!row) return;
      let scroller: HTMLElement | null = row.parentElement;
      while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
      const need = Number(getComputedStyle(el).getPropertyValue('--pl-track-card-h-expanded').replace('px', '')) || 0;
      const rr = row.getBoundingClientRect();
      if (scroller && rr.bottom + need - rr.height <= scroller.getBoundingClientRect().bottom + 1) return;
      row.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    });
    return () => cancelAnimationFrame(raf);
  }, [activeId]);

  const cellsKey = cells.map(c => c.id + ':' + c.status).join('|');
  const anchorKey = anchor ? `${anchor.mode}:${anchor.cellIndex}:${anchor.running ? 'run' : 'stand'}` : '';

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
      const width = el.clientWidth;
      const raw = parseFloat(getComputedStyle(el).getPropertyValue('--pl-track-cell-min'));
      const min = Number.isFinite(raw) && raw > 0 ? raw : TRACK_CELL_MIN_WIDTH;
      const rawOverlap = parseFloat(getComputedStyle(el).getPropertyValue('--pl-track-cell-overlap'));
      const overlap = Number.isFinite(rawOverlap) && rawOverlap >= 0 ? rawOverlap : TRACK_CELL_OVERLAP;
      setViewport(prev => (prev.width === width && prev.min === min && prev.overlap === overlap ? prev : { width, min, overlap }));
    }
    recalcRunner();
  };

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

  const onCellKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTask?.(task); }
  };

  const whoOf = (c: TrackCell) => {
    const found = nodeOwnerOf(agents, c.node);
    return { who: found, label: found ? agentName(found) : '—' };
  };

  if (!cells.length) return null;
  const layout = trackCardLayout(viewport.width, cells.length, viewport.min, viewport.overlap);
  const fullGrass = taskStatus === 'completed' || taskStatus === 'terminated' || anchor?.mode === 'end';
  const grassPercent = trackGrassPercent(viewport.width, runnerPos, fullGrass);
  const soft = grassPercent > 0 && grassPercent < 100 ? 2 : 0;
  const grassEnd = Math.max(0, grassPercent - soft);
  const sandStart = Math.min(100, grassPercent + soft);
  const runwayStyle = {
    '--pl-runway-grass-end': grassEnd.toFixed(2) + '%',
    '--pl-runway-sand-start': sandStart.toFixed(2) + '%',
  } as React.CSSProperties;
  /* 墨笔小人：只有任务 running 且环节在进行时才播片段；离开视口时只暂停动画不卸载（IntersectionObserver，见 useInViewport）。 */
  const clipStatus = runnerClipStatusFor(taskStatus);

  return (
    <div className="pl-track" onClick={e => e.stopPropagation()}>
      <div className="pl-track-scroll">
        <div className="pl-track-inner">
          <div className="pl-track-cells" ref={cellsRef}>
            <div className="pl-track-runway" aria-hidden="true" style={runwayStyle} />
            {cells.map((c, i) => {
              const { who, label: ownerLabel } = whoOf(c);
              /* 调整 25/26：默认状态 = 一条 32px 的紧凑条，左边序号块 + 环节名（小一号字）；悬停 / 键盘聚焦 / 置顶 = 展示状态（full），
                 序号块与头像交叉淡入换位（调整 19），状态行、时间、耗时、说明只在展示状态进 DOM（不是 display:none）。 */
              const full = activeId === c.id;
              const front = full || leavingId === c.id;
              const statusKey = TRACK_STATUS_LABEL_KEY[c.status];
              const statusWord = statusKey ? tr(statusKey) : nodeStatusText(c.status);
              const isHuman = String(c.node.kind || '') === 'human' || String(c.node.assigneeKind || '') === 'human';
              /* 调整 24：已完成的环节 Host 不给运行时会话 id，退回它实例上的会话 id（见 trackSessionIdOf）。 */
              const sid = trackSessionIdOf(c.node as { assigneeRuntimeSessionId?: unknown; assigneeSessionId?: unknown; startedAt?: unknown; kind?: unknown; assigneeKind?: unknown }, instances) || '';
              const box = layout.boxes[i] || { width: viewport.min, left: 0, z: i + 1, tiltDeg: trackTiltDeg(viewport.min), dipDeg: trackTiltDipDeg(viewport.min) };
              const nodeAssignee = String(c.node.assigneeName || '').trim();
              const label = isHuman ? (nodeAssignee || ownerLabel) : ownerLabel;
              /* 人工节点直接消费节点行上的真人头像/名字字段，不依赖 agents 列表命中。 */
              const humanOwner: AgentLike = {
                name: nodeAssignee || ownerLabel,
                displayName: nodeAssignee || ownerLabel,
                avatarSeed: c.node.assigneeAvatarSeed as string | undefined,
                avatarColor: c.node.assigneeAvatarColor as string | undefined,
                kind: 'human',
              };
              /* 调整 22：时间量只看显示状态（接口里节点的原始 status 完成时是 'done'，不是 'completed'）。 */
              const timing = trackNodeTiming(c.node as { status?: unknown; displayStatus?: unknown; startedAt?: unknown; completedAt?: unknown }, now);
              const { startedAt, completedAt } = timing;
              const dur = timing.durationMs == null ? null : trackDuration(timing.durationMs);
              const durText = durationText(dur);
              /* 调整 20：开始时间走友好时间；落到「绝对时间」档时只显示日期（见 friendlyTime().date）。 */
              const startedText = startedAt != null ? tr('tasks.track.started', { t: timeLabel(startedAt) }) : '';
              const promptText = String(c.node.prompt || '').trim();
              const aria = tr('tasks.track.cellAria', { seq: c.seq, name: String(c.node.name || ''), status: statusWord || c.status, owner: label });
              const openSession = () => {
                if (!sid) { setToast?.({ text: tr('tasks.track.noSession') }); return; }
                /* 调整 24：宿主桥缺失或打开失败都要说出来，不能静默没反应。 */
                if (!ctx || !openAgentSession(ctx, sid)) setToast?.({ text: tr('tasks.file.openFailed'), kind: 'warn' });
              };
              const person = isHuman ? (
                <span className="pl-track-person is-human">
                  <span className="pl-track-ava"><Avatar agent={humanOwner} size={40} /></span>
                </span>
              ) : who ? (
                <button type="button" className={'pl-track-person' + (sid ? '' : ' no-session')}
                  title={sid ? tr('tasks.detail.openSession') : tr('tasks.track.noSession')}
                  aria-label={sid ? tr('tasks.openNodeSession', { name: label }) : tr('tasks.track.noSession')}
                  onClick={e => {
                    e.stopPropagation();
                    openSession();
                  }}>
                  <span className="pl-track-ava"><Avatar agent={who} size={40} /></span>
                </button>
              ) : (
                <span className="pl-track-person is-empty">
                  <span className="pl-track-ava pl-track-ava-empty" aria-hidden="true">—</span>
                </span>
              );
              return (
                <div
                  key={c.id}
                  ref={(el: HTMLDivElement | null) => { cellRefs.current[i] = el; }}
                  className={'pl-track-cell ' + trackToneClass(c.status) + (full ? ' is-active' : '') + (front && !full ? ' is-leaving' : '')}
                  style={{ ...(front ? trackExpandedBox(box, viewport.width) : { width: box.width, left: box.left }), zIndex: front ? layout.topZ : box.z, '--pl-track-tilt': `${box.tiltDeg}deg`, '--pl-track-dip': `${box.dipDeg}deg` } as React.CSSProperties}
                  role="button"
                  tabIndex={0}
                  aria-label={aria}
                  onClick={() => openTask?.(task)}
                  onKeyDown={onCellKey}
                  onMouseEnter={() => setHoveredId(c.id)}
                  onMouseLeave={() => setHoveredId(prev => (prev === c.id ? null : prev))}
                  onFocus={() => setFocusedId(c.id)}
                  onBlur={e => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setFocusedId(prev => (prev === c.id ? null : prev));
                    }
                  }}
                >
                  <div className="pl-track-left">
                    <span className="pl-track-seq-ava" aria-hidden="true">{c.seq}</span>
                    {person}
                  </div>
                  <div className="pl-track-right">
                    <div className="pl-track-head">
                      <span className="pl-track-name" title={String(c.node.name || '')}>{String(c.node.name || '')}</span>
                    </div>
                    {full ? (
                      <div className="pl-track-sub">
                        {who && !isHuman ? (
                          <button type="button" className="pl-track-owner"
                            title={sid ? tr('tasks.detail.openSession') : tr('tasks.track.noSession')}
                            aria-label={sid ? tr('tasks.openNodeSession', { name: label }) : tr('tasks.track.noSession')}
                            onClick={e => { e.stopPropagation(); openSession(); }}>{label}</button>
                        ) : (
                          <span className="pl-track-owner">{label}</span>
                        )}
                        <span className="pl-track-status">
                          <span className="pl-track-dot" aria-hidden="true" />
                          <span className="pl-track-status-txt">{statusWord}</span>
                        </span>
                        {completedAt != null ? <span className="pl-track-last"><TimeCell at={completedAt} /></span> : null}
                      </div>
                    ) : null}
                  </div>
                  {/* 调整 20/29：追加区是卡片的直接子元素，文档流里占满一行（左缘 = 卡片内边距）；最左是耗时，其后是开始时间。调整 25：只在展示状态进 DOM。 */}
                  {full && startedAt != null ? (
                    <div className="pl-track-extra">
                      {durText ? <span className="pl-track-tag">{durText}</span> : null}
                      <span className="pl-track-tag">{startedText}</span>
                    </div>
                  ) : null}
                  {/* 调整 21：第四、五行 = 环节说明，最多两行；为空整块不渲染。调整 25：只在展示状态进 DOM。 */}
                  {full && promptText ? <div className="pl-track-desc" title={promptText}>{promptText}</div> : null}
                </div>
              );
            })}
            {anchor && runnerPos != null ? (
              <div ref={runnerRef} className={'pl-track-runner' + (enterPhase === 0 ? ' is-enter-start' : enterPhase === 1 ? (terminalState ? ' is-entering-terminal' : ' is-entering') : '')} style={{ transform: `translateX(${enterPhase === 0 && !prefersReducedMotion() ? (terminalState ? runnerPos - RUNNER_TERMINAL_ENTER_OFFSET : 0) : runnerPos}px)` }} role="img" aria-label={tr('tasks.track.runnerAria')}>
                <RunnerClip move={move.move} status={clipStatus} loop={runnerLoopMoveFor(clipStatus)} paused={!runnerInView} />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export function TrackProgress({ task }: { task: UiRow }) {
  const cells = trackCells(task, nodeDisplayStatus);
  const st = taskSegments(task);
  return (
    <div className="pl-task-progress">
      <div className="pl-task-progress-cells" aria-hidden="true">
        {cells.length ? cells.map(c => <i key={c.id} className={'pl-track-pcell ' + trackToneClass(c.status)} />) : <i className="pl-track-pcell tone-off" />}
      </div>
      <span className="pl-task-progress-txt">{`${st.done}/${st.total}`}</span>
    </div>
  );
}
