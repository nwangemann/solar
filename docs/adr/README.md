# Architecture decision records

Each record states one decision, why it was made and what it costs. Later changes are added as dated amendments inside the record they change, so a record reads as its own history. All are accepted.

| ADR                                     | Decision                                                                                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [1](0001-tooling.md)                    | Tooling.                                                                                                                                                      |
| [2](0002-body-data.md)                  | Body data: NSSDCA fact sheets, checked against JPL Horizons.                                                                                                  |
| [3](0003-scene-and-figure.md)           | Scene, figure and bundle: elemental's figure copied and pinned, a lazy scene, a curated three namespace.                                                      |
| [4](0004-walking-on-a-sphere.md)        | Walking on a sphere: the flat controller in a parallel-transported tangent frame.                                                                             |
| [5](0005-a-worlds-sky-and-camera.md)    | A world's sky and camera: a camera-centred sky at true apparent sizes, a lower camera that shows the horizon.                                                 |
| [6](0006-jumping-under-real-gravity.md) | Jumping under real gravity: same take-off speed everywhere, height and flight time from the data.                                                             |
| [7](0007-every-worlds-surface.md)       | Every world's surface: looks as data, air and sky colour, a platform on the giants, Saturn's rings, WebP maps on a budget, loaded per world.                  |
| [8](0008-the-system-view.md)            | The system view: today's positions from astronomy-engine on a compressed, tested scale, loaded on first use.                                                  |
| [9](0009-travel.md)                     | Travel: labels as buttons, a raised arc, a drop under the new world's gravity, reduced motion snaps, deep links in three spellings, Earth by default.         |
| [11](0011-the-explorer.md)              | The explorer: search, filter by type and against Earth, sort by gravity, size, distance or day, as a list or a table; travel as in ADR 9; its own lazy chunk. |
| [12](0012-input-parity.md)              | Input parity: tap-to-walk on the sphere, elemental's touch joystick, a key map on `?`, and `[` / `]` to the next or previous world from the Sun.              |
| [10](0010-the-world-panel.md)           | The world panel: one ranked line, gravity compared with the last world, facts with units and sources, an AA-tested accent per world, its own lazy chunk.      |
