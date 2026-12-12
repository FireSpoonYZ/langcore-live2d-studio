# Nano Banana 3 Character & Motion-Driven Decomposition

> Reuse authorized layers first. For flat art with permission to process externally, see the [four-pass starter](./nb3-batch-split-template.md); otherwise work locally. Inventory holes at maximum reveal, not just at rest.

## 1. Master Reference Sheet Rules
Preserve the approved master. A front neutral sheet (e.g. `864×1152`, 3:4) is a convenient design option, not a forced conversion. Lock the canvas transform and verify actual sampling density in the tightest delivery crop. Keep the existing expression, lighting, silhouette, markings and asymmetric details.
- **Vertical headroom for mobile framing**: The Studio's mobile stage defaults to `zoom: 1.92, panY: 0.04` plus a `+0.10` sheet lift, calibrated for `eyeY / canvasHeight ≈ 0.24–0.28`. Full-body head-to-toe sheets tightly framed in `864×1152` often place eyes around `0.18`, which clips ahoge/ears/eyes behind the mobile top bar when a bottom sheet opens. Either leave generous top headroom on the master sheet, or place the unscaled `864×1152` coordinates inside a slightly larger `3:4` logical rig canvas (e.g. `996×1328` with top/side pixel offsets, zero texture resampling) so `eyeY / H` lands near `0.24–0.28`.
- Request a native transparent RGBA PNG for isolated pieces. Check the returned file rather than trusting a prompt to determine encoding or alpha.
- Use `#00FF00` chroma green only as the fallback (§3.2), for backends that return opaque RGB images. Avoid white backgrounds entirely: they cannot be keyed off white clothing or skin highlights.

## 2. Example 47-part hierarchy (`zIndex 0..46`)

Keep the IDs and roles read by the target runtime. Select only components this character needs, and split more when motion exposes a hidden surface or changes depth order. Check actual draw order and masks.

| zIndex | Part ID | Group | Mesh (`cols×rows`) | Purpose & Rigging Role |
|---:|---|---|---|---|
| 0 | `back_hair` | `hair` | `16×14` | Back hair silhouette; Two-stage back-hair response (optional `whale_tail` behind it for animal tails: 3-stage spine S-wave along `pivot → bounds center`) |
| 1 | `ribbon_R` | `accessory` | `6×12` | Rear dangling ribbon; Two-link ribbon response |
| 2–3 | `arm_R`, `arm_L` | `body` | `10×14` | Independent shoulder-pivoted arms/sleeves tucked behind torso (for V-neck/sailor collars with a visible back lining, place `collar_back` behind `body_inner` so it never occludes the neck) |
| 4 | `body_inner` | `body` | `16×36` | High-density torso, neck & legs (36 rows ensures smooth 3-tier neck bend) |
| 5 | `neck_shadow` | `body` | `6×4` | Dynamic jaw shadow clipped onto `body_inner` via Stencil |
| 6 | `skirt_pleated` | `body` | `16×14` | Independent cloth skirt with heavy pendulum sway & flare |
| 7 | `jacket_torso` | `body` | `14×12` | Outer jacket/vest with chest breathing & depth parallax |
| 8–10 | `strap_R`, `strap_L`, `hip_pouch_ribbon_L` | `accessory` | `4×12`–`10×16` | Dangling straps, bags, tags with secondary inertia |
| 11–12 | `cat_ear_R`, `cat_ear_L` (or `head_fin_R`, `head_fin_L`) | `accessory` | `6×6` | Headgear/ears with spring bounce + smile perk. **Note:** `cat_ear_*` activates cyber LED glow (`u_ledGlow`), which tints white/light fur cyan and shows an LED UI toggle — use `head_fin_R`/`head_fin_L` for organic animal ears |
| 13–14 | `ear_R`, `ear_L` | `head` | `4×4` | Independent ears with **negative X parallax** (tuck behind cheeks on yaw) |
| 15 | `face_base` | `head` | `14×14` | Clean earless, featureless face base (4×4 Bézier cheek puff + jaw) |
| 16 | `nose` | `face` | `2×2` | Independent nose tip; verify relief relative to sockets, lips and chin |
| 17–18 | `eye_R_sclera`, `eye_L_sclera` | `face` | `8×4` | **Stencil Mask** for iris & highlights |
| 19–20 | `eye_R_iris`, `eye_L_iris` | `face` | `6×6` | Iris bound to gaze X/Y + liquid Eye Jelly physics |
| 21–24 | `eye_*_highlight_sub`, `eye_*_highlight_main` | `face` | `4×4` | Dual glossy highlights with low-damping jelly bounce |
| 25–26 | `eye_R_starry`, `eye_L_starry` | `face` | `4×4` | Toggleable starry-eye overlay for excited/wow expressions |
| 27–28 | `eye_R_lashes_lower`, `eye_L_lashes_lower` | `face` | `6×2` | Lower lashes lifting smoothly (`-4.2px`) on smile/squint |
| 29–30 | `eye_R_lashes_upper`, `eye_L_lashes_upper` | `face` | `8×4` | Upper lashes (1D Bézier path deform + outer wing wiggle + `透眼` pass) |
| 31–32 | `eye_R_crease`, `eye_L_crease` | `face` | `6×2` | Double eyelid crease folding on blink |
| 33–34 | `eye_R_closed`, `eye_L_closed` | `face` | `8×4` | Closed-eye line art cross-faded by openness and smile; keep enabled at runtime |
| 35 | `mouth_cavity` | `face` | `8×6` | **Stencil Mask** for mouth interior |
| 36–37 | `mouth_tongue`, `mouth_teeth` | `face` | `6×4`, `6×2` | Tongue & upper teeth clipped inside `mouth_cavity` |
| 38–40 | `mouth_lip_open`, `mouth_pout`, `mouth_closed` | `face` | `8×6`–`8×4` | Open A/I/E lips, dedicated O/U `mouth_pout`, and closed smile line |
| 41–42 | `brow_R`, `brow_L` | `face` | `8×2` | Cubic Bézier brows (Y, Angle, Form + `透眉` over-bangs pass) |
| 43–44 | `hair_side_R`, `hair_side_L` | `hair` | `10×14` | Independent framing side locks (Two-link pendulum) |
| 45 | `hair_bangs` | `hair` | `14×12` | Front bangs + crown hair (Single-link pendulum + forehead cast shadow) |
| 46 | `ahoge` | `hair` | `6×6` | Independent high-bounce ahoge spring |

