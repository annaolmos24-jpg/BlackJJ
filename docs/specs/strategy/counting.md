# Hi-Lo counting spec

Machine-readable version: [counting.json](counting.json). Rule set: 6 decks, S17, DAS, 3:2 (see [basic-strategy.json](basic-strategy.json)).

## Tags
| Cards | Tag |
|---|---|
| 2, 3, 4, 5, 6 | +1 |
| 7, 8, 9 | 0 |
| 10, J, Q, K, A | -1 |

Balanced: one full deck sums to 0, so a fresh 6-deck shoe also sums to 0.
Keep tags in a table keyed by the API's `card.value` so other systems (KO, Hi-Opt II, Omega II) can plug in later. Not in the POC.

## Running count (RC)
- Starts at 0 and **resets to 0 on every shuffle**.
- Add the tag of every card **when it becomes visible**: all player cards, the dealer upcard, hit cards, split/double cards, and the dealer hole card when it is turned over.
- A hole card that is never revealed (e.g. a round that ends with no dealer play) is never counted. In practice the sim reveals the hole card at the end of every round, so it is counted then.
- No burn card in the POC. If one is added later, it is not counted (unseen).

## True count (TC)
```
decksRemaining = remainingCards / 52        // remainingCards = undealt cards in the shoe
TC = Math.trunc(RC / decksRemaining)        // truncate toward zero
```
- **Truncation toward zero**, not floor: RC -2 with 5 decks left is -0.4, which becomes **0** (floor would give -1). RC -7 with 3 decks left is -2.33, which becomes **-2**.
- `remainingCards` is the API's `remaining` (or the LocalShoe equivalent). The face-down hole card is already dealt, so it is not in `remainingCards`. That is fine and matches what a real counter sees.
- Setting `decksRemainingMode`: `exact` (default, sim) or `halfDeck` (rounds to the nearest half deck, minimum 0.5, like a human counter).
- Guard: if `remainingCards` is 0, TC = 0. This should not happen because the shoe reshuffles at the cut card.

## When TC is read
- **Bet sizing:** the TC before the first card of the round is dealt (after any shuffle).
- **Insurance and play decisions:** the TC at the moment of the decision. It includes every card visible so far, including the player's own cards and the dealer upcard.

## Test vectors
See `testVectors` in counting.json. Every TC there is computed with exact decks and truncation.
