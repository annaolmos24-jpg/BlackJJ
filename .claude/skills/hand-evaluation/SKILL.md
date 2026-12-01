---
name: hand-evaluation
description: Defines how hands are totalled and classified (hard, soft, pair, natural, bust). Use when specifying or checking hand math.
metadata:
  owner: blackjack-rules-expert
---

# Hand evaluation

- Card points: 2–10 face value; J/Q/K = 10; Ace = 1 or 11. API `value` strings: "ACE", "2".."10", "JACK", "QUEEN", "KING". API code for ten is `0` (e.g. `0H`).
- Total: sum aces as 1; if any ace and total + 10 ≤ 21, add 10 and mark **soft**.
- **Natural (blackjack):** exactly two cards totalling 21 on an original (non-split) hand. A split-ace + ten is 21, not blackjack.
- **Bust:** hard total > 21.
- **Pair:** two cards of equal rank; for splitting, all 10-value cards count as pairs only if rules allow (default: any two 10-value cards may split — state the choice).
- Examples: A+6 = soft 17; A+6+10 = hard 17; A+A = soft 12; A+A+9 = soft 21.
