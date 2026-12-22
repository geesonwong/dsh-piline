/* v0.5 调整 7：任务展开跑道（分段亮灯进度 / 平铺叠放环节卡片 / 跑道小人）的纯逻辑。
   零依赖：状态一律由调用方传入（界面侧传 format.tsx 的 nodeDisplayStatus），这里只做分型与几何计算。 */

export type RunnerMode = 'start' | 'cell' | 'end';

/** 状态颜色档位：进度条每格与同序号环节卡片共用同一张表（trackToneOf）。 */
export type TrackToneName = 'success' | 'current' | 'warn' | 'danger' | 'off' | 'skip';
export interface TrackTone {
  tone: TrackToneName;
  /** 亮灯：实心色块 + 轻微发光；不亮为灰白底 + 对应边框。 */
  lit: boolean;
  /** 暂停中的变暗标记（进度条灯用实色调色混合，不使用透明度；卡片仍高亮）。 */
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
  assigneeAvatarSeed?: unknown;
  assigneeAvatarColor?: unknown;
  assigneeRuntimeSessionId?: unknown;
  assigneeLastActiveAt?: unknown;
  startedAt?: unknown;
  completedAt?: unknown;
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
  /** 展示状态倾斜角（度）：固定左右高低差 5px，按卡片宽度换算。 */
  tiltDeg: number;  /** 展示状态动效的峰值角（右侧下沉），由 TRACK_TILT_DIP_RISE 派生。 */
  dipDeg: number;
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
/** 卡片只在「活跃」时高亮（进行中、暂停中、等人确认、受阻）；非活跃卡片颜色变浅，悬停恢复正常样式。 */
export const isLiveTrackStatus = (status: string | null | undefined): boolean =>
  ['running', 'paused', 'awaiting', 'blocked'].includes(String(status || ''));

export function trackToneClass(status: string | null | undefined): string {
  const t = trackToneOf(status);
  const live = isLiveTrackStatus(status);
  /* 调整 19：进行中（running）另外带 is-running——底色用更亮的橙色，其余运行状态（paused/awaiting/blocked）用自己的状态色。 */
  const running = String(status || '') === 'running';
  return `tone-${t.tone}${t.lit ? ' lit' : ''}${t.dim ? ' is-dim' : ''}${live ? ' is-live' : ''}${running ? ' is-running' : ''}`;
}

/** 运行时 CSS 令牌是唯一真相；以下 7 个常量只是首帧 / 令牌缺失时的 fallback（也供旧调用与单测使用），
 *  必须与 src/client/styles/tokens.css 同名令牌一致（tests/client/task-page-adjust37-ui.test.mjs 守卫）。 */
export const TRACK_CELL_MIN_WIDTH = 170;
/** 调整 29：展示状态卡片最小宽度（fallback 对应 --pl-track-cell-min-expanded）。 */
export const TRACK_CELL_MIN_EXPANDED = 250;
/** 每张卡片在基础宽度上额外加宽的重叠量（fallback 对应 --pl-track-cell-overlap）。 */
export const TRACK_CELL_OVERLAP = 20;
/** 展示状态倾斜时左右两端固定高低差（px），角度随宽度变化（纯几何，无 CSS 令牌）。 */
export const TRACK_TILT_RISE = 5;

/** 展示状态动效里「右侧先下沉」的峰值高低差（px，调整 22）：峰值角 > 目标倾斜角，再回落到目标角。 */
export const TRACK_TILT_DIP_RISE = 12;
/** 调整 26：掀卡「盖回去」动画时长（毫秒，fallback 对应 --pl-track-flip-back-dur）；层级在这段时间内保持最前。 */
export const TRACK_FLIP_BACK_MS = 300;
/* T022 M4（需求 2.7）：卡带进入/退出「一碰就展开」的节奏，令牌缺失时兜底。 */
export const TRACK_ARM_MS = 1000;
export const TRACK_DISARM_MS = 1000;
/** 调整 37/38：出场时长与终态起点偏移（fallback 对应同名 CSS 令牌）；transitionend 的兜底定时候选。 */
export const RUNNER_ENTER_MS = 1000;
export const RUNNER_TERMINAL_ENTER_MS = 200;
export const RUNNER_TERMINAL_ENTER_OFFSET = 200;

/** 解析 computed style 里的 CSS 长度令牌（px）；缺失或非法时回退到 fallback。 */
export function parseTrackPx(raw: string | null | undefined, fallback: number): number {
  const m = /^\s*(-?(?:\d+\.?\d*|\.\d+))px\s*$/.exec(String(raw ?? ''));
  if (!m) return fallback;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : fallback;
}

/** 解析 computed style 里的 CSS 时长令牌（ms / s → 毫秒）；缺失或非法时回退到 fallback。 */
export function parseTrackMs(raw: string | null | undefined, fallback: number): number {
  const m = /^\s*(-?(?:\d+\.?\d*|\.\d+))(ms|s)\s*$/.exec(String(raw ?? ''));
  if (!m) return fallback;
  const n = Number(m[1]) * (m[2] === 's' ? 1000 : 1);
  return Number.isFinite(n) ? n : fallback;
}

/** 峰值角：atan(12 / 卡片宽度)，单位度；非法宽度返回 0。 */
export function trackTiltDipDeg(width: number): number {
  const w = Number(width);
  if (!Number.isFinite(w) || w <= 0) return 0;
  return (Math.atan(TRACK_TILT_DIP_RISE / w) * 180) / Math.PI;
}

/** 固定高低差 5px 的倾斜角：atan(5 / 卡片宽度)，单位度；非法宽度返回 0。 */
export function trackTiltDeg(width: number): number {
  const w = Number(width);
  if (!Number.isFinite(w) || w <= 0) return 0;
  return Math.atan2(TRACK_TILT_RISE, w) * 180 / Math.PI;
}

/** 叠放几何：左边缘按原规则（够宽均分 / 不够宽按 min 与步进），除末张外每张在基础宽度上再加 overlap，保证相邻卡片至少叠压 overlap；
 *  末张不再加 overlap，右缘恰好等于容器宽（调整 20：此前末张也加 overlap，整排固定超出容器 20px）。 */
/** 调整 29：展示状态卡片的盒子——宽度不足最小宽度时撑到最小宽度；left + 宽度超出容器右缘时左移贴边，不得溢出容器。 */
export function trackExpandedBox(box: { width: number; left: number }, containerWidth: number, minWidth: number = TRACK_CELL_MIN_EXPANDED): { width: number; left: number } {
  const cw = Math.max(0, Number(containerWidth) || 0);
  const width = Math.max(box.width, Math.min(minWidth, cw));
  return { width, left: Math.max(0, Math.min(box.left, cw - width)) };
}

export function trackCardLayout(containerWidth: number, count: number, minWidth: number = TRACK_CELL_MIN_WIDTH, overlap: number = TRACK_CELL_OVERLAP): TrackCardLayout {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  const min = Number.isFinite(minWidth) && minWidth > 0 ? minWidth : TRACK_CELL_MIN_WIDTH;
  const extra = Number.isFinite(overlap) && overlap >= 0 ? overlap : TRACK_CELL_OVERLAP;
  if (!n) return { boxes: [], topZ: 1, overlap: false };
  const box = (width: number, left: number, z: number): TrackCardBox => ({ width, left, z, tiltDeg: trackTiltDeg(width), dipDeg: trackTiltDipDeg(width) });
  let w = Number(containerWidth);
  if (!Number.isFinite(w) || w <= 0) w = n * min;
  if (w >= n * min) {
    const each = w / n;
    return { boxes: Array.from({ length: n }, (_, i) => box(i === n - 1 ? each : each + extra, each * i, i + 1)), topZ: n + 1, overlap: n > 1 };
  }
  if (n === 1) return { boxes: [box(min, 0, 1)], topZ: 2, overlap: false };
  const step = (w - min) / (n - 1);
  return { boxes: Array.from({ length: n }, (_, i) => box(i === n - 1 ? min : min + extra, step * i, i + 1)), topZ: n + 1, overlap: true };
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

/** 小人锚点：未开始起点线原地跑；已结束终点线站立；进行中/待确认/受阻/就绪对准首个当前格子；暂停停当前格子不跑。
 *  调整 41：当前状态缺失（如返工等待领取、结束节点收尾中）时，按“就绪格 → 首个未完成格 → 最后环节”向前落位，绝不无条件回退到第一卡。 */
export function runnerAnchor(taskStatus: string | null | undefined, cells: readonly TrackCell[]): RunnerAnchor | null {
  if (!cells.length) return null;
  const st = String(taskStatus || '');
  if (st === 'not_started') return { mode: 'start', cellIndex: -1, cellId: null, running: true };
  /* 调整 31：completed stays at end line and plants the flag; terminated returns to the first card and meditates. */
  if (st === 'completed') return { mode: 'end', cellIndex: cells.length, cellId: null, running: false };
  if (st === 'terminated') return { mode: 'start', cellIndex: -1, cellId: null, running: false };
  const current = cells.findIndex(c => isCurrentTrackStatus(c.status));
  if (current >= 0) {
    return { mode: 'cell', cellIndex: current, cellId: cells[current].id, running: st !== 'paused' };
  }
  if (st === 'paused') {
    const paused = cells.findIndex(c => c.status === 'paused');
    if (paused >= 0) return { mode: 'cell', cellIndex: paused, cellId: cells[paused].id, running: false };
  }
  const ready = cells.findIndex(c => c.status === 'ready');
  if (ready >= 0) return { mode: 'cell', cellIndex: ready, cellId: cells[ready].id, running: st !== 'paused' };
  const next = cells.findIndex(c => c.status !== 'completed' && c.status !== 'terminated' && c.status !== 'unexecuted');
  const idx = next >= 0 ? next : cells.length - 1;
  return { mode: 'cell', cellIndex: idx, cellId: cells[idx].id, running: st !== 'paused' };
}

/** 把锚点换算成跑道内横坐标（格子的 offsetLeft/offsetWidth 由组件用 ref 读取）。调整 19：起点线 = 第一张卡片的水平中心，终点线 = 最后一张卡片的水平中心。 */
export function runnerX(anchor: RunnerAnchor | null, boxes: readonly CellBox[]): number | null {
  if (!anchor || !boxes.length) return null;
  if (anchor.mode === 'start') return boxes[0].left + boxes[0].width / 2;
  if (anchor.mode === 'end') { const last = boxes[boxes.length - 1]; return last.left + last.width / 2; }
  const box = boxes[anchor.cellIndex];
  return box ? box.left + box.width / 2 : null;
}

export type TrackDurationUnit = 'sec' | 'min' | 'hour' | 'day';

/** 耗时的复合单位（调整 20）：主量 + 可选次量——≥1 天「2d 5h」、≥1 小时「3h 21m」、≥1 分钟「48m」、<1 分钟「37s」。 */
export interface TrackDuration { major: { unit: TrackDurationUnit; n: number }; minor: { unit: TrackDurationUnit; n: number } | null }

/** 环节卡片的时间量（调整 22）：是否已完成只看**显示状态**（displayStatus，回退 status）——
 *  Host 给节点的 status 是旧 UI 名（完成 = 'done'），直接比 'completed' 永远不成立，已完成的环节会一直按「现在 − 开工」在涨。 */
export function trackNodeTiming(node: { status?: unknown; displayStatus?: unknown; startedAt?: unknown; completedAt?: unknown }, now = Date.now()): { startedAt: number | null; completedAt: number | null; isCompleted: boolean; durationMs: number | null } {
  const pos = (v: unknown): number | null => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };
  const startedAt = pos(node.startedAt), completedAt = pos(node.completedAt);
  const isCompleted = String(node.displayStatus || node.status || '') === 'completed';
  const durationMs = startedAt == null ? null : isCompleted ? (completedAt == null ? null : Math.max(0, completedAt - startedAt)) : Math.max(0, now - startedAt);
  return { startedAt, completedAt, isCompleted, durationMs };
}

export function trackDuration(ms: number): TrackDuration | null {
  const v = Number(ms);
  if (!Number.isFinite(v) || v < 0) return null;
  const u = (unit: TrackDurationUnit, n: number) => ({ unit, n });
  if (v < 60_000) return { major: u('sec', Math.floor(v / 1000)), minor: null };
  if (v < 3_600_000) return { major: u('min', Math.floor(v / 60_000)), minor: null };
  if (v < 86_400_000) return { major: u('hour', Math.floor(v / 3_600_000)), minor: u('min', Math.floor((v % 3_600_000) / 60_000)) };
  return { major: u('day', Math.floor(v / 86_400_000)), minor: u('hour', Math.floor((v % 86_400_000) / 3_600_000)) };
}

/** 跑道草地/沙土分界百分比：完成或终止整条草地；未开工小人站在起点前为 0；其余按小人位置夹在 0..100。 */
export function trackGrassPercent(trackWidth: number, runnerPos: number | null, fullGrass: boolean): number {
  if (fullGrass) return 100;
  const w = Number(trackWidth);
  if (!Number.isFinite(w) || w <= 0) return 0;
  const x = Number(runnerPos);
  if (!Number.isFinite(x)) return 0;
  return Math.max(0, Math.min(100, (x / w) * 100));
}

/** 调整 24（缺陷）：环节卡片点头像/名字要打开的会话 id。
 *  Host 只在环节「正在执行或受阻」时给 assigneeRuntimeSessionId（已完成的环节一律置空，见 execution-repo.ts hydrateNode），
 *  但已完成的环节确实有过会话——它的实例行（state.instances，id = assigneeSessionId）上带着 DSH 会话 id。
 *  规则：正在执行的环节用 Host 给的 id；已经开过工的环节退回它实例上的会话 id；没开工的环节没有会话（保持 Host 的口径，不猜）。 */
export function trackSessionIdOf(node: { assigneeRuntimeSessionId?: unknown; assigneeSessionId?: unknown; startedAt?: unknown; kind?: unknown; assigneeKind?: unknown } | null | undefined, instances?: unknown): string | null {
  const n = node; if (!n) return null;
  if (String(n.kind ?? '') === 'human' || String(n.assigneeKind ?? '') === 'human') return null;
  const direct = String(n.assigneeRuntimeSessionId ?? '').trim();
  if (direct) return direct;
  const instId = String(n.assigneeSessionId ?? '').trim();
  if (!instId || n.startedAt == null || !Array.isArray(instances)) return null;
  for (const raw of instances) {
    const inst = raw as { id?: unknown; sessionId?: unknown } | null | undefined;
    if (!inst || String(inst.id ?? '') !== instId) continue;
    const sid = String(inst.sessionId ?? '').trim();
    return sid || null;
  }
  return null;
}
