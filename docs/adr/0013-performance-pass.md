# 13. Performance pass: a measured budget, adaptive resolution, reduced motion everywhere

- Status: accepted
- Date: 2026-11-27

## Context

The budget in the standards (60 fps on an integrated-GPU laptop, under 50 draw calls, 100 KB of shell JavaScript and 450 KB in all, the figure moving within 2 s) had been checked by hand in the preview, one scene at a time, and the texture budget of ADR 7 only when maps were added. Nothing stopped a slow GPU from dropping frames, nothing measured load, and reduced motion was followed by travel and the tap marker but not by the system view's camera. elemental had solved the same problems with a pixel-ratio governor, a `?perf` overlay and a Playwright perf script; its figure and input are already copied here (ADRs 3 and 12).

## Decision

- **Adaptive resolution, copied from elemental** (`core/quality.ts`, `scene/QualityGovernor.tsx`): the governor starts at the display's own pixel ratio capped at 2, ignores the first 2 s, then averages frame intervals over one-second windows; below about 45 fps it steps the ratio down by 0.25 (to 0.75 at the least), above about 57 fps back up, and after three changes of direction it settles. Pauses over 250 ms are ignored. `?quality=off` pins the ratio, for measuring where the frame loop is throttled.
- **A first-move mark** (`scene/FirstMove.tsx`): the first frame drawn on a world sets the User Timing mark `solar:first-move` and `data-ready` on the canvas. From that frame keys, taps and the joystick move the figure; maps load after it behind plain spheres (ADR 7).
- **`npm run perf`** (`e2e/perf/perf.spec.ts`, its own Playwright config): the production build in Chromium on the GPU at a pixel ratio of 2. Cold loads on a fast connection (20 Mbps, 40 ms) are held to the 2 s budget; a slow connection (Lighthouse's mobile profile) is reported only. Frame work, timed per frame with `gl.finish()`, is held to 8 ms p95 (half a 60 Hz frame, room for a GPU a few times slower) and draw calls to under 50, walking on Earth, the Moon and Saturn, in the system view and during a trip. It also checks that the governor keeps full resolution where frames are fast. It is not part of `npm run check` or `npm run test:e2e`: timings depend on the machine, so it is run before and after work that could cost frame time or load.
- **The texture budget as a test** (`scripts/texture-budget.test.ts`, part of `npm run check`): every map a world names is bundled, arriving at any world loads at most 500 KB of maps, opening the system view at most 500 KB, and all maps stay under 3 MB.
- **Reduced motion is read live** (`state/motion.ts`): one media query list, so changing the system setting applies from the next trip or frame without a reload. The system view's camera goes straight to where a drag, key or zoom sends it instead of gliding (`ORBIT_SNAP`), joining travel (ADR 9), the tap marker (ADR 12) and the panel's slide-in (ADR 10). Walking and jumping are what the visitor does, so they are unchanged; the world camera's follow stays, since snapping it would jerk with every step.
- **The `?perf` overlay**, as in elemental: draw calls, triangles, mean and p95 frame interval and the pixel ratio, twice a second, on its `data-*` attributes too. It and the governor live in the scene's chunk, so the shell does not grow.

## Consequences

- Measured 2026-11-27 (docs/performance.md): the figure moves 0.52 s after navigation on the fast connection and 2.1 s on the slow one; frame work is 0.3–0.8 ms median and 0.8–1.8 ms p95 in every scene, with 10–33 draw calls. The JavaScript stays at 68 KB for the shell and 303 KB in all (ceilings unchanged at 68 and 304).
- The landing frame of a trip takes about 40 ms (the new world's shaders and maps go to the GPU), one dropped frame at the moment the drop starts. Warming the next world's materials during the flight would hide it.
- In a browser that caps the frame loop at 30 Hz (a battery saver, the embedded preview) the governor reads the slow interval as a slow GPU and lowers the resolution, though it would not help; elemental accepted the same. `?quality=off` pins it when measuring.
- The governor works on intervals, so it cannot tell GPU cost from a busy main thread; both are helped by fewer pixels only when the GPU is the limit.
