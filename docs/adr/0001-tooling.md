# 1. Tooling

- Status: accepted
- Date: 2026-11-27

## Context

solar is a browser app whose core will be a three.js scene, like elemental. Reusing elemental's toolchain keeps both projects held to the same checks and lets proven configuration carry over unchanged.

## Decision

- Vite 8 with the React TypeScript template, Node 24, npm.
- TypeScript 7 (the native compiler) in strict mode with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- oxlint and Prettier, with elemental's configuration copied as is.
- Vitest for unit tests, Playwright for browser tests against the production build, on port 4176 so it never tests another project's preview server.
- Husky runs `npm run check` before each commit; commitlint enforces Conventional Commits. A GitHub Actions workflow runs the same checks.
- `size:check` and `docs:check` copied from elemental: bundle ceilings and a dependency table that must match `package.json`.
- MIT licence.

## Consequences

The two projects' configs are copies, not a shared package, so a tooling fix in one has to be copied to the other by hand. With two projects that is cheaper than maintaining a shared package.
