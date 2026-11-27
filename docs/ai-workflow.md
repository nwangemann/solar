# How solar is built with an AI agent

solar is written by an AI coding agent (Claude Code), steered by a person. It starts from the baseline of [elemental](https://github.com/nwangemann/elemental), built the same way.

- [`CLAUDE.md`](../CLAUDE.md) and [`AGENTS.md`](../AGENTS.md) hold the house rules: where code goes, what must stay pure, and that `npm run check` passes before work is called done.
- [The `solar-dev` skill](../.claude/skills/solar-dev/SKILL.md) says how to run, check and preview the app.
- [Architecture decision records](adr/) keep decisions, so a later session reads them instead of re-deciding.
- The roadmap is a list of session-sized steps kept as working notes outside the repository. A session works through them in order: one step, the checks, a commit, then the next. Long work is handed to a fresh session with a short note on where things stand.
- The pre-commit hook runs `npm run check`, so a commit that fails the checks does not land.

The agent checks its own work with unit tests, the Playwright browser tests and its own browser preview. What only a person can judge, such as how walking on a curved world feels on a real phone, is listed separately and done last.
