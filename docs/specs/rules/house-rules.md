# BlackJJ House Rules Spec (v1, 2026-12-01)

Owner: Dot (rules). Implementer: Rory (engine). Tester: Quinn (QA).
Defaults: [house-rules.default.json](house-rules.default.json). Test hands: [scenarios.md](scenarios.md).

This spec covers only what the game *does*. It does not cover what the player
*should* do; that is Harper's strategy spec. Single player, one seat, one
starting hand per round. All money is in **units**, and the base bet is **1 unit**
unless stated otherwise.

The default game is 6 decks, S17, 3:2, dealer peeks, double on any two cards, DAS,
split to 4 hands, no resplit of aces, one card to each split ace, no surrender,
insurance offered, 75% penetration.

---

## 1. Rule flags

Every flag is configurable. The engine must reject a config with an unknown key
or a value outside the allowed set. It must not silently clamp a bad value.

| Key | Type / allowed values | Default | Effect |
|---|---|---|---|
| `decks` | integer 1–8 | `6` | Number of 52-card decks in the shoe. The Deck of Cards API accepts any `deck_count`. The 1–8 limit is a POC choice that covers real casino games. |
| `dealerHitsSoft17` | boolean | `false` | `false` = **S17**: the dealer stands on every 17. `true` = **H17**: the dealer hits soft 17 and stands on hard 17 and on soft 18+. |
| `blackjackPayout` | `1.5` \| `1.2` \| `1.0` | `1.5` | Net win on a player natural, as a multiple of the bet: 3:2, 6:5, or even money. |
| `dealerPeeks` | boolean | `true` | `true`: with an Ace or 10-value upcard, the dealer checks the hole card before the player acts. A dealer natural ends the round at once. `false` means no hole-card check (European style). See §6.3 for how original bets only (OBO) are settled. |
| `doubleOn` | `"any2"` \| `"9-11"` \| `"10-11"` | `"any2"` | Which two-card totals may double. `"9-11"` and `"10-11"` test the evaluated hand total. A soft total is never below 12, so those options in effect mean hard totals only. |
| `doubleAfterSplit` | boolean | `true` | Whether a two-card hand created by a split may double. The `doubleOn` total limits still apply. |
| `maxSplitHands` | integer 1–4 | `4` | Maximum number of hands one starting hand can become. `1` = splitting disabled, `2` = one split and no resplit, `4` = resplit up to 4 hands. |
| `resplitAces` | boolean | `false` | Whether a split-ace hand that draws another Ace may be split again. It still counts against `maxSplitHands`. |
| `hitSplitAces` | boolean | `false` | `false`: each split Ace gets exactly one card and the hand is then complete. `true`: split-ace hands play like any other split hand (hit, stand, and double if DAS). |
| `surrender` | `"none"` \| `"late"` | `"none"` | `"late"`: the player may give up half the bet as the **first decision on the original two-card hand only**, after the dealer has checked for a natural. Surrender is never allowed after a hit, double, or split. |
| `insurance` | boolean | `true` | Whether insurance (and even money) is offered when the dealer upcard is an Ace. |
| `penetration` | number 0.50–0.90 | `0.75` | Fraction of the shoe dealt before the cut card. See §2. |

### Cross-flag notes
- `resplitAces: true` has no effect when `maxSplitHands` < 3.
- `doubleAfterSplit` has no effect on split Aces when `hitSplitAces` is `false`, because the hand is complete after one card.
- `surrender: "late"` with `dealerPeeks: false` is allowed. If the dealer then shows a natural, the surrender is void and the hand loses its full bet (see §6.3).

---

## 2. Shoe, cut card, reshuffle

