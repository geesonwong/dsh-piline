/* v0.5 调整 11：跑道小人的关节姿势数据（零依赖纯数据/纯函数）。
   画布 36×34，x 向右为前进方向，地面线 y=31；近侧（near）是靠近观众的一侧，远侧（far）用更暗描边。
   每个动作的每一帧都包含同一组 15 个关节坐标，SVG 只负责按关节顺序连成线段。 */

export interface RunnerPoint {
  x: number;
  y: number;
}

export interface RunnerPose {
  head: RunnerPoint;
  neck: RunnerPoint;
  hip: RunnerPoint;
  nearShoulder: RunnerPoint;
  nearElbow: RunnerPoint;
  nearWrist: RunnerPoint;
  farShoulder: RunnerPoint;
  farElbow: RunnerPoint;
  farWrist: RunnerPoint;
  nearHip: RunnerPoint;
  nearKnee: RunnerPoint;
  nearAnkle: RunnerPoint;
  farHip: RunnerPoint;
  farKnee: RunnerPoint;
  farAnkle: RunnerPoint;
}

export const RUNNER_JOINT_KEYS = [
  'head', 'neck', 'hip',
  'nearShoulder', 'nearElbow', 'nearWrist',
  'farShoulder', 'farElbow', 'farWrist',
  'nearHip', 'nearKnee', 'nearAnkle',
  'farHip', 'farKnee', 'farAnkle',
] as const satisfies readonly (keyof RunnerPose)[];

export type RunnerJointKey = (typeof RUNNER_JOINT_KEYS)[number];
export type RunnerSide = 'near' | 'far';
export type RunnerActionName = 'run' | 'doubleJump' | 'drink' | 'wipe' | 'rest' | 'squat';

export interface RunnerPoseFrame {
  id: string;
  durationMs: number;
  pose: RunnerPose;
  /** 喝水动作里瓶口到嘴的帧（测试用：持瓶手腕须高于肩部）。 */
  atMouth?: boolean;
  /** 持瓶侧；只有喝水动作有值。 */
  holding?: RunnerSide;
}

export interface RunnerActionPoses {
  action: RunnerActionName;
  loop: boolean;
  frames: readonly RunnerPoseFrame[];
}

export const RUNNER_CANVAS = { width: 36, height: 34 } as const;
export const RUNNER_GROUND_Y = 31;
export const RUNNER_HEAD_RADIUS = 3.4;

const pt = (x: number, y: number): RunnerPoint => ({ x, y });

/* 站立：不前倾，双臂自然下垂；非奔跑/减少动态效果时的静态姿势。 */
export const RUNNER_STAND_POSE: RunnerPose = {
  head: pt(18.7, 6.8), neck: pt(15.9, 10.2), hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12.0), nearElbow: pt(17.8, 17.0), nearWrist: pt(17.0, 21.8),
  farShoulder: pt(15.2, 12.4), farElbow: pt(14.4, 17.0), farWrist: pt(14.0, 21.6),
  nearHip: pt(16.3, 20.3), nearKnee: pt(17.2, 25.7), nearAnkle: pt(16.3, 31.0),
  farHip: pt(14.7, 20.3), farKnee: pt(15.2, 25.7), farAnkle: pt(14.3, 31.0),
};

/* 奔跑四关键帧：触地 → 下沉 → 蹬地 → 腾空；身体前倾 17/18/20/16 度。
   对侧协调：触地/下沉/腾空是近侧腿在前、远侧手在前；蹬地是远侧腿在前、近侧手在前。 */
const RUN_CONTACT: RunnerPose = {
  head: pt(21.8, 6.75), neck: pt(18.5, 10.25), hip: pt(15.5, 20.0),
  nearShoulder: pt(19.1, 12.1), nearElbow: pt(14.8, 14.2), nearWrist: pt(10.5, 16.5),
  farShoulder: pt(17.7, 12.5), farElbow: pt(22.0, 14.0), farWrist: pt(26.8, 11.5),
  nearHip: pt(16.3, 20.5), nearKnee: pt(20.2, 25.5), nearAnkle: pt(23.5, 31.0),
  farHip: pt(14.7, 20.5), farKnee: pt(11.5, 25.3), farAnkle: pt(8.2, 30.8),
};

