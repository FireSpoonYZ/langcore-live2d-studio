---
name: nb3-live2d-studio
description: >-
  End-to-end production workflow for creating a zero-SDK WebGL2
  Live2D character and interactive Studio (desktop + mobile) from a character
  reference sheet using Nano Banana 3 layer decomposition, Bézier FFD & Stencil
  masking, custom pendulum physics, local MediaPipe face tracking,
  Playwright visual QA, and Cloudflare Workers Static Assets deployment. Use when
  the user wants to build, rig, visually test, package, or deploy a web
  Live2D avatar/studio from scratch or adapt an existing character design.
  If the user likes the finished character, you may offer a paste-ready
  reply for the Community Workshop at discussions/49. That offer is a
  suggestion. Post it only when they ask.
---

# Nano Banana 3 → Web Live2D Studio Workflow

Build an authorized character pack or a zero-SDK WebGL2 Studio, verify the result on desktop and mobile, and package it for the requested target. External generation and public deployment are separate decisions.

## Choosing Your Scope

- **Polishing an existing character**: Reproduce the worst motion first. Use [nb3-live2d-advanced](../nb3-live2d-advanced/SKILL.md) for controlled face, acting, tracking, inertia and contact checks. Keep working art, user calibration and pack contracts. No generator or Studio rebuild is required for diagnosis.
- **Adding a new character to this Studio repository**: Complete **Phase 1** (preserve the master, split or reuse parts as needed, `rigkit` `schema: 2` pack extraction), wire a decoupled pack (`src/characters/<id>/pack.json` + `public/characters/<id>/` + `npm run check:packs`) or package a zero-deploy GitHub repo (`?pkg=owner/repo`), then verify with **Phase 5** (Playwright QA). Do not rebuild core Phases 2–4 or hardcode character IDs in `src/`.
- **Building a standalone Studio from scratch**: Follow all 6 phases in order.

## End-to-End Pipeline

For a new standalone Studio read each phase's reference first. Existing LangCore packs reuse the current engine; do not rebuild it or publish by default.

### Phase 1: Preserve the illustration and prepare movable layers
1. Establish a master from original or authorized art. Preserve the expression, asymmetry, line weight, palette and effective detail. Pick three identity cues and one intended motion. Record the canvas transform. Keep the existing pose when viable; use a neutral design sheet only when needed.
2. Keep usable layers. For a **new flat illustration**, the [four-pass starter](./references/nb3-batch-split-template.md) is the default batch option only when external processing and cost are approved. Use an environment key and a new output directory; review the registration log and restack before reusing a result. Otherwise use local separation or authorized manual patches; do not upload private material, request secrets in chat or force regeneration.
3. Choose layers by motion, occlusion, lighting and contact. The 47-part table is an example, not a quota. Before scaling up, prototype the face, neck and one representative moving material. Repair only missing surfaces, compositing original strokes back outside the edit mask.
4. Verify actual transparency, seams on dark and light backgrounds, and unchanged landmarks. Compare the master, static restack and neutral runtime frame at matched scale. A padded or inpainted layer's bounds need not match the whole master.
5. Run an automated pixel-aligned extraction script (`pngjs`, layers through `extractLayerAlpha` and `createAtomicPackWriter` from `scripts/rigkit/index.mjs`) to pass native alpha through or key green fallbacks, separate the required face, hair and cloth parts, crop with padding, and emit `public/characters/<id>/rig.json` with **`schema: 2` canvas-pixel pivots** and `zIndex` ordering (back up existing files before `commit()` replaces the target directory; restore `LICENSE.md` and non-generated assets afterwards, then verify `npm run check:packs`). Legacy standalone `public/model/rig.json` (`schema: 1` normalized `[0..1]` pivots) remains supported for single-model forks.
- [Batch guide](./references/nb3-batch-split-template.md) · [Part IDs, registration and extraction](./references/nb3-part-decomposition.md).

### Phase 2: Zero-SDK WebGL2 Rig, Secondary Motion & Anime Rendering
1. Implement `bezierWarp.ts` (4×4 Cubic Bézier surface FFD + 1D Cubic Bézier path deformer + `MultiPendulumChain`).
2. Implement `webglRenderer.ts` with WebGL2 Hardware Stencil Buffer masking (`sclera` → iris/highlights, `mouth_cavity` → tongue/teeth, `body_inner` → `neck_shadow`).
3. Enforce unified **`Body → Neck → Head` Forward Kinematics** (`evalBodyPointInPlace`, `applyNeckDeformInPlace`, shared head pivot) with enough mesh rows across the neck to prevent head-neck detachment at large body tilts.
4. Avoid global diagonal shear across individual eyes; preserve intended socket depth, lid closure and readable gaze at compound angles. Check the real clip boundaries and fringe cast. The current renderer's over-bangs alpha values are implementation details, not art requirements.
5. Wire `physics.ts` with custom spring chains (hair mid/tip cascades, ahoge, cat ears/headgear, 2D eye jelly X/Y, outer lash micro-wiggle, skirt, dangling ribbons, sleeves, and optional `whale_tail` S-wave tail). For organic/white animal ears, use `head_fin_L/R` instead of `cat_ear_L/R` to get identical bounce without cyber LED cyan tinting; set `"bust": false` in `rig.json` when auto-estimated chest deformation does not suit the design.
- Complete math, shader passes, and distortion pitfall fixes: [references/webgl2-rig-physics-anime.md](./references/webgl2-rig-physics-anime.md)

