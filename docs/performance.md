# Performance

The budget is in [standards](standards.md) and the decisions behind this page in [ADR 7](adr/0007-every-worlds-surface.md) (textures) and [ADR 13](adr/0013-performance-pass.md) (this pass). This page records what the scene costs and how it is measured.

## Budgets

| What                                | Budget                      | Today (2026-11-27)                 | Checked by                       |
| ----------------------------------- | --------------------------- | ---------------------------------- | -------------------------------- |
| JavaScript, gzipped: shell / total  | 100 / 450 KB                | 68 / 306 KB (ceilings 68 / 306 KB) | `npm run size:check` (in check)  |
| Maps on arriving at a world         | 500 KB                      | 425 KB at most (the Moon)          | `texture-budget.test.ts` (check) |
| Maps when the system view opens     | 500 KB                      | 52 KB                              | `texture-budget.test.ts` (check) |
| All bundled maps                    | 3 MB                        | 1.3 MB                             | `texture-budget.test.ts` (check) |
| Time to first move, fast connection | 2 s                         | 0.53 s                             | `npm run perf`                   |
| Frame work, p95, every scene        | 8 ms (60 fps needs 16.7 ms) | 2.7 ms at most (a trip)            | `npm run perf`                   |
| Draw calls per frame                | under 50                    | 33 at most (a trip)                | `npm run perf`                   |

## How it is measured

- **`npm run perf`** builds the app, serves it on 4176 and runs `e2e/perf/perf.spec.ts` in Chromium on the GPU (Metal through ANGLE on a Mac) at a pixel ratio of 2, one test at a time. It prints one JSON line per measurement:
  - `perf:load`: three cold-cache loads of `/` on a fast connection (20 Mbps down, 5 Mbps up, 40 ms round trip), each with first paint, the scene chunk's request and arrival, the first move (the `solar:first-move` mark, set on the first frame drawn on a world, from which the figure answers keys and taps) and the arrival of Earth's map, in milliseconds from navigation, and the median first move, held to 2 s.
  - `perf:load-slow`: the same on Lighthouse's mobile profile (1.6 Mbps down, 750 kbps up, 150 ms round trip); no budget, the baseline for load work.
  - `perf:earth`, `perf:moon`, `perf:saturn`: frame work walking (forward, turning, a jump) for about six seconds with the maps loaded and the pixel ratio pinned (`?quality=off`): frames, median, p95 and worst, and the most draw calls in a frame. Held to 8 ms p95 and under 50 calls.
  - `perf:system`: the same in the system view while turning and zooming out; `perf:trip`: during a trip from Earth to Saturn, landing included.
  - `perf:governor`: the pixel ratio after walking for six seconds with the governor on, which must still be the display's own where frames are fast.
- **Frame work** is the time inside each `requestAnimationFrame` callback with `gl.finish()` after it, so the GPU's share is counted; the interval between frames says nothing about cost where the loop is throttled (an embedded browser pane can run at about 30 Hz). **Draw calls** are counted by wrapping the WebGL2 draw functions.
- **`?perf`** on any build shows draw calls, triangles, mean and p95 frame interval and the pixel ratio in an overlay, also on its `data-*` attributes. **`?quality=off`** pins the pixel ratio.
- By hand: the same timing wrapper from the page console, walking with `KeyboardEvent`s dispatched on `window`.

## Adaptive resolution

`scene/QualityGovernor.tsx` (from elemental) starts at the display's pixel ratio capped at 2 and, after 2 s, averages frame intervals over one-second windows: below about 45 fps it steps down by 0.25 (to 0.75 at the least), above about 57 fps back up, and it settles after three changes of direction. A frame loop capped at 30 Hz (a battery saver, an embedded browser pane) reads as slow and lowers the ratio although it would not help; `?quality=off` pins it.

## The latest run

2026-11-27, at the 0.1.0 release, `npm run perf` on an M1 Pro (Apple GPU), Chromium at a pixel ratio of 2:

