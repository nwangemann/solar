# 4. Walking on a sphere

- Status: accepted
- Date: 2026-11-27

## Context

The figure walks all the way round small spherical worlds. Its feel (acceleration, turning, lean) is elemental's flat controller, tuned and tested, and should not change. A position stored as latitude and longitude breaks down at the poles: heading flips and steps jump as the meridians meet. Input has to stay camera-relative everywhere on the sphere.

## Decision

- **Position and frame, not angles.** `core/sphere.ts` stores the body's place as a unit vector `up` from the world's centre, plus a tangent frame (`frameX`, `up`, `frameZ`, right-handed like three's axes).
- **The flat controller runs unchanged in that frame.** Each step it starts at the local origin; its displacement in the tangent plane becomes a rotation of position and frame together about `up × displacement`, by `distance / radius`. Its velocity, heading and lean are local to the frame and carry over untouched, so a test checks they match the flat controller step for step.
- **Rotating the frame with the position is parallel transport.** Walking straight ahead follows a great circle and returns to its start; nothing is special at a pole. The frame is re-orthonormalised after every move, so rounding error cannot build up.
- **The camera holds the same frame**, eased, and sits behind and above the figure in it at the flat camera's pitch and distance. "Forward" on the keys is therefore always away from the viewer, and the surface is always "down" on screen.
- **Placement stays outside the figure** (ADR 3): `scene/SphereWalker.tsx` sets the parent group's position (`up × radius`) and rotation (the frame, then the heading about `up`).

## Consequences

- Walking a closed loop that encloses area turns the frame (the holonomy of a sphere: an equator–pole–equator triangle turns it by a right angle). On screen this is the camera slowly turning with the walk, which is what walking round a ball looks like; a test pins it.
- The frame has no fixed north, so "north" for a status line or a compass has to be computed from the world's rotation axis when it is needed.
- Per step the work is three Rodrigues rotations and a re-orthonormalisation, with no allocation. Walking on the plain 6-unit test sphere costs 0.7 ms median and 1.0 ms p95 of frame work (M1 Pro, preview pane), most of it drawing the 48 × 32 test mesh.
