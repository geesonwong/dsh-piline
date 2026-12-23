/* T025 M1：任务行细跑道的姿势与几何纯逻辑（零 DOM 依赖；cells / anchor 类型来自 node-track.ts）。
   跑道按环节数等分成段，小人中心落在当前环节段的中点；起点 0%、终点 100%。 */

import { isCurrentTrackStatus } from './node-track.js';
import type { RunnerAnchor, TrackCell } from './node-track.js';

export type RowRunnerPose = 'run' | 'sit' | 'win';

/** 姿势（AC-4）：完成插旗（win）；停在等人（awaiting）/ 受阻（blocked）环节打坐（sit）；其余奔跑（run）。终止沿用打坐稳态。 */
export function rowRunnerPose(taskStatus: string | null | undefined, cells: readonly TrackCell[]): RowRunnerPose {
  const st = String(taskStatus || '');
  if (st === 'completed') return 'win';
  if (st === 'terminated') return 'sit';
  const cur = cells.find(c => isCurrentTrackStatus(c.status));
  return cur && (cur.status === 'awaiting' || cur.status === 'blocked') ? 'sit' : 'run';
}

/** 小人中心的水平占比（%）：((段序 + 0.5) / 环节数) × 100；起点线 0、终点线 100、无锚点 0。 */
export function rowRunnerLeftPct(anchor: RunnerAnchor | null, count: number): number {
  const n = Math.max(1, Math.floor(Number(count) || 0));
  if (!anchor || anchor.mode === 'start') return 0;
  if (anchor.mode === 'end') return 100;
  return ((anchor.cellIndex + 0.5) / n) * 100;
}

/** RunnerClip 的稳态循环：win → summit（插旗）、sit → meditate（打坐）、run → null（按调度奔跑）。 */
export function rowTrackLoop(pose: RowRunnerPose): 'summit' | 'meditate' | null {
  if (pose === 'win') return 'summit';
  if (pose === 'sit') return 'meditate';
  return null;
}
