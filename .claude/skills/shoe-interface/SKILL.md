---
name: shoe-interface
description: Defines the Shoe abstraction shared by the API-backed shoe and the local seeded shoe. Use when designing or implementing card sources.
metadata:
  owner: architect
---

# Shoe interface

```ts
interface Card { code: string; value: string; suit: string; image?: string }
interface Shoe {
  readonly totalCards: number;
  remaining(): number;
  draw(n?: number): Promise<Card[]>;   // async so ApiShoe and LocalShoe share it
  shuffle(): Promise<void>;            // returns all cards, reshuffles
  needsShuffle(penetration: number): boolean;
}
```
- **ApiShoe:** `new/shuffle/?deck_count=N` once, `draw/?count=` per draw, `shuffle/` on reshuffle; uses API card objects (with images). Hands tracked client-side — API piles don't work with multiple decks.
- **LocalShoe:** builds N×52 cards in the API's card format (image URLs optional: `https://deckofcardsapi.com/static/img/<code>.png`), Fisher–Yates with a seeded RNG, synchronous internally.
- Stacked shoe for tests: LocalShoe constructed from an explicit card order.
- The simulator should call a sync fast path on LocalShoe to avoid awaiting millions of promises; document it.
