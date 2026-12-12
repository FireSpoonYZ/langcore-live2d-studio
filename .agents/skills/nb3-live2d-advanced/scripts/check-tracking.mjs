// Synthetic detector output -> actual Studio webcam mapper and filters. No camera or model.
import { pathToFileURL } from 'node:url';
import { WebcamFaceTracker } from '../../../../src/engine/faceTracker.ts';
import { createDefaultTrackingConfig } from '../../../../src/types/live2d.ts';

export function replay(peak, mirror, hz = 30) {
  const tracker = new WebcamFaceTracker();
  const config = createDefaultTrackingConfig({ mode: 'webcam', mirror });
  const video = { readyState: 4, currentTime: 0 };
  // Same detector seam as tests/faceTrackerMirror.test.mjs. Use a fresh instance per run.
  tracker.running = true;
  tracker.video = video;
  const rows = [];
  function step(label, scores) {
    const categories = Object.entries(scores ?? {}).map(([categoryName, score]) => ({ categoryName, score }));
    tracker.landmarker = { detectForVideo: () => ({
      faceLandmarks: scores ? [[{ x: .5, y: .5, z: 0 }]] : [],
      faceBlendshapes: [{ categories }],
    }) };
    video.currentTime += 1 / hz;
    tracker.lastStepMs = performance.now() - 1000 / hz;
    const { params, telemetry } = tracker.step(config);
    if (Boolean(scores) !== telemetry.faceDetected || Boolean(scores) !== Boolean(params))
      throw Error('Unexpected tracking state: ' + label);
    const output = params && {
      left: params.ParamEyeLOpen, right: params.ParamEyeROpen,
      mouth: params.ParamMouthOpenY, form: params.ParamMouthForm, pucker: params.ParamMouthPucker,
    };
    if (output && !Object.values(output).every(Number.isFinite)) throw Error('Invalid tracking output');
    rows.push({ label, scores, output });
  }
  for (const v of [0, .25, .7, 1, 1, 1, .65, .38, .2, .08, 0, 0, 0]) {
    step('blink', { eyeBlinkLeft: v * peak, eyeBlinkRight: v * peak, jawOpen: .45 * (1 - v), mouthClose: v });
  }
  for (let i = 0; i < 6; i++) step('wink', { eyeBlinkLeft: peak });
  for (let i = 0; i < 8; i++) step('squint', { eyeBlinkLeft: .3, eyeBlinkRight: .3 });
  step('lost', null);
  step('return', {});
  step('seal', { jawOpen: .3, mouthClose: 1 });
  step('pucker', { mouthPucker: .75 });
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const runs = [];
  for (const mirror of [false, true]) {
    for (const peak of [1, .85]) runs.push({ mirror, peak, rows: replay(peak, mirror) });
  }
  console.log(JSON.stringify({ nominalHz: 30, runs }, null, 2));
}
