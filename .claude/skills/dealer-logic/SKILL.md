---
name: dealer-logic
description: Specifies how the dealer plays, including peeking and soft 17. Use when defining or verifying dealer behaviour.
metadata:
  owner: blackjack-rules-expert
---

# Dealer logic

1. Deal order: player 1, dealer up, player 2, dealer hole (player, dealer, player, dealer).
2. If dealer upcard is Ace: offer insurance (if enabled), then peek. Upcard 10-value: peek. Dealer natural ends the round; player naturals push.
3. Dealer plays only if at least one player hand is not busted/surrendered/settled by natural.
4. Dealer draws to 16, stands on hard 17+. Soft 17: stand if S17, hit if H17. Dealer has no choices.
5. Without peek (ENHC), dealer natural takes only the original bet unless the rule says otherwise — document if used.
