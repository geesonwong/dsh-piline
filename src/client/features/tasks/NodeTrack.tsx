import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../../i18n';
import { Avatar } from '../../components/Avatar';
import { KindHumanIco } from '../../components/Icons';
import { TimeCell, nodeDisplayStatus, nodeOwnerOf, nodeStatusText, taskSegments } from '../../lib/format';
import { absoluteTime } from '../../lib/text-utils';
import { openAgentSession } from '../../bridge/resource';
import { useResize } from '../../store/piline-store';
import { TRACK_CELL_MIN_WIDTH, TRACK_CELL_OVERLAP, runnerAnchor, runnerX, trackCardCover, trackCardLayout, trackCells, trackDuration, trackGrassPercent, trackToneClass } from '../../lib/node-track';
import type { TrackDurationUnit } from '../../lib/node-track';
import type { CellBox, TrackCell } from '../../lib/node-track';
import { nextRunnerMove, runnerMoveState } from '../../lib/runner-moves';
import type { RunnerMoveName, RunnerMoveState } from '../../lib/runner-moves';
import { RUNNER_HEAD_RADIUS, RUNNER_POSES, RUNNER_STAND_POSE } from '../../lib/runner-poses';
import type { RunnerActionName, RunnerPoint, RunnerPose } from '../../lib/runner-poses';
import type { SetToast, UiRow } from '../../lib/types';
import { SESSION_STATUS_LABEL, taskStatusOf } from '../../../shared/status';

const agentName = (a: { displayName?: unknown; name?: unknown } | null | undefined): string => String(a?.displayName || a?.name || '');

type AgentLike = { name?: string; displayName?: string; avatarSeed?: string; avatarColor?: string; [key: string]: unknown };

const runnerPath = (points: readonly RunnerPoint[]): string =>
  points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
const runnerFootPath = (ankle: RunnerPoint): string => `M ${ankle.x} ${ankle.y} L ${ankle.x + 3} ${ankle.y}`;

