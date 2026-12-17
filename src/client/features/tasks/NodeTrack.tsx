import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../../i18n';
import { Avatar } from '../../components/Avatar';
import { NodeKindIcon, StatusIcon } from '../../components/Icons';
import { TimeCell, nodeDisplayStatus, nodeOwnerOf, nodeStatusText, taskSegments } from '../../lib/format';
import { openAgentSession } from '../../bridge/resource';
import { useResize } from '../../store/piline-store';
import { defaultExpandedCellIds, runnerAnchor, runnerX, trackCells } from '../../lib/node-track';
import type { CellBox, TrackCell } from '../../lib/node-track';
import type { UiRow } from '../../lib/types';
import { taskStatusOf } from '../../../shared/status';

const agentName = (a: { displayName?: unknown; name?: unknown } | null | undefined): string => String(a?.displayName || a?.name || '');

type AgentLike = { name?: string; displayName?: string; avatarSeed?: string; avatarColor?: string; [key: string]: unknown };

function RunnerFigure({ running, jumping }: { running: boolean; jumping: boolean }) {
  return (
    <span className={'pl-track-runner-figure' + (running ? ' run' : ' stand')}>
      <span className={'pl-track-runner-jump' + (jumping && running ? ' jumping' : '')}>
        <svg viewBox="0 0 28 32" width="26" height="30" aria-hidden="true" focusable="false">
          <circle className="pl-run-head" cx="15" cy="5.5" r="3.2" />
          <g className="pl-run-torso"><path d="M15 10 L13.2 17.5" /></g>
          <g className="pl-run-arm back"><path d="M14.4 11.5 L10.5 14.8 L8 13.2" /></g>
          <g className="pl-run-arm front"><path d="M15 11.5 L18.8 14.6 L21.5 12.6" /></g>
          <g className="pl-run-leg back"><path d="M13.2 17.5 L10 22 L11.2 27" /></g>
          <g className="pl-run-leg front"><path d="M13.2 17.5 L17 21.5 L15.8 27" /></g>
        </svg>
      </span>
    </span>
  );
}

