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

## Planned

Positions and rotation axes for any date will come from [astronomy-engine](https://github.com/cosinekitty/astronomy) (MIT), computed in the browser. Surface textures will come from NASA (public domain) where a global map exists, and from [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0, attributed) otherwise.

Educational text is written for this project from these facts, so no text licence is inherited.
