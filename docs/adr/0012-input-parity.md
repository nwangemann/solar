# 12. Input parity: tap-to-walk on the sphere, a touch joystick, a key map, and `[` / `]` between worlds

- Status: accepted
- Date: 2026-11-27

## Context

Until now the figure walked only from the keyboard, so a phone could look but not walk, and every key had to be learnt from the scene's label. elemental already solved the same problem on a flat table: click or tap to walk, a joystick for touch, a key map on `?`, and `[` / `]` to step through the elements. Its figure and controller are copied here (ADR 3), so its input should be too, with one change: the ground is a sphere.

## Decision

- **One intent, three sources** (`core/steering.ts`), as in elemental: the keyboard always wins, then the touch joystick, then a walk target from a click or tap. Keys or the joystick cancel a walk target, so the player can always take over.
- **The walk target is a point on the sphere**, a unit vector from the world's centre. Each frame it is projected onto the walker's tangent plane and steered toward in the walker's frame, so the figure follows the great circle to it; it slows within 0.6 units and stops within 0.06 (elemental's values), measured along the surface. A tap's ray meets the walking sphere analytically (`raySphere`); a tap on the sky does nothing. On a giant the target is pulled back onto the platform, so a tap past the edge walks to the edge. A target straight through the world is walked toward ahead.
- **A tap is short and still** (≤ 500 ms, ≤ 10 px of drift, one finger), elemental's threshold, so a drag is never a tap. A ring, elemental's warm white, pulses once on the target and holds faintly until the figure arrives or the walk is taken over; one mesh, drawn only while live. Under reduced motion it does not pulse.
- **The joystick is elemental's, copied**: shown only with a coarse pointer; a fixed pad above "Find a world" on wider touch screens, and on phones a stick that appears under the thumb once a touch drifts past the tap threshold. Its deflection is in the walker's frame, which the camera holds (ADR 4), so pushing up walks away from the viewer. It is hidden from screen readers: the keyboard is the accessible way to walk. It shows only on a world, not in the system view, where a drag turns the view.
- **`]` and `[` travel to the next or previous world by distance from the Sun** (Mercury, Venus, Earth, the Moon, Mars … Pluto, wrapping at the ends; `WORLDS_OUTWARD` in `core/explore.ts`), through `travelTo` (ADR 11): the system view opens and the trip is flown, or with reduced motion the figure is there at once. They work from the system view too, and are ignored mid-trip. The keys are read by character, so they follow the keyboard layout.
- **The key map** (`ui/KeyHelp.tsx`): `?` outside a text field, or the "Keys" button under the title, opens a modal dialog listing every key and the touch gestures, grouped by where they apply. `?`, Escape, the close button or a click outside close it; keys pressed inside stay inside. It is a lazy chunk of its own, like the explorer. On narrow screens, where the world panel takes the top, the button is hidden and `?` still opens it.

## Consequences

- A phone can walk: tap where to go, or drag anywhere for a joystick. How it feels on a real phone is still to be judged by hand.
- Steering adds a few dot products per frame and no allocations; walking to a tapped point measured 0.2 ms median, 0.3 ms p95 of frame work on the Moon in the preview pane.
- Total JavaScript grows by about 4 KB gzipped (the key map's chunk and the steering code in the scene's); the total ceiling rises from 300 to 304 KB, far under the 450 KB budget. The shell is unchanged at 68 KB.
- Keys now taken: WASD and the arrows, Shift, Space, M, Escape, I, `/`, ⌘K or Ctrl+K, `?`, `[` and `]`.