const RUN_DOWN: RunnerPose = {
  head: pt(21.65, 7.8), neck: pt(18.35, 11.3), hip: pt(15.2, 21.0),
  nearShoulder: pt(19.1, 13.2), nearElbow: pt(14.4, 14.8), nearWrist: pt(10.2, 18.0),
  farShoulder: pt(17.7, 13.6), farElbow: pt(21.4, 15.2), farWrist: pt(20.4, 19.6),
  nearHip: pt(16.0, 21.5), nearKnee: pt(20.5, 25.8), nearAnkle: pt(19.5, 31.0),
  farHip: pt(14.4, 21.5), farKnee: pt(10.5, 25.3), farAnkle: pt(6.8, 29.2),
};

const RUN_PUSH_OFF: RunnerPose = {
  head: pt(22.8, 6.7), neck: pt(19.5, 10.2), hip: pt(16.0, 19.8),
  nearShoulder: pt(20.1, 12.1), nearElbow: pt(25.2, 14.0), nearWrist: pt(28.6, 11.4),
  farShoulder: pt(18.7, 12.5), farElbow: pt(14.2, 13.2), farWrist: pt(10.0, 15.0),
  nearHip: pt(16.8, 20.3), nearKnee: pt(12.2, 24.5), nearAnkle: pt(8.0, 29.8),
  farHip: pt(15.2, 20.3), farKnee: pt(21.0, 22.8), farAnkle: pt(20.0, 28.8),
};

const RUN_FLIGHT: RunnerPose = {
  head: pt(21.9, 5.9), neck: pt(18.6, 9.4), hip: pt(15.8, 19.2),
  nearShoulder: pt(19.2, 11.3), nearElbow: pt(14.6, 12.6), nearWrist: pt(10.5, 14.5),
  farShoulder: pt(17.8, 11.7), farElbow: pt(22.6, 13.8), farWrist: pt(26.4, 11.2),
  nearHip: pt(16.6, 19.7), nearKnee: pt(22.0, 22.8), nearAnkle: pt(21.0, 29.0),
  farHip: pt(15.0, 19.7), farKnee: pt(10.0, 23.8), farAnkle: pt(5.0, 27.8),
};

/* 跳跃：下蹲蓄力（双脚在地）→ 腾空（双脚离地、手臂上摆）→ 落地缓冲（双脚在地）。 */
const JUMP_LOAD: RunnerPose = {
  head: pt(22.2, 8.7), neck: pt(18.9, 12.1), hip: pt(15.5, 21.5),
  nearShoulder: pt(19.6, 13.9), nearElbow: pt(16.2, 17.2), nearWrist: pt(12.8, 20.6),
  farShoulder: pt(18.0, 14.3), farElbow: pt(14.6, 17.6), farWrist: pt(11.2, 21.0),
  nearHip: pt(16.3, 22.0), nearKnee: pt(21.5, 25.8), nearAnkle: pt(17.6, 31.0),
  farHip: pt(14.7, 22.0), farKnee: pt(20.4, 26.0), farAnkle: pt(16.2, 31.0),
};

const JUMP_AIR: RunnerPose = {
  head: pt(22.2, 5.6), neck: pt(18.9, 8.94), hip: pt(16.0, 18.5),
  nearShoulder: pt(19.6, 10.7), nearElbow: pt(22.6, 7.8), nearWrist: pt(25.2, 4.6),
  farShoulder: pt(18.0, 11.1), farElbow: pt(20.6, 8.2), farWrist: pt(22.8, 4.8),
  nearHip: pt(16.8, 19.0), nearKnee: pt(22.6, 21.2), nearAnkle: pt(20.6, 26.4),
  farHip: pt(15.2, 19.0), farKnee: pt(10.8, 22.2), farAnkle: pt(13.4, 27.0),
};

