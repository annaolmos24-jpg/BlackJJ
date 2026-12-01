# QA report: BlackJJ first draft (Quinn, 2026-12-01)

Scope: first-draft gate before Ace pushes to `main` for a manual Netlify deploy.
Not an exhaustive audit. Rule set: `docs/specs/rules/house-rules.default.json`
(6D, S17, DAS, 3:2, peek, no surrender, 75% penetration).

**Verdict: GO** (no app defects found; gaps listed below).

| # | Check | Result | Numbers |
|---|---|---|---|
| 1a | `npx tsc --noEmit` | PASS | 0 errors (includes `tests/`) |
| 1b | `npm run test` | PASS | 13 files, 144 tests, ~4.7 s (133 pre-existing + 11 new) |
| 1c | `npm run build` | PASS | `dist/` built in ~60 ms; index.html, lab.html, worker chunk in /assets |
| 2 | Strategy verification (`tests/strategy-verification.test.ts`) | PASS | 0 mismatches. 150 hard (5-19) + 80 soft (13-20) + 100 pair cells on fresh 2-card hands; plus 130 hard (8-20) and 60 soft (15-20) 3-card cells checking D->hit / Ds->stand when doubling is illegal; K,Q treated as 10,10 |
| 3 | Simulation sanity (`tests/sim-sanity.test.ts`) | PASS | see below |
| 4 | Browser smoke (`tests/e2e/smoke.mjs`) | PASS | 11/11 checks, see below |

## M1 Correctness
All of the existing scenario/unit tests and the strategy verification pass.

## M2 Credibility: simulation (seed 20261201, headless `runSimulation`)

| Run | Rounds | Edge (per initial) | SE | Benchmark | Pass |
|---|---|---|---|---|---|
| basic | 1,000,000 | **-0.456%** | 0.115% | -0.40% ± (3 SE + 0.10%) = ±0.445% | yes (0.5 SE off) |
| mimic-dealer | 300,000 | **-5.777%** | 0.179% | -6.5% .. -4.5% | yes |
| basic minus mimic | 300,000 | +5.26 pts | SE_diff 0.28% | > 3 SE_diff | yes (~19 SE) |
| basic 6:5 vs 3:2 (same seed) | 300,000 | shift **1.359%** | CRN | 1.4% ± 0.4 | yes |

basic 1M frequencies: win 43.34%, push 8.75%, lose 47.92%, player natural 4.743%,
dealer bust 23.19% (Ace's ruling: "dealer's final hand busted", ~23% accepted),
doubles 10.40% (accepted), splits 2.77%, SD/round 1.154, illegal actions 0.
Determinism: same seed twice -> byte-identical stats (basic + mimic, 50k);
different seed differs within 4 SE_diff. 1M basic rounds take ~1.9 s in Node.

## M3 Speed (Chromium headless, vite preview)
- Lab 10k x 4 strategies: completed in 230 ms in the real Web Worker; results table has 4 rows.
- Lab 100k x 4 strategies: **982 ms total** (~250 ms per strategy; target < 10 s each).
- Main-thread `setTimeout(0)` probe during the run: 14 ms (page responsive).

## M4 Resilience (deckofcardsapi.com blocked)
- Banner shown: "Offline shoe in use. The card API was unavailable (Deck API unreachable: Failed to fetch)." plus "Offline shoe in use" badge.
- One round dealt and played to settlement by keyboard only (N, H, S, X for insurance), one by buttons; bankroll updated (1000 -> 990 -> 1000); live region announced "Round over. Lose −10. Net −10 units".
- Card images fail (blocked) and fall back to text faces as designed. No console errors other than blocked network requests.

## M5 Deployable / CSP
- Smoke test injects the exact `Content-Security-Policy` from `netlify.toml` on every preview response: no CSP violations on Play or Lab.
- Built HTML has no inline scripts (only an inline `style="..."` attribute, allowed by `style-src 'unsafe-inline'`). Worker is a same-origin `/assets/worker-*.js` module (covered by `worker-src 'self'`); no data:/blob: workers.
- `/`, `/lab.html` return 200 on preview. `/lab` returned 200 on vite preview too; in production it depends on the Netlify rewrite in `netlify.toml`.

## Known gaps (not blocking)
- Live API path not exercised (sandbox blocks deckofcardsapi.com): real card images, `ApiShoe` draw/reshuffle and the `connect-src`/`img-src` CSP entries are unverified until the post-deploy smoke test.
- Netlify headers/rewrite only emulated; verify real headers and `/lab` after deploy (deploy-smoke-test).
- Hard 20/21 and soft 21 cannot occur as non-pair fresh 2-card hands; hard 20 covered by 3-card hands and the 10,10 pair row. Surrender table and deviations (I18) not verified in this pass (surrender is off by default).
- M6 (Hi-Lo beats basic) not gated; 10k Lab run showed hilo-basic +0.98% and hilo-i18 +0.53% (noise at that size). Needs a >=10M-round run.
- Win rate 43.3% sits at the top of the 42-43% range (inside the ±1 pt tolerance).
- Playwright is a global sandbox install, not a devDependency; `tests/e2e/smoke.mjs` needs it available to run elsewhere.

## How to rerun
- `npm run test` (includes strategy verification and sim sanity, ~5 s)
- `npm run build && node tests/e2e/smoke.mjs`