export function NodeTrack({ task, agents, ctx, openTask }: {
  task: UiRow;
  agents: Map<string, AgentLike>;
  ctx?: UiRow;
  openTask?: (t: UiRow) => void;
}) {
  const cells = trackCells(task, nodeDisplayStatus);
  const taskStatus = taskStatusOf(task);
  const expanded = defaultExpandedCellIds(taskStatus, cells);
  const openIds = new Set(expanded);
  const anchor = runnerAnchor(taskStatus, cells);
  const [runnerPos, setRunnerPos] = useState<number | null>(null);
  const [jumping, setJumping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Array<HTMLDivElement | null>>([]);

  const cellsKey = cells.map(c => c.id + ':' + c.status).join('|');
  const anchorKey = anchor ? `${anchor.mode}:${anchor.cellIndex}:${anchor.running ? 'run' : 'stand'}` : '';
  const openKey = expanded.join('|');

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

  useResize(scrollRef, recalcRunner, [task.id, task.status, task.updatedAt, cellsKey, anchorKey, openKey]);

  const running = !!anchor?.running;
  useEffect(() => {
    if (!running) { setJumping(false); return; }
    let jumpTimer: ReturnType<typeof setTimeout> | undefined;
    let nextTimer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const schedule = () => {
      nextTimer = setTimeout(() => {
        if (disposed) return;
        setJumping(true);
        jumpTimer = setTimeout(() => { if (disposed) return; setJumping(false); schedule(); }, 460);
      }, 2600 + Math.floor(Math.random() * 3200));
    };
    schedule();
    return () => {
      disposed = true;
      if (nextTimer) clearTimeout(nextTimer);
      if (jumpTimer) clearTimeout(jumpTimer);
    };
  }, [running, task.id]);

  const onTrackTransition = (e: { propertyName?: string }) => {
    if (e.propertyName !== 'flex-basis') return;
    recalcRunner();
  };

  const onCellKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTask?.(task); }
  };

  const person = (c: TrackCell, who: { displayName?: unknown; name?: unknown } | null, size: number) => {
    const label = who ? agentName(who) : '—';
    const sid = String(c.node.assigneeRuntimeSessionId || '');
    if (!who) return <span className="pl-track-person is-empty">—</span>;
    const inner = <><Avatar agent={who} size={size} /><span className="nm2">{label}</span></>;
    if (!sid || !ctx) return <span className="pl-track-person" title={label} onClick={e => e.stopPropagation()}>{inner}</span>;
    return (
      <button type="button" className="pl-track-person" title={tr('tasks.detail.openSession')} aria-label={tr('tasks.openNodeSession', { name: label })}
        onClick={e => { e.stopPropagation(); openAgentSession(ctx, sid); }}>{inner}</button>
    );
  };

  const whoOf = (c: TrackCell) => {
    const found = nodeOwnerOf(agents, c.node);
    return { who: found, label: found ? agentName(found) : '—' };
  };

  if (!cells.length) return null;

  return (
    <div className="pl-track" onClick={e => e.stopPropagation()}>
      <div className="pl-track-scroll" ref={scrollRef}>
        <div className="pl-track-inner">
          <div className="pl-track-cells" onTransitionEnd={onTrackTransition}>
            {cells.map((c, i) => {
              const { who, label } = whoOf(c);
              const statusWord = nodeStatusText(c.status);
              const isOpen = openIds.has(c.id);
              const aria = tr('tasks.track.cellAria', { seq: c.seq, name: String(c.node.name || ''), status: statusWord || c.status, owner: label });
              return (
                <div
                  key={c.id}
                  ref={(el: HTMLDivElement | null) => { cellRefs.current[i] = el; }}
                  className={'pl-track-cell ' + c.phase + (isOpen ? ' open' : '')}
                  role="button"
                  tabIndex={0}
                  aria-label={aria}
                  onClick={() => openTask?.(task)}
                  onKeyDown={onCellKey}
                >
                  <div className="pl-track-collapsed">
                    <span className="pl-track-seq">{c.seq}</span>
                    {who ? person(c, who, 16) : null}
                  </div>
                  <div className="pl-track-detail">
                    <div className="pl-track-line main">
                      <span className="pl-track-seq">{c.seq}</span>
                      <span className="pl-track-name" title={String(c.node.name || '')}>{String(c.node.name || '')}</span>
                      <span className={'pl-track-status ' + c.status}>
                        <StatusIcon status={c.status} size={12} label={statusWord} />
                        <span className="pl-track-status-txt">{statusWord}</span>
                      </span>
                    </div>
                    <div className="pl-track-line meta">
                      <NodeKindIcon kind={c.node.kind} size={10} />
                      {person(c, who, 18)}
                      <TimeCell at={c.node.updatedAt as string | number | Date | null | undefined} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pl-track-rail" aria-hidden="true" />
          {anchor && runnerPos != null ? (
            <div className="pl-track-runner" style={{ transform: `translateX(${runnerPos}px)` }} role="img" aria-label={tr('tasks.track.runnerAria')}>
              <RunnerFigure running={running} jumping={jumping} />
            </div>
          ) : null}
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
        {cells.length ? cells.map(c => {
          const current = c.status === 'running' || c.status === 'awaiting' || c.status === 'blocked';
          return <i key={c.id} className={'pl-track-pcell ' + c.phase + (c.status === 'completed' ? ' done' : '') + (current ? ' flow' : '') + (c.status === 'unexecuted' ? ' unexec' : '')} />;
        }) : <i className="pl-track-pcell after" />}
      </div>
      <span className="pl-task-progress-txt">{`${st.done}/${st.total}`}</span>
    </div>
  );
}
