---
name: stats-aggregation
description: Computes simulation statistics (EV, win/push/loss rates, variance, bankroll curve, risk of ruin). Use when summarizing or comparing simulation results.
metadata:
  owner: engine-developer
---

# Stats aggregation

Track per round (sum over hands for splits): net units, units wagered, outcome counts, naturals, doubles, splits, busts.
Report:
- EV per initial bet and per unit wagered (house edge = −EV).
- Win / push / loss %, player natural %, dealer bust %.
- SD per round; standard error = SD/√N; 95% CI = EV ± 1.96·SE.
- Bankroll curve (downsample to ≤1,000 points), max drawdown, risk of ruin across sessions.
Use Welford's algorithm for running mean/variance. Show Harper's benchmark beside the result.