## 3. Nano Banana 3 Generation Strategy
1. **Pixel-Locked Inpainting / Isolation**: Always pass the canonical front master image as the visual reference when generating each component group (clean earless face, back hair, bangs, side locks, jacket, pleated skirt, inner body + extended neck, arms/sleeves, dangling accessories, AIUEO mouth kit).
2. **Inpaint Under-Layers Generously**:
   - Extend the neck beyond the union of exposed areas under pitch, combined angles and body turns; verify against a contrasting background.
   - `face_base` must have clean skin behind bangs, eyes, brows, and mouth.
   - `back_hair` must fill behind the neck and shoulders continuously.
3. **Local repairs**: Preserve unchanged pixels, fix one damaged surface at a time and test the restack. Never assume a subagent, provider key or permission to upload art.

### 3.1 Primary: native transparent RGBA PNG + full-canvas coordinate lock
Adapt these example blocks to the real canvas or local crop. Transparent output is a request, not a guarantee. Keep placement landmarks even when the backend promises registration.

```text
Output: a PNG with a completely transparent background and a true alpha channel.
Everything outside the requested part must be fully transparent (alpha 0).
No checkerboard grid pattern, no solid white, black, grey or green background,
no drop shadow, no ground shadow, no frame or border.

Canvas lock: preserve 100% of the exact full-canvas 3:4 framing of the reference image
(864x1152), with the same pixel coordinates, scale and empty margins.
Do not crop, zoom, resize, rotate or recenter the part; it must sit exactly where it sits
in the reference so it can be stacked back onto the master sheet without moving.
```

Example layer prompt (front bangs):

```text
Using the attached front master sheet as the exact reference, draw ONLY the front bangs and
crown hair of this character, in the same anime cel shading and dark lineart.
Remove the face, eyes, ears, side locks, back hair and body completely.
<transparent block>
<canvas lock block>
```

