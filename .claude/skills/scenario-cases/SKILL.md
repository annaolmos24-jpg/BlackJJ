---
name: scenario-cases
description: Builds concrete test hands for rule edge cases, using the Deck of Cards API partial-deck feature or a stacked local shoe. Use when giving QA or developers deterministic scenarios.
metadata:
  owner: blackjack-rules-expert
---

# Scenario cases

Each case: id, rule set, card order dealt (player, dealer, player, dealer, then draws), actions, expected outcome and net units.
```
SC-07 split eights vs 10
rules: default
deal: 8S, 0H, 8D, 7C | draws: 3H, 0S (to hand1), 2C, 9D (to hand2) ...
expected: ...
```
Local stacked shoe is preferred for tests (exact order). For a live API demo, build a partial deck with `/api/deck/new/shuffle/?cards=8S,8D,0H,7C` — note the API shuffles it, so order isn't guaranteed.
Must-cover: naturals both sides, soft/hard transitions, bust then dealer bust, split aces, double after split, dealer S17/H17 on A-6, insurance with/without dealer natural, shoe reshuffle at penetration.
Save in `docs/specs/rules/scenarios.md`.
