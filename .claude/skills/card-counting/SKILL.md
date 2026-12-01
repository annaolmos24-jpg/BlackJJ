---
name: card-counting
description: Explains the Hi-Lo counting system, running count, true count and deck estimation for the simulator. Use when specifying or reviewing count tracking.
metadata:
  owner: blackjack-strategy-expert
---

# Card counting (Hi-Lo)

- Tags: 2–6 = +1; 7–9 = 0; 10, J, Q, K, A = −1. Balanced (full shoe sums to 0).
- **Running count (RC):** add tags of every card seen, including dealer hole card when revealed and all players' cards.
- **Decks remaining:** `remainingCards / 52` (the API returns `remaining`). Humans estimate to the half-deck; the sim may use exact or rounded (make it a setting).
- **True count (TC):** `RC / decksRemaining`. Convention: floor toward zero or truncate — state which; Illustrious 18 indices assume truncation/floor.
- Reset RC to 0 on every shuffle.
- Future options (not POC): KO (unbalanced), Hi-Opt II, Omega II — keep tags in a table so systems are pluggable.
