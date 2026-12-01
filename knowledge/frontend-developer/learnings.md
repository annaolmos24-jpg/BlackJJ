# Juno's learnings

Append dated entries: `- YYYY-MM-DD: <what was learned> (source)`.
- 2026-12-01: UI needs validated HouseRules but overview forbids ui/ importing engine functions; isolated the one `parseHouseRules` import in src/ui/rules.ts until a DEFAULT_RULES export exists. (first-draft build)
- 2026-12-01: StrategyStats has no per-round series, so a bankroll-curve chart needs a contract addition; Lab renders it only if `bankrollCurve: number[]` is present, else just the edge/CI dot chart. (first-draft build)
- 2026-12-01: Action buttons disable while a draw is in flight, which drops keyboard focus to <body>; play.ts restores focus to the next enabled control after each action. (first-draft build)
- 2026-12-01: Smoke-testing without Rory's table/client: alias `../game/table` and `../sim/client` to scratchpad stubs via a dependency-free vite config (.mjs, plain object export) and screenshot with headless google-chrome --virtual-time-budget. (first-draft build)
