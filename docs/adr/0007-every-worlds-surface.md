# 7. Every world's surface, and the texture budget

- Status: accepted
- Date: 2026-11-27

## Context

The figure has to stand on all ten landable bodies: Mercury, Venus, Earth, the Moon, Mars, the four giants and Pluto (the Sun is seen from the system view only). They differ in more than their maps. Some have air, Venus's clouds hide the sky, the giants have no ground, and Saturn has rings. Every world's surface map is a large download, and the walking camera sits close to a small sphere, so the maps can't be small.

## Decision

- **A world's look is data.** `core/worlds.ts` holds one `WorldLook` per world. It gives the surface colour and map, the spawn point, the Sun's direction and true apparent size, the light, the atmosphere (if any), the kind of ground, the rings and the bodies in the sky. `scene/WorldSurface.tsx` draws whatever an entry describes, and no scene code names a world.
- **Air:**
  - Worlds with air get a thin additive shell that glows along the horizon on the sunlit side, fading to nothing at the shell's edge.
  - By day the background takes the world's sky colour. It fades to space through twilight, from 15° above to 7° below the horizon, and the stars fade in as it darkens (`daylight`, `skyAt`).
  - Venus is overcast: no Sun disc and no stars, day or night, and the light is weak and orange.
  - Pluto's haze glows faintly at the limb but is too thin to light its sky.
  - Sky colours are illustrative, not measured, and the docs say so.
- **The giants have no ground.** On Jupiter, Saturn, Uranus and Neptune the figure stands on a small round, see-through platform (the clouds show below) floating just above the cloud deck at the 1-bar level. That is the level the data's diameter and gravity refer to, and the data has no surface pressure for these four, which a test checks. `core/sphere.ts` `clampToCap` keeps the figure within 1.6 units of the platform's centre. It carries the figure back along the great circle, frame and all, so walking into the edge simply stops.
- **Saturn's rings** run from the inner edge of the C ring to the outer edge of the A ring, 74,658 to 136,775 km (NSSDCA Saturnian Rings Fact Sheet). They are scaled with the planet's 1-bar radius, so they are true to scale with Saturn. They lie in its equatorial plane, and the strip map's texture coordinates run outward. From the spawn at 35° N they arch across the southern sky, up to about 33° above the horizon.
- **Sun:**
  - The Sun's disc keeps its true size from each world: 0.53° from Earth, 0.018° from Neptune.
  - Below a pixel the disc can't be seen, so a 4-pixel point marks the Sun as well, standing for its brightness, not its size.
  - Sunlight is the same strength on every world, so each one reads. Real sunlight falls with the square of the distance (Neptune gets 1/900 of Earth's), and the docs say the light is not to scale.
  - Sun directions are fixed, plausible ones that put each spawn in daylight with the light on the camera's side. They do not follow the date; taking them from the ephemeris is a later option.
- **A world is reached by link.** `#/mars` opens Mars (`worldFromHash`), and changing the hash switches world. The Moon is the default. A new world rebuilds the world's part of the scene, and the canvas stays.
  - Amended 2026-11-27 (ADR 9): travel from the system view also changes world, and Earth is the default.
- **Texture format: WebP, not KTX2.**
  - KTX2 (Basis Universal) would cut GPU memory about fourfold. But it needs three's KTX2 loader and the Basis transcoder, a WebAssembly module of a few hundred kilobytes, on top of the scene's 262 KB of JavaScript. Its compact mode (ETC1S) is known for visible block artefacts at sizes near WebP's. KTX2 was not measured here: its encoders are not installed.
  - Only one world's maps are in memory at a time: a 2048 × 1024 map with mipmaps is about 11 MB of GPU memory, which an integrated GPU handles easily.
  - KTX2 comes back if a view needs many large maps at once. The system view (ADR 8) uses 256 px maps and does not.
- **Texture budget:**
  - A walkable surface or cloud deck is 2048 × 1024 (the camera is close to a small world, and 1k looked soft on the Moon).
  - A body in another world's sky is 256–512 px wide, because it is a few dozen pixels on screen.
  - The rings are 1024 px wide.
  - At most 500 KB of maps load on arriving at a world, and the bundled maps together stay under 3 MB.
- **Lazy loading:** a world requests only its own maps, after the scene has drawn, each behind a plain-coloured stand-in. A map that fails to load leaves the stand-in in place. Pluto has no bundled map and stays plain, with a public-domain New Horizons map as a later option.

## Consequences

- Adding a world, or changing how one looks, is an edit to `core/worlds.ts` and its tests. Tests check every entry: daylight at the spawn, unit directions, valid colours, the right maps, the giants on platforms, Saturn alone with rings, and the Sun shrinking with distance.
- Saturn's spawn costs 14 draw calls and about 1.5 ms of frame work. The Moon costs 9 draw calls and 0.6 ms ([performance](../performance.md)).
- The figure's colours are unchanged, but the light it stands in differs (orange under Venus's clouds), so it can look tinted. That is the world, not the figure.
- The scene's JavaScript ceiling rises from 260 to 264 KB gzipped for the shader, rings, platform and world data.
