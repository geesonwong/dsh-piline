/* v0.5 调整 7：任务展开跑道（分段亮灯进度 / 平铺叠放环节卡片 / 跑道小人）的纯逻辑。
   零依赖：状态一律由调用方传入（界面侧传 format.tsx 的 nodeDisplayStatus），这里只做分型与几何计算。 */

export type RunnerMode = 'start' | 'cell' | 'end';

/** 状态颜色档位：进度条每格与同序号环节卡片共用同一张表（trackToneOf）。 */
export type TrackToneName = 'success' | 'current' | 'warn' | 'danger' | 'off' | 'skip';
export interface TrackTone {
  tone: TrackToneName;
  /** 亮灯：实心色块 + 轻微发光；不亮为灰白底 + 对应边框。 */
  lit: boolean;
  /** 暂停中的半透明标记（进度条灯用；卡片仍高亮，按设计稿表）。 */
  dim: boolean;
}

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
  assigneeRole?: unknown;
  assigneeSessionName?: unknown;
  assigneeRuntimeName?: unknown;
  assigneeLastActiveAt?: unknown;
  [key: string]: unknown;
}

export interface TrackCell {
  id: string;
  seq: string;
  status: string;
  node: TrackNode;
}

export interface TrackCardBox {
  width: number;
  left: number;
  z: number;
}

export interface TrackCardLayout {
  boxes: TrackCardBox[];
  /** 悬停升到最高层时使用的层级。 */
  topZ: number;
  overlap: boolean;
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

export interface TrackFloraItem {
  x: number;
  kind: 'grass' | 'flower';
  height: number;
  blades: number;
}

const TRACK_TONES: Record<string, TrackTone> = {
  completed: { tone: 'success', lit: true, dim: false },
  running: { tone: 'current', lit: true, dim: false },
  paused: { tone: 'current', lit: true, dim: true },
  awaiting: { tone: 'warn', lit: true, dim: false },
  blocked: { tone: 'danger', lit: true, dim: false },
  not_started: { tone: 'off', lit: false, dim: false },
  ready: { tone: 'off', lit: false, dim: false },
  unexecuted: { tone: 'skip', lit: false, dim: false },
};

/** 显示状态 → 颜色档位（进度条一格与同序号卡片严格共用）。未知状态按未开始处理（不亮）。 */
export function trackToneOf(status: string | null | undefined): TrackTone {
  return TRACK_TONES[String(status || '')] || TRACK_TONES.not_started;
}

/** 同一张颜色表派生出的类名，确保进度条与卡片不会各写一套判断。 */
/** 卡片只在「正在进行」时高亮（进行中、暂停中、等人确认、受阻）；已完成与未开始的卡片都是半透明的浅色，悬停才高亮。 */
export const isLiveTrackStatus = (status: string | null | undefined): boolean =>
  ['running', 'paused', 'awaiting', 'blocked'].includes(String(status || ''));

export function trackToneClass(status: string | null | undefined): string {
  const t = trackToneOf(status);
  const live = isLiveTrackStatus(status);
  return `tone-${t.tone}${t.lit ? ' lit' : ''}${t.dim ? ' is-dim' : ''}${live ? ' is-live' : ''}`;
}

export const TRACK_CELL_MIN_WIDTH = 200;

/** 平铺叠放几何：够宽时均分整行；不够宽时每张 200px、按 (W-min)/(n-1) 步进叠放，末张右缘对齐行末。 */
export function trackCardLayout(containerWidth: number, count: number, minWidth: number = TRACK_CELL_MIN_WIDTH): TrackCardLayout {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  const min = Number.isFinite(minWidth) && minWidth > 0 ? minWidth : TRACK_CELL_MIN_WIDTH;
  if (!n) return { boxes: [], topZ: 1, overlap: false };
  let w = Number(containerWidth);
  if (!Number.isFinite(w) || w <= 0) w = n * min;
  if (w >= n * min) {
    const each = w / n;
    return { boxes: Array.from({ length: n }, (_, i) => ({ width: each, left: each * i, z: i + 1 })), topZ: n + 1, overlap: false };
  }
  if (n === 1) return { boxes: [{ width: min, left: 0, z: 1 }], topZ: 2, overlap: true };
  const step = (w - min) / (n - 1);
  return { boxes: Array.from({ length: n }, (_, i) => ({ width: min, left: step * i, z: i + 1 })), topZ: n + 1, overlap: true };
}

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
    return { order: i, cell: { id: String(node.id ?? node.displayId ?? seq), seq, status, node } as TrackCell };
  });
  mapped.sort((a, b) => {
    const na = Number(a.cell.seq), nb = Number(b.cell.seq);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return a.order - b.order;
  });
  return mapped.map(x => x.cell);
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

/* 跑道花草：按赛道宽度与任务种子确定性生成（同一输入同一输出，不随帧抖动）；
   只返回已过路段（x <= passedX）里的花草，奔跑前进时自然逐枝冒出。 */
const floraHash = (seed: number | string): number => {
  let h = 2166136261 >>> 0;
  for (const ch of String(seed ?? '')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

const floraRand = (hash: number, n: number): number => {
  let x = (hash ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0;
  x ^= x << 13; x >>>= 0;
  x ^= x >>> 17;
  x ^= x << 5; x >>>= 0;
  return x / 4294967296;
};

export function trackFlora(trackWidth: number, seed: number | string, passedX: number): TrackFloraItem[] {
  const w = Number(trackWidth);
  if (!Number.isFinite(w) || w <= 0) return [];
  const limit = Number.isFinite(passedX) ? passedX : 0;
  if (limit <= 0) return [];
  const hash = floraHash(seed);
  const items: TrackFloraItem[] = [];
  let x = 6 + floraRand(hash, 0) * 6;
  let i = 0;
  while (x < w && i < 400) {
    const kindRand = floraRand(hash, i * 5 + 1);
    const heightRand = floraRand(hash, i * 5 + 2);
    const bladesRand = floraRand(hash, i * 5 + 3);
    const stepRand = floraRand(hash, i * 5 + 4);
    const kind: TrackFloraItem['kind'] = kindRand < 0.34 ? 'flower' : 'grass';
    const height = Math.round(kind === 'flower' ? 11 + heightRand * 6 : 6 + heightRand * 6);
    const blades = 2 + Math.floor(bladesRand * 3);
    if (x <= limit) items.push({ x: Math.round(x * 10) / 10, kind, height, blades });
    x += (kind === 'flower' ? 17 : 13) + stepRand * 9;
    i++;
  }
  return items;
}
