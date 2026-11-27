# Data sources

The app will make no runtime API calls. Body data is fetched at build time by a script, validated, and committed under `src/data`; planet positions are computed in the browser.

No data is bundled yet. These are the sources chosen for the first data set; each was checked live on 2026-11-27, and its row here gains the exact fields taken when the data script lands.

| Source                                                                                  | Licence                    | Planned use                                                           |
| --------------------------------------------------------------------------------------- | -------------------------- | --------------------------------------------------------------------- |
| [NASA NSSDCA Planetary Fact Sheets](https://nssdc.gsfc.nasa.gov/planetary/factsheet/)   | US government work, public | Primary physical and orbital data for the planets, the Moon and Pluto |
| [JPL Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) (keyless)            | US government work, public | Cross-check of physical data in tests                                 |
| [JPL Small-Body Database API](https://ssd-api.jpl.nasa.gov/doc/sbdb.html) (keyless)     | US government work, public | Dwarf planets and small bodies                                        |
| [Wikidata](https://www.wikidata.org/) (SPARQL endpoint)                                 | CC0                        | Names, discovery and etymology                                        |
| [astronomy-engine](https://github.com/cosinekitty/astronomy) (npm, runs in the browser) | MIT                        | Positions and rotation axes for any date                              |

Surface textures will come from NASA (public domain) where a global map exists, and from [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0, attributed) otherwise.

Educational text is written for this project from these facts, so no text licence is inherited.