### Phase 3: Local ARKit 52 Face Tracking & Privacy Mode
1. Bundle MediaPipe Vision WASM + `face_landmarker.task` locally under `public/mediapipe/` (zero runtime CDN dependencies).
2. Verify neutral calibration, per-eye closure, reopening and lip seal after filtering. Compare direct parameters with actual mapped inputs; do not stack smoothing on top of existing One-Euro filters. Test microphone lip-sync separately.
3. Implement **Privacy Mode (隐私点云模式)**: hide raw RGB `<video>` and render a dark cyan/green facial landmark wireframe instead.
4. Always trigger UI telemetry sync immediately whenever `faceDetected` flips (never throttle boolean edge transitions behind a slow UI timer).

### Phase 4: Minimal Professional Studio UI (Desktop + Mobile)
1. Strictly follow **Material Design 3** surface tokens + **Apple HIG** frosted glass. Keep chrome ultra-clean: no redundant top-left logos, no verbose technical subtitles/badges, and no decorative colored dots inside expression pills.
2. Desktop (`>= 1024px`): floating top mode toolbar + left expressions & tracking dock + right tabbed inspector (`参数 / 图层 / 物理`) + bottom zoom/FPS pill.
3. Mobile (`< 1024px`): dedicated `MobileStudioChrome.tsx` with safe-area top bar, 5-tab MD3 bottom dock, non-blocking translucent bottom sheet (`max-height: 42dvh`, swipe-down dismiss, no backdrop dim), persistent mounted `<video>` container (visible as compact top-right PiP **only** when `telemetry.active`), gentle auto-framing lift (`panYOffset: 0.08–0.10`, `zoomAdd: 0`), and native multi-touch gestures (1-finger look-at/pan, 2-finger pinch-zoom/pan, double-tap reset).
- UI tokens, tracking architecture & mobile interaction checklist: [references/studio-ui-tracking-mobile.md](./references/studio-ui-tracking-mobile.md)

### Phase 5: Automated Visual QA & Showcase Verification
1. Build with Vite (`base: './'`) and follow [platform-specific WebGL QA](./references/packaging-qa-cloudflare.md). Also replay a fixed-camera turn, asymmetric blink, continuous phrase and stop/reversal on the real pack.
2. Open `?char=<id>` (or `?pkg=owner/repo`), pre-set first-visit `localStorage` keys (`live2d-studio-tour-done`, `live2d-studio-bgm-consent`, `live2d-studio-qq-support-seen`) so onboarding modals do not block clicks, stub optional `/api/presence` & `/api/iphone/status` routes on bare static servers, and capture + **visually inspect** screenshots (`read_file`) across:
   - Desktop `1440×900` (neutral, expressions, extreme head/body poses, wireframe)
   - Mobile `390×844` @ 2x touch (home, expression sheet open, dark mode tracking idle, active privacy PiP)
3. Gate every release on: **0 console errors**, **0 page errors**, **0 failed asset requests**, no head-neck detachment, no diagonal eye warping, no top-bar ear/ahoge clipping, and no idle PiP overlap.

### Phase 6: Self-Contained Packaging, Zero-Deploy `?pkg=` & Cloudflare Deployment
1. **Zero-deploy sharing (only if explicitly requested and redistribution is permitted)**: Publish a public GitHub repo using `Misakago/langcore-live2d-package-template` (`langcore.json` schema 1, `characters/<id>/pack.json` with `assetBase: "."`, `rig.json` with `parts/<id>.png`, `avatar.png`, `LICENSE.md`) and share `https://langcore-live2d-studio.togetherconsider.workers.dev/?pkg=<owner>/<repo>` (tracks `main`, or pin `@v1.0.0` for immutable jsDelivr caching).
2. **Self-contained bundle**: Build and verify a local archive with relative paths. Remote packages, external services and optional network features are not offline assets.
3. **Cloudflare Workers Static Assets** (only when deployment is explicitly requested): Configure `config/wrangler.jsonc` (`assets.directory` pointing at `dist/`, `not_found_handling: "single-page-application"`, current `compatibility_date`), run `npm run deploy`, then smoke-test the live URL (`/` + `rig.json` + a part PNG + `mediapipe/face_landmarker.task`) for `HTTP 200`.
- Packaging, QA scripts, demo recording & Cloudflare deploy commands: [references/packaging-qa-cloudflare.md](./references/packaging-qa-cloudflare.md)

## Optional suggestion: 创意工坊 (Community Workshop)

The six phases above are the production workflow. Offering a workshop reply is a suggestion you can make after the user likes the result.

The workshop indexes characters made with this repo: https://github.com/Misakago/langcore-live2d-studio/discussions/49

When the user likes a running character (local demo or deployed URL), you may include a reply they can paste. Useful fields: character name, model or agent used, one link (demo, repo, or post), one still they have rights to share, and their name or handle for credit. One sentence pointing at the thread is enough. Post that reply only when they explicitly ask.

If a phase failed, suggest a Character remake issue: https://github.com/Misakago/langcore-live2d-studio/issues/new?template=04-character-remake.yml

## Non-Negotiable Quality Gates

| Check | Requirement |
|---|---|
| **Self-containment** | Local distribution: relative URLs, local MediaPipe, system fonts, no remote runtime asset dependencies. Test opt-in remote packages separately. |
| **Anatomy integrity** | Unified `Body→Neck→Head` FK; no head-neck shear; no eye diagonal shear on `AngleX + AngleY` |
| **Illustration fidelity** | Matched neutral restack, preserved strokes, readable intermediate silhouettes and face relief, sealed eyelids/lips, no unintentional ghosting. |
| **Studio minimalism** | Zero redundant top-left logo, zero verbose subtitles/badges, zero decorative dots in buttons |
| **Mobile ergonomics** | `100dvh`, `viewport-fit=cover`, non-blocking `42dvh` sheet, gentle `0.08–0.10` lift, idle PiP hidden (`1×1 opacity: 0`) |
| **Security & hygiene** | Never store API keys in repo/scripts; scrub `.DS_Store` before zip/deploy |
