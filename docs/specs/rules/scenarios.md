# BlackJJ Rules Scenarios (v1, 2026-12-01)

These are deterministic rule tests for the engine (Rory) and QA (Quinn). Rules
come from [house-rules.md](house-rules.md), and defaults are in
[house-rules.default.json](house-rules.default.json).

## Conventions
- **Shoe:** a stacked `LocalShoe` that deals the listed cards **in exactly this order** from the top. Cards after the list are unspecified and must not be consumed. A test should check that the shoe consumed exactly the listed cards.
- **deal:** the four initial cards in deal order: player, dealer up, player, dealer hole.
- **draws:** every later card, in consumption order. Each card is tagged with the hand that receives it.
- **Bet:** 1 unit per starting hand. Nets are in units and include insurance.
- **Actions are scripted to exercise rules.** They are *not* strategy advice; Harper owns strategy.
- Hands are named H1, H2, … left to right (house-rules §3). D is the dealer.
- **Live API demos:** `/api/deck/new/shuffle/?cards=...` builds a partial deck, but **the API shuffles it**, so the order is not guaranteed. Duplicate codes in one partial deck are also unverified. Use those demos for visuals only, never for asserting outcomes.

## Coverage map

| Must-cover item | Scenarios |
|---|---|
| Naturals, both sides | SC-01, SC-02, SC-03, SC-04, SC-07 |
| Soft/hard transitions | SC-08, SC-09, SC-16b |
| Player bust, then dealer bust | SC-11 (and SC-10: dealer doesn't draw) |
| Split aces | SC-13, SC-14 |
| Double after split | SC-12, SC-15 |
| Dealer S17/H17 on A-6 | SC-16 |
| Insurance with/without dealer natural | SC-05, SC-06, SC-07 |
| Shoe reshuffle at penetration | SC-19 |
| Other flags: payout, surrender, doubleOn, resplit, maxSplitHands, no-peek | SC-02, SC-17, SC-18, SC-14b, SC-15, SC-20 |

## Summary

| ID | Title | Rule overrides | Round net |
|---|---|---|---|
| SC-01 | Player natural vs dealer 9 | default | +1.5 |
| SC-02 | Player natural vs 10-up, peek no natural, 6:5 | blackjackPayout 1.2 | +1.2 |
| SC-03 | Both naturals, insurance declined | default | 0 |
| SC-04 | Dealer natural on 10-up beats 20 | default | -1 |
| SC-05 | Insurance taken, dealer natural | default | 0 |
| SC-06 | Insurance taken, no dealer natural, player wins | default | +0.5 |
| SC-07 | Even money taken, no dealer natural | default | +1.0 |
| SC-08 | Player soft 17 turns hard | default | +1 |
| SC-09 | Multiple aces stay soft, auto-stand on 21 | default | +1 |
| SC-10 | Player busts, dealer does not draw | default | -1 |
| SC-11 | Split: one hand busts, dealer busts | default | 0 |
| SC-12 | Double after split (a) / DAS off (b) | (b) doubleAfterSplit false | +2 / +1 |
| SC-13 | Split aces: A+K is 21, not blackjack | default | -1 |
| SC-14 | Split aces draw an ace: no resplit (a) / resplit (b) | (b) resplitAces true | 0 / +3 |
| SC-15 | Resplit to the 4-hand cap, DAS on a resplit hand | default | -1 |
| SC-16 | Dealer A-6: S17 (a) / H17 (b) | (b) dealerHitsSoft17 true | +1 / 0 |
| SC-17 | Late surrender (a) / not offered (b) | (a) surrender late | -0.5 / -1 |
| SC-18 | doubleOn any2 / 9-11 / 10-11 on hard 9 | doubleOn varies | +2 / +2 / +1 |
| SC-19 | Reshuffle at penetration (cut-card boundary) | decks 1 | +1 per round |
| SC-20 | No peek: dealer natural, OBO | dealerPeeks false | -1 |

---

### SC-01: Player natural vs dealer 9
- rules: default
- deal: `AS, 9H, KD, 7C`
- player: A-K = natural. Dealer up 9 → no insurance, no peek.
- actions: none (no actions are legal on a natural).
- dealer: hole revealed, 9-7 = 16. **No draw**, because there is no live hand.
- expected: H1 natural wins **+1.5**. Round net **+1.5**. Cards consumed: 4.

### SC-02: Player natural vs 10-up, peek finds no natural, 6:5 payout
- rules: `blackjackPayout: 1.2`
- deal: `AD, 0S, QH, 8C`
- player: A-Q = natural. Dealer up 10 → peek → 10-8, no natural. No insurance offer (the upcard is not an Ace).
- actions: none.
- dealer: 18. No draw.
- expected: H1 **+1.2**. Round net **+1.2**. (Under default rules this would be +1.5.)

### SC-03: Both naturals, insurance (even money) declined
- rules: default
- deal: `AH, AS, 0D, KC`
- player: A-10 = natural. Dealer up A → even money/insurance offered → **declined**.
- peek: A-K = dealer natural. Round ends.
- expected: H1 push **0**. Insurance not taken. Round net **0**.

### SC-04: Dealer natural on 10-up beats player 20
- rules: default
- deal: `KS, QD, 0C, AH`
- player: K-10 = hard 20. Dealer up Q → no insurance offer → peek → Q-A natural.
- actions: none. Double, split (K-10 is a 10-value pair) and surrender must **not** be offered.
- expected: H1 **-1** (original bet only). Round net **-1**. Cards consumed: 4.

### SC-05: Insurance taken, dealer has a natural
- rules: default
- deal: `0H, AC, 9S, KD`
- player: hard 19. Dealer up A → insurance **taken** (0.5).
- peek: A-K = natural. Round ends.
- expected: H1 **-1**. Insurance **+1.0**. Round net **0**.

### SC-06: Insurance taken, no dealer natural, player wins
- rules: default
- deal: `0H, AC, 9S, 7D`
- player: hard 19. Insurance **taken** (0.5). Peek: A-7, no natural.
- actions: H1 stand (19).
- dealer: A-7 = soft 18 → stands (under both S17 and H17).
- expected: H1 19 vs 18 → **+1**. Insurance **-0.5**. Round net **+0.5**.

### SC-07: Even money taken, dealer has no natural
- rules: default
- deal: `AS, AD, KH, 6C`
- player: A-K natural. Dealer up A → even money (insurance) **taken**.
- peek: A-6, no natural.
- dealer: hole shown, soft 17. **No draw** (no live hand).
- expected: H1 **+1.5**. Insurance **-0.5**. Round net **+1.0**.

### SC-08: Player soft 17 turns hard, then improves
- rules: default
- deal: `AH, 7S, 6D, 0C`
- player: A-6 = **soft 17**. Dealer up 7 → no peek.
- actions / draws:
  - H1 hit → `9C` → A-6-9 = **hard 16** (the Ace drops to 1).
  - H1 hit → `4D` → **hard 20**. H1 stand.
- dealer: 7-10 = hard 17 → stand.
- expected: H1 20 vs 17 → **+1**. Round net **+1**.

### SC-09: Multiple aces stay soft, auto-stand on soft 21
- rules: default
- deal: `AS, 0D, 2H, 8C`
- player: A-2 = soft 13. Dealer up 10 → peek → 10-8, no natural.
- actions / draws:
  - H1 hit → `AD` → A-2-A = **soft 14**.
  - H1 hit → `7H` → A-2-A-7 = **soft 21** → automatic stand (Hit no longer offered).
- dealer: 18 → stand.
- expected: H1 21 vs 18 → **+1**. Round net **+1**.

### SC-10: Player busts, dealer does not draw
- rules: default
- deal: `0S, 6H, 5D, 0C`
- player: hard 15.
- actions / draws: H1 hit → `0H` → 25 **bust**.
- dealer: hole revealed, 6-10 = 16. **No draw**, because there is no live hand.
- expected: H1 **-1**. Round net **-1**. Cards consumed: exactly 5. The next shoe card stays undrawn.

### SC-11: Split, one hand busts, then the dealer busts (the bust still loses)
- rules: default
- deal: `8S, 6H, 8D, 0C`
- actions / draws:
  - Split → H1 [8S], H2 [8D].
  - H1 draws `5H` → 13. H1 hit → `0D` → 23 **bust**.
  - H2 draws `0S` → 18. H2 stand.
- dealer: 6-10 = 16 → hit `0H` → 26 **bust**.
- expected: H1 **-1** (busted before the dealer did). H2 **+1**. Round net **0**.

### SC-12: Double after split
- deal: `8H, 5C, 8C, 0S`. The dealer has 15.
- **(a) rules: default (DAS on)**
  - Split → H1 [8H], H2 [8C].
  - H1 draws `3D` → 11. H1 **double** → `0H` → 21 (complete, 2 units).
  - H2 draws `2S` → 10. H2 **double** → `7D` → 17 (complete, 2 units).
  - dealer: 15 → hit `2D` → hard 17 → stand.
  - expected: H1 21 vs 17 → **+2**. H2 17 vs 17 → **0**. Round net **+2**.
- **(b) rules: `doubleAfterSplit: false`.** Same card order.
  - After the split, **Double must not be offered** on H1 or H2.
  - H1 draws `3D` → 11. H1 hit → `0H` → 21 (auto-stand).
  - H2 draws `2S` → 10. H2 hit → `7D` → 17. H2 stand.
  - dealer: hit `2D` → 17.
  - expected: H1 **+1**. H2 **0**. Round net **+1**.

### SC-13: Split aces get one card each; A+K is 21, not blackjack
- rules: default
- deal: `AH, 6S, AD, 0C`. The dealer has 16.
- actions / draws:
  - Split → H1 [AH], H2 [AD].
  - H1 draws `KH` → 21. This is **not a natural** and the hand is complete.
  - H2 draws `5C` → soft 16 → complete (no hit or double, because `hitSplitAces` is false).
- dealer: 16 → hit `5D` → 21.
- expected: H1 21 vs 21 → **push 0** (a wrong engine would pay +1.5). H2 16 vs 21 → **-1**. Round net **-1**.

### SC-14: Split aces, an ace is drawn
- deal: `AS, 7H, AC, 0D`. The dealer has hard 17.
- **(a) rules: default (`resplitAces: false`)**
  - Split → H1 [AS], H2 [AC].
  - H1 draws `AH` → A-A = soft 12. **Split must not be offered.** The hand is complete.
  - H2 draws `9S` → soft 20. Complete.
  - dealer: 17 → stand.
  - expected: H1 12 vs 17 → **-1**. H2 20 → **+1**. Round net **0**.
- **(b) rules: `resplitAces: true`**
  - draws in order: `AH, 0S, 8D, 9S`
  - Split → H1 [AS], H2 [AC]. H1 draws `AH` → **resplit** → H1 [AS], new H2 [AH], old hand is now H3 [AC].
  - H1 draws `0S` → 21 (not a natural). H2 draws `8D` → soft 19. H3 draws `9S` → soft 20.
  - dealer: 17 → stand.
  - expected: H1 **+1**, H2 **+1**, H3 **+1**. Round net **+3**.

### SC-15: Resplit to the 4-hand cap; double on a resplit hand
- rules: default
- deal: `8S, 0H, 8D, 9C`. Dealer up 10 → peek → 19, no natural.
- draws in order: `8C, 8H, 8S, 0S, 3H, 0D, 0C` (6-deck shoe; a second `8S` is legal)
- actions:
  1. Split → H1 [8S], H2 [8D].
  2. H1 draws `8C` → split again → H1 [8S], H2 [8C], H3 [8D].
  3. H1 draws `8H` → split again → H1 [8S], H2 [8H], H3 [8C], H4 [8D]. **4 hands, the cap.**
  4. H1 draws `8S` → 8-8. **Split must not be offered** (cap reached). H1 stand at 16.
  5. H2 draws `0S` → 18. Stand.
  6. H3 draws `3H` → 11. **Double** → `0D` → 21.
  7. H4 draws `0C` → 18. Stand.
- dealer: 19 → stand.
- expected: H1 **-1**, H2 **-1**, H3 **+2**, H4 **-1**. Round net **-1**.

### SC-16: Dealer A-6 under S17 vs H17
- deal: `0S, 6H, 9D, AC`. Player hard 19, stands. Dealer up 6, so no insurance and no peek.
- **(a) rules: default (S17)**
  - dealer: 6-A = soft 17 → **stand**. No draws.
  - expected: H1 19 vs 17 → **+1**. Round net **+1**.
- **(b) rules: `dealerHitsSoft17: true` (H17)**
  - dealer: soft 17 → hit `5C` → A-6-5 = **hard 12** (soft turns hard) → hit `7D` → hard 19 → stand.
  - expected: H1 19 vs 19 → **push 0**. Round net **0**.

### SC-17: Late surrender
- deal: `0H, 0S, 6D, 9C`. Player hard 16. Dealer up 10 → peek → 19, no natural.
- **(a) rules: `surrender: "late"`**
  - actions: H1 **surrender** (first decision, offered after the peek).
  - dealer: hole shown. **No draw** (no live hand).
  - expected: H1 **-0.5**. Round net **-0.5**.
- **(b) rules: default (`surrender: "none"`)**
  - **Surrender must not be offered.** H1 stand at 16.
  - dealer: 19 → stand.
  - expected: H1 **-1**. Round net **-1**.
- Extra assertion for (a): if the player hits first, Surrender is no longer offered.

### SC-18: doubleOn restrictions on hard 9
- deal: `5H, 3S, 4D, 0C`. Player hard 9. The dealer has 13.
- draws in order: `0S` (to H1), `0H` (to the dealer)
- **(a) rules: default (`doubleOn: "any2"`)**: H1 **double** → `0S` → 19. Dealer hits `0H` → 23 bust. H1 **+2**. Round net **+2**.
- **(b) rules: `doubleOn: "9-11"`**: same as (a). Round net **+2**.
- **(c) rules: `doubleOn: "10-11"`**: **Double must not be offered.** H1 hit → `0S` → 19, stand. Dealer hits `0H` → bust. H1 **+1**. Round net **+1**.

### SC-19: Reshuffle at penetration (cut-card boundary)
- rules: `decks: 1` (penetration stays 0.75) → `cutIndex = floor(0.75 × 52) = 39`.
- Every round in this scenario uses the same 4 cards: deal `0S, 7H, 9D, 0C`. The player has 19 and stands; the dealer has 17 and stands; round net **+1**.
- **(a)** At round start `cardsDealtSinceShuffle = 38` (< 39) → **no reshuffle**. The round deals cards 39–42, so it **passes the cut index mid-round and still completes from the same shoe** with no mid-round shuffle. Afterwards the counter is 42.
- **(b)** The next round starts with the counter at 42 (≥ 39) → **reshuffle before dealing**. A `reshuffle` event is emitted, the counter resets to 0, and the count module resets its running count. Then the 4 cards are dealt from the new shoe (inject the stacked order for the new shoe), and the counter ends at 4.
- **(c) Boundary:** a round starting with the counter at exactly 39 → reshuffle. A round starting at 38 → no reshuffle.
- Default 6-deck check: `cutIndex = 234`. A round starting at 233 deals without a reshuffle; at 234 it reshuffles.

### SC-20: No peek, dealer natural: original bets only (OBO)
- rules: `dealerPeeks: false`
- deal: `8S, 0H, 8D, AC`. Dealer up 10 → **no peek** and no insurance offer.
- actions / draws:
  - Split → H1 [8S], H2 [8D].
  - H1 draws `3H` → 11. **Double** → `9C` → 20 (2 units at risk).
  - H2 draws `0S` → 18. Stand.
- dealer: hole revealed → 10-A = **natural**. No draw.
- expected (OBO): H1 **-1** (doubled unit refunded). H2 **0** (split bet refunded). Round net **-1**. Total wagered 3; 2 returned.
- Contrast: with default rules (peek), the round would have ended after the deal at **-1**, with no split taken.
