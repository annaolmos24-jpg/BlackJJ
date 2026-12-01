---
name: unit-testing
description: Writes and runs unit tests for the engine, shoes, strategies and stats, driven by the rules expert's scenarios. Use when adding or verifying logic.
metadata:
  owner: qa-engineer
---

# Unit testing

- Tool: Vitest (or the chosen runner). Tests live next to code or in `tests/unit/`.
- One test per Dot scenario (`SC-xx` in the test name) using a stacked LocalShoe.
- Cover: hand evaluation table, dealer S17/H17, settlement for every payout row, split/double legality, reshuffle at penetration, seeded RNG determinism (same seed → same order).
- Tests must be deterministic and fast; no network (mock ApiShoe's fetch).
