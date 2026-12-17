import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../../i18n';
import { Avatar } from '../../components/Avatar';
import { KindHumanIco } from '../../components/Icons';
import { TimeCell, nodeDisplayStatus, nodeOwnerOf, nodeStatusText, taskSegments } from '../../lib/format';
import { absoluteTime } from '../../lib/text-utils';
import { openAgentSession } from '../../bridge/resource';
import { useResize } from '../../store/piline-store';
import { TRACK_CELL_MIN_WIDTH, runnerAnchor, runnerX, trackCardLayout, trackCells, trackDuration, trackGrassPercent, trackToneClass } from '../../lib/node-track';
import type { TrackDurationUnit } from '../../lib/node-track';
import type { CellBox, TrackCell } from '../../lib/node-track';
import { nextRunnerMove, runnerMoveIsHalt, runnerMoveState } from '../../lib/runner-moves';
import type { RunnerMoveName, RunnerMoveState } from '../../lib/runner-moves';
import type { SetToast, UiRow } from '../../lib/types';
import { SESSION_STATUS_LABEL, taskStatusOf } from '../../../shared/status';

const agentName = (a: { displayName?: unknown; name?: unknown } | null | undefined): string => String(a?.displayName || a?.name || '');

type AgentLike = { name?: string; displayName?: string; avatarSeed?: string; avatarColor?: string; [key: string]: unknown };

function RunnerFigure({ running, move }: { running: boolean; move: RunnerMoveName }) {
  const halt = running && runnerMoveIsHalt(move);
  const cls = 'pl-track-runner-figure' + (running ? ' run' : ' stand') + ' move-' + (running ? move : 'stand') + (halt ? ' is-halt' : '');
  return (
    <span className={cls}>
      <span className="pl-track-runner-pose">
        <svg viewBox="0 0 36 34" width="34" height="32" aria-hidden="true" focusable="false">
          <circle className="pl-run-head" cx="26" cy="7" r="3.4" />
          <g className="pl-run-torso"><path d="M22.4 11.5 L14 19.5" /></g>
          <g className="pl-run-arm back"><path d="M21 12.6 L14.5 10.4 L10.5 13" /></g>
          <g className="pl-run-arm front"><path d="M22 12.8 L27.2 17 L31.4 15.2" /></g>
          <g className="pl-run-leg back"><path d="M14 19.5 L7.2 20.6 L3.4 27" /></g>
          <g className="pl-run-leg front"><path d="M14 19.5 L20.4 24.2 L19.6 31" /></g>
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
  const [viewport, setViewport] = useState({ width: 0, min: TRACK_CELL_MIN_WIDTH });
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
      setViewport(prev => (prev.width === width && prev.min === min ? prev : { width, min }));
    }
    recalcRunner();
  };

  useResize(cellsRef, applyLayout, [task.id, task.status, task.updatedAt, cellsKey, anchorKey, viewport.width, viewport.min]);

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
  const layout = trackCardLayout(viewport.width, cells.length, viewport.min);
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

  return (
    <div className="pl-track" onClick={e => e.stopPropagation()}>
      <div className="pl-track-scroll">
        <div className="pl-track-inner">
          <div className="pl-track-cells" ref={cellsRef}>
            <div className="pl-track-runway" aria-hidden="true" style={runwayStyle} />
            {cells.map((c, i) => {
              const { who, label } = whoOf(c);
              const statusWord = nodeStatusText(c.status);
              const isHuman = String(c.node.kind || '') === 'human' || String(c.node.assigneeKind || '') === 'human';
              const sid = String(c.node.assigneeRuntimeSessionId || '');
              const box = layout.boxes[i] || { width: viewport.min, left: 0, z: i + 1 };
              const role = String(c.node.assigneeRole || '').trim() || '—';
              const desc = String(c.node.prompt || '').trim();
              const sessionStatus = String(c.node.assigneeSessionStatus || '');
              const sessionWord = sessionStatus && SESSION_STATUS_LABEL[sessionStatus as keyof typeof SESSION_STATUS_LABEL]
                ? tr(SESSION_STATUS_LABEL[sessionStatus as keyof typeof SESSION_STATUS_LABEL])
                : '';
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
              const ownerWord = isHuman ? tr('tasks.track.humanSelf') : label;
              const aria = tr('tasks.track.cellAria', { seq: c.seq, name: String(c.node.name || ''), status: statusWord || c.status, owner: ownerWord });
              const person = isHuman ? (
                <span className="pl-track-person is-human" onClick={e => e.stopPropagation()}>
                  <KindHumanIco size={26} />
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
              ) : <span className="pl-track-person is-empty">—</span>;
              return (
                <div
                  key={c.id}
                  ref={(el: HTMLDivElement | null) => { cellRefs.current[i] = el; }}
                  className={'pl-track-cell ' + trackToneClass(c.status)}
                  style={{ width: box.width, left: box.left, zIndex: hoveredId === c.id ? layout.topZ : box.z }}
                  role="button"
                  tabIndex={0}
                  aria-label={aria}
                  onClick={() => openTask?.(task)}
                  onKeyDown={onCellKey}
                  onMouseEnter={() => setHoveredId(c.id)}
                  onMouseLeave={() => setHoveredId(prev => (prev === c.id ? null : prev))}
                >
                  <div className="pl-track-left">{person}</div>
                  <div className="pl-track-right">
                    <div className="pl-track-line main">
                      <span className="pl-track-seq">{c.seq}</span>
                      <span className="pl-track-name" title={String(c.node.name || '')}>{String(c.node.name || '')}</span>
                    </div>
                    <div className="pl-track-line status">
                      <span className="pl-track-dot" aria-hidden="true" />
                      <span className="pl-track-status-txt">{statusWord}</span>
                      {sessionWord ? (
                        <>
                          <span className="pl-track-sep" aria-hidden="true">·</span>
                          <span className="pl-track-sess" title={`${tr('tasks.track.sessionStatus')} · ${sessionWord}`} aria-label={`${tr('tasks.track.sessionStatus')} · ${sessionWord}`}>
                            {sessionWord}
                          </span>
                        </>
                      ) : null}
                      <span className="pl-track-sep" aria-hidden="true">·</span>
                      <span className="pl-track-role" title={role}>{role}</span>
                    </div>
                    {startedAt != null ? (
                      <div className="pl-track-line meta facts">
                        <span className="pl-track-start" title={tr('tasks.track.started', { t: absoluteTime(startedAt, now) })}>
                          {tr('tasks.track.started', { t: absoluteTime(startedAt, now) })}
                        </span>
                        {durText ? (
                          <>
                            <span className="pl-track-sep" aria-hidden="true">·</span>
                            <span className="pl-track-dur" title={durText}>{durText}</span>
                          </>
                        ) : null}
                      </div>
                    ) : null}
                    <div className="pl-track-line meta time">
                      <TimeCell at={c.node.assigneeLastActiveAt as string | number | Date | null | undefined} />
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