function RunnerFigure({ running, move }: { running: boolean; move: RunnerMoveName }) {
  const action: RunnerActionName = move;
  const [frameIndex, setFrameIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduceMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  /* 姿势关键帧时钟：只按关键帧时长推进，不改变 runner-moves 的动作调度。 */
  useEffect(() => {
    setFrameIndex(0);
    if (!running || reduceMotion) return;
    const spec = RUNNER_POSES[action];
    if (!spec.frames.length) return;
    let idx = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const advance = () => {
      timer = setTimeout(() => {
        if (idx >= spec.frames.length - 1) {
          if (!spec.loop) return;
          idx = 0;
        } else {
          idx += 1;
        }
        setFrameIndex(idx);
        advance();
      }, spec.frames[idx].durationMs);
    };
    advance();
    return () => { if (timer !== undefined) clearTimeout(timer); };
  }, [running, action, reduceMotion]);

  const spec = RUNNER_POSES[action];
  const frame = running ? spec.frames[Math.min(frameIndex, spec.frames.length - 1)] : null;
  const pose: RunnerPose = frame ? frame.pose : RUNNER_STAND_POSE;
  const showBottle = running && action === 'drink' && frame?.holding === 'near';
  const forearmX = pose.nearWrist.x - pose.nearElbow.x;
  const forearmY = pose.nearWrist.y - pose.nearElbow.y;
  const bottleAngle = forearmX === 0 && forearmY === 0 ? 0 : Math.atan2(forearmY, forearmX) * 180 / Math.PI;
  const cls = 'pl-track-runner-figure' + (running ? ' run' : ' stand') + ' move-' + (running ? move : 'stand');
  return (
    <span className={cls}>
      <span className="pl-track-runner-pose">
        <svg viewBox={`0 0 ${36} ${34}`} width="34" height="32" aria-hidden="true" focusable="false">
          <circle className="pl-run-head" cx={pose.head.x} cy={pose.head.y} r={RUNNER_HEAD_RADIUS} />
          <path className="pl-run-torso" d={runnerPath([pose.neck, pose.hip])} />
          <path className="pl-run-arm near" d={runnerPath([pose.nearShoulder, pose.nearElbow, pose.nearWrist])} />
          <path className="pl-run-arm far pl-run-far" d={runnerPath([pose.farShoulder, pose.farElbow, pose.farWrist])} />
          <path className="pl-run-leg near" d={runnerPath([pose.nearHip, pose.nearKnee, pose.nearAnkle])} />
          <path className="pl-run-leg far pl-run-far" d={runnerPath([pose.farHip, pose.farKnee, pose.farAnkle])} />
          <path className="pl-run-foot near" d={runnerFootPath(pose.nearAnkle)} />
          <path className="pl-run-foot far pl-run-far" d={runnerFootPath(pose.farAnkle)} />
          {showBottle ? (
            <g className="pl-run-bottle" transform={`translate(${pose.nearWrist.x} ${pose.nearWrist.y}) rotate(${bottleAngle})`}>
              <rect x="0" y="-1.2" width="4.2" height="2.4" rx="1" />
              <path d="M 4.2 0 L 5.2 0" />
            </g>
          ) : null}
        </svg>
      </span>
    </span>
  );
}

const DURATION_LABEL: Record<TrackDurationUnit, string> = {
  sec: 'tasks.track.durationSec',
  min: 'tasks.track.durationMin',
  hour: 'tasks.track.durationHour',
  day: 'tasks.track.durationDay',
};
const ELAPSED_LABEL: Record<TrackDurationUnit, string> = {
  sec: 'tasks.track.elapsedSec',
  min: 'tasks.track.elapsedMin',
  hour: 'tasks.track.elapsedHour',
  day: 'tasks.track.elapsedDay',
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
  const showDust = running && move.move === 'run';
  const activeId = hoveredId ?? focusedId;

  return (
    <div className="pl-track" onClick={e => e.stopPropagation()}>
      <div className="pl-track-scroll">
        <div className="pl-track-inner">
          <div className="pl-track-cells" ref={cellsRef}>
            <div className="pl-track-runway" aria-hidden="true" style={runwayStyle} />
            {cells.map((c, i) => {
              const { who, label } = whoOf(c);
              const statusKey = TRACK_STATUS_LABEL_KEY[c.status];
              const statusWord = statusKey ? tr(statusKey) : nodeStatusText(c.status);
              const isHuman = String(c.node.kind || '') === 'human' || String(c.node.assigneeKind || '') === 'human';
              const sid = String(c.node.assigneeRuntimeSessionId || '');
              const box = layout.boxes[i] || { width: viewport.min, left: 0, z: i + 1 };
              const role = String(c.node.assigneeRole || '').trim() || '—';
              const desc = String(c.node.prompt || '').trim();
              const sessionStatus = String(c.node.assigneeSessionStatus || '');
              const sessionKey = SESSION_STATUS_LABEL[sessionStatus as keyof typeof SESSION_STATUS_LABEL];
              const sessionWord = sessionKey ? tr(sessionKey) : '';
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
              const durKey = dur ? (isCompleted ? DURATION_LABEL[dur.unit] : ELAPSED_LABEL[dur.unit]) : '';
              const durText = dur && durKey ? tr(durKey, { n: dur.n }) : '';
              const startedText = startedAt != null ? tr('tasks.track.started', { t: absoluteTime(startedAt, now) }) : '';
              const startedTitle = startedText + (durText ? ` · ${durText}` : '');
              const ownerWord = isHuman ? tr('tasks.track.humanSelf') : label;
              const aria = tr('tasks.track.cellAria', { seq: c.seq, name: String(c.node.name || ''), status: statusWord || c.status, owner: ownerWord });
              const person = isHuman ? (
                <span className="pl-track-person is-human" onClick={e => e.stopPropagation()}>
                  <span className="pl-track-ava pl-track-ava-human"><KindHumanIco size={28} /></span>
                  <span className="nm2">{tr('tasks.track.humanSelf')}</span>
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
                  <span className={'pl-track-ava' + (sid ? '' : ' dim')}><Avatar agent={who} size={32} /></span>
                  <span className="nm2">{label}</span>
                </button>
              ) : (
                <span className="pl-track-person is-empty">
                  <span className="pl-track-ava pl-track-ava-empty" aria-hidden="true">—</span>
                  <span className="nm2">—</span>
                </span>
              );
              const cover = trackCardCover(layout.boxes, i);
              return (
                <div
                  key={c.id}
                  ref={(el: HTMLDivElement | null) => { cellRefs.current[i] = el; }}
                  className={'pl-track-cell ' + trackToneClass(c.status) + (activeId === c.id ? ' is-active' : '')}
                  style={{ width: box.width, left: box.left, zIndex: activeId === c.id ? layout.topZ : box.z, '--pl-track-cover': `${cover}px` } as React.CSSProperties}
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
                  <div className="pl-track-left">{person}</div>
                  <div className="pl-track-right">
                    <div className="pl-track-head">
                      <span className="pl-track-seq">{c.seq}</span>
                      <span className="pl-track-name" title={String(c.node.name || '')}>{String(c.node.name || '')}</span>
                      <span className="pl-track-role" title={role}>{role}</span>
                      <span className="pl-track-pill">
                        <span className="pl-track-dot" aria-hidden="true" />
                        <span className="pl-track-status-txt">{statusWord}</span>
                      </span>
                    </div>
                    <div className="pl-track-meta">
                      {sessionWord ? (
                        <span className="pl-track-sess" title={`${tr('tasks.track.sessionStatus')} · ${sessionWord}`} aria-label={`${tr('tasks.track.sessionStatus')} · ${sessionWord}`}>
                          <svg className="pl-track-sess-ico" viewBox="0 0 8 8" aria-hidden="true" focusable="false">
                            {sessionStatus === 'running'
                              ? <path d="M2 1.2 6.6 4 2 6.8Z" fill="currentColor" />
                              : <circle cx="4" cy="4" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray={sessionStatus === 'planned' ? '1.5 1.5' : undefined} />}
                          </svg>
                          {sessionWord}
                        </span>
                      ) : null}
                      {startedAt != null ? (
                        <span className="pl-track-tag pl-track-facts" title={startedTitle}>
                          {startedText}{durText ? ` · ${durText}` : ''}
                        </span>
                      ) : null}
                      <span className="pl-track-tag pl-track-last">
                        <span className="pl-track-last-label">{tr('tasks.track.lastActive')}</span>
                        <TimeCell at={c.node.assigneeLastActiveAt as string | number | Date | null | undefined} />
                      </span>
                    </div>
                    <div className={'pl-track-desc' + (desc ? '' : ' is-empty')} title={desc}>
                      {desc || '—'}
                    </div>
                  </div>
                </div>
              );
            })}
            {anchor && runnerPos != null ? (
              <div className="pl-track-runner" style={{ transform: `translateX(${runnerPos}px)` }} role="img" aria-label={tr('tasks.track.runnerAria')}>
                {showDust ? (
                  <span className="pl-track-fx" aria-hidden="true">
                    <i className="pl-dust a" /><i className="pl-dust b" /><i className="pl-dust c" /><i className="pl-jet" />
                  </span>
                ) : null}
                <RunnerFigure running={running} move={move.move} />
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
