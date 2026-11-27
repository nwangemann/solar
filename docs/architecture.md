# Architecture

solar is a single-page browser app with no backend. Everything it shows is computed in the browser or read from data committed to the repository.

## Layers

| Folder      | Holds                                                                                  | May import                  |
| ----------- | -------------------------------------------------------------------------------------- | --------------------------- |
| `src/core`  | Pure TypeScript: maths, data shaping, formatting. Unit-tested.                         | Nothing from React or three |
| `src/scene` | The three.js scene through React Three Fiber, lazy-loaded behind the DOM shell (ADR 3) | `core`, `state`             |
| `src/ui`    | The DOM interface: panels, explorer, help                                              | `core`, `state`             |
| `src/state` | App state shared by the scene and the interface                                        | `core`                      |
| `src/data`  | Generated, committed data files                                                        | —                           |
| `scripts`   | Build-time tools: data fetch, size and docs checks                                     | `core`                      |

`src/core` has no React, three or DOM imports, so its logic runs and is tested in Node.

## Core modules

| Module                                            | Purpose                                                                                                                                  |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `bodies/`                                         | The body catalogue, schema, source parsers (NSSDCA, Horizons, Wikidata) and normaliser; `BODIES` and `bodyById` read the committed data  |
| `figure.ts`                                       | The figure's shape (`figureLayout`, every size from its radius and height, as in elemental) and its per-frame `FigureMotion`             |
| `gait.ts`, `controller.ts`, `input.ts`, `damp.ts` | elemental's walk cycle, kinematic controller, key map and smoothing, copied unchanged (ADR 3)                                            |
| `sphere.ts`                                       | Walking on a sphere: position as a unit vector with a parallel-transported tangent frame; runs the flat controller in that frame (ADR 4) |
| `config.ts`                                       | Tunable values: the figure's (elemental's) and the camera's                                                                              |
| `palette.ts`                                      | Colours: the figure, space and the test sphere                                                                                           |
| `compare.ts`                                      | Compares one world's value with another's ("0.38× Earth"), at precision the data supports                                                |

## Scene

`scene/Scene.tsx` holds the canvas, lights and, for now, a plain test sphere. `scene/Figure.tsx` draws the figure from `core/figure.ts` at its parent's origin and applies the `FigureMotion` written each frame; `scene/SphereWalker.tsx` feeds held keys through the controller, `core/sphere.ts` and the gait, and sets the parent's position and rotation on the surface; `scene/SurfaceCamera.tsx` follows in the walker's tangent frame, with the surface as "down" (ADR 4). Frame priorities order the work: the walker (−1) moves, the figure (−0.5) poses, then the camera (0) follows. In production builds React Three Fiber sees only the three classes listed in `scene/threeCatalogue.ts` (ADR 3).

## Testing

- **Unit tests** (Vitest) next to each `src/core` module. `figure.test.ts` pins the figure's sizes, colours and motion values to elemental's. The data parsers run against the raw source documents in `src/core/bodies/__fixtures__`, and a test validates the committed data against the schema.
- **Browser tests** (Playwright) in `e2e/`, against the production build on port 4176.
- `npm run check` runs types, lint, formatting, unit tests, `docs:check` (every dependency documented) and `size:check` (bundle ceilings); the pre-commit hook and CI run it.
