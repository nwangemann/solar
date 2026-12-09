# solar

A walkable solar system in the browser. A small figure walks all the way round each world, jumps under that world's real gravity, and flies between the planets where they actually are today. A panel opens with each world's data, every number with its unit and its source.

**[Try it live](https://nwangemann.github.io/solar/)** · [Changelog](CHANGELOG.md) · [Architecture](docs/architecture.md) · [Decisions](docs/adr/README.md)

![The figure mid-jump above the Moon, Earth small in the black sky, and a note saying it jumps 6.1 times as high as on Earth](docs/images/moon-jump.jpg)

The figure is the one from [elemental](https://github.com/nwangemann/elemental), a periodic table you walk across. The two are built the same way and the figure is the same, down to its gait.

## What you can do

- **Walk a world.** Each world is a small sphere with its real surface map, under a Sun drawn at its true apparent size. Worlds with air glow along the horizon and have a sky that brightens by day and gives way to stars at night (its colour is illustrative). Walk all the way round it, over the poles and back.
- **Feel its gravity.** Space jumps. Every jump leaves the ground at the same speed, so the height and the hang time come straight from the world's surface gravity: 6.1 times as high on the Moon as on Earth, a heavy thud on Jupiter. The first jump after each landing says how it compares.
- **Hop between worlds.** Press M for the solar system: the Sun, the planets, the Moon and Pluto at today's positions, computed in the browser, on their real tilted axes. Pick one and the figure flies an arc there and drops in. `]` and `[` step outward and inward from the Sun.
- **Read a world.** The panel ranks it ("Largest planet", "Densest planet"), compares its gravity with the world you came from, and lists every property with its unit and source.
- **Find a world.** `/` or ⌘K searches every body, filters by type or by how it compares with Earth, sorts by gravity, size, distance or day length, and shows them all as one table.
- **Stand where there is no ground.** The gas and ice giants have no surface, so the figure stands on a small platform at the 1-bar level, where the air pressure equals Earth's at sea level, and the panel says so. Saturn's rings arch overhead, true to scale with the planet.
- **Link to any world.** `#/mars`, `#/Mars` or `#/499` (its JPL number) opens Mars; the address follows the figure, and Back returns to the last world.

| The system view, today                                                                                                    | Every body as a table                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| ![The Sun and planets on their orbits, with name labels and a note that distances are compressed](docs/images/system.jpg) | ![The explorer's table of all eleven bodies with gravity, diameter, distance, day length and moons](docs/images/explorer.jpg) |
| **Earth and its panel**                                                                                                   | **Under Saturn's rings**                                                                                                      |
| ![The figure on Earth, with the panel ranking it the densest planet and listing its data](docs/images/earth.jpg)          | ![The figure on the platform at Saturn's cloud tops, the rings across the sky](docs/images/saturn.jpg)                        |

<img src="docs/images/phone-mars.jpg" alt="The app on a phone: the figure on Mars with the panel above it" width="220" align="right" />

## Controls

| Keyboard                  | Touch or mouse                       | Does                                             |
| ------------------------- | ------------------------------------ | ------------------------------------------------ |
| W A S D or the arrow keys | Drag (a joystick appears on a phone) | Walk; hold Shift to walk slowly                  |
| Space                     |                                      | Jump                                             |
|                           | Click or tap the ground              | Walk to that spot, the long way round if need be |
| M                         | "Solar system" button                | Open or leave the system view                    |
| Tab to a name, Enter      | Click or tap a world                 | Travel there                                     |
| `]` and `[`               |                                      | Next or previous world from the Sun              |
| `/` or ⌘K (Ctrl K)        | "Find a world" button                | Search, sort and filter every body               |
| I                         | The panel's close button             | Show or hide the world's panel                   |
| ?                         | "Keys" button                        | Every key                                        |

In the system view, drag or the arrow keys turn the view and the wheel or + and − zoom. Escape goes back.

## How it works

- **Walking on a sphere.** The figure's position is a unit vector, and its heading lives in a tangent frame carried along the surface by parallel transport, so it walks over the poles without a seam or a spin. elemental's flat walking controller runs unchanged inside that frame ([ADR 4](docs/adr/0004-walking-on-a-sphere.md)).
- **Real gravity.** Take-off speed is the same everywhere; height and flight time follow from the world's surface gravity in NASA's fact sheets, as an exact parabola along the local "up" ([ADR 6](docs/adr/0006-jumping-under-real-gravity.md)).
- **Real positions.** [astronomy-engine](https://github.com/cosinekitty/astronomy) computes each body's position and rotation axis for today in the browser; nothing is fetched at runtime ([ADR 8](docs/adr/0008-the-system-view.md)).
- **Honest scale.** Distances are compressed logarithmically and sizes by a cube root so every world fits on one screen; the system view says so on screen. On a world, the Sun and Earth in the sky are at their true apparent sizes ([ADR 5](docs/adr/0005-a-worlds-sky-and-camera.md)).
- **Data at build time.** A script reads NASA's NSSDCA fact sheets, checks them against JPL Horizons within a tolerance, adds discovery dates from Wikidata, validates the result with zod and commits it as `src/data/bodies.json` ([ADR 2](docs/adr/0002-body-data.md), [data sources](docs/data-sources.md)).
- **Pure core.** Maths, orbits, scaling and data shaping live in `src/core` as plain TypeScript with no React, three or DOM imports, and are unit-tested. Per-frame code mutates reused objects and never sets React state.

## Accessibility and performance

- Everything the scene shows is also text: a screen-reader status line says where the figure is and which way it faces ("On Mars, near the equator, facing north", with north from the world's spin axis), and every view, the panel, the explorer and the key map work from the keyboard alone. An axe audit (WCAG 2.2 AA) runs in the browser tests on desktop and phone sizes, with a contrast check of text over the live scene. Without WebGL the page says so and still shows every world's data ([ADR 14](docs/adr/0014-accessibility.md)).
- Reduced motion is followed live: trips snap and the system camera stops gliding.
- On an M1 Pro the figure can walk about half a second after the page starts loading, and frame work stays under 2 ms at the 95th percentile in every scene, at a pixel ratio of 2. The scene lowers its resolution step by step if frames run slow. JavaScript is about 306 KB gzipped, the scene and the system view loading after the first paint ([performance](docs/performance.md)).

## Limits

- The Sun and Pluto are drawn in plain colours: their maps are not bundled yet.
- Distances and sizes in the system view are not to scale, and say so.
- On a world, sunlight comes from a fixed direction chosen to put the landing spot in daylight, at the same strength everywhere. Only the system view follows today's date.
- The first release covers the Sun (seen, not landed on), the eight planets, the Moon and Pluto. Other moons, small bodies, surface landmarks, terrain relief and time travel are not in it.

## Run it

Requires Node 24 or later.

```bash
npm install
npm run dev
```

Then open http://localhost:5173 (add `#/earth`, `#/jupiter` and so on to pick a world).

## Check it

```bash
npm run check      # types, lint, formatting, unit tests, docs, bundle size
npm run test:e2e   # production build in headless Chromium, with the axe audit
npm run test:pages # the production build under /solar/, as GitHub Pages serves it
npm run perf       # load and frame-time measurements on the GPU (docs/performance.md)
npm run shots      # retake the social card and these screenshots from the build on the GPU
npm run data       # refresh the body data from its sources (network)
npm run textures   # convert surface maps in textures-src/ to WebP (needs cwebp)
```

CI runs `check`, the browser tests and the base-path test on every push and pull request (`.github/workflows/check.yml`).

## Release

Move the changelog's Unreleased entries under a new version heading, set `version` in `package.json`, then tag and push, for example `git tag v0.1.0 && git push origin v0.1.0`. The tag deploys itself to GitHub Pages (`.github/workflows/deploy.yml`, [ADR 15](docs/adr/0015-pages-deploy.md)); `main` alone never goes live.

## Stack

- [three.js](https://threejs.org/) through [React Three Fiber](https://r3f.docs.pmnd.rs/) for the scene, React 19 for the interface
- Vite 8, TypeScript 7 (strict), oxlint, Prettier
- Vitest for unit tests; Playwright and axe-core for browser tests against the production build

## Docs

- [Architecture](docs/architecture.md)
- [Decisions (ADRs)](docs/adr/README.md)
- [Standards](docs/standards.md)
- [Dependencies](docs/dependencies.md)
- [Data sources](docs/data-sources.md)
- [Performance](docs/performance.md)
- [How it was built with an AI agent](docs/ai-workflow.md)

## Data

| Source                                                                      | What the app uses it for                                                             | Terms                             |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------- |
| [NASA NSSDCA fact sheets](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) | Each world's size, mass, gravity, day and orbit; the Sun's data; Saturn's ring radii | US government work, public domain |
| [JPL Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html)          | A check on the fact sheets at build time; nothing is shipped                         | US government work, public domain |
| [Wikidata](https://www.wikidata.org/)                                       | Discoverers and discovery dates of Uranus, Neptune and Pluto                         | CC0                               |
| [Solar System Scope](https://www.solarsystemscope.com/textures/)            | Surface maps and Saturn's rings                                                      | CC BY 4.0, credited on screen     |

Body data is fetched at build time and committed; planet positions are computed in the browser by astronomy-engine (MIT). Fields and versions are in [docs/data-sources.md](docs/data-sources.md), credits in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Licence

MIT. Data comes from NASA (public domain) and Wikidata (CC0); surface maps are by [Solar System Scope](https://www.solarsystemscope.com/textures/) under CC BY 4.0. Everything third-party is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
