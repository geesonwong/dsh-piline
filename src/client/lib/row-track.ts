/* T025 M1：任务行细跑道的姿势与几何纯逻辑（零 DOM 依赖；cells / anchor 类型来自 node-track.ts）。
   跑道按环节数等分成段，小人中心落在当前环节段的中点；起点 0%、终点 100%。 */

import { isCurrentTrackStatus } from './node-track.js';
import type { RunnerAnchor, TrackCell } from './node-track.js';

export type RowRunnerPose = 'run' | 'sit' | 'win';

/** T025 跟进 3：入场奔跑时长（ms），与 tokens.css 的 --pl-rowtrack-run-dur 成对（800ms，要求 600–1000ms）；RowTrack 到点后切回姿势稳态。 */
export const ROWTRACK_RUN_MS = 800;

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

/* ---------- T025 S4 反馈（时间写法统一，范围限节点流程卡片） ---------- */

/** 卡片专用中文时长：≥1 天「2 天 3 小时」、≥1 小时「11 小时 47 分」、<1 小时「3 分」、<1 分「不到 1 分」。
    文案经 i18n 键 tasks.flow.dur.*（zh/en 成对）；不改全局 trackDuration 的既有输出。 */
export function flowDurationZh(ms: number | null | undefined, tr: (key: string, vars?: Record<string, unknown>) => string): string {
  if (ms == null) return '';
  const v = Number(ms);
  if (!Number.isFinite(v) || v < 0) return '';
  if (v < 60_000) return tr('tasks.flow.dur.ltMin');
  const totalMin = Math.floor(v / 60_000);
  if (totalMin < 60) return tr('tasks.flow.dur.min', { n: totalMin });
  const totalH = Math.floor(totalMin / 60);
  if (totalH < 24) {
    const m = totalMin % 60;
    return m ? tr('tasks.flow.dur.hourMin', { h: totalH, m }) : tr('tasks.flow.dur.hour', { h: totalH });
  }
  const d = Math.floor(totalH / 24), h = totalH % 24;
  return h ? tr('tasks.flow.dur.dayHour', { d, h }) : tr('tasks.flow.dur.day', { d });
}
