# Architecture

solar is a single-page browser app with no backend. Everything it shows is computed in the browser or read from data committed to the repository.

## Layers

| Folder      | Holds                                                                    | May import                  |
| ----------- | ------------------------------------------------------------------------ | --------------------------- |
| `src/core`  | Pure TypeScript: maths, data shaping, formatting. Unit-tested.           | Nothing from React or three |
| `src/scene` | The three.js scene through React Three Fiber (from the first scene step) | `core`, `state`             |
| `src/ui`    | The DOM interface: panels, explorer, help                                | `core`, `state`             |
| `src/state` | App state shared by the scene and the interface                          | `core`                      |
| `src/data`  | Generated, committed data files                                          | —                           |
| `scripts`   | Build-time tools: data fetch, size and docs checks                       | `core`                      |

`src/core` has no React, three or DOM imports, so its logic runs and is tested in Node.

## Core modules

| Module       | Purpose                                                                                                                                 |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `bodies/`    | The body catalogue, schema, source parsers (NSSDCA, Horizons, Wikidata) and normaliser; `BODIES` and `bodyById` read the committed data |
| `compare.ts` | Compares one world's value with another's ("0.38× Earth"), at precision the data supports                                               |

## Testing

- **Unit tests** (Vitest) next to each `src/core` module. The data parsers run against the raw source documents in `src/core/bodies/__fixtures__`, and a test validates the committed data against the schema.
- **Browser tests** (Playwright) in `e2e/`, against the production build on port 4176.
- `npm run check` runs types, lint, formatting, unit tests, `docs:check` (every dependency documented) and `size:check` (bundle ceilings); the pre-commit hook and CI run it.
