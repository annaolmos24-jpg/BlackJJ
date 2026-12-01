---
name: basic-strategy-tables
description: Provides basic strategy charts (hard, soft, pairs, surrender) for multi-deck rule sets as machine-readable tables. Use when specifying or reviewing the basic-strategy plugin.
metadata:
  owner: blackjack-strategy-expert
---

# Basic strategy tables (4–8 decks, DAS, dealer peeks)

Codes: H hit, S stand, D double else hit, Ds double else stand, P split, Rh surrender else hit. Dealer upcard columns 2–10, A.

**Hard**
- 5–8: H
- 9: D vs 3–6, else H
- 10: D vs 2–9, else H
- 11: D vs 2–10; vs A: H (S17), D (H17)
- 12: S vs 4–6, else H
- 13–16: S vs 2–6, else H
- 17+: S

**Soft**
- A2, A3: D vs 5–6, else H
- A4, A5: D vs 4–6, else H
- A6: D vs 3–6, else H
- A7: Ds vs 3–6 (H17: 2–6); S vs 2, 7, 8; H vs 9, 10, A
- A8: S (H17: Ds vs 6)
- A9: S

**Pairs (DAS)**
- 2,2 / 3,3: P vs 2–7, else H
- 4,4: P vs 5–6, else H
- 5,5: never split; play as hard 10
- 6,6: P vs 2–6, else H
- 7,7: P vs 2–7, else H
- 8,8, A,A: always P
- 9,9: P vs 2–6, 8, 9; S vs 7, 10, A
- 10,10: S

**Late surrender (if allowed):** 16 vs 9, 10, A; 15 vs 10. H17 adds 15 vs A, 17 vs A, 8,8 vs A.

Deliver as JSON keyed by `hard|soft|pair` → player total/rank → upcard → action, in `docs/specs/strategy/basic-strategy.json`. Always label the rule set.
