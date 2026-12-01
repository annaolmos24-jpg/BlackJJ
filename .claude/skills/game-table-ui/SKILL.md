---
name: game-table-ui
description: Builds the playable blackjack table screen using the engine and API card images. Use when creating or changing the play view.
metadata:
  owner: frontend-developer
---

# Game table UI

- Areas: dealer hand (hole card shows back image until revealed), player hand(s) with totals ("soft 17"), bet/bankroll, shoe info (cards remaining, optional running/true count toggle).
- Buttons come from `engine.legalActions()`; disable others. Keys: H hit, S stand, D double, P split, R surrender, N new round.
- Optional "hint" showing the basic-strategy action and whether the player's choice matched it.
- Handle API latency (loading state per draw) and API errors (message + retry; option to switch to offline LocalShoe).
- Card images: `card.image`; back: `https://deckofcardsapi.com/static/img/back.png`. Always include alt text like "Ace of spades".
