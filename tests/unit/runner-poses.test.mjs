import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RUNNER_CANVAS,
  RUNNER_GROUND_Y,
  RUNNER_HEAD_RADIUS,
  RUNNER_JOINT_KEYS,
  RUNNER_POSES,
  runnerActionDuration,
  runnerPoseAt,
} from '../../lib/client/lib/runner-poses.js';

const ACTIONS = ['run', 'jump', 'drink', 'wipe', 'pant'];
const expectedIds = {
  run: ['contact', 'down', 'pushOff', 'flight'],
  jump: ['load', 'air', 'land'],
  drink: ['raise', 'sip', 'lower', 'rest'],
  wipe: ['raise', 'wipe', 'lower', 'rest'],
  pant: ['low', 'heave'],
};
const frontSide = (near, far) => (near.x > far.x ? 'near' : 'far');
const bothFeetOffGround = (pose) => pose.nearAnkle.y < RUNNER_GROUND_Y && pose.farAnkle.y < RUNNER_GROUND_Y;

test('runner poses ①: every action/frame has the same 15 joints, finite coordinates in canvas and positive durations', () => {
  for (const action of ACTIONS) {
    const spec = RUNNER_POSES[action];
    assert.equal(spec.action, action);
    assert.deepEqual(spec.frames.map((f) => f.id), expectedIds[action]);
    assert.equal(spec.loop, action === 'run' || action === 'pant');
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
  }
  assert.equal(runnerActionDuration('run'), 480);
  assert.equal(runnerActionDuration('jump'), 460);
  assert.equal(runnerActionDuration('drink'), 1000);
  assert.equal(runnerActionDuration('wipe'), 1000);
  assert.equal(runnerActionDuration('pant'), 1000);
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

test('runner poses ⑤: jump rises airborne with both feet above ground and loads/lands on the ground with arms up', () => {
  const frames = RUNNER_POSES.jump.frames;
  const air = frames.find((f) => f.id === 'air');
  const load = frames.find((f) => f.id === 'load');
  const land = frames.find((f) => f.id === 'land');
  assert.ok(air && load && land);
  assert.ok(bothFeetOffGround(air.pose), 'jump air: both feet above ground');
  assert.ok(air.pose.nearAnkle.y < RUNNER_GROUND_Y && air.pose.farAnkle.y < RUNNER_GROUND_Y);
  assert.equal(load.pose.nearAnkle.y, RUNNER_GROUND_Y);
  assert.equal(load.pose.farAnkle.y, RUNNER_GROUND_Y);
  assert.equal(land.pose.nearAnkle.y, RUNNER_GROUND_Y);
  assert.equal(land.pose.farAnkle.y, RUNNER_GROUND_Y);
  assert.ok(air.pose.nearWrist.y < air.pose.nearShoulder.y, 'jump air: near arm swings up');
  assert.ok(air.pose.farWrist.y < air.pose.farShoulder.y, 'jump air: far arm swings up');
});

test('runner poses ⑥: wipe reaches forehead and pant holds knees with heaving shoulders', () => {
  const wipe = RUNNER_POSES.wipe.frames;
  const wipeFrame = wipe.find((f) => f.id === 'wipe');
  assert.ok(wipeFrame);
  assert.ok(wipeFrame.pose.nearWrist.y <= wipeFrame.pose.head.y, 'wipe: wrist reaches forehead/head height');
  assert.ok(wipeFrame.pose.nearWrist.y < wipeFrame.pose.nearShoulder.y, 'wipe: wrist above shoulder');

  const pant = RUNNER_POSES.pant.frames;
  assert.equal(pant.length, 2);
  for (const frame of pant) {
    const p = frame.pose;
    const nearGap = Math.hypot(p.nearWrist.x - p.nearKnee.x, p.nearWrist.y - p.nearKnee.y);
    const farGap = Math.hypot(p.farWrist.x - p.farKnee.x, p.farWrist.y - p.farKnee.y);
    assert.ok(nearGap <= 2.5, `${frame.id}: near hand braces near knee (gap ${nearGap})`);
    assert.ok(farGap <= 2.5, `${frame.id}: far hand braces far knee (gap ${farGap})`);
  }
  assert.ok(pant[0].pose.nearShoulder.y > pant[1].pose.nearShoulder.y, 'pant shoulders rise between low and heave');
});

test('runner poses ⑦: runnerPoseAt advances by frame duration, loops run/pant and clamps non-loop actions', () => {
  assert.equal(runnerPoseAt('run', 0).id, 'contact');
  assert.equal(runnerPoseAt('run', 119).id, 'contact');
  assert.equal(runnerPoseAt('run', 120).id, 'down');
  assert.equal(runnerPoseAt('run', 240).id, 'pushOff');
  assert.equal(runnerPoseAt('run', 360).id, 'flight');
  assert.equal(runnerPoseAt('run', 479).id, 'flight');
  assert.equal(runnerPoseAt('run', 480).id, 'contact');
  assert.equal(runnerPoseAt('run', 600).id, 'down');
  assert.equal(runnerPoseAt('pant', 0).id, 'low');
  assert.equal(runnerPoseAt('pant', 500).id, 'heave');
  assert.equal(runnerPoseAt('pant', 1000).id, 'low');
  assert.equal(runnerPoseAt('jump', 0).id, 'load');
  assert.equal(runnerPoseAt('jump', 110).id, 'air');
  assert.equal(runnerPoseAt('jump', 349).id, 'air');
  assert.equal(runnerPoseAt('jump', 350).id, 'land');
  assert.equal(runnerPoseAt('jump', 460).id, 'land');
  assert.equal(runnerPoseAt('jump', 99999).id, 'land');
  assert.equal(runnerPoseAt('drink', 220).id, 'sip');
  assert.equal(runnerPoseAt('drink', 99999).id, 'rest');
  assert.equal(runnerPoseAt('wipe', 99999).id, 'rest');
  assert.equal(runnerPoseAt('run', -10).id, 'contact');
  assert.equal(runnerPoseAt('run', NaN).id, 'contact');
});
