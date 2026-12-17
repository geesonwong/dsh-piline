import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RUNNER_CANVAS,
  RUNNER_GROUND_Y,
  RUNNER_HEAD_RADIUS,
  RUNNER_JOINT_KEYS,
  RUNNER_POSES,
  RUNNER_STAND_POSE,
  runnerActionDuration,
  runnerPoseAt,
} from '../../lib/client/lib/runner-poses.js';
import { runnerMoveDuration } from '../../lib/client/lib/runner-moves.js';

const ACTIONS = ['run', 'doubleJump', 'drink', 'wipe', 'rest', 'squat'];
const expectedIds = {
  run: ['contact', 'down', 'pushOff', 'flight'],
  doubleJump: ['load1', 'air1', 'land1', 'load2', 'air2', 'land2'],
  drink: ['raise', 'sip', 'lower', 'rest'],
  wipe: ['raise', 'wipe', 'lower', 'rest'],
  rest: ['stand', 'breathe'],
  squat: ['crouch', 'hold'],
};
const expectedDuration = { run: 480, doubleJump: 840, drink: 1000, wipe: 1000, rest: 1000, squat: 1000 };
const frontSide = (near, far) => (near.x > far.x ? 'near' : 'far');
const bothFeetOffGround = (pose) => pose.nearAnkle.y < RUNNER_GROUND_Y && pose.farAnkle.y < RUNNER_GROUND_Y;

test('runner poses ①: every action/frame has the same 15 joints, finite coordinates in canvas and positive durations', () => {
  for (const action of ACTIONS) {
    const spec = RUNNER_POSES[action];
    assert.equal(spec.action, action);
    assert.deepEqual(spec.frames.map((f) => f.id), expectedIds[action]);
    assert.equal(spec.loop, action === 'run' || action === 'rest');
    for (const frame of spec.frames) {
      assert.ok(frame.durationMs > 0, `${action}/${frame.id} duration`);
      assert.deepEqual(Object.keys(frame.pose).sort(), [...RUNNER_JOINT_KEYS].sort(), `${action}/${frame.id} joint keys`);
      for (const key of RUNNER_JOINT_KEYS) {
        const p = frame.pose[key];
        assert.equal(typeof p.x, 'number', `${action}/${frame.id}/${key} x type`);
        assert.equal(typeof p.y, 'number', `${action}/${frame.id}/${key} y type`);
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `${action}/${frame.id}/${key} finite`);
        assert.ok(p.x >= 0 && p.x <= RUNNER_CANVAS.width, `${action}/${frame.id}/${key} x=${p.x} in canvas`);
        assert.ok(p.y >= 0 && p.y <= RUNNER_CANVAS.height, `${action}/${frame.id}/${key} y=${p.y} in canvas`);
      }
      const h = frame.pose.head;
      assert.ok(h.x - RUNNER_HEAD_RADIUS >= 0 && h.x + RUNNER_HEAD_RADIUS <= RUNNER_CANVAS.width, `${action}/${frame.id} head x in canvas`);
      assert.ok(h.y - RUNNER_HEAD_RADIUS >= 0 && h.y + RUNNER_HEAD_RADIUS <= RUNNER_CANVAS.height, `${action}/${frame.id} head y in canvas`);
    }
    assert.equal(runnerActionDuration(action), expectedDuration[action]);
    if (action !== 'run') {
      assert.equal(runnerActionDuration(action), runnerMoveDuration(action), `${action} pose duration matches scheduler`);
    }
  }
});

test('runner poses ②: run frames keep contralateral coordination and never put both arms behind the body', () => {
  const frames = RUNNER_POSES.run.frames;
  assert.equal(frames.length, 4);
  for (const frame of frames) {
    const p = frame.pose;
    const frontLeg = frontSide(p.nearAnkle, p.farAnkle);
    const frontHand = frontSide(p.nearWrist, p.farWrist);
    assert.notEqual(frontLeg, frontHand, `run/${frame.id}: front leg and front hand must be on opposite sides`);
    assert.ok(!(p.nearWrist.x < p.hip.x && p.farWrist.x < p.hip.x), `run/${frame.id}: both arms behind hip`);
    assert.ok(p.nearWrist.x > p.hip.x || p.farWrist.x > p.hip.x, `run/${frame.id}: at least one arm drives forward`);
  }
});

test('runner poses ③: run has an airborne frame and a grounded front-foot contact frame', () => {
  const frames = RUNNER_POSES.run.frames;
  const flight = frames.find((f) => f.id === 'flight');
  assert.ok(flight, 'flight frame exists');
  assert.ok(bothFeetOffGround(flight.pose), 'run/flight: both feet off the ground');
  const contact = frames.find((f) => f.id === 'contact');
  assert.ok(contact, 'contact frame exists');
  assert.equal(frontSide(contact.pose.nearAnkle, contact.pose.farAnkle), 'near');
  assert.equal(contact.pose.nearAnkle.y, RUNNER_GROUND_Y, 'front foot contacts the ground at contact');
});