- Shoe size: `totalCards = decks × 52`. The default is 312.
- Cut position: `cutIndex = floor(penetration × totalCards)`. The default is `floor(0.75 × 312) = 234`, so the shoe is reshuffled once 78 or fewer cards remain.
- **The reshuffle check happens only at the start of a round, before any card is dealt.** If `cardsDealtSinceShuffle >= cutIndex`, the engine reshuffles the full shoe, sets `cardsDealtSinceShuffle = 0`, and emits a `reshuffle` event. The strategy/count module must reset its running count on that event.
- **No reshuffle happens in the middle of a round.** A round that passes the cut index finishes from the same shoe.
- **No burn card** in the POC. (A burn card changes counting tests, so leave it out.)
- **Emergency only:** if the shoe runs out during a round (possible only with small `decks` and high `penetration`), the engine reshuffles every card that is **not on the table** and keeps dealing. It also emits a `reshuffle` event with `reason: "exhausted"`. How to do this with ApiShoe is Bea's/Rory's call (the API's plain `shuffle/` also returns cards still on the table).
- Duplicate card codes are normal in multi-deck shoes. For example, a 6-deck shoe holds six `8S`.

---

## 3. Deal order and draw order

1. Initial deal, one card at a time: **player, dealer upcard, player, dealer hole card.**
2. Then insurance (§5), then the peek (§6.1), then the player's decisions, then the dealer's play.
3. Player hands are played **left to right**. Each hand is finished (stand, bust, 21, double, or split-ace completion) before the next one starts.
4. **Split procedure.** The current hand becomes two hands of one card each. The new hand is inserted **immediately to the right** of the current hand. The **current hand draws its second card right away.** Each later hand draws its second card when play reaches it.
   - A resplit works the same way. For example, splitting 8-8: H1=[8], H2=[8]. H1 draws an 8 and resplits, giving H1=[8], new=[8], old H2=[8]. Play order is H1, then the new hand, then the old H2.
5. Then the dealer reveals the hole card and draws, if needed (§6.2).

Scenario files list cards in exactly this consumption order.

---

## 4. Hand evaluation

### 4.1 Card points

| API `value` | API code char | Points |
|---|---|---|
| `"ACE"` | `A` | 1 or 11 |
| `"2"`–`"9"` | `2`–`9` | face value |
| `"10"` | **`0`** (zero, e.g. `0H`) | 10 |
| `"JACK"`, `"QUEEN"`, `"KING"` | `J`, `Q`, `K` | 10 |

Use the `value` string for points. Do not parse the `code`; a ten's code is `0`, not `10`.

### 4.2 Totals
- `hard = sum of points with every Ace counted as 1`.
- If the hand holds at least one Ace and `hard + 10 <= 21`, then `total = hard + 10` and the hand is **soft**. Otherwise `total = hard` and the hand is **hard**.
- At most one Ace ever counts as 11.
- Examples: A-6 = soft 17. A-6-10 = hard 17. A-A = soft 12. A-A-9 = soft 21. A-6-9 = hard 16. A-5-5 = soft 21. 10-6 = hard 16.

### 4.3 States
- **Natural (blackjack):** exactly two cards totalling 21 on the **original, unsplit** hand. A split Ace plus a 10-value card is **21, not a natural**. It pays 1:1, and a dealer 21 ties it.
- **Bust:** `hard > 21`. A busted hand loses at once, even if the dealer busts later.
- **Pair (splittable):** two cards with the same point value. **Any two 10-value cards may be split** (e.g. K-Q, 10-J). This is our stated choice; there is no flag for it.
- **Complete:** the hand takes no more actions. That is true after a stand, a bust, any total of 21 (auto-stand, hard or soft), a double (exactly one card), or a split Ace's one card when `hitSplitAces` is `false`.

### 4.4 Legal player actions

| Action | Allowed when |
|---|---|
| Hit | The hand is not complete. |
| Stand | The hand is not complete. |
| Double | The hand has exactly 2 cards. The total satisfies `doubleOn`. If the hand came from a split, `doubleAfterSplit` must be `true` (and for split Aces, `hitSplitAces` must also be `true`). The player adds a bet equal to that hand's bet, draws exactly one card, and the hand is complete. |
| Split | The hand has exactly 2 cards and they are a pair. The current hand count is below `maxSplitHands`. For an Ace pair that came from a split, `resplitAces` must be `true`. The new hand's bet equals the original bet. |
| Surrender | `surrender == "late"`. This is the first decision on the original 2-card hand and there has been no split. The dealer does not have a natural (it was checked by the peek, or is checked at the reveal in no-peek mode). |

A player natural has **no actions**. It is settled per §7.

---

## 5. Insurance and even money

- Offered only when `insurance == true` **and** the dealer upcard is an Ace. It is offered before the peek (or, in no-peek mode, before the player acts).
- The insurance bet is a fixed **half of the original bet** (0.5 units). The player can take it or decline it; partial insurance is not supported in the POC.
- Insurance pays **2:1** if the dealer has a natural (+1.0 on a 0.5 stake). Otherwise the stake is lost (−0.5).
- Insurance is settled separately from the main hand and added into the round's net.
- **Even money:** when the player has a natural and the dealer shows an Ace, the UI may label the offer "Even money". It is the same as taking insurance, so the net is **+1.0** whether or not the dealer has a natural.

---

## 6. Dealer behaviour

### 6.1 Peek (`dealerPeeks: true`)
- If the upcard is an Ace or a 10-value card, the dealer checks the hole card after insurance is decided.
- **Dealer natural:** the hole card is revealed and the round ends. Insurance is settled. A player natural pushes; any other hand loses **its original bet only**, because no doubles or splits have happened yet. The player gets no actions.
- **No natural:** play continues and the player is not told the hole card.

### 6.2 Drawing
- The dealer reveals the hole card at the end of every round, even when no draw is needed. The count module must see that card.
- The dealer **draws only if at least one player hand is still live**: not busted, not surrendered, and not a natural that has already been settled.
- The dealer hits on any total of 16 or less and stands on hard 17 or more.
- Soft 17: **stand if S17** (`dealerHitsSoft17: false`), **hit if H17**. The dealer always stands on soft 18 or more.
- A dealer soft hand can turn hard. For example, under H17, A-6 draws a 5 to make hard 12, keeps hitting, and draws a 7 to make 19.
- The dealer has no choices: no doubling, splitting, or surrender.

### 6.3 No peek (`dealerPeeks: false`, European style / ENHC)
- There is no hole-card check. The player acts first, and the hole card is revealed during the dealer's turn.
- A player natural against an Ace or 10-value upcard waits for the reveal. If the dealer has a natural it pushes; otherwise it gets `blackjackPayout`.
- **If the dealer reveals a natural, OBO (original bets only) applies.** The player loses only the original bet, and every split bet and doubled amount is returned. For deterministic stats:
  - The leftmost hand (H1) records **−1 × original bet**. Every other hand records **0**, and doubled amounts are refunded.
  - Bust or surrender does not change this. The round's loss is capped at the original bet (POC simplification). A surrendered hand gets no refund of its half bet, and the round net is −1.
  - Insurance, if taken, is settled normally on top.

---

## 7. Settlement

Settle each hand on its own against the dealer's final total. Report `net` per
hand and `roundNet = sum(hand nets) + insuranceNet`. Stats should also record
`initialBet` (house edge is quoted per initial bet).

Base bet = 1 unit. `B` = `blackjackPayout`.

| Situation | Hand net (units) |
|---|---|
| Player natural, dealer no natural | **+B** (+1.5 by default; +1.2 at 6:5) |
| Player natural, dealer natural | **0** (push) |
| Dealer natural (peek), player not natural | **−1** |
| Player bust (any time, dealer result ignored) | **−1** (−2 if doubled) |
| Player total > dealer total, or dealer busts | **+1** (+2 if doubled) |
| Player total = dealer total (not naturals) | **0** |
| Player total < dealer total | **−1** (−2 if doubled) |
| Split-ace or any split 21 vs dealer 21 | **0** (not a natural) |
| Late surrender | **−0.5** |
| Insurance, dealer natural | **+1.0** on the side bet |
| Insurance, no dealer natural | **−0.5** on the side bet |
| Even money (natural vs Ace, insured) | **+1.0** round net, either way |
| No-peek dealer natural (OBO) | round net **−1** (H1 −1, other hands 0) |

Worked examples: insurance taken with 19 against a dealer natural gives −1 + 1 = **0**. Insurance taken, no dealer natural, player wins: +1 − 0.5 = **+0.5**. Split, one hand doubled and winning, the other pushing: +2 + 0 = **+2**.

---

## 8. Round flow (reference order for the engine)

1. Reshuffle check (§2).
2. Place bet (1 unit).
3. Deal four cards (§3).
4. Upcard Ace and `insurance`: offer insurance or even money.
5. `dealerPeeks` and upcard Ace or 10-value: peek. On a dealer natural, settle and go to step 10.
6. Player natural (and no dealer natural from the peek, or upcard 2–9): pay +B, then go to step 9. In no-peek mode with an Ace or 10-value upcard, wait for step 9 before settling.
7. Player decisions, hand by hand, left to right (§4.4). Surrender is only possible as the first decision.
8. Dealer reveals the hole card (no-peek: OBO on a natural, §6.3) and draws per §6.2 if any hand is live.
9. Reveal the hole card if not already shown. Settle every hand and the insurance.
10. Emit the round result: the hands, the dealer hand, per-hand net, insurance net, roundNet, and the cards consumed.
