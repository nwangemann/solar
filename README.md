# solar

A walkable solar system. The small figure from [elemental](https://github.com/nwangemann/elemental) walks all the way round each world, feels that world's real gravity when it jumps, and hops between planets placed where they actually are today.

## Status

Early. The figure can stand, walk and jump on every planet, the Moon and Pluto, starting on Earth. Press M for the system view with every world where it is today, and pick one to fly there. Open a world by its link, for example `#/mars`, `#/Mars` or `#/499` (its JPL number). On the gas and ice giants it stands on a small platform at the cloud tops. A panel shows each world's data with units and sources, ranks it, and compares its gravity with the last world. Press / or ⌘K to search, sort and filter every body, as a list or a table, and travel to one. Click or tap the ground to walk there, or use the on-screen joystick on a touch screen; ] and [ go to the next or previous world from the Sun, and ? lists every key. What each release adds is in the [changelog](CHANGELOG.md).

## What it will do

- **Walk a world.** Each world is a small sphere with its real surface map. Walk all the way round it; jump, and the height and hang time come from its real surface gravity.
- **Hop between worlds.** Pull back to the system: the Sun and planets at today's positions, computed in the browser. Pick a world and the figure travels there.
- **Find a world.** Search every body, sort and filter it by gravity, size, distance or day length, see them all in one table, and travel to the one you choose.
- **Read a world.** A panel opens on landing with the world's data, its units and sources, and how it compares with the last world you stood on.

The first release covers the Sun (seen from a distance), the eight planets, the Moon and Pluto. Distances and sizes are compressed so every world fits on screen, and the app says so.

## Stack

- [three.js](https://threejs.org/) through [React Three Fiber](https://r3f.docs.pmnd.rs/) for the scene, React 19 for the interface
- Vite 8, TypeScript 7 (strict), oxlint, Prettier
- Vitest for unit tests, Playwright for browser tests against the production build

Data comes from free public sources (NASA, JPL, Wikidata), fetched at build time; see [docs/data-sources.md](docs/data-sources.md).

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
npm run test:e2e   # production build in headless Chromium
npm run test:pages # the production build under /solar/, as GitHub Pages serves it
npm run shots      # retake the social card from the build on the GPU (by hand, after visible changes)
npm run perf       # load and frame-time measurements on the GPU (docs/performance.md)
npm run data       # refresh the body data from its sources (network)
npm run textures   # convert hand-downloaded surface maps to WebP (needs cwebp)
```

CI runs `check`, the browser tests and the base-path test on every push and pull request (`.github/workflows/check.yml`).

## Release

Move the changelog's Unreleased entries under a new version heading, set `version` in `package.json`, then tag and push, for example `git tag v0.1.0 && git push origin v0.1.0`. The tag deploys itself to GitHub Pages (`.github/workflows/deploy.yml`, [ADR 15](docs/adr/0015-pages-deploy.md)); `main` alone never goes live.

## Docs

- [Architecture](docs/architecture.md)
- [Decisions (ADRs)](docs/adr/README.md)
- [Standards](docs/standards.md)
- [Dependencies](docs/dependencies.md)
- [Data sources](docs/data-sources.md)
- [Performance](docs/performance.md)
- [How it was built with an AI agent](docs/ai-workflow.md)

## Licence

MIT. Third-party data and assets are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
