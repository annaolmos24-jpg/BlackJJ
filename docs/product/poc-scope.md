# POC Scope — BlackJJ Strategy Lab (first draft, 2026-12-01)

## Problem
The owner wants to test blackjack techniques cheaply: play hands by feel, then
let the computer play many hands to see which technique actually wins or loses
money, and by how much.

## User
One person: the project owner, a solo experimenter. No other audience for the POC.

## Proof of the idea
The POC works if the owner can (1) play a real-looking hand in the browser and
(2) run a simulation that ranks strategies with numbers they believe.

## In (build today)
| # | Item | Why it is needed |
|---|---|---|
| 1 | **Play screen**: single player vs dealer, 6-deck shoe, Deal / Hit / Stand / Double / Split, payouts, bankroll display | Proves "play hands" |
| 2 | Cards and images from the Deck of Cards API (`ApiShoe`) | The user asked for it |
| 3 | Offline fallback shoe (`LocalShoe`) with a visible "offline shoe" notice | API is a free service with no SLA |
| 4 | Reshuffle at a cut card (penetration set in the rules spec) | Shoe must not run dry; counting needs penetration |
| 5 | **Lab screen**: choose hands count, run a local sim in a Web Worker, progress, cancel | Proves "simulate" without freezing the page |
| 6 | Strategies: basic strategy, mimic-the-dealer, Hi-Lo + basic strategy with 1–8 bet spread | Proves "compare" (a bad, a good, a counting baseline) |
| 7 | Results table: hands, units wagered, net units, edge %, std error per strategy | Makes the comparison readable |
| 8 | Seeded runs (same seed, same result) | Makes results checkable |
| 9 | Static Vite + TypeScript build that deploys to Netlify | Proves "deploy" |

**Should (if time allows today):** Hi-Lo + Illustrious 18 deviations; a running/true
count readout toggle on the Play screen; insurance (needed only for I18's insurance play).

## Out (this POC)
- Backend, accounts, login, database, saved history across sessions.
- Any hosting other than Netlify; Netlify Functions/Blobs are not needed.
- Multiplayer or extra seats; playing multiple hands at once (besides split hands).
- Rule-variant pickers in the UI (one fixed house-rule set from Dot).
- Charts beyond a simple table (a bar or line chart is Later).
- Animations, sound, mobile-first polish, themes.
- Real money, gambling, or ads of any kind.

## Later (see [roadmap.md](roadmap.md))
Other counting systems, rule-variant comparisons, deck-count/penetration sweeps,
saved runs, charts, training/drill mode, sharing results.

## Assumptions
- House rules come from Dot (`docs/specs/rules/`); strategy tables, spreads and
  benchmarks come from Harper (`docs/specs/strategy/`). This document does not set them.
- Game logic is UI-free and network-free, so Play and Lab share one engine.
- The owner deploys to Netlify by hand; the repo only needs to be deploy-ready.
- Modern desktop browser (current Chrome/Firefox/Safari/Edge).

## Risks
| Risk | Impact | Mitigation |
|---|---|---|
| Deck of Cards API down or slow | Play screen stalls | Auto-switch to `LocalShoe`; show a notice |
| Latency per draw (one HTTP call per card) | Sluggish play | Draw the 4 opening cards in one call; disable buttons while waiting |
| API deck expires after 2 weeks idle | Stale `deck_id` errors | Never persist `deck_id`; create a new shoe each session |
| Piles don't work with 6 decks | Can't track hands server-side | Track hands in our own code |
| Sim results look wrong (bugs in rules or strategy) | Owner can't trust the Lab | Seeded runs; compare to Harper's benchmark ranges; Dot's scenario tests |
| Scope creep (extra counts, rules, charts) | Not done today | Everything not in "In" goes to Later |
