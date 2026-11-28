# 6. Jumping under real gravity

- Status: accepted
- Date: 2026-11-27

## Context

Gravity is the one piece of a world's data the visitor should feel rather than read. A jump has to be a small hop on Earth, clearly higher and slower on the Moon, and a heavy thud on Jupiter, and the differences must be the real ones, not tuned by eye.

## Decision

- **Same legs everywhere.** The figure leaves the ground at the same speed on every world (3 m/s, a good standing jump). Height is v²/2g and flight time 2v/g, so both scale exactly as 1 / gravity, with gravity from the NASA fact sheet in the committed data. On the Moon (1.6 m/s²) the jump is 6.1× higher and 6.1× longer than on Earth (9.8 m/s²); tests derive this from the data.
- **One scale factor.** 2 m per world unit, so the figure stands about 1.2 m tall. An Earth jump rises 0.46 m (0.23 units, a third of the figure's height) for 0.61 s; a Moon jump 2.8 m for 3.75 s.
- **Exact flight.** `core/jump.ts` integrates the parabola exactly for constant gravity, along the surface normal, so the peak and the flight time do not depend on frame rate. Gravity does not weaken with height; at these heights the difference is far below a pixel.
- **Steering in the air** keeps 35 % of the ground's acceleration, so a jump keeps its momentum but can still be nudged. A press up to 0.12 s before landing jumps again on touchdown.
- **The body reacts.** The gait's arms-up gesture (elemental's) rises on take-off and the feet stop stepping; landing squashes the body by 12 % of its height on Earth, scaled by √(g / Earth's) and capped at 25 %, so heavy worlds land harder.
- **A note on the first jump on each world** compares it with Earth: "On the Moon you jump 6.1× as high as on Earth and stay up 6.1× as long. Gravity here is 1.6 m/s², 0.16× Earth's (NASA)." It is a polite live region, so screen readers announce it, and it clears after 8 s. The scene posts it through a small external store (`state/notice.ts`) rather than React state.
- **Input:** Space jumps (`core/input.ts` gains a `jump` action and a once-per-press queue that ignores key repeat). This is the one change to elemental's copied input module.

## Consequences

- On worlds with strong gravity the jump is barely visible (Jupiter: 0.19 m, 0.26 s). That is the honest result and part of the lesson; the landing squash carries the "heavy" feel.
- The first-jump note always compares with Earth.
  - Amended 2026-11-27 (ADR 9): it compares with the world the figure came from, and with Earth only before any trip.
- Walking and jumping on the Moon costs 0.3 ms median frame work, the same as walking ([performance](../performance.md)).
