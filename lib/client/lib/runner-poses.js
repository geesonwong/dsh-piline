const RUNNER_JOINT_KEYS = [
  "head",
  "neck",
  "hip",
  "nearShoulder",
  "nearElbow",
  "nearWrist",
  "farShoulder",
  "farElbow",
  "farWrist",
  "nearHip",
  "nearKnee",
  "nearAnkle",
  "farHip",
  "farKnee",
  "farAnkle"
];
const RUNNER_CANVAS = { width: 36, height: 34 };
const RUNNER_GROUND_Y = 31;
const RUNNER_HEAD_RADIUS = 3.4;
const pt = (x, y) => ({ x, y });
const RUNNER_STAND_POSE = {
  head: pt(18.7, 6.8),
  neck: pt(15.9, 10.2),
  hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12),
  nearElbow: pt(17.8, 17),
  nearWrist: pt(17, 21.8),
  farShoulder: pt(15.2, 12.4),
  farElbow: pt(14.4, 17),
  farWrist: pt(14, 21.6),
  nearHip: pt(16.3, 20.3),
  nearKnee: pt(17.2, 25.7),
  nearAnkle: pt(16.3, 31),
  farHip: pt(14.7, 20.3),
  farKnee: pt(15.2, 25.7),
  farAnkle: pt(14.3, 31)
};
const RUN_CONTACT = {
  head: pt(21.8, 6.75),
  neck: pt(18.5, 10.25),
  hip: pt(15.5, 20),
  nearShoulder: pt(19.1, 12.1),
  nearElbow: pt(14.8, 14.2),
  nearWrist: pt(10.5, 16.5),
  farShoulder: pt(17.7, 12.5),
  farElbow: pt(22, 14),
  farWrist: pt(26.8, 11.5),
  nearHip: pt(16.3, 20.5),
  nearKnee: pt(20.2, 25.5),
  nearAnkle: pt(23.5, 31),
  farHip: pt(14.7, 20.5),
  farKnee: pt(11.5, 25.3),
  farAnkle: pt(8.2, 30.8)
};
const RUN_DOWN = {
  head: pt(21.65, 7.8),
  neck: pt(18.35, 11.3),
  hip: pt(15.2, 21),
  nearShoulder: pt(19.1, 13.2),
  nearElbow: pt(14.4, 14.8),
  nearWrist: pt(10.2, 18),
  farShoulder: pt(17.7, 13.6),
  farElbow: pt(21.4, 15.2),
  farWrist: pt(20.4, 19.6),
  nearHip: pt(16, 21.5),
  nearKnee: pt(20.5, 25.8),
  nearAnkle: pt(19.5, 31),
  farHip: pt(14.4, 21.5),
  farKnee: pt(10.5, 25.3),
  farAnkle: pt(6.8, 29.2)
};
const RUN_PUSH_OFF = {
  head: pt(22.8, 6.7),
  neck: pt(19.5, 10.2),
  hip: pt(16, 19.8),
  nearShoulder: pt(20.1, 12.1),
  nearElbow: pt(25.2, 14),
  nearWrist: pt(28.6, 11.4),
  farShoulder: pt(18.7, 12.5),
  farElbow: pt(14.2, 13.2),
  farWrist: pt(10, 15),
  nearHip: pt(16.8, 20.3),
  nearKnee: pt(12.2, 24.5),
  nearAnkle: pt(8, 29.8),
  farHip: pt(15.2, 20.3),
  farKnee: pt(21, 22.8),
  farAnkle: pt(20, 28.8)
};
const RUN_FLIGHT = {
  head: pt(21.9, 5.9),
  neck: pt(18.6, 9.4),
  hip: pt(15.8, 19.2),
  nearShoulder: pt(19.2, 11.3),
  nearElbow: pt(14.6, 12.6),
  nearWrist: pt(10.5, 14.5),
  farShoulder: pt(17.8, 11.7),
  farElbow: pt(22.6, 13.8),
  farWrist: pt(26.4, 11.2),
  nearHip: pt(16.6, 19.7),
  nearKnee: pt(22, 22.8),
  nearAnkle: pt(21, 29),
  farHip: pt(15, 19.7),
  farKnee: pt(10, 23.8),
  farAnkle: pt(5, 27.8)
};
const JUMP_LOAD = {
  head: pt(22.2, 8.7),
  neck: pt(18.9, 12.1),
  hip: pt(15.5, 21.5),
  nearShoulder: pt(19.6, 13.9),
  nearElbow: pt(16.2, 17.2),
  nearWrist: pt(12.8, 20.6),
  farShoulder: pt(18, 14.3),
  farElbow: pt(14.6, 17.6),
  farWrist: pt(11.2, 21),
  nearHip: pt(16.3, 22),
  nearKnee: pt(21.5, 25.8),
  nearAnkle: pt(17.6, 31),
  farHip: pt(14.7, 22),
  farKnee: pt(20.4, 26),
  farAnkle: pt(16.2, 31)
};
const JUMP_AIR = {
  head: pt(22.2, 5.6),
  neck: pt(18.9, 8.94),
  hip: pt(16, 18.5),
  nearShoulder: pt(19.6, 10.7),
  nearElbow: pt(22.6, 7.8),
  nearWrist: pt(25.2, 4.6),
  farShoulder: pt(18, 11.1),
  farElbow: pt(20.6, 8.2),
  farWrist: pt(22.8, 4.8),
  nearHip: pt(16.8, 19),
  nearKnee: pt(22.6, 21.2),
  nearAnkle: pt(20.6, 26.4),
  farHip: pt(15.2, 19),
  farKnee: pt(10.8, 22.2),
  farAnkle: pt(13.4, 27)
};
const JUMP_LAND = {
  head: pt(22.2, 8.7),
  neck: pt(18.9, 12.1),
  hip: pt(15.5, 21.5),
  nearShoulder: pt(19.6, 13.9),
  nearElbow: pt(24, 15.6),
  nearWrist: pt(27.4, 18),
  farShoulder: pt(18, 14.3),
  farElbow: pt(22.4, 16),
  farWrist: pt(25.6, 18.2),
  nearHip: pt(16.3, 22),
  nearKnee: pt(21.2, 25.6),
  nearAnkle: pt(17.4, 31),
  farHip: pt(14.7, 22),
  farKnee: pt(20, 25.8),
  farAnkle: pt(16, 31)
};
const DRINK_RAISE = {
  head: pt(18.7, 6.8),
  neck: pt(15.9, 10.2),
  hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12),
  nearElbow: pt(20.8, 14.6),
  nearWrist: pt(20.8, 10.2),
  farShoulder: pt(15.2, 12.4),
  farElbow: pt(14.4, 17),
  farWrist: pt(14, 21.6),
  nearHip: pt(16.3, 20.3),
  nearKnee: pt(17.2, 25.7),
  nearAnkle: pt(16.3, 31),
  farHip: pt(14.7, 20.3),
  farKnee: pt(15.2, 25.7),
  farAnkle: pt(14.3, 31)
};
const DRINK_SIP = {
  head: pt(17.8, 6.4),
  neck: pt(15.9, 10.2),
  hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12),
  nearElbow: pt(21.8, 13.8),
  nearWrist: pt(21, 8.8),
  farShoulder: pt(15.2, 12.4),
  farElbow: pt(14.4, 17),
  farWrist: pt(14, 21.6),
  nearHip: pt(16.3, 20.3),
  nearKnee: pt(17.2, 25.7),
  nearAnkle: pt(16.3, 31),
  farHip: pt(14.7, 20.3),
  farKnee: pt(15.2, 25.7),
  farAnkle: pt(14.3, 31)
};
const DRINK_LOWER = {
  head: pt(18.7, 6.8),
  neck: pt(15.9, 10.2),
  hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12),
  nearElbow: pt(17.8, 16.2),
  nearWrist: pt(21, 13),
  farShoulder: pt(15.2, 12.4),
  farElbow: pt(14.4, 17),
  farWrist: pt(14, 21.6),
  nearHip: pt(16.3, 20.3),
  nearKnee: pt(17.2, 25.7),
  nearAnkle: pt(16.3, 31),
  farHip: pt(14.7, 20.3),
  farKnee: pt(15.2, 25.7),
  farAnkle: pt(14.3, 31)
};
const DRINK_REST = {
  head: pt(18.7, 6.8),
  neck: pt(15.9, 10.2),
  hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12),
  nearElbow: pt(17.8, 17),
  nearWrist: pt(17, 21.8),
  farShoulder: pt(15.2, 12.4),
  farElbow: pt(14.4, 17),
  farWrist: pt(14, 21.6),
  nearHip: pt(16.3, 20.3),
  nearKnee: pt(17.2, 25.7),
  nearAnkle: pt(16.3, 31),
  farHip: pt(14.7, 20.3),
  farKnee: pt(15.2, 25.7),
  farAnkle: pt(14.3, 31)
};
const WIPE_RAISE = {
  head: pt(18.7, 6.8),
  neck: pt(15.9, 10.2),
  hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12),
  nearElbow: pt(20.4, 15),
  nearWrist: pt(20.6, 10.6),
  farShoulder: pt(15.2, 12.4),
  farElbow: pt(14.4, 17),
  farWrist: pt(14, 21.6),
  nearHip: pt(16.3, 20.3),
  nearKnee: pt(17.2, 25.7),
  nearAnkle: pt(16.3, 31),
  farHip: pt(14.7, 20.3),
  farKnee: pt(15.2, 25.7),
  farAnkle: pt(14.3, 31)
};
const WIPE_FOREHEAD = {
  head: pt(18.7, 6.8),
  neck: pt(15.9, 10.2),
  hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12),
  nearElbow: pt(21.8, 10.6),
  nearWrist: pt(21.6, 5.4),
  farShoulder: pt(15.2, 12.4),
  farElbow: pt(14.4, 17),
  farWrist: pt(14, 21.6),
  nearHip: pt(16.3, 20.3),
  nearKnee: pt(17.2, 25.7),
  nearAnkle: pt(16.3, 31),
  farHip: pt(14.7, 20.3),
  farKnee: pt(15.2, 25.7),
  farAnkle: pt(14.3, 31)
};
const WIPE_LOWER = {
  head: pt(18.7, 6.8),
  neck: pt(15.9, 10.2),
  hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12),
  nearElbow: pt(18, 16.2),
  nearWrist: pt(20.6, 13),
  farShoulder: pt(15.2, 12.4),
  farElbow: pt(14.4, 17),
  farWrist: pt(14, 21.6),
  nearHip: pt(16.3, 20.3),
  nearKnee: pt(17.2, 25.7),
  nearAnkle: pt(16.3, 31),
  farHip: pt(14.7, 20.3),
  farKnee: pt(15.2, 25.7),
  farAnkle: pt(14.3, 31)
};
const WIPE_REST = {
  head: pt(18.7, 6.8),
  neck: pt(15.9, 10.2),
  hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12),
  nearElbow: pt(17.8, 17),
  nearWrist: pt(17, 21.8),
  farShoulder: pt(15.2, 12.4),
  farElbow: pt(14.4, 17),
  farWrist: pt(14, 21.6),
  nearHip: pt(16.3, 20.3),
  nearKnee: pt(17.2, 25.7),
  nearAnkle: pt(16.3, 31),
  farHip: pt(14.7, 20.3),
  farKnee: pt(15.2, 25.7),
  farAnkle: pt(14.3, 31)
};
const REST_STAND = {
  head: pt(18.7, 6.8),
  neck: pt(15.9, 10.2),
  hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 12),
  nearElbow: pt(21, 14.8),
  nearWrist: pt(17, 19),
  farShoulder: pt(15.2, 12.4),
  farElbow: pt(11.2, 15),
  farWrist: pt(14.2, 19),
  nearHip: pt(16.3, 20.3),
  nearKnee: pt(17.2, 25.7),
  nearAnkle: pt(16.3, 31),
  farHip: pt(14.7, 20.3),
  farKnee: pt(15.2, 25.7),
  farAnkle: pt(14.3, 31)
};
const REST_BREATHE = {
  head: pt(18.7, 6.5),
  neck: pt(15.9, 9.8),
  hip: pt(15.5, 19.8),
  nearShoulder: pt(17.2, 11.4),
  nearElbow: pt(21, 14.2),
  nearWrist: pt(17, 19),
  farShoulder: pt(15.2, 11.8),
  farElbow: pt(11.2, 14.4),
  farWrist: pt(14.2, 19),
  nearHip: pt(16.3, 20.3),
  nearKnee: pt(17.2, 25.7),
  nearAnkle: pt(16.3, 31),
  farHip: pt(14.7, 20.3),
  farKnee: pt(15.2, 25.7),
  farAnkle: pt(14.3, 31)
};
const SQUAT_CROUCH = {
  head: pt(20.2, 13),
  neck: pt(17.8, 16),
  hip: pt(15.5, 25.2),
  nearShoulder: pt(18.8, 17.4),
  nearElbow: pt(21.6, 20.2),
  nearWrist: pt(20.8, 24.6),
  farShoulder: pt(17.2, 17.8),
  farElbow: pt(15.4, 21),
  farWrist: pt(17.8, 25),
  nearHip: pt(16.3, 25.7),
  nearKnee: pt(21, 27.6),
  nearAnkle: pt(17.2, 31),
  farHip: pt(14.7, 25.7),
  farKnee: pt(19.4, 27.8),
  farAnkle: pt(15.8, 31)
};
const SQUAT_HOLD = {
  head: pt(20.2, 12.6),
  neck: pt(17.8, 15.8),
  hip: pt(15.5, 25.2),
  nearShoulder: pt(18.8, 17.2),
  nearElbow: pt(21.4, 20),
  nearWrist: pt(20.8, 24.6),
  farShoulder: pt(17.2, 17.6),
  farElbow: pt(15.6, 20.8),
  farWrist: pt(17.8, 25),
  nearHip: pt(16.3, 25.7),
  nearKnee: pt(21, 27.6),
  nearAnkle: pt(17.2, 31),
  farHip: pt(14.7, 25.7),
  farKnee: pt(19.4, 27.8),
  farAnkle: pt(15.8, 31)
};
const RUNNER_POSES = {
  run: {
    action: "run",
    loop: true,
    frames: [
      { id: "contact", durationMs: 120, pose: RUN_CONTACT },
      { id: "down", durationMs: 120, pose: RUN_DOWN },
      { id: "pushOff", durationMs: 120, pose: RUN_PUSH_OFF },
      { id: "flight", durationMs: 120, pose: RUN_FLIGHT }
    ]
  },
  doubleJump: {
    action: "doubleJump",
    loop: false,
    frames: [
      { id: "load1", durationMs: 100, pose: JUMP_LOAD },
      { id: "air1", durationMs: 220, pose: JUMP_AIR },
      { id: "land1", durationMs: 100, pose: JUMP_LAND },
      { id: "load2", durationMs: 100, pose: JUMP_LOAD },
      { id: "air2", durationMs: 220, pose: JUMP_AIR },
      { id: "land2", durationMs: 100, pose: JUMP_LAND }
    ]
  },
  drink: {
    action: "drink",
    loop: false,
    frames: [
      { id: "raise", durationMs: 220, pose: DRINK_RAISE, holding: "near" },
      { id: "sip", durationMs: 420, pose: DRINK_SIP, atMouth: true, holding: "near" },
      { id: "lower", durationMs: 240, pose: DRINK_LOWER, holding: "near" },
      { id: "rest", durationMs: 120, pose: DRINK_REST, holding: "near" }
    ]
  },
  wipe: {
    action: "wipe",
    loop: false,
    frames: [
      { id: "raise", durationMs: 220, pose: WIPE_RAISE },
      { id: "wipe", durationMs: 420, pose: WIPE_FOREHEAD },
      { id: "lower", durationMs: 240, pose: WIPE_LOWER },
      { id: "rest", durationMs: 120, pose: WIPE_REST }
    ]
  },
  rest: {
    action: "rest",
    loop: true,
    frames: [
      { id: "stand", durationMs: 500, pose: REST_STAND },
      { id: "breathe", durationMs: 500, pose: REST_BREATHE }
    ]
  },
  squat: {
    action: "squat",
    loop: false,
    frames: [
      { id: "crouch", durationMs: 400, pose: SQUAT_CROUCH },
      { id: "hold", durationMs: 600, pose: SQUAT_HOLD }
    ]
  }
};
function runnerActionDuration(action) {
  return RUNNER_POSES[action].frames.reduce((sum, f) => sum + f.durationMs, 0);
}
function runnerPoseAt(action, elapsedMs) {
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
export {
  RUNNER_CANVAS,
  RUNNER_GROUND_Y,
  RUNNER_HEAD_RADIUS,
  RUNNER_JOINT_KEYS,
  RUNNER_POSES,
  RUNNER_STAND_POSE,
  runnerActionDuration,
  runnerPoseAt
};
