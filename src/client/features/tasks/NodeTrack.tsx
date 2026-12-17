import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../../i18n';
import { Avatar } from '../../components/Avatar';
import { TimeCell, nodeDisplayStatus, nodeOwnerOf, nodeStatusText, taskSegments, timeLabel } from '../../lib/format';
import { openAgentSession } from '../../bridge/resource';
import { useInViewport, useResize } from '../../store/piline-store';
import { TRACK_CELL_MIN_WIDTH, TRACK_CELL_OVERLAP, runnerAnchor, runnerX, trackCardLayout, trackCells, trackDuration, trackGrassPercent, trackTiltDeg, trackToneClass } from '../../lib/node-track';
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
  return d.minor ? `${major} ${tr(DURATION_LABEL[d.minor.unit], { n: d.minor.n })}` : major;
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

export function NodeTrack({ task, agents, ctx, openTask, setToast }: {
  task: UiRow;
  agents: Map<string, AgentLike>;
  ctx?: UiRow;
  openTask?: (t: UiRow) => void;
  setToast?: SetToast;
}) {
  const cells = trackCells(task, nodeDisplayStatus);
  const taskStatus = taskStatusOf(task);
  const anchor = runnerAnchor(taskStatus, cells);
  const [runnerPos, setRunnerPos] = useState<number | null>(null);
  const [move, setMove] = useState<RunnerMoveState>(() => runnerMoveState('run', Math.random));
  /* 墨笔小人容器的视口观察（hook 必须在任何提前 return 之前调用，见 hooks-order 守卫）。 */
  const [runnerRef, runnerInView] = useInViewport<HTMLDivElement>();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [viewport, setViewport] = useState({ width: 0, min: TRACK_CELL_MIN_WIDTH, overlap: TRACK_CELL_OVERLAP });
  const [now, setNow] = useState(() => Date.now());
  const cellsRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Array<HTMLDivElement | null>>([]);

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
  const activeId = hoveredId ?? focusedId;

  return (
    <div className="pl-track" onClick={e => e.stopPropagation()}>
      <div className="pl-track-scroll">
        <div className="pl-track-inner">
          <div className="pl-track-cells" ref={cellsRef}>
            <div className="pl-track-runway" aria-hidden="true" style={runwayStyle} />
            {cells.map((c, i) => {
              const { who, label: ownerLabel } = whoOf(c);
              const statusKey = TRACK_STATUS_LABEL_KEY[c.status];
              const statusWord = statusKey ? tr(statusKey) : nodeStatusText(c.status);
              const isHuman = String(c.node.kind || '') === 'human' || String(c.node.assigneeKind || '') === 'human';
              const sid = String(c.node.assigneeRuntimeSessionId || '');
              const box = layout.boxes[i] || { width: viewport.min, left: 0, z: i + 1, tiltDeg: trackTiltDeg(viewport.min) };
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
              const startedNum = Number(c.node.startedAt);
              const completedNum = Number(c.node.completedAt);
              const startedAt = Number.isFinite(startedNum) && startedNum > 0 ? startedNum : null;
              const completedAt = Number.isFinite(completedNum) && completedNum > 0 ? completedNum : null;
              const isCompleted = String(c.node.status || '') === 'completed';
              const durationMs = startedAt == null
                ? null
                : isCompleted
                  ? (completedAt == null ? null : Math.max(0, completedAt - startedAt))
                  : Math.max(0, now - startedAt);
              const dur = durationMs == null ? null : trackDuration(durationMs);
              const durText = durationText(dur);
              /* 调整 20：开始时间走友好时间；落到「绝对时间」档时只显示日期（见 friendlyTime().date）。 */
              /* 调整 21：还没开始显示「未开始」；第二行改显示结束时间（completedAt），不再用最后活跃时间。 */
              const startedText = startedAt != null ? tr('tasks.track.started', { t: timeLabel(startedAt) }) : tr('tasks.track.notStarted');
              const promptText = String(c.node.prompt || '').trim();
              const aria = tr('tasks.track.cellAria', { seq: c.seq, name: String(c.node.name || ''), status: statusWord || c.status, owner: label });
              const person = isHuman ? (
                <span className="pl-track-person is-human">
                  <span className="pl-track-ava"><Avatar agent={humanOwner} size={32} /></span>
                  <span className="nm2">{label}</span>
                </span>
              ) : who ? (
                <button type="button" className={'pl-track-person' + (sid ? '' : ' no-session')}
                  title={sid ? tr('tasks.detail.openSession') : tr('tasks.track.noSession')}
                  aria-label={sid ? tr('tasks.openNodeSession', { name: label }) : tr('tasks.track.noSession')}
                  onClick={e => {
                    e.stopPropagation();
                    if (!sid) { setToast?.({ text: tr('tasks.track.noSession') }); return; }
                    if (ctx) openAgentSession(ctx, sid);
                  }}>
                  <span className="pl-track-ava"><Avatar agent={who} size={32} /></span>
                  <span className="nm2">{label}</span>
                </button>
              ) : (
                <span className="pl-track-person is-empty">
                  <span className="pl-track-ava pl-track-ava-empty" aria-hidden="true">—</span>
                  <span className="nm2">—</span>
                </span>
              );
              return (
                <div
                  key={c.id}
                  ref={(el: HTMLDivElement | null) => { cellRefs.current[i] = el; }}
                  className={'pl-track-cell ' + trackToneClass(c.status) + (activeId === c.id ? ' is-active' : '')}
                  style={{ width: box.width, left: box.left, zIndex: activeId === c.id ? layout.topZ : box.z, '--pl-track-tilt': `${box.tiltDeg}deg` } as React.CSSProperties}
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
                    <div className="pl-track-sub">
                      <span className="pl-track-status">
                        <span className="pl-track-dot" aria-hidden="true" />
                        <span className="pl-track-status-txt">{statusWord}</span>
                      </span>
                      {completedAt != null ? <span className="pl-track-last"><TimeCell at={completedAt} /></span> : null}
                    </div>
                  </div>
                  {/* 调整 20：追加区是卡片的直接子元素，绝对定位到卡片左内边距（不再对齐头像右侧）；最左是耗时，其后是开始时间。 */}
                  <div className="pl-track-extra">
                    {durText ? <span className="pl-track-tag">{durText}</span> : null}
                    <span className="pl-track-tag">{startedText}</span>
                  </div>
                  {/* 调整 21：第四、五行 = 环节说明，最多两行；为空整块不渲染。 */}
                  {promptText ? <div className="pl-track-desc" title={promptText}>{promptText}</div> : null}
                </div>
              );
            })}
            {anchor && runnerPos != null ? (
              <div ref={runnerRef} className="pl-track-runner" style={{ transform: `translateX(${runnerPos}px)` }} role="img" aria-label={tr('tasks.track.runnerAria')}>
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
