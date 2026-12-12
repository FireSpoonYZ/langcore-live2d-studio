// Run from a LangCore checkout under the same Node version as the repo tests.
import { Live2DPhysicsEngine } from '../../../../src/engine/physics.ts';
import { createDefaultParams, PARAM_DEFINITIONS } from '../../../../src/types/live2d.ts';
import { evaluateAgentKeyframes } from '../../../../src/engine/agentTimeline.ts';

// Fixed diagnostic settings, not a character preset. Physics also has time-driven breeze.
const config = {
  enabled: true, hairStiffness: 1, hairDamping: .72, eyeJellyIntensity: 1.15,
  clothIntensity: 1.15, earBounce: 1.1, bustIntensity: 1, bustSoftness: 1,
  breathEnabled: false, breathSpeed: 1, breathAmp: 1, autoBlink: false, blinkInterval: 3.4, ledPulse: false,
};
const channels = ['ParamHairSide1', 'ParamHairSide2', 'ParamHairBack1', 'ParamHairBack2',
  'ParamAhoge', 'ParamSkirtSway', 'ParamRibbonSway'];
const definitions = new Map(PARAM_DEFINITIONS.map(p => [p.id, p]));

export function trace(axis, start, kind, hz) {
  const turn = { slow: 2, stop: 1/3, reverse: 1/3, gentle: .6 }[kind];
  const def = definitions.get(axis);
  if (!['ParamAngleX', 'ParamBodyAngleX'].includes(axis) || ![30, 60].includes(hz) ||
      !Number.isFinite(turn) || !Number.isFinite(start) || !start || Math.abs(start) > Math.min(def.max, -def.min))
    throw Error('Unsupported motion, rate or amplitude.');
  const keys = [{ t: 0, params: { [axis]: start } }, { t: turn, params: { [axis]: -start } }];
  if (kind === 'reverse' || kind === 'gentle') keys.push({ t: 2 * turn, params: { [axis]: start } });
  const stop = Math.round(keys.at(-1).t * hz);
  const moving = new Live2DPhysicsEngine();
  const steady = new Live2DPhysicsEngine();
  const input = { ...createDefaultParams(), [axis]: start };
  const end = { ...input, ...keys.at(-1).params };
  const frames = [];
  // The reference holds the final pose for the entire run, at the same clock phase.
  for (let i = 1 - 4 * hz; i <= stop + 4 * hz; i++) {
    if (i > 0) Object.assign(input, evaluateAgentKeyframes(keys, i / hz));
    const a = moving.update(1 / hz, input, config, false);
    const b = steady.update(1 / hz, end, config, false);
    if (i >= 0) frames.push({ input: input[axis], output: { ...a }, reference: { ...b } });
  }
  return { stop, frames };
}

export function compare(axis, start, kind) {
  const lo = trace(axis, start, kind, 30);
  const hi = trace(axis, start, kind, 60);
  return channels.map(channel => {
    const { min, max } = definitions.get(channel);
    const result = { axis, start, kind, channel, maxRateGap: 0 };
    for (const [hz, { frames, stop }] of [[30, lo], [60, hi]]) {
      const values = frames.map(f => f.output[channel]);
      const tail = frames.slice(stop).map(f => f.output[channel] - f.reference[channel]);
      if (![...values, ...tail].every(Number.isFinite)) throw Error('Invalid response: ' + channel);
      const peak = Math.max(...tail.map(Math.abs));
      result[hz] = {
        peakAfterStop: peak,
        peakSec: tail.findIndex(v => Math.abs(v) === peak) / hz,
        finalHalfSec: Math.max(...tail.slice(-hz / 2 - 1).map(Math.abs)),
        atOrBeyondRange: values.filter(v => v <= min || v >= max).length,
      };
    }
    for (const [i, f] of lo.frames.entries()) {
      result.maxRateGap = Math.max(result.maxRateGap, Math.abs(f.output[channel] - hi.frames[2*i].output[channel]));
    }
    return result;
  });
}

if (import.meta.url.startsWith('file:') && process.argv[1] &&
    import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const rows = [];
  for (const [axis, large, small] of [['ParamAngleX', 30, 8], ['ParamBodyAngleX', 8, 3]]) {
    for (const kind of ['slow', 'stop', 'reverse', 'gentle']) {
      const amount = kind === 'gentle' ? small : large;
      for (const start of [amount, -amount]) rows.push(...compare(axis, start, kind));
    }
  }
  console.log(JSON.stringify({ config, rows }, null, 2));
}
