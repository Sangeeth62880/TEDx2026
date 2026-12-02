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
