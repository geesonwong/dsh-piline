import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../../i18n';
import { Avatar } from '../../components/Avatar';
import { TimeCell, nodeDisplayStatus, nodeOwnerOf, nodeStatusText, taskSegments, timeLabel } from '../../lib/format';
import { openAgentSession } from '../../bridge/resource';
import { prefersReducedMotion } from '../../store/piline-store';
import { trackCardLayout, trackCells, trackDuration, trackGrassPercent, trackNodeTiming, trackTiltDeg, trackTiltDipDeg, trackToneClass, trackSessionIdOf, trackExpandedBox } from '../../lib/node-track';
import type { TrackCell, TrackDuration, TrackDurationUnit } from '../../lib/node-track';
import { runnerClipStatusFor, runnerLoopMoveFor } from '../../lib/runner-moves';
import { RunnerClip } from './RunnerClip';
import { useTrackRunner } from './useTrackRunner';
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
  /* runner 入场 / 动作调度 / 视口观察 / 时间 tick / 定位与 CSS 令牌测量统一在 useTrackRunner（全部 hook 在提前 return 之前）。 */
  const { anchor, terminalState, viewport, runnerPos, enterPhase, move, now, cellsRef, cellRefs, runnerRef, runnerInView, armed, onBandEnter, onBandLeave } = useTrackRunner(task, taskStatus, cells);
  const [hoveredId, setHoveredId] = useState<string | null>(null), [focusedId, setFocusedId] = useState<string | null>(null);
  /* 调整 26：以下 state / effect 全部放在任何提前 return 之前（hooks-order 守卫）。
     T022 M4：卡带两态节奏在 useTrackRunner（armed，令牌计时）；默认态 hover 只轻微高亮，armed 后 hover 才展开；键盘聚焦不受计时限制。 */
  const hotId = armed ? hoveredId : null;
  const activeId = hotId ?? focusedId;
  /* 调整 26 掀卡：离开动画播完之前层级保持最前，播完（定时器，与令牌同长）才回落；快速来回用「上一个激活 id」做状态机。 */
  const [leavingId, setLeavingId] = useState<string | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null), prevActiveRef = useRef<string | null>(null);
  useEffect(() => {
    if (leaveTimer.current) { clearTimeout(leaveTimer.current); leaveTimer.current = null; }
    const prev = prevActiveRef.current;
    if (activeId == null && prev) { setLeavingId(prev); leaveTimer.current = setTimeout(() => { setLeavingId(null); leaveTimer.current = null; }, viewport.flipBackMs); }
    else if (activeId != null && leavingId != null) setLeavingId(null);
    prevActiveRef.current = activeId;
  }, [activeId, viewport.flipBackMs]);
  useEffect(() => () => { if (leaveTimer.current) clearTimeout(leaveTimer.current); }, []);
  /* 调整 26：展开的任务在滚动容器末尾时，进入展示状态把这一行滚到完整可见（行上留出展开增量作为滚动边距）。 */
  useEffect(() => {
    if (activeId == null) return;
    const idx = cells.findIndex((c) => c.id === activeId);
    const el = idx >= 0 ? cellRefs.current[idx] : null;
    if (!el) return;
    const reduce = prefersReducedMotion();
    const raf = requestAnimationFrame(() => {
      /* 只在展开后的卡片会超出最近滚动容器时才滚（滚动会让内容从静止的指针下穿过，触发 mouseleave / mouseenter 抖动）。 */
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

  const onCellKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTask?.(task); }
  };

  const whoOf = (c: TrackCell) => { const found = nodeOwnerOf(agents, c.node); return { who: found, label: found ? agentName(found) : '—' }; };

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
  /* 墨笔小人：只有任务 running 且环节在进行时才播片段；离开视口的观察（useInViewport）由 useTrackRunner 承接，这里按 runnerInView 暂停动画。 */
  const clipStatus = runnerClipStatusFor(taskStatus);
  return (
    <div className="pl-track" onClick={e => e.stopPropagation()}>
      <div className="pl-track-scroll">
        <div className="pl-track-inner">
          <div className="pl-track-cells" ref={cellsRef} data-testid="node-track" onMouseEnter={onBandEnter} onMouseLeave={onBandLeave}>
            <div className="pl-track-runway" aria-hidden="true" style={runwayStyle} />
            {cells.map((c, i) => {
              const { who, label: ownerLabel } = whoOf(c);
              /* 调整 25/26：默认态 = 32px 紧凑条（序号块 + 环节名）；展示态（full）才进 DOM 的状态行 / 时间 / 耗时 / 说明。 */
              const full = activeId === c.id;
              const front = full || leavingId === c.id;
              const statusWord = nodeStatusText(c.status);
              const isHuman = String(c.node.kind || '') === 'human' || String(c.node.assigneeKind || '') === 'human';
              const sid = trackSessionIdOf(c.node as { assigneeRuntimeSessionId?: unknown; assigneeSessionId?: unknown; startedAt?: unknown; kind?: unknown; assigneeKind?: unknown }, instances) || '';
              const box = layout.boxes[i] || { width: viewport.min, left: 0, z: i + 1, tiltDeg: trackTiltDeg(viewport.min), dipDeg: trackTiltDipDeg(viewport.min) };
              const nodeAssignee = String(c.node.assigneeName || '').trim();
              const label = isHuman ? (nodeAssignee || ownerLabel) : ownerLabel;
              /* 人工节点直接消费节点行上的真人头像/名字字段。 */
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
                  onClick={e => { e.stopPropagation(); openSession(); }}>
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
                  className={'pl-track-cell ' + trackToneClass(c.status) + (full ? ' is-active' : '') + (front && !full ? ' is-leaving' : '') + (!armed && hoveredId === c.id && focusedId !== c.id ? ' is-warm' : '')}
                  data-testid="node-track-card"
                  style={{ ...(front ? trackExpandedBox(box, viewport.width, viewport.minExpanded) : { width: box.width, left: box.left }), zIndex: front ? layout.topZ : box.z, '--pl-track-tilt': `${box.tiltDeg}deg`, '--pl-track-dip': `${box.dipDeg}deg` } as React.CSSProperties}
                  role="button"
                  tabIndex={0}
                  aria-label={aria}
                  onClick={() => openTask?.(task)}
                  onKeyDown={onCellKey}
                  onMouseEnter={() => setHoveredId(c.id)}
                  onMouseLeave={() => setHoveredId(prev => (prev === c.id ? null : prev))}
                  onFocus={() => setFocusedId(c.id)}
                  onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) { setFocusedId(prev => (prev === c.id ? null : prev)); } }}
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
              <div ref={runnerRef} className={'pl-track-runner' + (enterPhase === 0 ? ' is-enter-start' : enterPhase === 1 ? (terminalState ? ' is-entering-terminal' : ' is-entering') : '')} style={{ transform: `translateX(${enterPhase === 0 && !prefersReducedMotion() ? (terminalState ? runnerPos - viewport.runnerTerminalEnterOffset : 0) : runnerPos}px)` }} role="img" aria-label={tr('tasks.track.runnerAria')}>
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
