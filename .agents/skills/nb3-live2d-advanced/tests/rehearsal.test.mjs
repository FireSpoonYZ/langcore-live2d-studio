// Run inside the LangCore Studio checkout. Tests the published input, not a model's pixels.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { evaluateAgentKeyframes } from '../../../../src/engine/agentTimeline.ts';
import { PARAM_DEFINITIONS } from '../../../../src/types/live2d.ts';

const clip = JSON.parse(readFileSync(new URL('../examples/rehearsal.json', import.meta.url), 'utf8'));
const pose = t => evaluateAgentKeyframes(clip.keyframes, t);

const acting = JSON.parse(readFileSync(new URL('../examples/acting.json', import.meta.url), 'utf8'));

for (const input of [clip, acting]) {
  test(`${input.durationSec}s: every channel has explicit, writable, neutral endpoints`, () => {
    const defs = new Map(PARAM_DEFINITIONS.map(p => [p.id, p]));
    assert.equal(input.target, 'studio');
    assert.equal(input.mode, 'queue');
    assert.equal(input.keyframes[0].t, 0);
    assert.equal(input.keyframes.at(-1).t, input.durationSec);
    assert.deepEqual(evaluateAgentKeyframes(input.keyframes, 0), input.keyframes[0].params);
    assert.deepEqual(evaluateAgentKeyframes(input.keyframes, input.durationSec), input.keyframes.at(-1).params);
    let prev = -1;
    for (const {t, params} of input.keyframes) {
      assert.ok(Number.isFinite(t) && t > prev);
      prev = t;
      for (const [id, value] of Object.entries(params)) {
        const p = defs.get(id);
        assert.ok(p && !p.readOnlyPhysics, id);
        assert.ok(Number.isFinite(value) && value >= p.min && value <= p.max, id);
        assert.equal(input.keyframes[0].params[id], p.defaultValue, id);
        assert.equal(input.keyframes.at(-1).params[id], p.defaultValue, id);
      }
    }
  });
}

test('the blink and the fast turn are not contaminated by mouth interpolation', () => {
  for (const hz of [30, 60]) {
    for (let frame = 0; frame <= 6.4 * hz; frame++) {
      const t = frame / hz;
      if (t > 2.8 && t < 4) continue;
      assert.equal(pose(t).ParamMouthOpenY, 0);
      assert.equal(pose(t).ParamMouthFunnel, 0);
      if (t >= 4.65) assert.equal(pose(t).ParamAngleX, 18);
    }
    for (const start of [2.6, 7.45]) {
      for (let i = 0; i < 3; i++) {
        const p = pose((Math.ceil(start * hz) + i) / hz);
        assert.equal(p.ParamEyeLOpen, 0);
        assert.equal(p.ParamEyeROpen, 0);
      }
    }
  }
});

test('6s: gaze leads; shape changes without changing aperture; last second holds', () => {
  const at = t => evaluateAgentKeyframes(acting.keyframes, t);
  assert.ok(at(.55).ParamEyeBallX > 0);
  assert.equal(at(.55).ParamAngleX, 0);
  assert.equal(at(.8).ParamBodyAngleX, 0);
  assert.ok(at(.8).ParamAngleX > 0);
  assert.equal(at(1.75).ParamMouthOpenY, at(2.05).ParamMouthOpenY);
  assert.ok(at(1.75).ParamMouthFunnel > at(2.05).ParamMouthFunnel);
  for (const side of ['L', 'R']) {
    const eye = 'ParamEye' + side;
    assert.equal(at(2.9)[eye+'Open'], 0);
    assert.equal(at(3.3)[eye+'Open'], 0);
    assert.ok(at(3.3)[eye+'Smile'] > at(2.9)[eye+'Smile']);
  }
  for (let i = 300; i <= 360; i++) assert.deepEqual(at(i/60), at(0));
});

test('eye and mouth change independently while the arm holds, then the short retry releases', () => {
  for (const t of [6.4,6.9,7.45,7.7,8.5,9]) assert.equal(pose(t).ParamArmR, .45);
  assert.equal(pose(7.45).ParamEyeLOpen, 0); assert.equal(pose(7.7).ParamEyeLOpen, 1);
  assert.ok(pose(7.7).ParamMouthFunnel > pose(6.9).ParamMouthFunnel);
  assert.ok(pose(6.9).ParamMouthOpenY > pose(7.7).ParamMouthOpenY);
  assert.equal(pose(10.65).ParamArmR, .2); assert.equal(pose(11).ParamArmR, 0);
});