test('runner poses ④: drink raises the bottle to the mouth with the holding wrist above the shoulder', () => {
  const frames = RUNNER_POSES.drink.frames;
  const mouthFrames = frames.filter((f) => f.holding === 'near' && f.atMouth);
  assert.ok(mouthFrames.length >= 1, 'drink has a mouth frame');
  assert.ok(mouthFrames.some((f) => f.id === 'sip'), 'sip is the mouth frame');
  for (const frame of frames) {
    if (!frame.atMouth) continue;
    assert.equal(frame.holding, 'near');
    assert.ok(frame.pose.nearWrist.y < frame.pose.nearShoulder.y, `drink/${frame.id}: holding wrist above shoulder`);
  }
  const raise = frames.find((f) => f.id === 'raise');
  assert.ok(raise, 'raise frame exists');
  assert.equal(raise.holding, 'near');
  assert.ok(raise.pose.nearWrist.y < raise.pose.nearShoulder.y, 'raise lifts the wrist above shoulder');
});

test('runner poses ⑤: doubleJump contains two airborne phases separated by landings', () => {
  const frames = RUNNER_POSES.doubleJump.frames;
  assert.deepEqual(frames.map((f) => f.id), ['load1', 'air1', 'land1', 'load2', 'air2', 'land2']);
  const airborne = frames.filter((f) => f.id.startsWith('air'));
  assert.equal(airborne.length, 2, 'doubleJump has exactly two airborne phases');
  for (const frame of airborne) {
    assert.ok(bothFeetOffGround(frame.pose), `doubleJump/${frame.id}: both feet above ground`);
    assert.ok(frame.pose.nearWrist.y < frame.pose.nearShoulder.y, `doubleJump/${frame.id}: near arm swings up`);
    assert.ok(frame.pose.farWrist.y < frame.pose.farShoulder.y, `doubleJump/${frame.id}: far arm swings up`);
  }
  for (const frame of frames.filter((f) => !f.id.startsWith('air'))) {
    assert.equal(frame.pose.nearAnkle.y, RUNNER_GROUND_Y, `doubleJump/${frame.id}: near foot grounded`);
    assert.equal(frame.pose.farAnkle.y, RUNNER_GROUND_Y, `doubleJump/${frame.id}: far foot grounded`);
  }
  const air1 = frames.findIndex((f) => f.id === 'air1');
  const air2 = frames.findIndex((f) => f.id === 'air2');
  assert.ok(air1 >= 0 && air2 > air1, 'two distinct airborne phases in order');
  assert.ok(frames.slice(air1 + 1, air2).some((f) => f.id === 'land1'), 'a landing separates the two airborne phases');
  assert.ok(runnerActionDuration('doubleJump') >= 700 && runnerActionDuration('doubleJump') <= 900, 'double jump total 700–900ms');
});

test('runner poses ⑥: wipe reaches forehead', () => {
  const wipe = RUNNER_POSES.wipe.frames;
  assert.deepEqual(wipe.map((f) => f.id), ['raise', 'wipe', 'lower', 'rest']);
  const wipeFrame = wipe.find((f) => f.id === 'wipe');
  assert.ok(wipeFrame);
  assert.ok(wipeFrame.pose.nearWrist.y <= wipeFrame.pose.head.y, 'wipe: wrist reaches forehead/head height');
  assert.ok(wipeFrame.pose.nearWrist.y < wipeFrame.pose.nearShoulder.y, 'wipe: wrist above shoulder');
});

test('runner poses ⑦: rest stands upright with feet grounded, hands on hips and visible shoulder heave', () => {
  const rest = RUNNER_POSES.rest.frames;
  assert.deepEqual(rest.map((f) => f.id), ['stand', 'breathe']);
  for (const frame of rest) {
    const p = frame.pose;
    assert.equal(p.nearAnkle.y, RUNNER_GROUND_Y, `rest/${frame.id}: near foot grounded`);
    assert.equal(p.farAnkle.y, RUNNER_GROUND_Y, `rest/${frame.id}: far foot grounded`);
    assert.ok(Math.abs(p.neck.x - p.hip.x) <= 1, `rest/${frame.id}: torso upright`);
    assert.ok(Math.abs(p.head.x - RUNNER_STAND_POSE.head.x) <= 0.5, `rest/${frame.id}: head over standing position`);
    assert.ok(Math.hypot(p.nearWrist.x - p.nearHip.x, p.nearWrist.y - p.nearHip.y) <= 2.5, `rest/${frame.id}: near hand on hip`);
    assert.ok(Math.hypot(p.farWrist.x - p.farHip.x, p.farWrist.y - p.farHip.y) <= 2.5, `rest/${frame.id}: far hand on hip`);
    assert.ok(p.nearElbow.x > p.nearShoulder.x + 1, `rest/${frame.id}: near elbow out to the side`);
    assert.ok(p.farElbow.x < p.farShoulder.x - 1, `rest/${frame.id}: far elbow out to the side`);
    assert.ok(!(p.nearWrist.x < p.hip.x && p.farWrist.x < p.hip.x), `rest/${frame.id}: both arms not behind the body`);
  }
  assert.notEqual(rest[0].pose.nearShoulder.y, rest[1].pose.nearShoulder.y, 'rest shoulders heave');
  assert.notEqual(rest[0].pose.farShoulder.y, rest[1].pose.farShoulder.y, 'rest far shoulder heaves');
  assert.equal(rest[0].pose.nearWrist.x, rest[1].pose.nearWrist.x, 'rest arms do not swing behind');
  assert.equal(rest[0].pose.farWrist.x, rest[1].pose.farWrist.x, 'rest far arm does not swing');
});

