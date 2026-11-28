# 8. The system view: today's positions on a compressed scale

- Status: accepted
- Date: 2026-11-27

## Context

Beside walking on a world, the app shows the whole system: the Sun, the eight planets, the Moon and Pluto where they are today. The real system can't be drawn on one screen. Neptune is 77 times farther out than Mercury, and at true scale every planet would be smaller than a pixel. Positions must be real and must come from the browser, because the app makes no runtime API calls.

## Decision

- **Positions come from astronomy-engine** (MIT), computed in the browser for the moment the view opens. It uses VSOP87 for the planets, a lunar theory for the Moon and an integrated orbit for Pluto, plus the IAU rotation axes. `core/system.ts` turns its J2000 equatorial vectors into scene axes: the ecliptic is the x–z plane, ecliptic north is +y and the March equinox is +x.
- **Distances are compressed, directions are true.** A body's distance from the Sun becomes `12 · log2(1 + au / 0.25)` scene units (`core/scale.ts`). The inner planets get room, Mercury to Saturn fits the first view, and Pluto at its farthest stays inside 100 units. The order outward is kept.
- **Sizes are enlarged** with the cube root of the true radius, Earth at about 1 unit. The Sun still looks larger than Jupiter and Jupiter larger than Earth, but no world is a dot. The Moon sits a fixed 1.8 units from Earth, in its true direction.
- **No overlaps, tested.** A unit test lays out the system for every week of the next century and every 20 days of the past 250 years. Saturn counts with its rings, and no two bodies (other than Earth and its Moon) come within 0.2 units of each other.
- **Orbits** are drawn by sampling each body's own position over one period centred on today, in the same compressed scale, so each body sits on its ring and inclined orbits (Pluto's 17°) show as tilted. Each body is turned to its real rotation axis, so Uranus lies on its side and Saturn's rings tilt as they really do.
- **The UI says it is not to scale** ("Not to scale: distances compressed, worlds enlarged") and gives the date the positions are for. A ring marks the world the figure is on.
- **The view loads on first use.** `scene/SystemView.tsx` and astronomy-engine are a separate lazy chunk, loaded the first time M or the button opens the view. The orbit camera (`core/orbit.ts`) eases yaw, pitch and distance toward goals set by dragging, the arrow keys, the wheel and + / −. Pitch stays between 5° and 85°, so the view never flips. It opens framing Saturn's orbit with 15% to spare (`fitDistance`, which counts perspective, so the orbit's near side fits a portrait phone too), and frames again when the window's shape changes until the visitor zooms. Distance stays between 12 and 360 units, far enough for a 375 × 812 phone.

## Consequences

- Total JavaScript grows by about 25 KB gzipped (astronomy-engine is 20 KB of it). The shell that paints first is unchanged. The total ceiling rises from 264 to 288 KB, under the 450 KB budget.
- Leaving the system view rebuilds the world, so the figure starts again at the world's spawn point. Travel (picking a world in this view) comes next and builds on the same layout.
  - Amended 2026-11-27 (ADR 9): the figure now keeps its place while the system view is open, and picking a world in it travels there.
- The logarithmic scale bunches the outer planets together, and their gaps no longer show how vast the outer system is. A true-scale switch is planned for later.
- The Sun is drawn plain until its map (`2k_sun.jpg`) is bundled.
