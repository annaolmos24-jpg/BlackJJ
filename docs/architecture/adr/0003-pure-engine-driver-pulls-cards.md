# 0003. Pure synchronous engine; drivers feed it cards
Status: Accepted
Date: 2026-12-01

## Context
Play gets cards from an HTTP API (async, slow, may fail). The Lab needs
millions of rounds per run (100k rounds per strategy in under 10 s, M3) and must
be reproducible. CLAUDE.md requires game logic to be UI-free and network-free so
both can share it. If the engine called `await shoe.draw()`, every engine
function would be async and the simulator would await millions of promises.

## Decision
The engine (`src/engine/`) is a pure, synchronous state machine over immutable
`RoundState` snapshots. It never holds a Shoe. When it needs cards it sets
`state.needCards = n`; the driver draws `n` cards from its shoe and calls
`applyCards(state, cards)`. The public functions are `startRound`,
`applyCards`, `applyInsurance`, `applyAction` (plus `parseHouseRules`,
`evaluateHand`). Peek, dealer play and settlement run inside them.
Two drivers exist: `game/table.ts` (async, Play) and `sim/runner.ts` (sync, Lab).
Visible cards are reported through an append-only `events` list, which is the
only input to counting.

## Alternatives
- Engine takes a `Shoe` and is async: simplest to write, but makes the sim slow and couples engine to I/O.
- Engine takes a sync `drawCard()` callback: fast for the sim, but Play would
  need to pre-fetch an unknown number of cards from the API.
- Two engines (sync and async): duplicated rules, guaranteed drift.

## Consequences
- Good: deterministic given a card sequence; Dot's scenarios become "stacked cards in, RoundResult out" tests.
- Good: the UI can render after every card (Table notifies per `applyCards`).
- Bad: drivers must loop on `needCards`; a missed loop is a driver bug. The engine throws on out-of-phase calls so it fails loudly.
- Immutable snapshots cost allocations in the sim. If M3 is missed, Rory may mutate internally behind the same API, as long as returned snapshots are not mutated later.
