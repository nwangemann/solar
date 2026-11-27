# 11. The explorer: search, filter and sort every body, as a list or a table

- Status: accepted
- Date: 2026-11-27

## Context

A visitor who knows which world they want should not have to find it in the system view, and one who wants to compare should see every body side by side. The explorer has to be reachable from anywhere by keyboard, travel the way the system view does, show each number with its unit and source, and keep its keys away from the figure. The shell JavaScript is at its 68 KB ceiling.

## Decision

- **Pure rows and queries** (`core/explore.ts`): every body becomes a row of the properties people compare (surface gravity, diameter, mean distance from the Sun, length of day, moons). `explore(query)` searches, filters and sorts; its order and wording are unit-tested.
- **Search** matches a name from its start ("ma" → Mars) first, then every typed word against the start of a word in the name or kind ("dwarf", "moon of earth"), or a NAIF ID ("499"), as deep links do.
- **Filter by type, and by Earth.** Type is star, planet, dwarf planet or moon. The second filter compares the sorted property with Earth's ("Weaker gravity than Earth", "Farther from the Sun than Earth"), so one control covers gravity, size, distance and day length without a slider per property. It is disabled while sorting by name or by order outward from the Sun.
- **Sort** outward from the Sun (default), by name, or by any property, either way; bodies without a value (the Sun's distance and day) always go last, and ties go outward from the Sun.
- **Values follow the panel's conventions** (`formatNumber` from `core/worldFacts.ts`): as the fact sheet prints them, with their unit. The Moon's distance from the Sun is Earth's and says so; the Sun's missing values say why. Day length is sunrise to sunrise, counted forward even where a world spins backwards.
- **Travel reuses ADR 9**: `travelTo` opens the system view so the trip is seen, then picks the body as a click there would. With reduced motion, or for the world the figure is on, it goes straight there; the Sun only says why there is no landing.
- **One dialog, two presentations.** ⌘K, Ctrl+K or `/` (outside a text field), or the "Find a world" button, opens a modal `<dialog>`. The list is a combobox with a listbox (↑ ↓ move, Enter travels); the table shows the same results as a plain table with units in the headings, sortable by heading (`aria-sort`), a name button per row and the source below. Every key pressed inside the dialog stays inside it. Escape closes it and returns focus to where it was; choosing a body returns focus to the scene.
- **Its own lazy chunk**, like the panel, so the shell stays at 68 KB.

## Consequences

- Total JavaScript grows by about 4 KB gzipped; the total ceiling rises from 296 to 300 KB, far under the 450 KB budget. The shell is unchanged.
- The explorer is DOM only and adds no per-frame work (0.2 ms median, 0.7 ms p95 walking on the Moon in the preview pane).
- On a phone the table scrolls sideways with the name column pinned.
- ⌘K and `/` are taken, besides WASD and the arrows, Shift, Space, M, Escape and I.
