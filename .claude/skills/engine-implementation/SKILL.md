---
name: engine-implementation
description: Implements the blackjack round engine (deal, player actions, dealer play, settlement) as pure, testable code. Use when building or changing game logic.
metadata:
  owner: engine-developer
---

# Engine implementation

- Round state machine: `betting → dealing → insurance? → peek → playerTurn(handIndex) → dealerTurn → settled`.
- Pure functions for hand evaluation; the round object holds hands, bets, shoe ref, rules.
- `legalActions(state)` drives both UI buttons and strategy fallbacks.
- Settlement returns per-hand results and net units (see Dot's `payout-rules`).
- Emit events (`cardDealt`, `handSettled`, `shuffle`) so counting and UI can observe.
- No DOM, no fetch, no Math.random — randomness only via the Shoe.
- Write unit tests from Dot's `scenario-cases` with a stacked LocalShoe.
