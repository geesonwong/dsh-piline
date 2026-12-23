/* T025 M1：选中任务行底边的细跑道与叠加小人（不展开、不占行高）＋ 任务行进度格（原 NodeTrack 的 TrackProgress 迁入）。
   姿势与几何的纯逻辑在 lib/row-track.ts；环节卡带的展示组件已随任务取消展开一并退役。 */
import React from 'react';
import { tr } from '../../i18n';
import { nodeDisplayStatus, taskSegments } from '../../lib/format';
import { runnerAnchor, trackCells, trackToneClass } from '../../lib/node-track';
import type { TrackCell } from '../../lib/node-track';
import { rowRunnerLeftPct, rowRunnerPose, rowTrackLoop } from '../../lib/row-track';
import { runnerClipStatusFor } from '../../lib/runner-moves';
import { RunnerClip } from './RunnerClip';
import type { UiRow } from '../../lib/types';

export function RowTrack({ taskStatus, cells }: {
  taskStatus: string;
  cells: readonly TrackCell[];
}) {
  if (!cells.length) return null;
  const anchor = runnerAnchor(taskStatus, cells);
  if (!anchor) return null;
  const pose = rowRunnerPose(taskStatus, cells);
  const left = rowRunnerLeftPct(anchor, cells.length);
  const fullGrass = taskStatus === 'completed' || taskStatus === 'terminated' || anchor.mode === 'end';
  const grassPct = fullGrass ? 100 : left;
  const soft = grassPct > 0 && grassPct < 100 ? 2 : 0;
  const grassEnd = Math.max(0, grassPct - soft), sandStart = Math.min(100, grassPct + soft);
  return (
    <span className="pl-rowtrack" data-testid="tasks-row-track" style={{ '--pl-rowtrack-grass-end': `${grassEnd}%`, '--pl-rowtrack-sand-start': `${sandStart}%` } as React.CSSProperties}>
      <i className="pl-rowtrack-band" aria-hidden="true" />
      <span
        className="pl-rowtrack-runner"
        data-testid="tasks-row-runner"
        data-node-index={anchor.mode === 'cell' ? String(anchor.cellIndex + 1) : anchor.mode === 'end' ? String(cells.length) : ''}
        data-pose={pose}
        style={{ left: `${left}%` }}
        role="img"
        aria-label={tr('tasks.track.runnerAria')}
      >
        <RunnerClip move="run" status={runnerClipStatusFor(taskStatus)} loop={rowTrackLoop(pose)} />
      </span>
    </span>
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
