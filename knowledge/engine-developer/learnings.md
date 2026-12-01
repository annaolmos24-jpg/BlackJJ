# Rory's learnings

Append dated entries: `- YYYY-MM-DD: <what was learned> (source)`.
- 2026-12-01: Engine = immutable RoundState + driver loop on `needCards` (ADR 0003). Copy-on-write drafts are fast enough: ~450-540k rounds/s in Node for basic strategy, no need to mutate internally. (first draft)
- 2026-12-01: Stacked LocalShoe semantics: drawing past the stack throws ShoeError('exhausted') (catches over-consumption in scenario tests); shuffle() replays the stack from index 0 (SC-19 "inject the stacked order"); reshuffleExcept() leaves stacked mode. (first draft)
- 2026-12-01: Split aces + resplitAces + !hitSplitAces: the A-A hand is 'active' with legal set {stand, split} only (SC-14b); chart code must not answer 'hit' there. (SC-14b)
- 2026-12-01: Dealer-natural settlement for peek and no-peek collapses to one rule: H1 natural pushes, else H1 = -initialBet, other hands 0 (OBO). (rules 6.1/6.3)
- 2026-12-01: Decisions from Ace: edgePerInitial primary + edgePerWagered; pair deviations only on unsplit original pairs; Table removes double/split and auto-declines insurance when the bankroll can't cover it. (Ace brief)
- 2026-12-01: Measured dealer bust rate is ~23% (the dealer does not draw when all hands busted/natural), while benchmarks.md quotes ~28% "all rounds". Asked Harper/Quinn which definition to use. (smoke run)
- 2026-12-01: Vitest hides console.log by default here; use `--silent=false` to see the sim smoke output. (tooling)
