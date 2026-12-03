# P2 reference audit

Audited before modifying application code. The reference is pinned to `60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0`.

- [Shader and WebGL driver](https://github.com/HafizHussain24/Tedx/blob/60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0/src/shader/HeroShader.js). Inline GLSL ES 3.00 strings `VS_IMAGE`, `VS_PASS`, `FS_IMAGE_DEPTH`, `FS_FBM`, and `FS_DITHER`. Custom WebGL 2, with Vite 6 for tooling.
- [App bootstrap](https://github.com/HafizHussain24/Tedx/blob/60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0/src/main.js) creates the shader on DOMContentLoaded and calls `setCharacter` with the default subject in [speakers.js](https://github.com/HafizHussain24/Tedx/blob/60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0/src/config/speakers.js). The standalone historical HTML file is outside this execution path.
- The active texture pair is `public/assets/ravi_portrait.webp` (RGB WebP, SHA-256 `4586578fae761bd7e6ca2cd1a6ead193c1caf92f668cdc516baf4b52e8d0724d`) and `public/assets/ravi_depth.png` (PNG without alpha, SHA-256 `1e6a7faf9743094bb1451b3c0274a9be8b1d51f245d2ad8db5f4696a71cc5f47`), both 2326×1290. The depth luminance and its texture-edge mask define the silhouette. The optional procedural depth generator and the two alternate portrait/depth JPG pairs belong to the upload and switcher paths. The intro's logo and tear assets belong to its separate canvas.

## Uniforms

Defaults below describe the running default subject. `render` uploads each uniform; the Updater column identifies its source. Both vertex shaders have zero uniforms.

| Pass | Uniform | Type | Default or range | Updater | Visible role |
| --- | --- | --- | --- | --- | --- |
| Portrait | `uSourceImage` | sampler2D | Unit 0, Ravi WebP | `setCharacter` | Portrait colour |
| Portrait | `uDepthMap` | sampler2D | Unit 1, Ravi PNG | `setCharacter` | Two-step depth lookup, silhouette and light spill |
| Portrait | `uResolution` | vec2 | Full backing dimensions | `resize`, FBO A | Cover aspect and circular aura sampling |
| Portrait | `uMousePos` | vec2 | (.5,.5) | Window pointer UV, Y flipped, .08 lerp per RAF | Parallax translation, tilt and small glow displacement |
| Portrait | `uExposure` | float | −.5 → 0 in .8 s | Appear quartic | Dark-to-normal portrait exposure |
| Portrait | `uOpacity` | float | 0 until .1 s, → 1 at .6 s | Appear out-quartic | Scales composite and alpha together |
| Portrait | `uScale` | float | 1.25 (constructor 1.05) | Subject config / tweak UI | Cover zoom about UV centre |
| Portrait | `uOffset` | vec2 | (0,0) | Config / vertical slider | Portrait and glow registration |
| Portrait | `uHover` | float | 0 → 1 | .06 hover lerp | Declared without a GLSL read in this pass |
| Portrait | `uHoverShift` | float | .12 × (.2 + .8 × hover) | Config / slider and hover lerp | Translation amplitude |
| Portrait | `uTiltAmount` | float | .20 × (.2 + .8 × hover) | Config / slider and hover lerp | Depth-weighted offset amplitude |
| Portrait | `uBackglowIntensity` | float | 1.15 | Config / slider | Aura and rim intensity |
| Portrait | `uBackglowRadius` | float | 1 | Config | Spread of 24 jittered depth samples |
| Portrait | `uGlowCenter` | vec2 | (.50,.58), constructor (.50,.65) | Subject config | Spotlight behind upper figure |
| FBM | `uTexture` | sampler2D | Unit 0, FBO A | Portrait pass | Samples colour and alpha with warped UV |
| FBM | `uTime` | float | Starts at 0 | Integrates speed (.35 → .12 over .9 s) × dt × 24 | Upward drift and noise evolution |
| FBM | `uMixRadius` | float | 1 → .44 in 1 s | Appear cubic | Warped region contracts around the figure |
| FBM | `uMousePos` | vec2 | (.5,.5) | Window pointer UV, Y flipped, .03 lerp per RAF | Moves warp falloff |
| FBM | `uResolution` | vec2 | Floor(.75 × full dimensions) | `resize`, FBO B | Aspect of the FBM field |
| FBM | `uIntensity` | float | 1 | Config / slider | Displacement strength |
| FBM | `uHover` | float | 0 → 1 | .06 hover lerp | Warp spread, strength and tracking |
| FBM | `uFbmMouseFollow` | float | .08 | Config / slider | Additional mouse tracking on hover |
| Dither | `uTexture` | sampler2D | Unit 0, FBO B | FBM pass | Warped colour and coverage |
| Dither | `uTime` | float | Starts at 0 | Integrates .5 × dt × 24 | Integer phase offsets the PCG/Fibonacci noise |
| Dither | `uDitherAmount` | float | .85 | Config / slider | Mix with .08-step stochastic quantization |

Constructor `mouseMomentum` and subject `parallaxStrength` are stored without being read by the render path. The existing pointer mechanism is parallax and moving distortion falloff. The startup opacity is time-driven and global. There is no exposed speckle reveal or bottom-up dissolve.

## Render setup

The four interleaved position/UV vertices are drawn as a clip-space triangle strip. There is no camera, transform matrix or scene library. `getCoverUV` uses the current viewport aspect and applies subject scale/offset afterward. CSS fixes the canvas to the full viewport. The original viewport uses floor(CSS size × min(device DPR, 1.5)). Portrait draws to a full-size RGBA8 FBO and warp to a .75-scale RGBA8 FBO. Textures and FBOs use LINEAR and CLAMP_TO_EDGE, with no mipmaps. Source RGBA uploads use `UNPACK_FLIP_Y_WEBGL` and browser-default colour conversion. There is no explicit colour-space transform, tone map or blending. The default framebuffer uses `alpha: false`, `premultipliedAlpha: false`, and `antialias: false`. The final pass writes opaque black below its coverage/RGB thresholds and forces alpha to one elsewhere. The vignette is CSS above the raw shader canvas.

`setCharacter` starts RAF when both inputs have loaded, timestamps the appear sequence, and leaves rendering active. The driver clamps dt to .1 s and uses 1/60 s on its first RAF. Mouse coordinates are viewport-relative. Mouse leave eases hover to zero; the UV target remains at its last position. The original touch handlers set UVs while dragging and ease out on touchend.

## Golden capture

Run the original checkout with `npm ci` and `npm run dev -- --host 127.0.0.1 --port 3198 --strictPort`. Capture the original default subject directly from its WebGL drawing buffer at a 640×400 viewport and DPR 1. This excludes the reference's DOM, intro and CSS vignette. Sample the portrait clock at 0, 1, 2 and 4 s and the pointer at (192,160), (320,192) and (448,224) at 2 s. A 60 Hz replay advances the original driver in Chromium, drawing the requested frame to avoid coupling the fixture to SwiftShader throughput.

The checkout was clean after the run. Vite 6.4.4 served its own app and loaded both original asset URLs. The seven files are [t0](golden/t0.png), [t1](golden/t1.png), [t2](golden/t2.png), [t4](golden/t4.png), [pointer-left](golden/pointer-left.png), [pointer-middle](golden/pointer-middle.png), and [pointer-right](golden/pointer-right.png). The first frame is black because the original opacity ramp starts at 0.1 s. The reproducible capture command is `node scripts/capture-hero-reference.mjs http://127.0.0.1:3198/`.
