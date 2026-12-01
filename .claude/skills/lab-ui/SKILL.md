---
name: lab-ui
description: Builds the strategy-lab screen for configuring and running simulations and comparing strategies. Use when creating or changing the lab view.
metadata:
  owner: frontend-developer
---

# Lab UI

- Form: house-rules preset (+ advanced flags), strategies to compare (checkboxes from the plugin registry), bet spread, hands (10k / 100k / 1M), seed, penetration.
- Run → progress bar per strategy, cancel button; UI stays responsive (worker).
- Results table: strategy, EV ± 95% CI, house edge, win/push/loss %, RoR, Harper's benchmark column.
- Persist last config in localStorage; "copy results" as markdown.
