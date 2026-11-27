# Dependencies

| Package                           | Why                                                                                                                |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `react`                           | Interface                                                                                                          |
| `zod`                             | Body schema: validates the generated data (data script and tests) and gives the `Body` type; not in the app bundle |
| `three`                           | 3D rendering (WebGL2)                                                                                              |
| `@react-three/fiber`              | React renderer for three.js: the scene as components, per-frame work in `useFrame`                                 |
| `@types/three`                    | three.js types                                                                                                     |
| `react-dom`                       | Renders the interface in the browser                                                                               |
| `@commitlint/cli`                 | Checks commit messages                                                                                             |
| `@commitlint/config-conventional` | Conventional Commits rules for commitlint                                                                          |
| `@playwright/test`                | Browser tests                                                                                                      |
| `@types/node`                     | Node types for config files and scripts                                                                            |
| `@types/react`                    | React types                                                                                                        |
| `@types/react-dom`                | React DOM types                                                                                                    |
| `@vitejs/plugin-react`            | React support in Vite                                                                                              |
| `husky`                           | Git hooks that run the checks                                                                                      |
| `oxlint`                          | Linter                                                                                                             |
| `prettier`                        | Formatter                                                                                                          |
| `typescript`                      | Type checking                                                                                                      |
| `vite`                            | Dev server and build                                                                                               |
| `vitest`                          | Unit tests                                                                                                         |
