# 0004. Shoe abstraction with a sync fast path; ApiShoe falls back to LocalShoe
Status: Accepted
Date: 2026-12-01

## Context
Cards come from the Deck of Cards API on Play (images, "real" shuffle), but
the API has no SLA, one HTTP call per draw, single-deck-only piles, and no seed.
The sim must be offline, fast and seeded.

## Decision
- One `Shoe` interface (`src/shoe/types.ts`): `remaining`, `dealtSinceShuffle`,
  `needsShuffle(penetration)`, async `draw(n)`, `shuffle()`, `reshuffleExcept(onTable)`.
- `SyncShoe extends Shoe` adds `drawSync`, `shuffleSync`, `reshuffleExceptSync`.
  Only LocalShoe implements it. **The simulator must use the sync methods.**
- **ApiShoe**: `new/shuffle/?deck_count=N` once, `draw/?count=n` per draw (the
  opening 4 cards in one call), `shuffle/` on reshuffle. Hands are tracked
  client-side; piles are not used. Every request has a **5 s timeout**
  (`AbortController`). Errors raise `ShoeError` (`timeout|network|api|exhausted`).
- **Fallback**: on any ApiShoe `ShoeError` except `exhausted`, the Table
  replaces it with a LocalShoe for the rest of the session (also mid-round),
  resets the count, and emits `offline`. The UI shows "Offline shoe in use". No
  automatic return to the API; reloading the page tries again.
- **LocalShoe**: N x 52 cards in the API card shape, `image` =
  `https://deckofcardsapi.com/static/img/<code>.png`; seeded Fisher-Yates
  (`shoe/rng.ts`). A `stacked` option deals an exact card order for tests.
- **Card faces**: UI falls back to a text face when an image fails (expected offline).
- **Emergency reshuffle** (shoe exhausted mid-round, rules spec 2): LocalShoe
  reshuffles exactly the cards not on the table. ApiShoe calls `shuffle/`
  (returns everything, including on-table cards) and accepts that a few
  on-table codes may be duplicated in the new stack. This is unreachable with
  the default rules (78 cards remain at the cut) and Play has no rule picker.

## Alternatives
- API only: the sim would need millions of HTTP calls; Play dies when the API does.
- LocalShoe only on Play: loses the API the owner asked for.
- Retry with backoff before falling back: slower to recover for little gain in a POC.
- ApiShoe exact emergency reshuffle via `return/?cards=`: more calls and edge cases for an unreachable path.

## Consequences
- Good: engine and strategies never know which shoe is used.
- Good: the sim never awaits per card; `drawSync` is a plain array index.
- Bad: ApiShoe runs are not reproducible (no seed). Use LocalShoe for anything that must be replayed.
- Follow-up: never persist `deck_id` (decks expire after 2 weeks idle).
