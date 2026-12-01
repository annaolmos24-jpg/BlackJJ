# Success Metrics — BlackJJ POC (first draft, 2026-12-01)

The POC is a success when all five Must metrics are met.

| # | Metric | Target | How it is measured | Stories |
|---|---|---|---|---|
| M1 | **Correctness** | 100% of Dot's scenario tests pass | Quinn runs the unit test suite against `docs/specs/rules/` scenarios | S-01, S-02, S-03 |
| M2 | **Credibility** | Basic-strategy edge over ≥1M seeded hands is inside Harper's benchmark range; mimic-the-dealer is worse than basic strategy by more than 3 standard errors | Quinn runs the Lab (or the sim headless) and compares to `docs/specs/strategy/` benchmarks | S-06, S-07 |
| M3 | **Speed** | 100k hands per strategy finish in under 10 s; the page stays responsive during the run | Quinn times a run on a desktop browser; clicks the page mid-run | S-05 |
| M4 | **Resilience** | With the API blocked, a full round can still be played | Quinn blocks `deckofcardsapi.com` (dev tools or offline mode) and plays a hand | S-04 |
| M5 | **Deployable** | `npm run build` succeeds and the static output serves both screens from a Netlify deploy (or `netlify dev` / local preview if not yet deployed) | Quinn runs the build and a smoke check; the owner confirms after manual deploy | S-08 |

Should metric (a signal, not a gate; depends on Harper's spread and penetration):

| # | Metric | Target | How it is measured | Stories |
|---|---|---|---|---|
| M6 | **Counting edge shows up** | Hi-Lo with 1–8 spread beats flat-bet basic strategy over ≥1M seeded hands, and Hi-Lo + I18 (if shipped) is no worse than Hi-Lo alone | Same run as M2 | S-06, S-09 |

Usability check (not a gate): the owner can play a hand and run a comparison
without reading instructions. Asked once, by the owner, after the first deploy.