| Measurement              | Median | p95    | Worst  | Draw calls |
| ------------------------ | ------ | ------ | ------ | ---------- |
| Walking on Earth         | 0.5 ms | 1.4 ms | 2.7 ms | 10         |
| Walking on the Moon      | 0.5 ms | 1.3 ms | 1.8 ms | 10         |
| Walking on Saturn        | 0.6 ms | 1.9 ms | 3.3 ms | 15         |
| System view, turn + zoom | 0.7 ms | 2.2 ms | 14 ms  | 25         |
| Trip, Earth to Saturn    | 1.8 ms | 2.7 ms | 36 ms  | 33         |

| Load (median of three, ms from navigation) | First paint | Scene chunk arrives | First move | Earth's map arrives |
| ------------------------------------------ | ----------- | ------------------- | ---------- | ------------------- |
| Fast connection                            | 140         | 262                 | 528        | 612                 |
| Slow connection (mobile profile)           | 712         | 2011                | 2127       | 2814                |

The worst frame of a trip is the landing: the new world's shaders and maps go to the GPU in that frame, one dropped frame as the drop starts. On the slow connection the scene chunk (about 190 KB gzipped of three and React Three Fiber) is most of the wait.

## Earlier measurements

All on an M1 Pro, walking: in an embedded Chromium pane up to the Moon with jumps, then in headless Chromium on the GPU (the same timing script), which reads a little higher.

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

All 2048 × 1024 at WebP quality 70 unless noted; 1.3 MB in all. The most a world loads on arrival is 425 KB (the Moon with Earth in its sky).

| File                                                    | Size         |
| ------------------------------------------------------- | ------------ |
| `mercury.webp`                                          | 298 KB       |
| `venus.webp`                                            | 200 KB       |
| `earth.webp`                                            | 97 KB        |
| `moon.webp`                                             | 410 KB       |
| `mars.webp`                                             | 133 KB       |
| `jupiter.webp`                                          | 74 KB        |
| `saturn.webp`                                           | 20 KB        |
| `uranus.webp`                                           | 6 KB         |
| `neptune.webp`                                          | 12 KB        |
| `saturn-rings.webp` (1024 × 63, quality 80, with alpha) | 10 KB        |
| `earth-small.webp` (512 × 256, quality 82)              | 15 KB        |
| `moon-small.webp` (256 × 128, quality 82)               | 8 KB         |
| System view: seven `<world>-small.webp` (256 × 128)     | 20 KB in all |

## System view

Measured 2026-11-27 in an embedded Chromium pane (Apple GPU), whole system in view: 0.4 ms median, 1.5 ms p95 of frame work. About 25 draw calls: eleven bodies, ten orbit lines, Saturn's rings, the marker and the stars. Orbits and positions are computed once when the view opens (11 bodies, 256 samples per orbit: 7–10 ms in the browser).

During a trip (ADR 9), measured 2026-11-27 in headless Chromium on the Apple GPU, Earth to Saturn: 0.6 ms median, 0.9 ms p95 of frame work. The trip adds the figure (7 meshes) and one trail line; the arc's points are computed once when it starts. The eleven name labels are DOM buttons moved with a CSS transform each frame; their sizes are measured once.

## What keeps it cheap

- The starfield is one geometry and one draw call, built once from a seed.
- Everything in the sky rides on one group that follows the camera; nothing in it is recomputed per frame.
- Per-frame code reuses its vectors and quaternions (`core/sphere.ts` allocates nothing per step).

## World panel

The panel is DOM only and renders when the world changes, not per frame. Measured 2026-11-27 in an embedded Chromium pane (Apple GPU), walking on Earth with the panel open: 0.3 ms median, 0.8 ms p95 of frame work, the same as without it. Its chunk and the shared wording add about 4 KB gzipped (ADR 10).

## Explorer

The explorer is DOM only and renders only while open. Measured 2026-11-27 in an embedded Chromium pane (Apple GPU), walking on the Moon with it closed after use: 0.2 ms median, 0.7 ms p95 of frame work. Its chunk adds about 4 KB gzipped (ADR 11).

## Input

Tap-to-walk steers with a few dot products per frame and allocates nothing; the marker is one mesh, drawn only while a walk target is live. Measured 2026-11-27 in an embedded Chromium pane (Apple GPU), walking to a tapped point on the Moon: 0.2 ms median, 0.3 ms p95 of frame work. The key map's chunk and the steering code add about 4 KB gzipped (ADR 12).
