# Using the Deck of Cards API for a Blackjack Strategy Lab

How the API fits (and doesn't fit) a game built for experimenting with
blackjack techniques. See [deck-of-cards-api.md](deck-of-cards-api.md) for the
endpoint reference.

## Mapping blackjack to the API

| Blackjack need | API approach |
|---|---|
| 6- or 8-deck shoe | `new/shuffle/?deck_count=6` (or 8) |
| Deal initial hands | `draw/?count=4`, assign cards in deal order (player, dealer, player, dealer) |
| Hit / double / split card | `draw/?count=1` |
| Track hands | Keep hands **in your own code** — piles don't work with multi-deck shoes |
| Penetration / cut card | Watch `remaining`; reshuffle when e.g. `remaining < 0.25 * total` |
| New shoe | `<deck_id>/shuffle/` (returns all cards and shuffles) |
| Card images for UI | `image` / `images.svg` on each card; back = `static/img/back.png` |
| Scenario testing | Partial deck: `new/shuffle/?cards=8S,8D,0H,6C` etc. |

## Converting API values to blackjack points
```js
function points(card) {
  if (card.value === "ACE") return 11;               // downgrade to 1 when busting
  if (["KING", "QUEEN", "JACK"].includes(card.value)) return 10;
  return Number(card.value);                          // "2".."10"
}
```

## Card-counting values (Hi-Lo, for later experiments)
| Cards | Count |
|---|---|
| 2–6 | +1 |
| 7–9 | 0 |
| 10, J, Q, K, A | −1 |

True count = running count ÷ decks remaining (`remaining / 52`). The API's
`remaining` field makes this easy to compute.

## Key limitations to plan around
1. **Network latency per card.** Each draw is an HTTP round trip. Fine for an
   interactive game, but far too slow for simulating thousands/millions of hands
   to compare strategies.
2. **Piles are single-deck only**, so multi-deck hand tracking must live client-side.
3. **Decks expire after 2 weeks** of inactivity — don't store a `deck_id` long term.
4. **Shared free service** — no SLA, no published rate limit; be polite and cache.
5. **No control over randomness/seed**, so runs can't be replayed exactly
   (partial decks help for fixed scenarios).

## Recommendation for the future build
Use a hybrid design behind one `Shoe` interface:
- **`ApiShoe`** — backed by the Deck of Cards API, for the visual, playable game
  (real card images, "real" shuffling).
- **`LocalShoe`** — an in-memory shoe with a seedable shuffle using the same card
  format (`code`, `value`, `suit`), for fast bulk simulations of strategies
  (basic strategy vs. counting vs. bet spreads).

Because both return the same card shape, game logic and strategy modules can be
shared, and the simulator never depends on the network.

## Ideas for techniques to experiment with
- Basic strategy (hit/stand/double/split charts; varies with H17 vs. S17 rules)
- Hi-Lo counting with bet spreads keyed to true count
- Deviations (e.g. Illustrious 18)
- Effect of deck count and penetration on edge
- Rule variants: 3:2 vs. 6:5 blackjack payout, surrender, double after split