Verify every returned file before rigging. Keep the unmodified sources and reject failed patches:
1. **It is really a PNG with alpha.** The saved file ends in `.png`, starts with the PNG signature (not `FF D8 FF`, which is JPEG under any name), and `hasNativeAlpha(png)` from `scripts/rigkit/index.mjs` is `true` (exterior pixels have `alpha == 0`). `loadRequiredPng` throws on JPEG data.
2. **No painted checkerboard.** Inspect the edges on dark and light backgrounds. `detectFakeCheckerboard` is a heuristic; `extractLayerAlpha` passes sheets meeting the native transparency threshold through first, so it cannot rule out painted grid pixels inside those sheets.
3. **Registration**: Use corresponding visible landmarks and a held-out stroke; compare at the intended render scale. Check local contours, not a small part's alpha bounds against the entire master. Preserve separate high-resolution details. Re-register rigid drift; redraw only damaged shapes.

### 3.2 Fallback: `#00FF00` chroma green
Use this only when the backend returns opaque RGB images even with the §3.1 prompt. Replace the transparent block with:

```text
Background: one flat, perfectly uniform pure chroma green #00FF00 filling the whole canvas.
No gradient, no shadow, no green reflected onto the character, and no green anywhere on the character.
Output as a lossless PNG.
```

Keep the canvas lock block. If the tool still saves a `.jpg`, convert it to PNG first (`loadRequiredPng` rejects JPEG data so this cannot happen by accident); `chromaKeyGreen` unmixes the JPEG fringe (dark olive next to black lineart, dark teal next to blue lineart), but edges stay softer than a native RGBA sheet. Never use the green key on characters with green hair or clothing: pick another chroma color or go back to §3.1.

## 4. Automated Rig Extraction (`scripts/recipes/<id>.recipe.mjs` & `rigkit`)
Write a deterministic Node + `pngjs` recipe script using `scripts/rigkit/index.mjs` that:
1. Validates inputs upfront with `assertSourcesExist`, loads each sheet with `loadRequiredPng`, and runs `extractLayerAlpha(png, { mode: 'native', label })` (or `mode: 'auto'` if falling back to `#00FF00` chroma-green). Inspect for residual painted grids even on files accepted by the alpha heuristic.
2. Maps generated sub-sheets into the actual logical canvas. Apply the same transform to crop positions, pivots, and anchors.
3. Extracts facial micro-layers cleanly (separating sclera, iris, dual highlights, upper/lower lashes, crease, closed lids, mouth cavity/teeth/tongue/lips). **Avoid hardcoding blue-eye heuristics** (`b - r > 32` in legacy `scripts/process_rig.mjs` misses purple, red, green, or amber irises): match the character's dominant iris channel, clamp the sclera top edge strictly below the upper lash arch with 3-tap median smoothing (eliminates upward spikes and white pinholes inside thick lashes), and fill iris color behind separated highlights so Eye Jelly bounce leaves no holes.
   - **Do not hide driven parts just to clean up the static preview.** In `registerPart`, use `includeInSanity: false` for alternate art such as closed lashes or the open mouth. Keep runtime `visible` on and set the intended nonzero base opacity. At high Funnel/Pucker the renderer fades from the cavity to `mouth_pout*`. Verify the [actual rendered controls](../../nb3-live2d-advanced/references/face.md), not just the presence of the PNGs.
4. Crops every part with padding and commits via `createAtomicPackWriter(targetDir, packId, width, height)` to `public/characters/<id>/parts/<id>.png`, `avatar.png`, and `public/characters/<id>/rig.json` (`schema: 2` pixel-coordinate pivots, relative `./characters/<id>/parts/<id>.png` paths; set `"bust": false` for petite/flat-chested/loose-uniform designs so `resolveRigBust()` does not auto-estimate a chest warp).
5. **Protect existing packs**: Use an isolated output directory or retain a verified backup first. `commit()` replaces the entire directory, including non-generated files. Restore the authorized `LICENSE.md` and any other required files after the swap. Register `src/characters/<id>/pack.json` with 5-language `i18n`, then verify `npm run check:packs`.
6. Compares master → z-ordered restack → actual neutral render. Inspect eye/mouth crops, light and dark backgrounds, then moving occlusion at intermediate angles.
