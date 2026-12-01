# EV benchmarks for sanity-checking the simulator

Rule set: **6 decks, S17, DAS, 3:2, dealer peeks, double any two, no surrender**
(resplit and split-aces rules are Dot's; see `docs/specs/rules/`).
All figures are long-run expectations. **Every figure marked ~ is approximate.**
They come from published combinatorial and simulation results, which differ by
a few hundredths of a percent depending on resplit and RSA details. Use them as
plausibility ranges, not exact targets.

Definitions:
- **EV / house edge** = net units won ÷ total **initial** units bet. Bets added by doubles and splits go in the numerator only (standard convention).
- For counting strategies, also report **edge on total action** = net won ÷ total units wagered including doubles and splits, plus **units won per 100 rounds**. Label which one is shown.

## Expected edge by strategy
| Scenario | Expected result |
|---|---|
| `basic`, flat bet, this rule set | house edge **~0.40%** (EV ~ -0.40%; plausible range -0.30% to -0.50%) |
| Same rules but H17 | ~0.60% (H17 costs ~0.2%) |
| Same rules + late surrender | ~0.33% (LS worth ~0.07% in 6D S17) |
| 6:5 blackjack instead of 3:2 | adds **~1.4%** (6D: ~1.36-1.39%), so ~1.8% total |
| `mimic-dealer` (hit to 17+, never double, split or insure; naturals still paid 3:2) | house edge **~5.5%** (range ~5-6%) |
| Never bust (stand on hard 12+) | ~4% or worse (folklore strategy; for reference only) |
| `hilo-basic`: Hi-Lo, 1-8 spread, basic play, ~75% penetration, play all | player edge **~+0.3% to +0.6%** on initial units |
| `hilo-i18`: same + Illustrious 18 | **~+0.1% to +0.2% above hilo-basic**, so ~+0.4% to +0.8% |

Counting results depend heavily on penetration. At 75% penetration the
estimate above is moderate. At 83% it rises noticeably, and at 50% the edge is
roughly zero. My skill notes quote "+0.5% to +1%" for this setup. I am
deliberately quoting a more conservative range here because the play-all,
truncated-TC, 1-8 ramp is not aggressive. Anything from about 0% to +1.2% at
1M+ rounds is not a red flag. A **negative** counting result at 10M rounds is.

Rule of thumb: each +1 TC is worth ~+0.5% to the player. Break-even is at about TC +1 (off the top EV ~ -0.4%).

## Outcome frequencies (`basic`, per round, approximate)
| Outcome | Frequency |
|---|---|
| Win | ~42-43% |
| Push | ~8-9% |
| Lose | ~48-49% |
| Player natural | ~4.75% (6D: 4.75%) |
| Dealer natural (after peek) | ~4.75% |
| Dealer bust (all rounds, S17) | ~28% |
| Player doubles | ~9-10% of rounds |
| Player splits | ~2-3% of rounds |

For `mimic-dealer`: the player busts about as often as the dealer (~28%), and those busts lose first. There are no doubles or splits.

## Variance and sample size
- **SD per round ~1.15 units** for flat-bet basic strategy. Doubles and splits push it above 1.
- Spread betting raises the SD per round a lot: with a 1-8 spread it is often ~2.5-3.5 units. **Always use the measured SD of per-round results**, not 1.15, for counting strategies.
- **Standard error rule:** SE(EV) = SD / sqrt(N). With flat betting, 1M rounds gives 1.15 / 1000 = **±0.115% (1 SE)**, and 10M rounds gives ±0.036%.
- Report a 95% interval as EV ± 1.96·SE.
- **Do not call a difference real unless it exceeds ~3 SE.** For two independent runs, SE_diff = sqrt(SE1² + SE2²). Using the same seed for both strategies (common random numbers) reduces it but does not remove it.
- Consequence: `hilo-i18` vs `hilo-basic` (~0.1-0.2% gap, SD ~3) needs **tens of millions of rounds** to separate reliably. Do not fail QA because 1M rounds fails to show the gap.

## Suggested QA pass criteria (sim, seeded LocalShoe)
| Check | Rounds | Pass if |
|---|---|---|
| `basic` EV | >= 1M | within -0.40% ± (3 SE + 0.10%) |
| `mimic-dealer` EV | >= 1M | between -6.5% and -4.5% |
| `basic` beats `mimic-dealer` | 100k | true by a wide margin |
| Win/push/lose frequencies | >= 1M | inside the ranges above (±1 pt) |
| Player natural rate | >= 1M | 4.75% ± 0.1 pt |
| Hi-Lo RC after a full shoe | every shoe | exactly 0 |
| `hilo-basic`, `hilo-i18` EV | >= 10M | > 0, and inside 0% to +1.2% |
