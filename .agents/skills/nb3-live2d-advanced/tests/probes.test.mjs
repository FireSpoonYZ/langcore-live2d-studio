import assert from 'node:assert/strict';
import test from 'node:test';
import { compare, trace } from '../scripts/check-inertia.mjs';
import { replay } from '../scripts/check-tracking.mjs';
import { inactiveLayers, residual } from '../scripts/inspect-pack.mjs';

test('closed-eye and mouth artwork can exist without being enabled', () => {
  const parts = [
    { id: 'eye_R_closed', visible: false, opacity: 1 },
    { id: 'eye_L_closed_arc', visible: true, opacity: 1 },
    { id: 'mouth_cavity', visible: true, opacity: 0 },
    { id: 'mouth_lip_open', visible: true, opacity: .8 },
    { id: 'mouth_closed', visible: true, opacity: 1 },
  ];
  assert.deepEqual(inactiveLayers(parts), [
    { role: 'eye_R_closed', state: 'inactive' },
    { role: 'mouth_cavity', state: 'inactive' },
    { role: 'mouth_pout', state: 'missing' },
  ]);
});

test('flat-card control cancels affine motion, not independent relief', () => {
  const front = { eye_R_sclera: [-4, 1], eye_L_sclera: [4, 1], face_base: [0, 9], nose: [0, 3] };
  const pose = Object.fromEntries(Object.entries(front).map(([k, [x, y]]) => [k, [x + y + 5, 2*y - x]]));
  assert.deepEqual(residual(front, pose, 'nose'), [0, 0]);
  pose.nose[0] += 3;
  assert.deepEqual(residual(front, pose, 'nose'), [3, 0]);
  assert.equal(residual(front, pose, 'mouth_closed'), null);
  assert.equal(residual(front, { ...pose, nose: [NaN, 3] }, 'nose'), null);
  assert.equal(residual(front, { ...pose, face_base: pose.eye_R_sclera }, 'nose'), null);
});

test('physical comparisons use the same timeline and hold the final pose for four seconds', () => {
  for (const kind of ['slow', 'stop', 'reverse', 'gentle']) {
    const a = trace('ParamAngleX', -24, kind, 30);
    const b = trace('ParamAngleX', -24, kind, 60);
    assert.equal(a.stop * 2, b.stop);
    assert.equal(a.frames.length, a.stop + 121);
    assert.equal(b.frames.length, b.stop + 241);
    const end = kind === 'reverse' || kind === 'gentle' ? -24 : 24;
    assert.equal(a.frames[0].input, -24);
    assert.equal(Math.max(...a.frames.map(f => f.input)), 24);
    for (const [i, frame] of a.frames.entries()) {
      assert.equal(frame.input, b.frames[2*i].input);
      assert.equal(frame.reference.ParamAngleX, end);
      if (i >= a.stop) assert.equal(frame.input, end);
    }
    assert.notEqual(a.frames[0].output, a.frames.at(-1).output);
  }
  assert.throws(() => trace('ParamHairBack2', 1, 'stop', 30));
  assert.throws(() => trace('ParamBodyAngleX', 30, 'stop', 30));
});

test('motion probe measures a real response without sharing solver state', () => {
  const run = () => compare('ParamAngleX', 20, 'reverse');
  const first = run();
  assert.deepEqual(run(), first);
  const tip = first.find(r => r.channel === 'ParamHairSide2');
  assert.ok(Number.isFinite(tip.maxRateGap));
  for (const hz of [30, 60]) assert.ok(tip[hz].peakAfterStop > tip[hz].finalHalfSec);
});

test('webcam replay uses independent samples, mirror directions and a real loss/reacquisition', () => {
  for (const mirror of [false, true]) {
    const rows = replay(.85, mirror);
    assert.ok(rows[0].output.left > rows[5].output.left);
    const wink = rows.filter(r => r.label === 'wink').at(-1).output;
    assert.ok(mirror ? wink.right < wink.left : wink.left < wink.right);
    assert.equal(rows.find(r => r.label === 'lost').output, null);
    assert.ok(rows.find(r => r.label === 'return').output);
  }
});
