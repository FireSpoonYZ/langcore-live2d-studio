# Zero-SDK WebGL2 2.5D Rigging, Spring Physics & Anime Conventions

## 1. Core Math (`src/engine/bezierWarp.ts`)
Avoid closed-source Live2D Cubism SDK lock-in by implementing pure TypeScript + WebGL2 ArtMesh deformation:
- **4×4 Cubic Bézier Surface FFD**: Evaluates Bernstein polynomials `B_i(u) * B_j(v)` over a 16-control-point lattice for organic cheek puff (`ParamCheekPuff`), jaw expansion, and back-hair S-waves.
- **1D Cubic Bézier Path Deformer**: Shapes `lashes_upper`, `brow_L/R`, and `mouth_lip_open` smoothly along 4 control points (`Y`, `Angle`, `Form`).
- **MultiPendulumChain**: Coupled damped spring-pendulum ODE chain where each child link inherits parent angular velocity/acceleration with configurable `{ length, reaction, damping, stiffness, scale }`.

## 2. Hardware Stencil Masking (`src/engine/webglRenderer.ts`)
Use the existing renderer's `clipBy` pass. For each visible clipped part it checks the mask's visibility and live opacity, clears stencil, writes the mask at reference 1 with color writes off (`u_mode == 2` and `u_alphaCutoff`), then draws the part where stencil equals 1. There is no permanent reference number per eye. Verify each pack's actual masks: sclera → iris and glints, cavity → teeth and tongue, body → neck shadow. Test fully closed lids, one-eye poses, closed lips and a hidden or missing mask.

## 3. Distortion Pitfalls & Fixes

For an existing character, first run the [fixed-camera face grid](../../nb3-live2d-advanced/references/face.md). Preserve the neutral plate, examine contours without the fringe, and separate overall head translation from local nose, lip and jaw motion. Use the character's own screen scale; dimensions below are examples, not universal constraints.

### Pitfall A: Head-Neck Detachment on Large `BodyAngleZ` / `AngleX`
**Symptom**: Rotating the body or leaning the head causes the chin/head to slide sideways off the neck cylinder.
**Root Cause**: Transforming `body_inner` and `head` with separate pivot equations so the head pivot no longer lands on the deformed neck top.
**Fix (Unified `Body → Neck → Head` Forward Kinematics)**:
1. Inspect the neck band in the real `body_inner` mesh. A `16×36` torso is one starting point; distribute rows where curvature changes.
2. Compute torso deformation via a shared helper `evalBodyPointInPlace` used by **both** `body_inner` vertices and the neck base origin.
3. Use `prepareFrameKinematics` to compute the live neck base, head joint and roll once. `applyNeckDeformInPlace` bends the mesh to that joint.
4. Anchor head, face and hair to the same live head joint. Check the join at both shoulders during combined yaw/pitch and body lean.
5. Offset `neck_shadow` dynamically with `AngleX` and `AngleY` (clipped to `body_inner` Stencil).

### Pitfall B: Uncanny Diagonal Eye Warping on Combined `AngleX + AngleY`
**Symptom**: Looking sideways and up/down simultaneously shears the eyes into slanted parallelograms.
**Root Cause**: Applying a linear vertical shear term (`tiltShearY`) proportional to `AngleX * AngleY` across eye vertices, combined with asymmetric lower-lid smile lift.
**Fix**:
1. Remove global linear shear. Local socket depth may produce a height difference under combined pitch and yaw. Do not straighten the eyes by adding a compensating roll.
2. Keep the lid, sclera boundary, crease and highlights aligned throughout a blink and an eyes-closed smile. Render both corners and the path back.
3. Fit showcase angles to the character. In QA also sweep the entire advertised range and hold at intermediate occlusion changes.

