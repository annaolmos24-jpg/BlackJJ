---
name: system-design
description: Designs the overall structure, modules and data flow of the blackjack strategy lab. Use when starting the architecture or changing module boundaries.
metadata:
  owner: architect
---

# System design

Baseline for the POC (static site, no backend):
```
src/
  engine/     rules, hand eval, round state machine (pure, no DOM, no fetch)
  shoe/       Shoe interface, ApiShoe (Deck of Cards API), LocalShoe (seeded)
  strategy/   plugins: basic, mimic-dealer, hilo-basic, hilo-i18 ...
  sim/        runner (Web Worker), stats
  ui/         table page, lab page, charts
```
Data flow: UI → engine (actions) → shoe (cards) → engine (state) → UI. Sim: config → worker → engine+LocalShoe+strategy loop → stats → UI.

Principles: engine is deterministic given a shoe; only `ApiShoe` touches the network; config objects (house rules, strategy, bet spread) are plain JSON.
Write `docs/architecture/overview.md` with a diagram (mermaid or ASCII).
