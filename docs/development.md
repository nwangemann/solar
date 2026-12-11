# Development

How to check, release and maintain solar. To run it, see the [README](../README.md#run-it).

## Check it

```bash
npm run check      # types, lint, formatting, unit tests, docs, bundle size
npm run test:e2e   # production build in headless Chromium, with the axe audit
npm run test:pages # the production build under /solar/, as GitHub Pages serves it
npm run perf       # load and frame-time measurements on the GPU (performance.md)
```

CI runs `check`, the browser tests and the base-path test on every push and pull request (`.github/workflows/check.yml`).

`check` also reads the README and fails on development detail there (commands like these, CI, release steps, agent files): that belongs in this file.

## Refresh data and pictures

```bash
npm run shots      # retake the social card and the README's screenshots from the build on the GPU
npm run data       # refresh the body data from its sources (network)
npm run textures   # convert surface maps in textures-src/ to WebP (needs cwebp)
```

## Release

Move the changelog's Unreleased entries under a new version heading, set `version` in `package.json`, then tag and push, for example `git tag v0.1.0 && git push origin v0.1.0`. The tag deploys itself to GitHub Pages (`.github/workflows/deploy.yml`, [ADR 15](adr/0015-pages-deploy.md)); `main` alone never goes live.
