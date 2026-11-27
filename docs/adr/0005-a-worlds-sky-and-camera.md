# 5. A world's sky and camera

- Status: accepted
- Date: 2026-11-27

## Context

On a world the visitor should see where they are: the curve of the ground, the black sky, and the other worlds in it (Earth from the Moon). elemental's camera looks down at a table from 48°, which on a small sphere shows only ground. The sky has to look infinitely far away while the figure walks, and sizes in the sky have to be honest.

## Decision

- **Camera on a world:** wider field of view (50°), lower and closer (22° above the figure's local horizon, 3.4 units away), looking 10° above the figure. The figure sits in the lower third and the limb and sky fill the rest. The camera still holds the walker's frame (ADR 4), so the keys stay camera-relative.
- **The sky is a sphere centred on the camera.** Stars, the Sun's disc and other bodies sit on it at a fixed radius, and it moves with the camera each frame, so nothing in it shows parallax as the figure walks.
- **True apparent sizes.** A body's angular radius comes from its radius and distance in the committed data (`core/sky.ts`, `core/worlds.ts`). Earth from the Moon is 1.9° across and the Sun 0.53°, as in reality. Nothing in a world's sky is exaggerated, so nothing there needs a "not to scale" note.
- **The starfield is procedural:** 2,500 seeded points, evenly spread, mostly faint, tinted warm to cool. It is a stand-in, not a catalogue; a real catalogue is a later option.
- **Light:** one directional light from the Sun's direction and a faint ambient standing in for earthshine, so the night side and the figure's shaded side stay readable. No hemisphere (sky) light on an airless world.
- **Fixed directions for now.** The Moon keeps one face to Earth, so Earth stays over longitude 0 (+x in the world's frame, where three's sphere puts the map's centre). The Sun's direction is a fixed, plausible one until positions come from the ephemeris.

## Consequences

- The figure starts on the Moon's equator 82° east of the point under Earth, away from the map's stretched poles, with Earth 8° above the horizon straight ahead (walking forward walks toward it); walk round the world and it sets behind the limb.
- The camera's look differs from elemental's; only the figure is required to match.
- The Moon scene costs 9 draw calls and 0.6 ms median frame work ([performance](../performance.md)).
- When the Sun's direction comes from astronomy-engine, the Moon's light and Earth's phase will match the date; the fixed direction is the one thing here that is not real.
