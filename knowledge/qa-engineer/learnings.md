# Quinn's learnings

Append dated entries: `- YYYY-MM-DD: <what was learned> (source)`.
- 2026-12-01: tsconfig includes `tests/` and has no node types: import spec JSON directly (resolveJsonModule) instead of node:fs; build variant rules via parseHouseRules({...raw, x}) because HouseRules uses literal types (e.g. blackjackPayout 1|1.2|1.5). (first-draft QA)
- 2026-12-01: Playwright is global in the sandbox; ESM `import 'playwright'` fails, use createRequire(import.meta.url)('playwright'). Inject netlify.toml CSP via ctx.route + route.fetch to emulate Netlify headers on vite preview. (first-draft QA)
- 2026-12-01: Ace's ruling: dealer-bust stat = "dealer's final hand busted" over all rounds (~23% accepted vs benchmark ~28%); doubles ~10% accepted. (Ace)
- 2026-12-01: Engine deal order is [p1, dealerUp, p2, hole]; hard 21 on a hit auto-stands (no decision). (src/engine/round.ts)
