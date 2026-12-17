import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../../i18n';
import { Avatar } from '../../components/Avatar';
import { KindHumanIco } from '../../components/Icons';
import { TimeCell, nodeDisplayStatus, nodeOwnerOf, nodeStatusText, taskSegments } from '../../lib/format';
import { openAgentSession } from '../../bridge/resource';
import { useResize } from '../../store/piline-store';
import { TRACK_CELL_MIN_WIDTH, runnerAnchor, runnerX, trackCardLayout, trackCells, trackFlora, trackToneClass } from '../../lib/node-track';
import type { CellBox, TrackCell } from '../../lib/node-track';
import { nextRunnerMove, runnerMoveIsHalt, runnerMoveState } from '../../lib/runner-moves';
import type { RunnerMoveName, RunnerMoveState } from '../../lib/runner-moves';
import type { SetToast, UiRow } from '../../lib/types';
import { taskStatusOf } from '../../../shared/status';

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

function GrassGlyph({ blades }: { blades: number }) {
  const d = blades >= 4
    ? ['M8 17 L4 6', 'M8 17 L7 3', 'M8 17 L10 4', 'M8 17 L13 7']
    : blades === 3
      ? ['M8 17 L4.4 6.6', 'M8 17 L8 3.4', 'M8 17 L12 7']
      : ['M8 17 L5 6', 'M8 17 L11.4 5.4'];
  return <svg viewBox="0 0 16 18" aria-hidden="true" focusable="false">{d.map((p, i) => <path key={i} d={p} />)}</svg>;
}

function FlowerGlyph() {
  return (
    <svg viewBox="0 0 16 18" aria-hidden="true" focusable="false">
      <path d="M8 18 L8 8 M8 12 L5 9 M8 11 L11 8" />
      <circle className="pl-flora-petal" cx="8" cy="5.4" r="2.7" />
      <circle className="pl-flora-center" cx="8" cy="5.4" r="1.1" />
    </svg>
  );
}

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
  const [grown, setGrown] = useState({ key: '', x: -Infinity });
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

  const floraSeed = String(task.id || task.displayId || 'track');
  const grownKey = floraSeed + ':' + viewport.width;
  useEffect(() => {
    if (runnerPos == null) return;
    setGrown(prev => {
      if (prev.key !== grownKey) return { key: grownKey, x: runnerPos };
      return runnerPos > prev.x ? { key: grownKey, x: runnerPos } : prev;
    });
  }, [runnerPos, grownKey]);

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
  const passed = Math.min(viewport.width, grown.key === grownKey ? grown.x : (runnerPos ?? -Infinity));
  const flora = trackFlora(viewport.width, floraSeed, passed);
  const showDust = running && move.move === 'run';

  return (
    <div className="pl-track" onClick={e => e.stopPropagation()}>
      <div className="pl-track-scroll">
        <div className="pl-track-inner">
          <div className="pl-track-cells" ref={cellsRef}>
            <div className="pl-track-runway" aria-hidden="true" />
            <div className="pl-track-flora" aria-hidden="true">
              {flora.map((f, i) => (
                <span key={i} className={'pl-flora-item is-' + f.kind} style={{ left: f.x, height: f.height }}>
                  {f.kind === 'flower' ? <FlowerGlyph /> : <GrassGlyph blades={f.blades} />}
                </span>
              ))}
            </div>
            {cells.map((c, i) => {
              const { who, label } = whoOf(c);
              const statusWord = nodeStatusText(c.status);
              const isHuman = String(c.node.kind || '') === 'human' || String(c.node.assigneeKind || '') === 'human';
              const sid = String(c.node.assigneeRuntimeSessionId || '');
              const box = layout.boxes[i] || { width: viewport.min, left: 0, z: i + 1 };
              const role = String(c.node.assigneeRole || '');
              const instance = String(c.node.assigneeSessionName || c.node.assigneeRuntimeName || '');
              const meta = [role, instance].filter(Boolean).join(' · ') || String(c.node.assigneeName || '—');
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
                  <span className={'pl-track-ava' + (sid ? '' : ' dim')}><Avatar agent={who} size={40} /></span>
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
                    </div>
                    <div className="pl-track-line meta role" title={meta}>
                      <span className="pl-track-meta-txt">{meta}</span>
                    </div>
                    <div className="pl-track-line meta time">
                      <TimeCell at={c.node.assigneeLastActiveAt as string | number | Date | null | undefined} />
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
