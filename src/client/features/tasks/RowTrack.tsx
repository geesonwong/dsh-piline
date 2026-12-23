/* T025 M1：选中任务行底边的细跑道与叠加小人（不展开、不占行高）＋ 任务行进度格（原 NodeTrack 的 TrackProgress 迁入）。
   姿势与几何的纯逻辑在 lib/row-track.ts；环节卡带的展示组件已随任务取消展开一并退役。 */
import React, { useEffect, useState } from 'react';
import { tr } from '../../i18n';
import { nodeDisplayStatus, taskSegments } from '../../lib/format';
import { runnerAnchor, trackCells, trackToneClass } from '../../lib/node-track';
import type { TrackCell } from '../../lib/node-track';
import { ROWTRACK_RUN_MS, rowRunnerLeftPct, rowRunnerPose, rowTrackLoop } from '../../lib/row-track';
import { runnerClipStatusFor } from '../../lib/runner-moves';
import { useReducedMotion } from '../../store/piline-store';
import { RunnerClip } from './RunnerClip';
import type { UiRow } from '../../lib/types';

export function RowTrack({ taskStatus, cells }: {
  taskStatus: string;
  cells: readonly TrackCell[];
}) {
  /* T025 跟进 3：入场奔跑——选中行时小人从跑道左端跑到目标位置（位移由 CSS 动画 pl-rowtrack-run-in 改 left，时长走令牌）；
     这段时间显示奔跑片段，到位（ROWTRACK_RUN_MS）后切回姿势稳态：运行中继续奔跑、等人打坐、完成插旗。
     减少动态效果下不入场（CSS 动画归 none，直接到位），这里也不再走奔跑片段。hooks 放在提前 return 之前。 */
  const reduceMotion = useReducedMotion();
  const [entering, setEntering] = useState(() => !reduceMotion);
  useEffect(() => {
    if (!entering) return;
    const timer = setTimeout(() => setEntering(false), ROWTRACK_RUN_MS);
    return () => clearTimeout(timer);
  }, [entering]);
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
        {entering ? <RunnerClip move="run" status="running" loop={null} /> : <RunnerClip move="run" status={runnerClipStatusFor(taskStatus)} loop={rowTrackLoop(pose)} />}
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
