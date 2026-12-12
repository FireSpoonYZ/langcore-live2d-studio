// Predict a held-out feature if it moved on the same flat card as the two sockets and chin.
export function residual(front, pose, key) {
  const anchors = ['eye_R_sclera', 'eye_L_sclera', 'face_base'];
  const valid = point => point?.length === 2 && point.every(Number.isFinite);
  if (anchors.includes(key) || [...anchors, key].some(k => !valid(front[k]) || !valid(pose[k]))) return null;
  const [a, b, c] = anchors.map(k => front[k]);
  const [u, v, w] = anchors.map(k => pose[k]);
  function area(p, q, r) {
    return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  }
  const det = area(a, b, c);
  const turned = area(u, v, w);
  if (Math.abs(det) < 1e-6 || Math.abs(turned) < 1e-6 || det * turned <= 0) return null;
  const alongEye = area(a, front[key], c) / det;
  const alongChin = area(a, b, front[key]) / det;
  return [0, 1].map(i => pose[key][i] - (u[i] + alongEye * (v[i] - u[i]) + alongChin * (w[i] - u[i])));
}

function meshPoint(renderer, part, vertical = .5) {
  const mesh = renderer.getPartPositions(part.id);
  if (!mesh) return null;
  const { x, y, w, h } = part.bounds;
  const tx = x + w / 2, ty = y + vertical * h;
  let index = 0, distance = Infinity;
  for (let i = 0; i < mesh.base.length; i += 2) {
    const d = Math.hypot(mesh.base[i] - tx, mesh.base[i + 1] - ty);
    if (d < distance) { index = i; distance = d; }
  }
  // These are reusable renderer buffers. Copy the XY values before the next render.
  const point = [mesh.deformed[index], mesh.deformed[index + 1]];
  if (!point.every(Number.isFinite)) throw Error('Invalid geometry: ' + part.id);
  return point;
}

// These are diagnostic hints, not required layer counts or proof that visible layers draw.
export function inactiveLayers(parts) {
  const hints = [];
  for (const role of ['eye_L_closed', 'eye_R_closed', 'mouth_closed', 'mouth_cavity', 'mouth_lip_open', 'mouth_pout']) {
    const matches = parts.filter(p => p.id.startsWith(role));
    if (!matches.length) hints.push({ role, state: 'missing' });
    else if (!matches.some(p => p.visible && p.opacity > 0)) hints.push({ role, state: 'inactive' });
  }
  return hints;
}

const size = 320;

// Vite-only. Use an isolated renderer, not the live driver's state or a production debug hook.
async function renderGrid(id, poses, { hide = [], span, focus }) {
  const { getCharacterPack } = await import('../../../../src/characters/registry.ts');
  const { parseRigManifest } = await import('../../../../src/characters/parseRig.ts');
  const { Live2DWebGLRenderer } = await import('../../../../src/engine/webglRenderer.ts');
  const { createDefaultParams } = await import('../../../../src/types/live2d.ts');
  const pack = getCharacterPack(id);
  if (pack.remoteSource) throw Error('Use a local pack in the test checkout.');
  const response = await fetch(pack.rigUrl, { cache: 'no-store' });
  if (!response.ok) throw Error('Rig HTTP ' + response.status);
  const rig = parseRigManifest(await response.json(), id);
  const parts = new Map(rig.parts.map(p => [p.id, p]));
  for (const key of hide) {
    if (!parts.has(key)) throw Error('Unknown part: ' + key);
    parts.get(key).visible = false;
  }
  const [lx, ly] = rig.eyeLCenter, [rx, ry] = rig.eyeRCenter;
  const target = parts.get(focus);
  if (focus !== undefined && (!target?.visible || target.opacity <= 0))
    throw Error('Choose a visible part: ' + focus);
  const [cx, cy] = target
    ? [target.bounds.x + target.bounds.w / 2, target.bounds.y + target.bounds.h / 2]
    : [(lx + rx) / 2, (ly + ry) / 2];
  const width = span ?? (target
    ? 1.4 * Math.max(target.bounds.w, target.bounds.h)
    : Math.max(4.7 * Math.hypot(lx - rx, ly - ry), rig.canvasWidth * .25));
  if (!Number.isFinite(width) || width <= 0) throw Error('Invalid crop span.');
  const view = {
    zoom: Math.max(rig.canvasWidth, rig.canvasHeight) / width,
    panX: (rig.canvasWidth - 2 * cx) / width, panY: (2 * cy - rig.canvasHeight) / width,
    showMeshWireframe: false, showPivots: false, showBounds: false, backgroundStyle: 'transparent',
  };

  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = size * 5;
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#aaa';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;left:-2000px;top:0;width:320px;height:320px;visibility:hidden';
  document.body.append(canvas);
  let renderer;
  const rows = [];
  try {
    renderer = new Live2DWebGLRenderer(canvas);
    await renderer.loadRig(rig, pack.render);
    for (const [i, pose] of poses.entries()) {
      renderer.render({ ...createDefaultParams(), ...pose }, view);
      if (canvas.width <= 1 || canvas.getContext('webgl2').isContextLost())
        throw Error('No usable WebGL frame.');
      ctx.drawImage(canvas, i % 5 * size, Math.floor(i / 5) * size, size, size);
      const points = {};
      if (target) {
        points.top = meshPoint(renderer, target, 0);
        points.middle = meshPoint(renderer, target);
        points.bottom = meshPoint(renderer, target, 1);
      } else if (i < 15) {
        for (const key of ['eye_R_sclera', 'eye_L_sclera', 'face_base', 'nose', 'mouth_closed']) {
          const part = parts.get(key);
          points[key] = part?.visible && part.opacity > 0
            ? meshPoint(renderer, part, key === 'face_base' ? 1 : .5) : null;
        }
      }
      rows.push({ pose, points });
    }
  } finally {
    renderer?.dispose();
    canvas.remove();
  }
  return { sheet, rows, rig, width, cx, cy };
}

