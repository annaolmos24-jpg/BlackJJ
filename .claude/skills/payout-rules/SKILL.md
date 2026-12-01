---
name: payout-rules
description: Defines settlement and payouts for every outcome. Use when specifying or checking how bets are paid.
metadata:
  owner: blackjack-rules-expert
---

# Payout rules

| Outcome | Payout |
|---|---|
| Player natural, dealer not | 3:2 (or configured; 6:5 = 1.2) |
| Both naturals | Push |
| Win | 1:1 |
| Push | Bet returned |
| Loss / bust | Bet lost (player bust loses even if dealer busts later) |
| Double | Bet doubled, exactly one more card |
| Split | Each hand has its own bet, settled independently |
| Insurance | Side bet up to half the bet, pays 2:1 if dealer has natural |
| Late surrender | Lose half the bet (only after dealer peek) |

Record net units per round for the stats module (e.g. +1.5, -2, 0).
