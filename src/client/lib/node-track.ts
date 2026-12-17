/* v0.5 里程碑 3：任务展开跑道（三色格子 / 分格进度 / 跑道小人）的纯逻辑。
   零依赖：状态一律由调用方传入（界面侧传 format.tsx 的 nodeDisplayStatus），这里只做分型与几何计算。 */

export type TrackPhase = 'before' | 'current' | 'after';
export type RunnerMode = 'start' | 'cell' | 'end';

export interface TrackNode {
  id?: unknown;
  displayId?: unknown;
  name?: unknown;
  kind?: unknown;
  nodeRole?: unknown;
  status?: string;
  displayStatus?: string;
  updatedAt?: unknown;
  assigneeAgentId?: unknown;
  assigneeName?: unknown;
  assigneeRuntimeSessionId?: unknown;
  [key: string]: unknown;
}

export interface TrackCell {
  id: string;
  seq: string;
  status: string;
  phase: TrackPhase;
  node: TrackNode;
}

export interface RunnerAnchor {
  mode: RunnerMode;
  /** 环节格子在 cells 里的下标；起点为 -1，终点为 cells.length。 */
  cellIndex: number;
  cellId: string | null;
  /** 是否保持奔跑动画；起终点线/暂停时按规则处理。 */
  running: boolean;
}

export interface CellBox {
  left: number;
  width: number;
}

export const trackPhaseOf = (status: string | null | undefined): TrackPhase => {
  const s = String(status || '');
  if (s === 'completed' || s === 'unexecuted') return 'before';
  if (s === 'running' || s === 'awaiting' || s === 'blocked') return 'current';
  return 'after';
};

export const isCurrentTrackStatus = (status: string | null | undefined): boolean => {
  const s = String(status || '');
  return s === 'running' || s === 'awaiting' || s === 'blocked';
};

/** 只取 nodeRole=normal 的环节，按环节序号排列。 */
export function trackCells(task: { nodes?: readonly TrackNode[] } | null | undefined, statusOf: (node: TrackNode) => string): TrackCell[] {
  const raw = Array.isArray(task?.nodes) ? task!.nodes : [];
  const normal = raw.filter((n): n is TrackNode => !!n && n.nodeRole === 'normal');
  const mapped = normal.map((node, i) => {
    const rawSeq = node.displayId == null ? '' : String(node.displayId).trim();
    const seq = rawSeq || String(i + 1);
    const status = String(statusOf(node) || '');
    return { order: i, cell: { id: String(node.id ?? node.displayId ?? seq), seq, status, phase: trackPhaseOf(status), node } as TrackCell };
  });
  mapped.sort((a, b) => {
    const na = Number(a.cell.seq), nb = Number(b.cell.seq);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return a.order - b.order;
  });
  return mapped.map(x => x.cell);
}

/** 默认展开规则：未开始第一个；已完成/已终止最后一个；进行中全部；否则第一个待确认或受阻；仍无则第一个（保证始终有一个展开格）。 */
export function defaultExpandedCellIds(taskStatus: string | null | undefined, cells: readonly TrackCell[]): string[] {
  if (!cells.length) return [];
  const st = String(taskStatus || '');
  if (st === 'not_started') return [cells[0].id];
  if (st === 'completed' || st === 'terminated') return [cells[cells.length - 1].id];
  const running = cells.filter(c => c.status === 'running');
  if (running.length) return running.map(c => c.id);
  const stuck = cells.find(c => c.status === 'awaiting' || c.status === 'blocked');
  if (stuck) return [stuck.id];
  if (st === 'paused') {
    const paused = cells.find(c => c.status === 'paused');
    return [paused ? paused.id : cells[0].id];
  }
  return [cells[0].id];
}

/** 小人锚点：未开始起点线原地跑；已结束终点线站立；进行中/待确认/受阻对准首个当前格子；暂停停当前格子不跑。 */
export function runnerAnchor(taskStatus: string | null | undefined, cells: readonly TrackCell[]): RunnerAnchor | null {
  if (!cells.length) return null;
  const st = String(taskStatus || '');
  if (st === 'not_started') return { mode: 'start', cellIndex: -1, cellId: null, running: true };
  if (st === 'completed' || st === 'terminated') return { mode: 'end', cellIndex: cells.length, cellId: null, running: false };
  const current = cells.findIndex(c => isCurrentTrackStatus(c.status));
  if (current >= 0) {
    return { mode: 'cell', cellIndex: current, cellId: cells[current].id, running: st !== 'paused' };
  }
  if (st === 'paused') {
    const paused = cells.findIndex(c => c.status === 'paused');
    const idx = paused >= 0 ? paused : 0;
    return { mode: 'cell', cellIndex: idx, cellId: cells[idx].id, running: false };
  }
  return { mode: 'cell', cellIndex: 0, cellId: cells[0].id, running: st !== 'paused' };
}

/** 把锚点换算成跑道内横坐标（格子的 offsetLeft/offsetWidth 由组件用 ref 读取）。edgeGap 是起点线/终点线距首尾格子边缘的间距。 */
export function runnerX(anchor: RunnerAnchor | null, boxes: readonly CellBox[], edgeGap = 10): number | null {
  if (!anchor || !boxes.length) return null;
  if (anchor.mode === 'start') return boxes[0].left - edgeGap;
  if (anchor.mode === 'end') { const last = boxes[boxes.length - 1]; return last.left + last.width + edgeGap; }
  const box = boxes[anchor.cellIndex];
  return box ? box.left + box.width / 2 : null;
}
