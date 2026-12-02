# Existing hero prototype

## Project and dependencies

The inspected source is the linked repository's `main` branch at `60d1eb9`. It is a Vite 6 project with an HTML entry point, CSS, and native JavaScript modules. Vite is its only direct package dependency and the lockfile resolves it to 6.4.4. The runtime uses WebGL2, Canvas 2D, and Web Audio directly. The stylesheet imports Plus Jakarta Sans and JetBrains Mono from Google Fonts. The locked prototype builds with Vite. [Pinned source](https://github.com/HafizHussain24/Tedx/tree/60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0)

## How it renders

- `src/main.js` mounts a fullscreen WebGL2 canvas behind the HTML hero, navigation, and speaker panel. It loads a portrait and matching grayscale depth map, updates the active preset, and passes eased mouse and touch position to the renderer.
- `HeroShader.js` runs three GLSL ES 3.00 fragment passes over fullscreen quads. The first samples the portrait and depth map, offsets both with pointer-driven parallax, and composites a silhouette and rim light. The second warps the image with animated fractal noise at 75% render resolution on each axis. The third applies time-varying dithering and grain, then writes to the canvas. The renderer caps device pixel ratio at 1.5. [Shader source](https://github.com/HafizHussain24/Tedx/blob/60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0/src/shader/HeroShader.js)
- An independent Canvas 2D overlay runs a roughly 12.6-second space sequence, then opens a tear onto the already mounted hero. It has a skip button and keyboard shortcuts, session-based skipping, and a reduced-motion bypass for the intro. `IntroAudio.js` synthesizes the intro cues. A separate Web Audio class supplies the optional ambient drone. [Intro source](https://github.com/HafizHussain24/Tedx/blob/60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0/src/components/AnomalyIntro.js)

## Assets

| Files | Role in the prototype |
| --- | --- |
| `logo-white.png`, `logo-black.png` | Transparent logo variants, both 1815 × 440. The HTML uses the white variant. |
| `ravi_portrait.webp`, `ravi_depth.png` | Default portrait and depth pair at 2326 × 1290. The root-level `portrait_ravi.webp` and `portrait_depth.png` duplicate these files byte for byte. |
| `speaker1_*.jpg`, `speaker2_*.jpg` | Two alternate portrait and depth pairs at 1376 × 768. All three demo portraits are opaque. |
| `ref_tear1.jpeg`, `ref_tear2.jpeg` | Reference images with no imports in the Vite entry point. |
| `tedx shader.html` | Standalone shader study outside the Vite entry point. It loads its portrait and depth pair from an external CDN. |

## What can carry forward

- Prototype with the portrait/depth pairing, eased pointer input, a single restrained distortion pass, and variable render resolution. The current per-pixel glow and repeated noise passes need profiling before carrying them into the live hero.
- Reuse the idea of a session-aware, keyboard-skippable handoff. The planned logo-to-figure loader needs an approved alpha cutout, a logo source, real asset progress, and its own timeline.
- The upload flow's procedural depth utility combines a face-centered radial mask and image luminance. It is useful for lab previews. A production portrait needs a deliberate depth map if it uses parallax.
- The source credits an external shader reference and the inspected revision includes no license file. Confirm reuse rights for source and artwork before carrying them forward. The new app uses its own minimal scaffold.

## Placeholders and engineering gaps

- Speaker profiles, talk titles, sessions, portraits, event copy and date, and ticket destinations are demo content. The fragment links have no matching sections, and the speaker exploration button has no handler.
- The upload modal, shader sliders, preset switcher, and intro replay are prototype controls.
- WebGL2 initialization throws when unavailable. The shader keeps rendering after the intro, including in reduced-motion mode. Its teardown releases framebuffers and textures but leaves listeners, GL programs, and vertex resources in place. A React integration needs a static image fallback, motion handling, and lifecycle cleanup.

## Baseline · 3 December 2026

Captured the unmodified production build of revision `60d1eb9` after the intro finished. Both images show demonstration copy and artwork. [Desktop, 1440 × 900](audit/prototype-1440.jpg) · [Mobile, 390 × 844](audit/prototype-390.jpg)

| Viewport | First contentful paint | Largest contentful paint | Portrait textures ready | Intro overlay gone | CLS |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1440 × 900 | 1.51 s | 1.51 s | 1.69 s | 14.71 s | 0.002 |
| 390 × 844 | 0.53 s | 0.53 s | 0.69 s | 14.59 s | 0.000 |

**Measurement conditions.** One fresh browser context per viewport in headless Chromium 159.0.8154.6 on macOS 26.0.1, local HTTP, no imposed CPU or network throttling, software WebGL permitted. Desktop ran at DPR 1. The mobile context used touch emulation and DPR 3, with the shader capping backing resolution at 585 × 1266. Browser performance entries supplied paint times and layout shift. A per-frame observer recorded the first observed shader-ready flag and the first frame with the overlay hidden. The texture-ready flag precedes visible access to the hero. External fonts and host load can affect these single-run measurements. Physical-device frame rate, 4G performance, and field Web Vitals remain unmeasured.

**Crop.** The default 2326 × 1290 texture uses centered cover-fit UV coordinates, scale 1.25 and zero vertical offset. At rest that samples roughly the central 71% of the source width on desktop and 20% on mobile. In both cases the vertical span is about 80%. The desktop figure overlaps the text column. On mobile the face fills the width behind the text and the top booking control clips at the right edge. The approved original portrait needs its own art-directed focal point, shared by the static image and the final particle positions.

**Reuse decision.** Keep the demo available at its pinned revision. Its depth map and pointer smoothing provide a starting point for a lab experiment once the team supplies the subject. Use native HTML, CSS, scroll, and cursor for the public baseline. The scaffold already includes optional motion and rendering packages. This audit provides no need for a framework migration or another runtime dependency. Compare the cost of any future GPU opening against the approved static hero.

## Asset follow-up

The full clone of [HafizHussain24/Tedx](https://github.com/HafizHussain24/Tedx) has two remote branches, `main` and `intro-test`. Both point to `60d1eb9`. Their tracked history contains no SVG lockup or standalone alpha cutout.

| Role | File | How the current implementation uses it |
| --- | --- | --- |
| Dark-background lockup | [logo-white.png](https://github.com/HafizHussain24/Tedx/blob/60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0/public/assets/logo-white.png) | The header displays this transparent 1815 × 440 RGBA file. Its pixels can also drive the opening. |
| Light-background lockup | [logo-black.png](https://github.com/HafizHussain24/Tedx/blob/60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0/public/assets/logo-black.png) | Alternate transparent 1815 × 440 RGBA file. |
| Active portrait | [ravi_portrait.webp](https://github.com/HafizHussain24/Tedx/blob/60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0/public/assets/ravi_portrait.webp) | The default preset loads this opaque 2326 × 1290 image. |
| Portrait segmentation source | [ravi_depth.png](https://github.com/HafizHussain24/Tedx/blob/60d1eb95ad3d1622d3bcea734c31fe4a1b9aa6e0/public/assets/ravi_depth.png) | The shader uses grayscale intensity for parallax and to extract the foreground silhouette at the same dimensions as the portrait. |

A prototype cutout can be generated at native size by multiplying the shader’s grayscale `smoothstep(0.07, 0.18, depth)` by its 3% edge fade and applying the result as the portrait alpha. I produced and inspected a lossless WebP with this method. It preserves the source canvas and aligns with the existing portrait. The asset pair works for validating the opening in the lab. The default speaker preset identifies it as the Ravi Klaassens demo, and the standalone shader names his CDN as the source reference. Publication approval for this subject or a replacement approved portrait is still needed.

The organizer subsequently approved the repository portrait and lockup for the ANOMALY homepage. The site now uses the transparent PNG and the registered alpha WebP, with the WebP shared by the static hero and the opening targets.
