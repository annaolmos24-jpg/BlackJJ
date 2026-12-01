---
name: strategy-deviations
description: Lists the Illustrious 18 Hi-Lo index plays and how to apply count-based deviations. Use when adding deviations on top of basic strategy.
metadata:
  owner: blackjack-strategy-expert
---

# Strategy deviations — Illustrious 18 (Hi-Lo, multi-deck, S17)

Play the deviation when TC ≥ index (for negative indices, the listed play applies at or above the index; below it, revert).
| # | Hand | Play | Index |
|---|---|---|---|
| 1 | Insurance | Take | +3 |
| 2 | 16 vs 10 | Stand | 0 |
| 3 | 15 vs 10 | Stand | +4 |
| 4 | 10,10 vs 5 | Split | +5 |
| 5 | 10,10 vs 6 | Split | +4 |
| 6 | 10 vs 10 | Double | +4 |
| 7 | 12 vs 3 | Stand | +2 |
| 8 | 12 vs 2 | Stand | +3 |
| 9 | 11 vs A | Double | +1 |
| 10 | 9 vs 2 | Double | +1 |
| 11 | 10 vs A | Double | +4 |
| 12 | 9 vs 7 | Double | +3 |
| 13 | 16 vs 9 | Stand | +5 |
| 14 | 13 vs 2 | Stand | −1 |
| 15 | 12 vs 4 | Stand | 0 |
| 16 | 12 vs 5 | Stand | −2 |
| 17 | 12 vs 6 | Stand | −1 |
| 18 | 13 vs 3 | Stand | −2 |

Implement as an overlay: check deviations first, fall back to basic strategy. Indices vary slightly by source and rules; cite the rule set used.
