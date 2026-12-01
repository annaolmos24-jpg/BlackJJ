---
name: simulation-runner
description: Runs large batches of simulated hands off the main thread and streams progress. Use when building or tuning the strategy lab simulator.
metadata:
  owner: engine-developer
---

# Simulation runner

- Run in a Web Worker; post `{type:'progress', handsDone}` every ~10k hands and a final `{type:'result', stats}`.
- Config: `{ rules, strategyId, betSpreadId, hands, seed, penetration, startingBankroll }`.
- Loop: bet → play round with LocalShoe (sync path) → record → reshuffle at penetration.
- Support cancel. Compare strategies by running each with the same seed (common random numbers) to reduce noise.
- Target: ≥100k hands/sec in a modern desktop browser; avoid per-hand allocations and promises in the hot loop.
