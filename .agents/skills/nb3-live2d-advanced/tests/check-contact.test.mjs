import test from 'node:test';
import assert from 'node:assert/strict';
import { checkContact } from '../scripts/check-contact.mjs';

const h = 'frame\thand_x\thand_y\ttarget_x\ttarget_y\n';
const trace = (pairs, scale = 1) => h + pairs.map(([a, b], i) => [7+i, a*scale, 0, b*scale, 0].join('\t')).join('\n');
const frames = [[0,0],[6,5],[10,10]];
const run = (tsv, unit = 100) => checkContact(tsv, 7, 9, unit, .02, .05);

test('moving hand remains within tolerance', () => {
  const r = run(trace(frames)); assert.equal(r.result, 'WITHIN_TOLERANCE'); assert.equal(r.worstFrame, 8); assert.equal(r.peakGap, .01);
});
test('does not pass a bad midpoint with perfect endpoints', () => {
  const r = run(trace([[0,0],[0,5],[10,10]])); assert.equal(r.result, 'SLIP'); assert.equal(r.worstFrame, 8);
});
test('frozen picture is not evidence', () => assert.equal(run(trace([[10,10],[10,10],[10,10]])).result, 'INCONCLUSIVE'));
test('scaling viewport and reference size together preserves ratio', () =>
  assert.deepEqual(run(trace(frames, 2), 200), run(trace(frames))));
test('missing input frame, duplicate, NaN and empty coordinate are rejected', () => {
  const good = trace(frames);
  for (const bad of [trace(frames.slice(1)), good.replace('\n8\t','\n7\t'),good.replace('\n8\t6','\n8\tNaN'),good.replace('\n8\t6','\n8\t')])
    assert.throws(() => run(bad));
});
test('rejects malformed last rows and overflow rather than reporting a pass', () => {
  assert.throws(() => run(trace(frames).trimEnd() + '\t\n'));
  const huge = trace([[-1e308, -1e308], [0, 0], [1e308, 1e308]]);
  assert.throws(() => run(huge), /overflow/);
});

test('impossible tolerances do not pass', () => {
  for (const args of [[0,.01,.1],[100,-.01,.1],[100,.01,0],[100,Infinity,.1]])
    assert.throws(() => checkContact(trace(frames),7,9,...args));
});

test('a visibly detached hand fails even if the target stays still', () => {
  const r = run(trace([[0,0],[6,0],[0,0]]));
  assert.equal(r.result, 'SLIP'); assert.equal(r.worstFrame, 8);
});