export async function inspectPack(id, { hide = [], span, yaw = 30, pitch = 24 } = {}) {
  if (![yaw, pitch].every(n => Number.isFinite(n) && n > 0 && n <= 30))
    throw Error('Use positive half-ranges up to 30 degrees.');
  const poses = [];
  for (const y of [pitch, 0, -pitch]) {
    for (const x of [-yaw, -yaw / 2, 0, yaw / 2, yaw]) {
      poses.push({ ParamAngleX: x, ParamAngleY: y });
    }
  }
  for (const smile of [0, .35, .8]) {
    poses.push({ ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamEyeLSmile: smile, ParamEyeRSmile: smile });
  }
  for (const side of ['L', 'R']) poses.push({ ['ParamEye' + side + 'Open']: 0 });
  for (const [form, funnel, pucker] of [[.25, 0, 0], [.25, .75, 0], [.25, 0, .75], [-.65, 0, 0], [.9, 0, 0]]) {
    poses.push({ ParamMouthOpenY: .52, ParamMouthForm: form, ParamMouthFunnel: funnel, ParamMouthPucker: pucker });
  }

  const { sheet, rows, rig, width, cx, cy } = await renderGrid(id, poses, { hide, span });
  const front = rows[7].points;
  for (const row of rows.slice(0, 15)) {
    row.noseDelta = residual(front, row.points, 'nose');
    row.lipDelta = residual(front, row.points, 'mouth_closed');
  }
  // Compare only the mouth crop. Floating props elsewhere may move even without the solver.
  const [mx, my] = rig.mouthCenter;
  const x = Math.round(size / 2 + (mx - cx) * size / width) - 40;
  const y = Math.round(size / 2 + (my - cy) * size / width) - 30;
  if (x >= 0 && y >= 0 && x + 80 <= size && y + 60 <= size) {
    const ctx = sheet.getContext('2d');
    const crop = col => ctx.getImageData(col * size + x, 4 * size + y, 80, 60).data;
    const base = crop(0);
    for (let col = 1; col < 5; col++) {
      const current = crop(col);
      let changed = 0;
      for (let i = 0; i < base.length; i += 4) {
        if (Math.abs(base[i] - current[i]) > 2 ||
            Math.abs(base[i + 1] - current[i + 1]) > 2 ||
            Math.abs(base[i + 2] - current[i + 2]) > 2) changed++;
      }
      rows[20 + col].mouthChangedPixels = changed;
    }
  }
  return { sheet, rows, id, version: rig.version, span: width, inactive: inactiveLayers(rig.parts) };
}

export async function inspectInertia(id, part, { axis = 'ParamAngleX', start = -30, kind = 'reverse', span } = {}) {
  if (!part) throw Error('Select a part to measure.');
  const { trace } = await import('./check-inertia.mjs');
  const times = [0, .1, .3, .6, 1];
  const samples = hz => {
    const { frames, stop } = trace(axis, start, kind, hz);
    return times.map(t => frames[stop + Math.round(t * hz)]);
  };
  const low = samples(30);
  const high = samples(60);
  // Solver outputs already include the primary pose. Do not feed them through physics again.
  const poses = low.map(f => ({ [axis]: f.input }));
  for (const frames of [low, high]) {
    poses.push(...frames.map(f => f.output), ...frames.map(f => f.reference));
  }
  const { sheet, rows, rig, width } = await renderGrid(id, poses, { focus: part, span });
  return { sheet, rows, id, version: rig.version, span: width, times };
}
