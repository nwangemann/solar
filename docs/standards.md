# Standards

- Strict TypeScript with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- Components PascalCase, modules camelCase, named exports.
- `src/core` stays free of React, three and DOM imports.
- Hot paths allocate nothing per frame: reuse vectors and objects, never create them inside `useFrame`.
- Performance budget: 60 fps on an integrated-GPU laptop (frame time p95 under 16.7 ms), fewer than 50 draw calls in the idle scene, JavaScript under 100 KB gzipped for the shell that paints first and under 450 KB gzipped in total, and the figure moving within 2 s on a fast connection. `npm run size:check` (part of `npm run check`) fails above ceilings set just above the current sizes (today 68 KB shell and 303 KB total, ceilings 68 KB and 304 KB; ADRs 3, 8, 9, 10, 11 and 12), so growth is caught in the change that causes it. `npm run perf` holds load and frame work to the budget and `scripts/texture-budget.test.ts` holds the maps to ADR 7's (ADR 13). Measurements are in [performance](performance.md).
- Every number shown has a unit and a source. Anything not to scale says so on screen.
- Every data source is free and recorded in `docs/data-sources.md`; every dependency is listed in `docs/dependencies.md` (`npm run docs:check` enforces this); every bundled asset is in `THIRD_PARTY_NOTICES.md`.
- Accessibility: WCAG 2.2 AA for the DOM interface, fully keyboard-usable with a visible focus ring, and everything the scene shows is also available as text. Reduced-motion settings are followed.
- Conventional Commits. `npm run check` must pass before every commit (pre-commit hook) and in CI.