test('runner poses ⑧: squat lowers the hips below standing and braces hands on knees', () => {
  const frames = RUNNER_POSES.squat.frames;
  assert.deepEqual(frames.map((f) => f.id), ['crouch', 'hold']);
  for (const frame of frames) {
    const p = frame.pose;
    assert.ok(p.hip.y > RUNNER_STAND_POSE.hip.y + 3, `squat/${frame.id}: hips clearly lower than standing`);
    assert.ok(p.head.y > RUNNER_STAND_POSE.head.y + 3, `squat/${frame.id}: head lowers with torso`);
    assert.equal(p.nearAnkle.y, RUNNER_GROUND_Y, `squat/${frame.id}: near foot grounded`);
    assert.equal(p.farAnkle.y, RUNNER_GROUND_Y, `squat/${frame.id}: far foot grounded`);
    const nearGap = Math.hypot(p.nearWrist.x - p.nearKnee.x, p.nearWrist.y - p.nearKnee.y);
    const farGap = Math.hypot(p.farWrist.x - p.farKnee.x, p.farWrist.y - p.farKnee.y);
    assert.ok(nearGap <= 3.5, `squat/${frame.id}: near hand braces near knee (gap ${nearGap})`);
    assert.ok(farGap <= 3.5, `squat/${frame.id}: far hand braces far knee (gap ${farGap})`);
  }
  assert.equal(runnerActionDuration('squat'), 1000, 'squat lasts about one second');
});

test('runner poses ⑨: runnerPoseAt advances by frame duration, loops run/rest and clamps non-loop actions', () => {
  assert.equal(runnerPoseAt('run', 0).id, 'contact');
  assert.equal(runnerPoseAt('run', 119).id, 'contact');
  assert.equal(runnerPoseAt('run', 120).id, 'down');
  assert.equal(runnerPoseAt('run', 240).id, 'pushOff');
  assert.equal(runnerPoseAt('run', 360).id, 'flight');
  assert.equal(runnerPoseAt('run', 479).id, 'flight');
  assert.equal(runnerPoseAt('run', 480).id, 'contact');
  assert.equal(runnerPoseAt('run', 600).id, 'down');
  assert.equal(runnerPoseAt('doubleJump', 0).id, 'load1');
  assert.equal(runnerPoseAt('doubleJump', 99).id, 'load1');
  assert.equal(runnerPoseAt('doubleJump', 100).id, 'air1');
  assert.equal(runnerPoseAt('doubleJump', 319).id, 'air1');
  assert.equal(runnerPoseAt('doubleJump', 320).id, 'land1');
  assert.equal(runnerPoseAt('doubleJump', 419).id, 'land1');
  assert.equal(runnerPoseAt('doubleJump', 420).id, 'load2');
  assert.equal(runnerPoseAt('doubleJump', 519).id, 'load2');
  assert.equal(runnerPoseAt('doubleJump', 520).id, 'air2');
  assert.equal(runnerPoseAt('doubleJump', 739).id, 'air2');
  assert.equal(runnerPoseAt('doubleJump', 740).id, 'land2');
  assert.equal(runnerPoseAt('doubleJump', 840).id, 'land2');
  assert.equal(runnerPoseAt('doubleJump', 99999).id, 'land2');
  assert.equal(runnerPoseAt('drink', 220).id, 'sip');
  assert.equal(runnerPoseAt('drink', 99999).id, 'rest');
  assert.equal(runnerPoseAt('wipe', 99999).id, 'rest');
  assert.equal(runnerPoseAt('rest', 0).id, 'stand');
  assert.equal(runnerPoseAt('rest', 499).id, 'stand');
  assert.equal(runnerPoseAt('rest', 500).id, 'breathe');
  assert.equal(runnerPoseAt('rest', 999).id, 'breathe');
  assert.equal(runnerPoseAt('rest', 1000).id, 'stand');
  assert.equal(runnerPoseAt('squat', 0).id, 'crouch');
  assert.equal(runnerPoseAt('squat', 399).id, 'crouch');
  assert.equal(runnerPoseAt('squat', 400).id, 'hold');
  assert.equal(runnerPoseAt('squat', 99999).id, 'hold');
  assert.equal(runnerPoseAt('run', -10).id, 'contact');
  assert.equal(runnerPoseAt('run', NaN).id, 'contact');
});
