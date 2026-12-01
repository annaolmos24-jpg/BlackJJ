---
name: api-client
description: Implements the Deck of Cards API client used by ApiShoe, with error handling and politeness. Use when calling deckofcardsapi.com.
metadata:
  owner: engine-developer
---

# Deck of Cards API client

Base: `https://deckofcardsapi.com/api/deck`. No key; CORS-friendly; JSON.
- `newShoe(decks)` → GET `/new/shuffle/?deck_count=N` → `deck_id`
- `draw(id, n)` → GET `/{id}/draw/?count=n` → `{cards, remaining}`
- `reshuffle(id)` → GET `/{id}/shuffle/`
Rules:
- Check `success`; on `false` or HTTP error throw a typed error; reshuffle when `remaining` is too low before drawing.
- Decks expire after 2 weeks idle — create a fresh shoe per session; don't persist `deck_id` long term.
- Don't use piles for multi-deck shoes (unsupported). Track hands locally.
- Be polite: one request per user action; never use ApiShoe in bulk simulations.
- Ten is code `0` (e.g. `0H`) but `value` "10". Card images: `image`, `images.svg`; back at `/static/img/back.png`.
See `docs/deck-of-cards-api.md`.
