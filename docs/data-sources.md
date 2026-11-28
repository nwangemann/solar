# Data sources

Body data is fetched at build time by `npm run data` (`scripts/build-bodies.ts`), checked against a second source, validated, and committed as `src/data/bodies.json` (about 1.5 KB gzipped). The app makes no runtime API calls. Re-run the script to refresh; the output is in a fixed order, so the diff shows exactly what changed. Why these sources, and how they are checked, is in [ADR 2](adr/0002-body-data.md).

| Source                                                                                              | Licence                    | Fields taken                                                                                                                                                                                                                                                                                              |
| --------------------------------------------------------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [NASA NSSDCA Planetary Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) (metric table) | US government work, public | For the planets, the Moon and Pluto: mass, diameter, density, gravity, escape velocity, rotation period, length of day, distance, perihelion, aphelion, orbital period, speed, inclination and eccentricity, obliquity, mean temperature, surface pressure, number of moons, rings, global magnetic field |
| [NASA NSSDCA Sun Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html)          | US government work, public | For the Sun: mass, volumetric mean radius (doubled to a diameter), density, surface gravity, escape velocity, sidereal rotation period (at 16° latitude), obliquity to the ecliptic, effective temperature                                                                                                |
| [JPL Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) (`OBJ_DATA`, keyless)            | US government work, public | Nothing is shipped. Its volumetric mean radius and density check each fact-sheet body: the script fails if radius differs by more than 4 % (the sheets give equatorial diameters, and the giants bulge about 3.5 %) or density by more than 2 %                                                           |
| [Wikidata](https://www.wikidata.org/) (SPARQL endpoint)                                             | CC0                        | Discoverers (P61) and discovery date (P575), kept only where both are concrete: Uranus, Neptune and Pluto. Bodies known since antiquity, and Earth, have no discovery                                                                                                                                     |

How the values read:

- **Giants.** Diameter and gravity are at the 1-bar level. Surface pressure is empty: there is no solid surface to measure it at.
- **The Moon.** Its orbit is around Earth: distance, perihelion, aphelion, period and speed are Earth-relative, as the fact sheet marks them.
- **Rotation.** A negative rotation period means the body spins backwards (Venus, Uranus, Pluto). Length of day is the solar day, sunrise to sunrise.
- **The Sun.** Its temperature is the photosphere's effective temperature, converted from 5,772 K to °C. It has no orbit, day length or moons in the data.
- **Precision.** Values are kept as the fact sheet prints them (often two or three significant figures); the app does not show more precision than that.

The raw documents the parsers are tested against are in `src/core/bodies/__fixtures__`, as fetched on 2026-11-27.

## Surface maps

All from [Solar System Scope](https://www.solarsystemscope.com/textures/) (INOVE), CC BY 4.0, credited on screen and in `THIRD_PARTY_NOTICES.md`. Sizes follow the texture budget in ADR 7.

| Map                                           | Source file                                                          | In the app                                                                                   |
| --------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Mercury                                       | `2k_mercury.jpg`                                                     | `public/textures/mercury.webp`, 2048 × 1024                                                  |
| Venus (surface under the clouds)              | `2k_venus_surface.jpg`                                               | `public/textures/venus.webp`, 2048 × 1024                                                    |
| Earth (day)                                   | `2k_earth_daymap.jpg`                                                | `public/textures/earth.webp`, 2048 × 1024; `earth-small.webp`, 512 × 256, for the Moon's sky |
| Moon                                          | `2k_moon.jpg`                                                        | `public/textures/moon.webp`, 2048 × 1024; `moon-small.webp`, 256 × 128, for Earth's sky      |
| Mars                                          | `2k_mars.jpg`                                                        | `public/textures/mars.webp`, 2048 × 1024                                                     |
| Jupiter, Saturn, Uranus, Neptune (cloud tops) | `2k_jupiter.jpg`, `2k_saturn.jpg`, `2k_uranus.jpg`, `2k_neptune.jpg` | `public/textures/<world>.webp`, 2048 × 1024                                                  |
| Saturn's rings                                | `2k_saturn_ring_alpha.png` (radial strip with alpha)                 | `public/textures/saturn-rings.webp`, 1024 px wide                                            |
| Venus from space (cloud tops)                 | `2k_venus_atmosphere.jpg`                                            | `public/textures/venus-small.webp`, 256 × 128, for the system view                           |
| System view                                   | the planets' maps above                                              | `public/textures/<world>-small.webp`, 256 × 128 (Earth's 512 × 256), 0–6 KB each             |
| Sun                                           | `2k_sun.jpg` (not bundled)                                           | `public/textures/sun-small.webp`, 256 × 128, once bundled; the Sun is drawn plain            |

Solar System Scope has no map of Pluto: it is drawn in a plain colour, and a public-domain New Horizons mosaic is a later option. Neither the Sun nor Pluto requests a map until one is bundled (`UNMAPPED` in `core/system.ts`; take an id out once `npm run textures` has made its file), so the page asks for no missing files. Any map that fails to load leaves its world in its plain colour.

## Other values in the scene

| Value                                                                                                | Source                                                                                                                    |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Saturn's main rings, 74,658 km (C ring inner edge) to 136,775 km (A ring outer edge) from the centre | [NASA NSSDCA Saturnian Rings Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html), public domain |
| Angular sizes of the Sun, Earth and the Moon in a world's sky                                        | Computed from the diameters and mean distances in `src/data/bodies.json`                                                  |
| Sky colours by day, atmosphere glow colours, light strength                                          | Illustrative, chosen for this project; not measured and not to scale (ADR 7)                                              |

NASA's public-domain maps are preferred where they can be had. The CGI Moon Kit (NASA SVS 4720) refuses downloads outside its own pages as of 2026-11-27, so the Moon uses Solar System Scope's map. Neither host allows scripted downloads: the source JPEGs are downloaded by hand into `textures-src/` at the repository root, which is git-ignored, and `npm run textures` converts them with `cwebp` (libwebp), skipping any source that is missing. The WebP output is committed.

Every map is equirectangular with longitude 0 at its centre, which three's sphere places on +x. The Moon keeps that face toward Earth.

## Positions

The system view's positions and rotation axes come from [astronomy-engine](https://github.com/cosinekitty/astronomy) 2.1.19 (MIT), computed in the browser for the moment the view opens: VSOP87 for the planets, a lunar theory for the Moon, an integrated orbit for Pluto and the IAU WGCCRE 2015 rotation axes. Distances and sizes in that view are not to scale (ADR 8); directions are.

Educational text is written for this project from these facts, so no text licence is inherited.
