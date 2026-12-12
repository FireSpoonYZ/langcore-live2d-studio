// Run inside the LangCore Studio checkout. Tests the published input, not a model's pixels.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { evaluateAgentKeyframes } from '../../../../src/engine/agentTimeline.ts';
import { PARAM_DEFINITIONS } from '../../../../src/types/live2d.ts';

const clip = JSON.parse(readFileSync(new URL('../examples/rehearsal.json', import.meta.url), 'utf8'));
const pose = t => evaluateAgentKeyframes(clip.keyframes, t);

test('all rehearsal channels exist, are writable, use valid ranges and return to neutral', () => {
  const defs = new Map(PARAM_DEFINITIONS.map(p => [p.id, p]));
  assert.equal(clip.keyframes[0].t, 0);
  assert.equal(clip.keyframes.at(-1).t, clip.durationSec);
  let prev = -1;
  for (const {t, params} of clip.keyframes) {
    assert.ok(t > prev); prev = t;
    for (const [id, value] of Object.entries(params)) {
      const p = defs.get(id); assert.ok(p && !p.readOnlyPhysics, id);
      assert.ok(Number.isFinite(value) && value >= p.min && value <= p.max, id);
      assert.equal(pose(0)[id], p.defaultValue, id); assert.equal(pose(12)[id], p.defaultValue, id);
    }
  }
});
test('eye and mouth change independently while the arm holds, then the short retry releases', () => {
  for (const t of [6.4,6.9,7.45,7.7,8.5,9]) assert.equal(pose(t).ParamArmR, .45);
  assert.equal(pose(7.45).ParamEyeLOpen, 0); assert.equal(pose(7.7).ParamEyeLOpen, 1);
  assert.ok(pose(7.7).ParamMouthFunnel > pose(6.9).ParamMouthFunnel);
  assert.ok(pose(6.9).ParamMouthOpenY > pose(7.7).ParamMouthOpenY);
  assert.equal(pose(10.65).ParamArmR, .2); assert.equal(pose(11).ParamArmR, 0);
});
