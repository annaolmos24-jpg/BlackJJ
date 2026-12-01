---
name: strategy-verification
description: Verifies that strategy plugin code matches the strategy expert's tables exactly. Use after implementing or changing a strategy.
metadata:
  owner: qa-engineer
---

# Strategy verification

- Load `docs/specs/strategy/*.json`; for every (hand type, total/pair, upcard) build an Observation and assert `decide()` equals the table (accounting for legality fallbacks like Ds when doubling not allowed).
- For deviations, test just below and at each index.
- Report mismatches as a table: cell, expected, actual, owner (Rory or Harper if the table itself is wrong).