const JUMP_LAND: RunnerPose = {
  head: pt(22.2, 8.7), neck: pt(18.9, 12.1), hip: pt(15.5, 21.5),
  nearShoulder: pt(19.6, 13.9), nearElbow: pt(24.0, 15.6), nearWrist: pt(27.4, 18.0),
  farShoulder: pt(18.0, 14.3), farElbow: pt(22.4, 16.0), farWrist: pt(25.6, 18.2),
  nearHip: pt(16.3, 22.0), nearKnee: pt(21.2, 25.6), nearAnkle: pt(17.4, 31.0),
  farHip: pt(14.7, 22.0), farKnee: pt(20.0, 25.8), farAnkle: pt(16.0, 31.0),
};

/* 喝水：站立不前倾，近侧手举瓶；举起 → 喝（头微仰）→ 放下 → 静立。 */
const DRINK_RAISE: RunnerPose = {
  head: pt(18.7, 6.8), neck: pt(15.9, 10.2), hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12.0), nearElbow: pt(20.8, 14.6), nearWrist: pt(20.8, 10.2),
  farShoulder: pt(15.2, 12.4), farElbow: pt(14.4, 17.0), farWrist: pt(14.0, 21.6),
  nearHip: pt(16.3, 20.3), nearKnee: pt(17.2, 25.7), nearAnkle: pt(16.3, 31.0),
  farHip: pt(14.7, 20.3), farKnee: pt(15.2, 25.7), farAnkle: pt(14.3, 31.0),
};

const DRINK_SIP: RunnerPose = {
  head: pt(17.8, 6.4), neck: pt(15.9, 10.2), hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12.0), nearElbow: pt(21.8, 13.8), nearWrist: pt(21.0, 8.8),
  farShoulder: pt(15.2, 12.4), farElbow: pt(14.4, 17.0), farWrist: pt(14.0, 21.6),
  nearHip: pt(16.3, 20.3), nearKnee: pt(17.2, 25.7), nearAnkle: pt(16.3, 31.0),
  farHip: pt(14.7, 20.3), farKnee: pt(15.2, 25.7), farAnkle: pt(14.3, 31.0),
};

const DRINK_LOWER: RunnerPose = {
  head: pt(18.7, 6.8), neck: pt(15.9, 10.2), hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12.0), nearElbow: pt(17.8, 16.2), nearWrist: pt(21.0, 13.0),
  farShoulder: pt(15.2, 12.4), farElbow: pt(14.4, 17.0), farWrist: pt(14.0, 21.6),
  nearHip: pt(16.3, 20.3), nearKnee: pt(17.2, 25.7), nearAnkle: pt(16.3, 31.0),
  farHip: pt(14.7, 20.3), farKnee: pt(15.2, 25.7), farAnkle: pt(14.3, 31.0),
};

const DRINK_REST: RunnerPose = {
  head: pt(18.7, 6.8), neck: pt(15.9, 10.2), hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12.0), nearElbow: pt(17.8, 17.0), nearWrist: pt(17.0, 21.8),
  farShoulder: pt(15.2, 12.4), farElbow: pt(14.4, 17.0), farWrist: pt(14.0, 21.6),
  nearHip: pt(16.3, 20.3), nearKnee: pt(17.2, 25.7), nearAnkle: pt(16.3, 31.0),
  farHip: pt(14.7, 20.3), farKnee: pt(15.2, 25.7), farAnkle: pt(14.3, 31.0),
};

/* 擦汗：站立，近侧手抬到额头，再放下。 */
const WIPE_RAISE: RunnerPose = {
  head: pt(18.7, 6.8), neck: pt(15.9, 10.2), hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12.0), nearElbow: pt(20.4, 15.0), nearWrist: pt(20.6, 10.6),
  farShoulder: pt(15.2, 12.4), farElbow: pt(14.4, 17.0), farWrist: pt(14.0, 21.6),
  nearHip: pt(16.3, 20.3), nearKnee: pt(17.2, 25.7), nearAnkle: pt(16.3, 31.0),
  farHip: pt(14.7, 20.3), farKnee: pt(15.2, 25.7), farAnkle: pt(14.3, 31.0),
};

