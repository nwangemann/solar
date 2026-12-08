---
name: solar-dev
description: Run, check and preview the solar web app. Use before running any npm or npx command in this repo, and when the preview misbehaves.
---

# Working on solar

## Environment

Node 24+ must be on PATH.

## Shared know-how

Load the `web-stack` skill first (user-level, `~/.claude/skills/web-stack/SKILL.md`; it is not part of this repository). It covers Node on PATH, lint, formatting, commit hooks, Vite, the preview pane and Playwright. Its `three.md` covers three.js and React Three Fiber. This file holds only what is particular to solar.

## Commands

- `npm run dev`: dev server at http://localhost:5173.
- `npm run check`: types, lint, formatting, unit tests, docs and bundle size. Required before finishing.
- `npm run test:e2e`: builds, serves on port 4176 and runs the Playwright browser tests.
- `npm run perf`: builds, serves on 4176 and measures load and frame work in Chromium on the GPU (`e2e/perf`, about a minute). Run before and after work that could cost frame time; record the numbers in `docs/performance.md`. `?perf` shows the overlay; `?quality=off` pins the pixel ratio.
- `npx prettier --write <files>`: fixes formatting failures.

## Preview pane

The repo's `.claude/launch.json` defines `solar-web` on port 5176, so it does not clash with elemental (5174) or soundscape (5175), and `solar-build` (port 4177) for the production build.

If `preview_start` fails with "Port 5176 is already in use", another session's server is serving this folder: open `http://localhost:5176/` with `preview_start {url}` instead.


## Gotchas

- `npm run data` hits NSSDCA, Wikidata and JPL Horizons live (Horizons one request at a time, about 10 s). Run it only when refreshing data; tests use the raw documents in `src/core/bodies/__fixtures__/`. When a source changes layout the script fails by design: update the parser and the fixture together.
- Fixtures are excluded from Prettier (`.prettierignore`) so they stay byte-exact; import HTML and text fixtures with `?raw`.
- Surface maps can't be fetched by script: NASA SVS answers 403 outside its own pages, and Solar System Scope serves the files only to a browser. The browser pane can't save downloads to disk either. Ask the person to download the JPEGs into `textures-src/` (git-ignored), then run `npm run textures` (needs `cwebp`). Never spoof a user agent or referer to get around a block.
- Any world opens from its link (`#/saturn`). After deleting or renaming a scene module, Vite's hot reload can keep a stale page: reload in full.
- While the preview pane is hidden, rAF drops to a few frames a second and screenshots come back blank. To look at several worlds or time frames, drive headless Chromium on the GPU with the installed Playwright (`chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] })`) against the dev server from a script in your scratchpad. Missing-map errors (`Could not load /textures/…`) are expected until the map is bundled: the world stays plain-coloured.
