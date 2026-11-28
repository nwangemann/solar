# 9. Travel: pick a world, fly an arc, drop in under its gravity

- Status: accepted
- Date: 2026-11-27

## Context

The system view shows every world where it is today, but the figure could only change worlds through the address. Travel has to work with a mouse, a finger and the keyboard, and with a screen reader. It should feel like a trip without slowing down someone who just wants to get there, and it must respect reduced motion. Links should name a world in the ways people and JPL write it, and the address should always say where the figure is.

## Decision

- **Name labels are DOM buttons over the canvas.** Each body in the system view has a `<button>` ("Travel to Mars"), so Tab, Enter, Space, screen readers and touch all work without a custom focus model. The system view's frame loop moves each label just under its body (`scene/labels.ts` is a registry of elements, so no React state changes per frame). A label that would overlap one already placed hides until the view zooms in or the label gets keyboard focus. The figure's own world is placed first, so its label always shows. Clicking or tapping a body itself also picks it; a press that moved more than 6 px is a drag and turns the view instead.
- **A trip is a small store** (`state/travel.ts`): picking a world starts a trip; the system view flies it and calls `arrive`; leaving the system view (M, Escape, the button) mid-flight calls it off and the figure stays where it was. Picking the figure's own world goes back to it. The Sun cannot be landed on: picking it posts a short note with its surface temperature from the data.
- **The flight is a raised arc** (`core/travel.ts`): a quadratic Bézier from the top of one world to the top of the other, its peak lifted 30% of the distance (plus 1.2 units) out of the ecliptic, so it clears the Sun when the two worlds face each other across it. It is eased in and out and lasts 1.4 to 3.2 s, longer for far trips. The figure flies it with its arms up, with a trail drawn behind it.
- **Landing is a drop under the new world's real gravity.** The figure appears 2.5 units (5 m) above its spawn point and falls with the jump physics of ADR 6, so it lands with that world's squash. Where free fall would take longer than 1.4 s (the Moon, Pluto) it starts with a downward speed so the drop ends by then; the acceleration is still the world's own.
- **Reduced motion snaps.** With `prefers-reduced-motion: reduce`, picking a world puts the figure on it at once, without the flight or the drop.
- **Deep links accept three spellings** (`core/worlds.ts`): the id (`#/mars`), the name in any case (`#/Mars`) and the NAIF id that JPL Horizons uses (`#/499`). The leading `/` is optional. The address is then rewritten to the canonical `#/mars` without a new history entry. An unknown link keeps the current world.
- **The address follows the world** (`state/world.ts`): arriving by travel adds a history entry, so Back returns to the last world. Back, Forward or a followed link while the system view is open shows that world at once: a trip in flight is called off rather than landing later and pushing an entry over the visitor's step (`subscribeLink`). The store also keeps the previous world, and the first jump after each arrival compares with it (once per arrival, not again after a visit to the system view).
- **Earth is the default world**, as the plan decided: it is the familiar baseline for every comparison, and the Moon is the natural first trip.
- **The figure keeps its place while the system view is open.** Its surface position, heading and jump state are made per world above the views, so opening and closing the system view no longer respawns it (ADR 8 noted the respawn).

## Consequences

- The labels add 11 buttons to the tab order while the system view is open. When zoomed out, the inner planets' labels crowd and some hide; they show on focus, and zooming in separates them.
- At the first view's zoom the flying figure is only a few pixels tall: the trail carries the motion. A camera that follows the trip could come later.
- Frame work in flight stays near the system view's own (0.6 ms median, 0.9 ms p95 headless on the Apple GPU).
- Total JavaScript grows by about 2 KB gzipped. The total ceiling rises from 288 to 292 KB, still far under the 450 KB budget; the shell is unchanged.
- The flight's progress comes from frame time, so a throttled tab (hidden, or rAF at a few frames a second) arrives later rather than skipping the trip.