const WIPE_FOREHEAD: RunnerPose = {
  head: pt(18.7, 6.8), neck: pt(15.9, 10.2), hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12.0), nearElbow: pt(21.8, 10.6), nearWrist: pt(21.6, 5.4),
  farShoulder: pt(15.2, 12.4), farElbow: pt(14.4, 17.0), farWrist: pt(14.0, 21.6),
  nearHip: pt(16.3, 20.3), nearKnee: pt(17.2, 25.7), nearAnkle: pt(16.3, 31.0),
  farHip: pt(14.7, 20.3), farKnee: pt(15.2, 25.7), farAnkle: pt(14.3, 31.0),
};

const WIPE_LOWER: RunnerPose = {
  head: pt(18.7, 6.8), neck: pt(15.9, 10.2), hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12.0), nearElbow: pt(18.0, 16.2), nearWrist: pt(20.6, 13.0),
  farShoulder: pt(15.2, 12.4), farElbow: pt(14.4, 17.0), farWrist: pt(14.0, 21.6),
  nearHip: pt(16.3, 20.3), nearKnee: pt(17.2, 25.7), nearAnkle: pt(16.3, 31.0),
  farHip: pt(14.7, 20.3), farKnee: pt(15.2, 25.7), farAnkle: pt(14.3, 31.0),
};

const WIPE_REST: RunnerPose = {
  head: pt(18.7, 6.8), neck: pt(15.9, 10.2), hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12.0), nearElbow: pt(17.8, 17.0), nearWrist: pt(17.0, 21.8),
  farShoulder: pt(15.2, 12.4), farElbow: pt(14.4, 17.0), farWrist: pt(14.0, 21.6),
  nearHip: pt(16.3, 20.3), nearKnee: pt(17.2, 25.7), nearAnkle: pt(16.3, 31.0),
  farHip: pt(14.7, 20.3), farKnee: pt(15.2, 25.7), farAnkle: pt(14.3, 31.0),
};

/* 停下来休息：站立双手叉腰，两帧轻微呼吸；躯干不前倾。 */
const REST_STAND: RunnerPose = {
  head: pt(18.7, 6.8), neck: pt(15.9, 10.2), hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12.0), nearElbow: pt(21.0, 14.8), nearWrist: pt(17.0, 19.0),
  farShoulder: pt(15.2, 12.4), farElbow: pt(11.2, 15.0), farWrist: pt(14.2, 19.0),
  nearHip: pt(16.3, 20.3), nearKnee: pt(17.2, 25.7), nearAnkle: pt(16.3, 31.0),
  farHip: pt(14.7, 20.3), farKnee: pt(15.2, 25.7), farAnkle: pt(14.3, 31.0),
};

const REST_BREATHE: RunnerPose = {
  head: pt(18.7, 6.5), neck: pt(15.9, 9.8), hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 11.4), nearElbow: pt(21.0, 14.2), nearWrist: pt(17.0, 19.0),
  farShoulder: pt(15.2, 11.8), farElbow: pt(11.2, 14.4), farWrist: pt(14.2, 19.0),
  nearHip: pt(16.3, 20.3), nearKnee: pt(17.2, 25.7), nearAnkle: pt(16.3, 31.0),
  farHip: pt(14.7, 20.3), farKnee: pt(15.2, 25.7), farAnkle: pt(14.3, 31.0),
};

/* 蹲着：下蹲抱膝，髋部明显低于站立，双手扶膝，两帧轻微起伏。 */
const SQUAT_CROUCH: RunnerPose = {
  head: pt(20.2, 13.0), neck: pt(17.8, 16.0), hip: pt(15.5, 25.2),
  nearShoulder: pt(18.8, 17.4), nearElbow: pt(21.6, 20.2), nearWrist: pt(20.8, 24.6),
  farShoulder: pt(17.2, 17.8), farElbow: pt(15.4, 21.0), farWrist: pt(17.8, 25.0),
  nearHip: pt(16.3, 25.7), nearKnee: pt(21.0, 27.6), nearAnkle: pt(17.2, 31.0),
  farHip: pt(14.7, 25.7), farKnee: pt(19.4, 27.8), farAnkle: pt(15.8, 31.0),
};

