# 14. Accessibility: a status line with north from the spin axis, a no-WebGL fallback, and an axe audit

- Status: accepted
- Date: 2026-11-27

## Context

The DOM interface was keyboard-usable from the start (ADRs 9 to 12), but three things were missing for WCAG 2.2 AA and the standard that everything the scene shows is also available as text. A screen-reader user knew which world the figure was on (the scene's label) but not where on it, or which way it faced. The walking frame has no fixed north (ADR 4): it is carried along the surface by parallel transport, so "facing north" can't be read from the camera. A browser without WebGL lost the whole page, because a scene that fails to start unmounts React's tree. And nothing checked the interface with an automated audit.

## Decision

- **A status line from the world's spin axis** (`core/whereabouts.ts`). Every world's map has its north pole on the world's +y axis (`core/worlds.ts`), so north is that axis: latitude is the angle of the figure's `up` above the equator, and local north is the axis projected onto the tangent plane, with east = north × up. The line reads "On Mars, near the equator, facing north": four latitude bands each side (near the equator under 15°, mid-latitudes under 60°, the far north or south under 80°, near the pole beyond) and the eight compass points of the figure's facing, which is left out within 1° of a pole.
- **It is read when it settles.** `scene/WhereaboutsProbe.tsx` rebuilds the words four times a second from `useFrame` and writes them straight into a visually hidden `aria-live="polite"` paragraph (`#whereabouts`, no React state). The first line on a world shows at once; a new one shows only after it has held for a second, so turning or walking along a band's edge doesn't read every step. It empties in the system view, whose label says where you are. It is a live region, not a second `role="status"`, so the notice line stays the page's one status.
- **A fallback without WebGL**, copied from elemental: `ui/SceneBoundary.tsx` (in the shell, a few hundred bytes) catches a scene that can't start, and loads `ui/SceneFallback.tsx`, which says so in an alert and keeps the page working on the body data. The panel shows the linked world (or Earth), the status line names it, and a trip started from the explorer lands at once, since there is no system view to fly through. Deep links and Back still move it.
- **An axe audit in the browser tests** with `@axe-core/playwright` (WCAG 2.0, 2.1 and 2.2 A and AA rules plus best practice), on a world on both panel tabs, on Jupiter, Mars and Pluto, in the system view with a label focused, in the explorer as a list and a table, in the key map, on a phone-sized page and on the fallback page. Text over the scene, which axe can't judge, is held to AA contrast by `e2e/contrast.ts` (copied from elemental), measured against the lightest and darkest scene pixel behind it.
- **The contrast check sees the scene.** elemental's helper stopped at the first opaque background up the tree, which here is the body's fill under the canvas, so it measured text against that dark fill and passed the title over Mars's tan sky at 1.05:1. It now stops below the body, whose colour the screenshot already shows wherever the canvas doesn't cover it.
- **What the audit found** was fixed: the title, the map credits and the system view's date line get the same translucent dark backing as the buttons, so they hold AA over any sky and over white stars; the system view's labels and the view switch sit in landmarks of their own (`nav` "Worlds", `section` "View"), and the explorer's order button is named after its visible words ("Low to high, press to reverse"; WCAG 2.5.3).

- **The first-visit hint is for sighted visitors only** (`scene/WalkHint.tsx`, added before the first release): it is `aria-hidden`, because the scene's own label already says how to walk, and a screen reader would otherwise hear the controls twice. It holds still under reduced motion (no fade).

## Consequences

- A screen-reader user hears where they are and which way they face, and can tell that walking changes it. The compass follows the maps' north pole, so on Venus, Uranus and Pluto, which spin backwards, north is that pole and not the one the world turns anticlockwise about.
- The probe costs a few dot products four times a second and one short string each time.
- A page without WebGL reads every world's data. The fallback is a chunk of its own, never loaded by a working page; it adds about 1 KB to the total, whose ceiling rises from 304 to 306 KB. The shell stays at 68 KB.
- `e2e/a11y.spec.ts` (9 tests: the audits, a keyboard tour of every focus stop with its ring, a keyboard-only trip with the panel, explorer and key map, and the status line), `e2e/smoke.spec.ts` (Earth → the Moon, the panel names it) and `e2e/fallback.spec.ts`. An automated audit catches about half of WCAG; how it reads with a real screen reader is still to be checked by hand.
