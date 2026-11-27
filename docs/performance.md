# Performance

The budget is in [standards](standards.md): 60 fps on an integrated-GPU laptop (frame time p95 under 16.7 ms), fewer than 50 draw calls in the idle scene, 100 KB gzipped JavaScript for the shell and 450 KB in total, and the figure moving within 2 s. This page records what the scene costs and how it is measured.

## How it is measured

- **Bundle:** `npm run size:check` prints gzipped JavaScript per package and fails above the ceilings.
- **Frame work:** in the preview, wrap `requestAnimationFrame` so each callback is timed with `gl.finish()` after it, then walk the figure with key events for several seconds and take the median and 95th percentile. (The preview pane runs rAF at about 30 Hz, so the interval between frames says nothing about the scene's cost; the work inside each frame does.)
- **Draw calls:** count calls to `drawElements` and `drawArrays` on the WebGL2 context over the same walk and divide by frames.

## Measurements

All on an M1 Pro, walking: in the preview pane up to the Moon with jumps, then in headless Chromium on the GPU (the same timing script), which reads a little higher than the pane.

| Scene                                        | Frame work, median | p95    | Draw calls per frame | Gzipped JS (shell / total) |
| -------------------------------------------- | ------------------ | ------ | -------------------- | -------------------------- |
| Flat test ground (figure only)               | 0.4 ms             | 0.9 ms | —                    | 67 / 253 KB                |
| Plain test sphere, 48 × 32, flat-shaded      | 0.7 ms             | 1.0 ms | —                    | 67 / 253 KB                |
| The Moon, untextured; stars, Sun disc, Earth | 0.6 ms             | 1.1 ms | 9                    | 67 / 258 KB                |
| The Moon with its map; Earth mapped          | 0.3 ms             | 0.8 ms | 9                    | 67 / 258 KB                |
| The Moon, walking and jumping                | 0.3 ms             | 0.8 ms | 9                    | 68 / 259 KB                |
| Every world (ADR 7): the Moon, walking       | 0.6 ms             | 1.2 ms | 9                    | 68 / 262 KB                |
| Earth: atmosphere glow, day sky, the Moon    | 0.7 ms             | 1.5 ms | 10                   | 68 / 262 KB                |
| Jupiter: platform and edge, glow             | 1.1 ms             | 1.6 ms | 12                   | 68 / 262 KB                |
| Saturn: platform, glow, rings                | 1.5 ms             | 2.1 ms | 14                   | 68 / 262 KB                |

Where the draw calls go on the Moon: the figure (body, two eyes, two arms, two feet: 7 meshes sharing two materials, drawn together where three can), the Moon, the stars (one `Points` object for 2,500 stars), the Sun's disc and Earth.

## Assets

Maps load after the scene, each behind a plain-coloured sphere, so they never delay the first move, and a world requests only its own maps. The budget and the choice of WebP over KTX2 are in ADR 7: 2048 × 1024 for a surface the figure walks on, 256–512 px for a body in another world's sky, at most 500 KB of maps on arriving at a world and 3 MB for all of them.

All 2048 × 1024 at WebP quality 70 unless noted; 1.4 MB in all. The most a world loads on arrival is 415 KB (the Moon with Earth in its sky).

| File                                                    | Size         |
| ------------------------------------------------------- | ------------ |
| `mercury.webp`                                          | 291 KB       |
| `venus.webp`                                            | 195 KB       |
| `earth.webp`                                            | 95 KB        |
| `moon.webp`                                             | 400 KB       |
| `mars.webp`                                             | 130 KB       |
| `jupiter.webp`                                          | 72 KB        |
| `saturn.webp`                                           | 20 KB        |
| `uranus.webp`                                           | 6 KB         |
| `neptune.webp`                                          | 11 KB        |
| `saturn-rings.webp` (1024 × 63, quality 80, with alpha) | 10 KB        |
| `earth-small.webp` (512 × 256, quality 82)              | 15 KB        |
| `moon-small.webp` (256 × 128, quality 82)               | 7 KB         |
| System view: seven `<world>-small.webp` (256 × 128)     | 20 KB in all |

## System view

Measured 2026-11-27 in the preview pane (Apple GPU), whole system in view: 0.4 ms median, 1.5 ms p95 of frame work. About 25 draw calls: eleven bodies, ten orbit lines, Saturn's rings, the marker and the stars. Orbits and positions are computed once when the view opens (11 bodies, 256 samples per orbit: 7–10 ms in the browser).

During a trip (ADR 9), measured 2026-11-27 in headless Chromium on the Apple GPU, Earth to Saturn: 0.6 ms median, 0.9 ms p95 of frame work. The trip adds the figure (7 meshes) and one trail line; the arc's points are computed once when it starts. The eleven name labels are DOM buttons moved with a CSS transform each frame; their sizes are measured once.

## What keeps it cheap

- The starfield is one geometry and one draw call, built once from a seed.
- Everything in the sky rides on one group that follows the camera; nothing in it is recomputed per frame.
- Per-frame code reuses its vectors and quaternions (`core/sphere.ts` allocates nothing per step).

## World panel

The panel is DOM only and renders when the world changes, not per frame. Measured 2026-11-27 in the preview pane (Apple GPU), walking on Earth with the panel open: 0.3 ms median, 0.8 ms p95 of frame work, the same as without it. Its chunk and the shared wording add about 4 KB gzipped (ADR 10).

## Explorer

The explorer is DOM only and renders only while open. Measured 2026-11-27 in the preview pane (Apple GPU), walking on the Moon with it closed after use: 0.2 ms median, 0.7 ms p95 of frame work. Its chunk adds about 4 KB gzipped (ADR 11).

## Input

Tap-to-walk steers with a few dot products per frame and allocates nothing; the marker is one mesh, drawn only while a walk target is live. Measured 2026-11-27 in the preview pane (Apple GPU), walking to a tapped point on the Moon: 0.2 ms median, 0.3 ms p95 of frame work. The key map's chunk and the steering code add about 4 KB gzipped (ADR 12).
