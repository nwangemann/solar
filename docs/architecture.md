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

| Module                                            | Purpose                                                                                                                                                                                                                                                   |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bodies/`                                         | The body catalogue, schema, source parsers (NSSDCA, Horizons, Wikidata) and normaliser; `BODIES` and `bodyById` read the committed data                                                                                                                   |
| `figure.ts`                                       | The figure's shape (`figureLayout`, every size from its radius and height, as in elemental) and its per-frame `FigureMotion`                                                                                                                              |
| `gait.ts`, `controller.ts`, `input.ts`, `damp.ts` | elemental's walk cycle, kinematic controller, key map and smoothing, copied unchanged (ADR 3) except the Space jump in `input.ts` (ADR 6)                                                                                                                 |
| `sphere.ts`                                       | Walking on a sphere: position as a unit vector with a parallel-transported tangent frame; runs the flat controller in that frame (ADR 4); `clampToCap` keeps the figure on a giant's platform (ADR 7)                                                     |
| `sky.ts`                                          | The sky from a world: seeded starfield, angular sizes, the camera-centred sky sphere (ADR 5)                                                                                                                                                              |
| `scale.ts`                                        | The system view's compressed distances and enlarged sizes (ADR 8)                                                                                                                                                                                         |
| `system.ts`                                       | Bodies' positions, rotation axes and orbits on a date from astronomy-engine, in scene axes and the compressed scale                                                                                                                                       |
| `orbit.ts`                                        | The system view's orbit camera: yaw, pitch and distance easing toward goals, within limits                                                                                                                                                                |
| `travel.ts`                                       | Travel between worlds: the raised launch arc, its easing and flight time, and the landing drop's starting speed (ADR 9)                                                                                                                                   |
| `worlds.ts`                                       | Each world's look as data (ADR 7): surface colour and map, spawn, Sun direction and size, light, atmosphere and sky colour, ground or giant's platform, Saturn's rings, bodies in its sky; daylight and the sky's colour through the day; `#/world` links |
| `jump.ts`                                         | Jumping under a world's gravity: exact flight along the surface normal, landing squash, the first-jump note's wording (ADR 6)                                                                                                                             |
| `config.ts`                                       | Tunable values: the figure's (elemental's) and the camera's                                                                                                                                                                                               |
| `palette.ts`                                      | Colours: the figure, space, the panel, each world's accent (ADR 10) and the WCAG contrast ratio that tests them                                                                                                                                           |
| `worldFacts.ts`                                   | The world panel's wording (ADR 10): the ranked line, the gravity comparison with the last world, the overview and grouped properties with units and sources                                                                                               |
| `explore.ts`                                      | The explorer's rows, search, filters and sort, and the readings it shows with units (ADR 11)                                                                                                                                                              |
| `compare.ts`                                      | Compares one world's value with another's ("0.38× Earth"), at precision the data supports                                                                                                                                                                 |

## Scene

`scene/Scene.tsx` holds the canvas and puts the figure on the world the address names (`#/mars`, `#/Mars` or `#/499`, read through `state/world.ts`, which also rewrites the address as the world changes; Earth by default), with that world's lights. `scene/WorldSurface.tsx` draws a world from its `WorldLook` (ADR 7): the ground or cloud deck with its map once loaded (`scene/TexturedSphere.tsx`), the atmosphere's glow, a giant's platform and Saturn's rings. `scene/Sky.tsx` draws the stars, the Sun and other bodies on a sphere that follows the camera (ADR 5), and sets the background to the sky's colour for the daylight where the figure stands. `scene/Figure.tsx` draws the figure from `core/figure.ts` at its parent's origin and applies the `FigureMotion` written each frame; `scene/SphereWalker.tsx` feeds held keys through the controller, `core/sphere.ts` and the gait, and sets the parent's position and rotation on the surface; `scene/SurfaceCamera.tsx` follows in the walker's tangent frame, with the surface as "down" (ADR 4). Frame priorities order the work: the walker (−1) moves, the figure (−0.5) poses, the camera (−0.25) follows, then the sky (0) centres on the camera. M (or the button in the corner, through `state/view.ts`) swaps the world for `scene/SystemView.tsx`, a separate lazy chunk with astronomy-engine (ADR 8): the bodies at today's positions from `core/system.ts`, their orbits, a ring round the figure's world and an orbit camera from `core/orbit.ts`. Each body's name is a DOM button over the canvas (`Scene.tsx`), moved onto its body every frame through `scene/labels.ts`; clicking a body or its label starts a trip in `state/travel.ts`, the system view flies the figure along an arc from `core/travel.ts` and calls `arrive`, and the new world drops the figure in under its own gravity (ADR 9). The figure's surface state is made per world in `Scene.tsx`, above the views, so the system view does not reset it. In production builds React Three Fiber sees only the three classes listed in `scene/threeCatalogue.ts` (ADR 3).

## Interface and state

`ui/WorldPanel.tsx` is the world panel (ADR 10), a lazy chunk of its own: it reads the current and previous world from `state/world.ts` and the view and trip stores, and shows the text `core/worldFacts.ts` writes, in the world's accent from `core/palette.ts`. It opens on every arrival and hides in the system view; I closes and reopens it.

`ui/Explorer.tsx` is the explorer (ADR 11), another lazy chunk: ⌘K, Ctrl+K or `/` opens a modal dialog that searches, filters and sorts the rows from `core/explore.ts` and shows them as a list (a combobox) or a plain table. Choosing a body calls `travelTo` in `state/travel.ts`, which opens the system view and picks the body as a click there would. Keys pressed inside the dialog stay inside it.

`ui/NoticeLine.tsx` shows the scene's short notes (the first-jump comparison) in a polite live region; the scene posts them through `state/notice.ts`, a small external store read with `useSyncExternalStore`, so per-frame code never touches React state.

## Testing

- **Unit tests** (Vitest) next to each `src/core` module. `figure.test.ts` pins the figure's sizes, colours and motion values to elemental's. The data parsers run against the raw source documents in `src/core/bodies/__fixtures__`, and a test validates the committed data against the schema.
- **Browser tests** (Playwright) in `e2e/`, against the production build on port 4176: the app loads, every world opens from its link and names itself, a link change switches world, the first jumps on the Moon and Earth announce their comparisons, and the world panel ranks and compares worlds, lists properties with sources and opens and closes from the keyboard, and the explorer searches, filters, sorts, lists every body in a table and travels to the chosen one.
- `npm run check` runs types, lint, formatting, unit tests, `docs:check` (every dependency documented) and `size:check` (bundle ceilings); the pre-commit hook and CI run it.
