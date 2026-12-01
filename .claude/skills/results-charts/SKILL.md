---
name: results-charts
description: Builds charts for simulation results such as bankroll curves and EV comparisons. Use when visualizing strategy comparisons.
metadata:
  owner: frontend-developer
---

# Results charts

- Bankroll over hands: one line per strategy, same seed, downsampled.
- EV comparison: bar or dot chart with 95% CI whiskers, zero line marked, benchmark marker.
- Outcome mix: stacked bar (win/push/loss).
- Colour-blind-safe palette; labels directly on lines where possible; accessible table fallback for every chart.