### Pitfall C: Cyan LED Wash on White/Light Organic Animal Ears
**Symptom**: White or pastel fluffy ears named `cat_ear_L` / `cat_ear_R` pick up a cyan tint and expose a mismatched "LED Glow" toggle in the UI.
**Root Cause**: `PartRole.CAT_EAR` sets `u_ledGlow` in `webglRenderer.ts`, whose `cyanMask` activates on any high-green/high-blue pixel (including pure white fur), and `deriveRigCapabilities` sets `capabilities.ledGlow = true`.
**Fix**: Name non-cyber organic animal ears `head_fin_L` / `head_fin_R` (`PartRole.HEAD_FIN`) — they share the exact same `ParamCatEarBounce` spring & smile-perk math with zero LED tinting.

### Pitfall D: Unintended Bust Warp & V-Neck / Sailor Back-Collar Occlusion
1. **Bust auto-estimation**: `resolveRigBust()` in `src/characters/parseRig.ts` estimates a default chest deform field whenever `bust` is omitted from `rig.json`. Set `"bust": false` explicitly for petite, flat-chested, male, or loose-uniform characters.
2. **Back-collar neck seam**: For V-neck or sailor uniforms with a visible back-collar lining, keeping the lining on `jacket_torso` (`zIndex 7`) draws it in front of the bare neck (`body_inner`, `zIndex 4`). Split that inner back-collar region into `collar_back` placed behind `body_inner` so the extended neck sits naturally inside the collar.

## 4. Authentic Anime Rendering Conventions (二次元视觉协调)
The current renderer uses secondary passes to keep expressions legible through bangs. Verify them against the art and avoid duplicating baked highlights or shadows. These renderer constants are not per-pack options or universal quality gates:
1. **透眉 (Translucent Brows Over Bangs)**: After drawing `hair_bangs`, draw a second pass of `brow_L` and `brow_R` on top of bangs at **`alpha = 0.68`** so raised/furrowed brows always read cleanly.
2. **透眼 (Translucent Upper Lashes Over Bangs)**: Draw a subtle second pass of `eye_L_lashes_upper` and `eye_R_lashes_upper` over `hair_bangs` at **`alpha = 0.28`** so eye contours stay crisp behind hair strands.
3. **Dynamic Bangs Cast Shadow (`u_mode == 3`)**: Immediately after `face_base` (and before eyes/brows), render `hair_bangs` in a tinted multiply/shadow shader mode (`u_mode == 3`, soft cool-indigo tint, low opacity, offset downward/sideways by `AngleX / AngleY`) clipped onto `face_base` to cast realistic forehead shadows.

## 5. Coupled Pendulum Tuning (`src/engine/physics.ts`)
Inspect the actual `MultiPendulumChain` instances in `physics.ts` (custom WebGL springs, not Cubism Physics3 JSON). The solver clamps dt to 0.001–0.05 seconds. See [inertia checks](../../nb3-live2d-advanced/references/inertia.md) for phase-matched rest controls, armature versus visible motion and 30/60 Hz comparisons.
- `hairFrontChain` (1-link bangs), `hairSideChain` (2-link mid+tip cascade), `hairBackChain` (2-link fluffy S-wave)
- `ahogeChain` (low damping `3.6`, high reaction `1.45` for springy bounce)
- `catEarChain` (stiff metallic spring `stiffness: 88`)
- `eyeJellyXChain` / `eyeJellyYChain` (driven by gaze velocity + head acceleration; drives glossy iris highlights)
- `lashWiggleChain` (high-frequency `stiffness: 120` outer lash micro-wiggle on blink)
- `skirtChain` (heavy cloth `length: 1.45, stiffness: 32`), `ribbonChain` (2-link whip `damping: 3.1`), and `whaleTailChain` (3-stage coupled S-wave along `pivot → bounds center` for any `whale_tail*` animal tail)
- Automatic blink, breathing and LED pulse are separately gated. The solver has ambient breeze, and the eye/lash response includes a shared blink driver; test an isolated wink both with and without secondary motion.
