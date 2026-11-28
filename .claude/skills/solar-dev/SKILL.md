---
name: solar-dev
description: Run, check and preview the solar web app. Use before running any npm or npx command in this repo, and when the preview misbehaves.
---

# Working on solar

## Environment

Node 24+ must be on PATH. If `node` is not found, add your Node install's `bin` folder to PATH first. On this machine that is `~/.local/node/bin` (agent shells don't load it): prefix commands with `export PATH=~/.local/node/bin:$PATH &&`.

## Commands

- `npm run dev`: dev server at http://localhost:5173.
- `npm run check`: types, lint, formatting, unit tests, docs and bundle size. Required before finishing.
- `npm run test:e2e`: builds, serves on port 4176 and runs the Playwright browser tests.
- `npm run perf`: builds, serves on 4176 and measures load and frame work in Chromium on the GPU (`e2e/perf`, about a minute). Run before and after work that could cost frame time; record the numbers in `docs/performance.md`. `?perf` shows the overlay; `?quality=off` pins the pixel ratio.
- `npx prettier --write <files>`: fixes formatting failures.
- Lint is oxlint (`npm run lint`), not ESLint: `npx eslint` downloads an unrelated ESLint and fails for lack of a config.

## Preview pane

The repo's `.claude/launch.json` defines `solar-web` on port 5176, so it does not clash with elemental (5174) or soundscape (5175), and `solar-build` (port 4177) for the production build.

If `preview_start` fails with "Port 5176 is already in use", another session's server is serving this folder: open `http://localhost:5176/` with `preview_start {url}` instead.

The preview pane runs `requestAnimationFrame` at about 30 Hz, so a frame-interval readout shows about 30 ms whatever the scene costs. Measure the scene's own frame work by timing each rAF callback with `gl.finish()` from the page's console.

## Gotchas

- oxlint's React `immutability` rule rejects assigning a field of a `useMemo` object inside `useFrame` (`motion.lean = …`). Mutate through a function call instead (`updateMotion(motion, …)`, `vec.set(…)`); per-frame state still lives in reused objects.
- A new lowercase JSX element (`<ringGeometry>`) needs its three class in `src/scene/threeCatalogue.ts`, or the production build breaks; `scripts/three-catalogue.test.ts` names the missing class.
- To walk the figure from the page console, dispatch `KeyboardEvent`s on `window` by `code` (`keydown`, wait, `keyup`). To time frame work, wrap `requestAnimationFrame` and call `gl.finish()` on `document.querySelector('canvas').getContext('webgl2')`.
- Prettier realigns markdown tables. A scripted edit that matches an old row text silently does nothing; find the row by its first cell, then run Prettier. `docs:check` catches a missing dependency row at commit time.
- `npm run data` hits NSSDCA, Wikidata and JPL Horizons live (Horizons one request at a time, about 10 s). Run it only when refreshing data; tests use the raw documents in `src/core/bodies/__fixtures__/`. When a source changes layout the script fails by design: update the parser and the fixture together.
- Fixtures are excluded from Prettier (`.prettierignore`) so they stay byte-exact; import HTML and text fixtures with `?raw`.
- Scripts run with Node 24's built-in TypeScript support, so imports inside `src/core` use explicit `.ts` extensions.
- Commits run `npm run check` in the Husky hook, so `git commit` also needs Node on PATH, or the hook fails with `npm: command not found`.
- Surface maps can't be fetched by script: NASA SVS answers 403 outside its own pages, and Solar System Scope serves the files only to a browser. The browser pane can't save downloads to disk either. Ask the person to download the JPEGs into `textures-src/` (git-ignored), then run `npm run textures` (needs `cwebp`). Never spoof a user agent or referer to get around a block.
- Any world opens from its link (`#/saturn`). After deleting or renaming a scene module, Vite's hot reload can keep a stale page: reload in full.
- While the preview pane is hidden, rAF drops to a few frames a second and screenshots come back blank. To look at several worlds or time frames, drive headless Chromium on the GPU with the installed Playwright (`chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] })`) against the dev server from a script in your scratchpad. Missing-map errors (`Could not load /textures/…`) are expected until the map is bundled: the world stays plain-coloured.
- Before editing, check that no other session is working in this checkout (`git status` showing files you didn't touch is the sign). Two sessions editing the same files overwrite each other.
- A modal `<dialog>` (the explorer) makes the rest of the page inert: close it before moving focus to `#scene`, and focus its search box after `showModal()` (React's `autoFocus` runs first and loses). In Playwright, `<select>`s are comboboxes with options too, so scope `getByRole('combobox'|'option')` by name or listbox.
- `npm run test:e2e` refuses to start while any other `vite preview` of this folder is running ("Found another Vite preview process"): stop scratch preview servers first.
