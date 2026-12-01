---
name: simulation-sanity
description: Checks that simulation results fall within known benchmarks and behave statistically. Use after simulator changes or before trusting a comparison.
metadata:
  owner: qa-engineer
---

# Simulation sanity

1. Run basic strategy, default rules, ≥1M hands, fixed seed: EV must be within ~3 SE of Harper's `ev-benchmarks` figure.
2. Win/push/loss, natural and dealer-bust rates within benchmark ranges.
3. Same seed twice → identical results. Different seeds → results differ within SE.
4. Mimic-dealer strategy is clearly worse than basic strategy.
5. Changing 3:2 → 6:5 moves EV by ≈ 1.4%.
Report numbers, SE and pass/fail.