const SQUAT_HOLD: RunnerPose = {
  head: pt(20.2, 12.6), neck: pt(17.8, 15.8), hip: pt(15.5, 25.2),
  nearShoulder: pt(18.8, 17.2), nearElbow: pt(21.4, 20.0), nearWrist: pt(20.8, 24.6),
  farShoulder: pt(17.2, 17.6), farElbow: pt(15.6, 20.8), farWrist: pt(17.8, 25.0),
  nearHip: pt(16.3, 25.7), nearKnee: pt(21.0, 27.6), nearAnkle: pt(17.2, 31.0),
  farHip: pt(14.7, 25.7), farKnee: pt(19.4, 27.8), farAnkle: pt(15.8, 31.0),
};

export const RUNNER_POSES: Record<RunnerActionName, RunnerActionPoses> = {
  run: {
    action: 'run',
    loop: true,
    frames: [
      { id: 'contact', durationMs: 120, pose: RUN_CONTACT },
      { id: 'down', durationMs: 120, pose: RUN_DOWN },
      { id: 'pushOff', durationMs: 120, pose: RUN_PUSH_OFF },
      { id: 'flight', durationMs: 120, pose: RUN_FLIGHT },
    ],
  },
  doubleJump: {
    action: 'doubleJump',
    loop: false,
    frames: [
      { id: 'load1', durationMs: 100, pose: JUMP_LOAD },
      { id: 'air1', durationMs: 220, pose: JUMP_AIR },
      { id: 'land1', durationMs: 100, pose: JUMP_LAND },
      { id: 'load2', durationMs: 100, pose: JUMP_LOAD },
      { id: 'air2', durationMs: 220, pose: JUMP_AIR },
      { id: 'land2', durationMs: 100, pose: JUMP_LAND },
    ],
  },
  drink: {
    action: 'drink',
    loop: false,
    frames: [
      { id: 'raise', durationMs: 220, pose: DRINK_RAISE, holding: 'near' },
      { id: 'sip', durationMs: 420, pose: DRINK_SIP, atMouth: true, holding: 'near' },
      { id: 'lower', durationMs: 240, pose: DRINK_LOWER, holding: 'near' },
      { id: 'rest', durationMs: 120, pose: DRINK_REST, holding: 'near' },
    ],
  },
  wipe: {
    action: 'wipe',
    loop: false,
    frames: [
      { id: 'raise', durationMs: 220, pose: WIPE_RAISE },
      { id: 'wipe', durationMs: 420, pose: WIPE_FOREHEAD },
      { id: 'lower', durationMs: 240, pose: WIPE_LOWER },
      { id: 'rest', durationMs: 120, pose: WIPE_REST },
    ],
  },
  rest: {
    action: 'rest',
    loop: true,
    frames: [
      { id: 'stand', durationMs: 500, pose: REST_STAND },
      { id: 'breathe', durationMs: 500, pose: REST_BREATHE },
    ],
  },
  squat: {
    action: 'squat',
    loop: false,
    frames: [
      { id: 'crouch', durationMs: 400, pose: SQUAT_CROUCH },
      { id: 'hold', durationMs: 600, pose: SQUAT_HOLD },
    ],
  },
};

export function runnerActionDuration(action: RunnerActionName): number {
  return RUNNER_POSES[action].frames.reduce((sum, f) => sum + f.durationMs, 0);
}

/** 按动作内经过毫秒取当前关键帧；奔跑/休息循环，其余动作在总时长后停在末帧。 */
export function runnerPoseAt(action: RunnerActionName, elapsedMs: number): RunnerPoseFrame {
  const spec = RUNNER_POSES[action];
  const total = runnerActionDuration(action);
  if (!spec.frames.length) throw new Error(`runner action ${action} has no frame`);
  if (total <= 0) return spec.frames[0];
  const raw = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const t = spec.loop ? raw % total : Math.min(raw, total);
  let acc = 0;
  for (const frame of spec.frames) {
    acc += frame.durationMs;
    if (t < acc) return frame;
  }
  return spec.frames[spec.frames.length - 1];
}
