# 3. Scene, figure and bundle

- Status: accepted
- Date: 2026-11-27

## Context

solar's figure is elemental's: the same bean-shaped body, eyes, stub arms and feet, with the same walk, breathing, turning and lean. The two apps should read as one family, and a figure that drifts slightly between them would look like a mistake. The scene also needs three.js, which dominates the bundle.

## Decision

- **Same renderer as elemental:** three.js through React Three Fiber, WebGL2. Per-frame work in `useFrame`, mutating refs and reused objects.
- **The figure's code is copied, not shared.** `core/damp.ts`, `core/gait.ts`, `core/controller.ts` and `core/input.ts` are elemental's modules with their tests, changed only in names and comments (`tableBounds` is `boxBounds`). The character's motion values in `core/config.ts` are elemental's. The figure's shape moved from elemental's component into `core/figure.ts` (`figureLayout`), so `figure.test.ts` can pin every size and colour to elemental's numbers. A shared package was rejected: for two apps it costs more (versioning, linking, a build step) than copying a few small, stable, tested files.
- **Placement is separate from the figure.** `scene/Figure.tsx` draws the figure at its parent's origin, facing +z, from a `FigureMotion` (pose, lean, squash) the walker writes each frame. Whatever places it — the flat test ground now, a world's curved surface later — only moves and turns the parent.
- **The scene is lazy-loaded** behind the DOM shell, so the page paints before three arrives.
- **A curated `three` namespace for React Three Fiber** in production builds (`scripts/three-catalogue.ts`, `src/scene/threeCatalogue.ts`), copied from elemental: R3F otherwise registers every three export as a JSX element and keeps all of three in the bundle. A test fails if the scene uses a JSX element whose class is missing, or if R3F reads a name the catalogue lacks.
- **Bundle budget:** under 100 KB gzipped for the shell and 450 KB in total (`docs/standards.md`). `size:check` ceilings sit just above the current sizes and are raised on purpose.

## Consequences

- A fix to the figure in one app must be copied to the other by hand; `figure.test.ts` makes a divergence visible rather than silent.
- Shell 67 KB, total 253 KB gzipped with the scene, measured when the figure first walked on the test ground. Frame work walking there is 0.4 ms median, 0.9 ms p95 (M1 Pro, preview pane, rAF callbacks timed with `gl.finish`).
- Adding a JSX element whose three class is new to the scene means adding it to `threeCatalogue.ts`; the test names the missing class.
