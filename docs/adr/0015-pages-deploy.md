# 15. Deploying releases to GitHub Pages

- Status: accepted
- Date: 2026-11-27

## Context

solar is a static build: Vite, no server, body data in the bundle, positions computed in the browser, no runtime API calls. It needs a public URL so people can try it without cloning. `main` carries work between releases, so what goes live should be a release, not every push. elemental, built the same way, already deploys like this (its ADR 21).

## Options

- **GitHub Pages from a workflow.** Free for a public repository, same account as the code, no extra secrets. Serves under `/<repo>/`, so the build needs a base path. No custom headers.
- **A third-party static host** (Netlify, Cloudflare Pages, Vercel). Preview deploys and custom headers, but another account, another integration and its own terms.
- **Deploy every push to `main`.** Always fresh, but publishes work in progress.

## Decision

GitHub Pages, deployed by `.github/workflows/deploy.yml`, copied from elemental:

- Pushing a `v*` tag builds that tag and deploys it. A manual run (`workflow_dispatch`) deploys the ref it is given, or the latest `v*` tag when empty.
- The build runs `npm run build -- --base "/<repo>/"`. The base is set only there, so local dev, `vite preview` and the browser tests keep `/`.
- Every asset path goes through Vite: surface maps are requested as `import.meta.env.BASE_URL + path`, and `index.html`'s icon is rewritten by the build.
- **The base path is tested.** `npm run test:pages` (`playwright.pages.config.ts`, `e2e/pages/`) builds with `--base /solar/`, serves it on port 4178 and fails on any request outside `/solar/` or answered with an error, while it opens every world, a deep link and the system view. CI runs it after the browser tests.
- Deep links are hash-based (`#/mars`, ADR 9), so Pages needs no 404 fallback for routes.
- The Pages source is "GitHub Actions", set once in the repository settings.

## Consequences

- The live site is the latest release, at https://nwangemann.github.io/solar/. Work on `main` goes live only when a tag is pushed.
- A release is: move the changelog's Unreleased entries under the version, set `version` in `package.json`, tag `vX.Y.Z`, push the tag.
- A new absolute URL that skips Vite breaks under `/solar/`; `npm run test:pages` catches it.
- Pages sets its own short cache headers; Vite's hashed file names keep updates safe. Surface maps are not hashed (`public/textures/`), so a changed map can take a few minutes to reach a returning visitor.

## Amendment, 2026-11-27: link previews

A shared link should unfurl with a picture and a sentence, and link-preview crawlers need absolute URLs, so they point at the Pages address:

- `index.html` carries `og:*` and `twitter:card` tags, a canonical link and `theme-color`, with `og:url` and `og:image` under `package.json`'s `homepage`. A `<noscript>` line says the page needs JavaScript.
- The card is `public/social-card.jpg`, 1280 × 640, a JPEG under 300 KB (about 67 KB): the figure on Saturn's platform under the rings, with the title and the map credit. `npm run shots` (`playwright.shots.config.ts`, `e2e/shots/`) takes it from the production build in Chromium on the GPU, with the buttons and panel hidden; the same spec takes the README's screenshots into `docs/images/` (JPEGs held under 150 KB each and 600 KB together by `scripts/image-budget.test.ts`). It is run by hand after a visible change, not in CI.
- `scripts/share-meta.test.ts` checks that the tags exist, that their URLs match `homepage`, and that the card is bundled at the size the tags state.
- If the repository or its Pages address changes, `homepage` and these tags change with it.
