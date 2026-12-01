---
name: ev-benchmarks
description: Supplies known blackjack benchmark figures (house edge, outcome frequencies, variance) for sanity-checking simulations. Use when reviewing whether simulated results are believable.
metadata:
  owner: blackjack-strategy-expert
---

# EV benchmarks (approximate, infinite-hands)

| Scenario | Expected result |
|---|---|
| Basic strategy, 6D S17 DAS 3:2, no surrender | house edge ≈ 0.4% |
| Same but H17 | ≈ 0.6% (H17 costs ≈ 0.2%) |
| 6:5 blackjack instead of 3:2 | adds ≈ 1.4% to house edge |
| Mimic the dealer (hit to 17, never double/split) | house edge ≈ 5–6% |
| Never bust (stand on 12+) | house edge ≈ 4% or worse |
| Hi-Lo + 1–8 spread, ~75% penetration | player edge ≈ +0.5% to +1% |

Frequencies (basic strategy): win ≈ 42–43%, lose ≈ 49%, push ≈ 8–9% of hands; player natural ≈ 4.75%; dealer bust ≈ 28%. SD per hand ≈ 1.15 units.

Sample-size guide: standard error of EV ≈ 1.15 / √N. 1M hands → ±0.12% (1 SE). Don't judge differences smaller than ~3 SE.
