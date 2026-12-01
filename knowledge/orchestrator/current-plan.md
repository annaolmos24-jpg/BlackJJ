# Current plan — First draft of the POC (2026-12-01)

Goal: playable 6-deck blackjack table + strategy lab simulator, static Vite site ready for manual Netlify deploy, pushed to main.

| # | Task | Owner | Depends on | Output |
|---|---|---|---|---|
| 1 | POC scope, stories, metrics | Sterling | - | docs/product/ |
| 2 | House rules + scenarios | Dot | - | docs/specs/rules/ |
| 3 | Strategy tables, count, spreads, benchmarks | Harper | - | docs/specs/strategy/ |
| 4 | Architecture, interfaces, scaffold | Bea | 1-3 | docs/architecture/, package.json |
| 5 | Engine, shoes, strategies, sim, stats + unit tests | Rory | 4 | src/engine, src/shoe, src/strategy, src/sim |
| 6 | Table + lab UI | Juno | 5 | index.html, lab.html, src/ui |
| 7 | netlify.toml + deploy guide | Nettie | 4 | netlify.toml, docs/deploy.md |
| 8 | Verify: tests, strategy check, sim sanity, build | Quinn | 5-7 | tests/, docs/qa/report.md |
| 9 | Integrate, commit, push to main | Ace | 8 | main — DONE |
