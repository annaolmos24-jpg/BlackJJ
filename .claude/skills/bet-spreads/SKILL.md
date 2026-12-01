---
name: bet-spreads
description: Defines bet-sizing rules keyed to true count, plus bankroll and risk-of-ruin guidance. Use when specifying betting strategies for experiments.
metadata:
  owner: blackjack-strategy-expert
---

# Bet spreads

Express bets in units. Example 1–8 spread for 6 decks:
| TC | ≤1 | 2 | 3 | 4 | 5+ |
|---|---|---|---|---|---|
| Units | 1 | 2 | 4 | 6 | 8 |

- Player advantage rises roughly 0.5% per +1 TC; the break-even point for a 6-deck S17 game is around TC +1.
- Optional "wong out" (sit out) at TC ≤ −1 — a sim setting.
- Bankroll: track units; report risk of ruin as share of simulated sessions that hit zero.
- Rule of thumb: bankroll of several hundred to ~1,000 units for a 1–8 spread; treat as approximate and let the sim measure it.
- Also define flat betting (1 unit always) as the control.
