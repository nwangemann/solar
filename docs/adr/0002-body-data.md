# 2. Body data

- Status: accepted
- Date: 2026-11-27

## Context

The app compares worlds by their physical and orbital values, and gravity drives how the figure jumps, so the numbers have to be right and traceable. Several free sources exist and they disagree in small ways: different definitions (equatorial or mean radius), different update dates, different precision. The Le Système Solaire API, a common choice, now needs an API key.

## Decision

- **One primary source per field.** NASA's NSSDCA Planetary Fact Sheet gives every planet, the Moon and Pluto in one consistent table, with the definitions documented in its notes; the Sun comes from its own NSSDCA sheet. Wikidata adds discoverers and dates.
- **A second source checks it.** The data script reads radius and density from JPL Horizons for every body and fails if they disagree beyond set tolerances. Horizons values are not shipped, so each field still has one source.
- **Parsers fail loudly.** A missing row, an unexpected cell or a changed layout stops the script; nothing is guessed. The raw documents are committed as test fixtures.
- **Values as printed.** Precision is the fact sheet's, not more. The schema (zod, a dev dependency) gives each field its unit in the name (`gravityMS2`, `distanceE6Km`).
- **Committed JSON, no runtime calls**, as in elemental.

## Consequences

The fact sheet's precision (Mars gravity 3.7 m/s², not 3.721) is enough for comparisons and the jump, but not for precise orbits; positions come from astronomy-engine instead (ADR 8). Parsing HTML is brittle by nature: the loud failures and fixtures make a layout change a quick fix rather than silent drift. Adding moons later needs a second source, since the planetary table covers only our Moon.
