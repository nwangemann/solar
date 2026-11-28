# 10. The world panel: one ranked line, a gravity comparison, facts with units and sources

- Status: accepted
- Date: 2026-11-27

## Context

Landing on a world should wake its data, as stepping on a tile does in elemental. The panel has to stay short enough to read at a glance, carry every number with its unit and source, compare the world with the one the visitor just left, and take each world's colour without failing WCAG AA contrast. The shell JavaScript is at its 68 KB ceiling.

## Decision

- **All wording is pure and tested** (`core/worldFacts.ts`): the ranked line, the comparison, the overview facts and the grouped properties are plain functions of the committed data, so the text the panel shows is pinned by unit tests.
- **One ranked line.** A planet is ranked among the planets, by diameter, distance from the Sun, mean temperature, density and number of moons, in that order; the first property it leads becomes the line ("Largest planet", "Farthest planet from the Sun"). A planet that leads nothing gets its best rank, earliest property first ("2nd smallest planet"). The Moon is its planet's ("Earth's only moon"). Pluto is ranked among the ten worlds you can visit ("Smallest of the 10 worlds you can visit"). Only orbits of the Sun rank by distance.
- **The comparison is gravity**, because it is what the visitor feels when jumping: "Gravity 0.38× Earth", with the same wording and precision as the first-jump note (`core/compare.ts`). It compares with the last world, or with Earth at first, through the shared `referenceWorld`. On Earth before any trip there is nothing to compare with, so the line calls Earth the yardstick ("Gravity 9.8 m/s², the yardstick for other worlds", `gravityLine`); the first-jump note on Earth still compares with the Moon.
- **Facts are shown as the source prints them**, with their unit and a short note where a reading needs one (giants at the 1-bar level, the Moon's orbit around Earth, backward spin). Converted readings (AU, Earth days and years) are rounded to three significant figures and said to be converted. Each fact names its source; each tab ends with the sources it cites, linked.
- **Two tabs**: Overview (seven facts a visitor would ask) and Properties (every field, grouped into size and mass, spin, orbit, surface and surroundings, and discovery). Tabs follow the WAI-ARIA tabs pattern.
- **Accent per world, AA-tested** (`core/palette.ts`): each world has an accent chosen to suggest it (Mars rust, Neptune blue), used for the top rule, the disc, headings and the comparison; the ranked line is dark ink on the accent fill. A test checks every accent at 4.5:1 against the panel and against the ink, as elemental does.
- **When it shows**: it opens on every arrival (and on load), hides in the system view and in flight, and I or its close button closes it on the current world. Escape inside it closes it and returns focus to the scene. Arrow keys inside it stay there, so they do not walk the figure.
- **Its own lazy chunk**, beside the scene's, so the shell stays at 68 KB.

## Consequences

- Total JavaScript grows by about 4 KB gzipped (the panel, its wording and the shared data module). The total ceiling rises from 292 to 296 KB, far under the 450 KB budget; the shell is unchanged.
- The panel is DOM only; frame work with it open is unchanged (0.3 ms median, 0.8 ms p95 walking on Earth in the preview pane).
- On a phone it covers the top of the screen, capped at 45% of the height; touch input comes in a later step.
- A ranked line from the five properties can be dull for a world that leads none of them (Mars, Uranus); more properties, or hand-written lines, can come later without changing the panel.
