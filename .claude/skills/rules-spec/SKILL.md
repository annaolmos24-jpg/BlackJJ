---
name: rules-spec
description: Writes the house-rules specification for the blackjack game as configurable flags. Use when defining or changing the rules the engine must implement.
metadata:
  owner: blackjack-rules-expert
---

# Rules spec

Output `docs/specs/rules/house-rules.md` plus a JSON default, e.g.:
```json
{
  "decks": 6,
  "dealerHitsSoft17": false,
  "blackjackPayout": 1.5,
  "dealerPeeks": true,
  "doubleOn": "any2",
  "doubleAfterSplit": true,
  "maxSplitHands": 4,
  "resplitAces": false,
  "hitSplitAces": false,
  "surrender": "none",
  "insurance": true,
  "penetration": 0.75
}
```
Recommended POC default: 6 decks, S17, 3:2, DAS, peek, no surrender — a common, well-documented game.
Each flag: allowed values, default, plain-English effect. Note the Deck of Cards API supports any `deck_count`.
