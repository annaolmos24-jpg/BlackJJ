# Strategies compared in the lab

Rule set: 6 decks, S17, DAS, 3:2, dealer peeks, double any two, no surrender.
Data files: [basic-strategy.json](basic-strategy.json), [deviations.json](deviations.json),
[counting.json](counting.json), [bet-spreads.json](bet-spreads.json). Expected
results: [benchmarks.md](benchmarks.md).

| id | Play | Bet | Insurance | Expected (approx.) |
|---|---|---|---|---|
| `basic` | basic-strategy.json | `flat` | never | EV ~ -0.40% |
| `mimic-dealer` | hit until total >= 17 (hard or soft), else stand; never double or split | `flat` | never | EV ~ -5.5% |
| `hilo-basic` | basic-strategy.json | `hilo-1-8` | never | ~+0.3% to +0.6% |
| `hilo-i18` | deviations.json overlay, then basic | `hilo-1-8` | at TC >= +3 (I18 #1) | ~+0.4% to +0.8% |

- **basic**: the chart-perfect control and the baseline to beat.
- **mimic-dealer**: the "intuitive" player. It shows how much the double/split/stand decisions are worth. Stands on soft 17 like the S17 dealer. Pairs are played as totals (A,A is soft 12, so hit).
- **hilo-basic**: isolates the value of **bet variation alone**. The count changes only the bet.
- **hilo-i18**: adds **play variation**. Comparing it to hilo-basic gives the value of the deviations, which is small (see benchmarks on sample size).

Even money on a natural vs dealer A is the same decision as insurance. It is taken only by `hilo-i18` at TC >= +3.

## Lookup algorithm for chart strategies (basic, hilo-*)
Upcard key: `"2"`..`"10"`, `"A"` (J/Q/K map to `"10"`). Pair rank: same mapping, so K,Q is pair `"10"`.

1. **Insurance** (dealer shows A, before peek): `hilo-i18` uses deviation #1; all others decline.
2. **Surrender** (only if the rules allow late surrender; not in the POC default): for a two-card, non-split, **non-pair** hard 15/16, read `surrender`. `Rh` means surrender if allowed, else hit. 8,8 is never surrendered here; it splits.
3. **Pair** (two-card pair and a split is allowed by the rules and split limits): `hilo-i18` checks pair deviations first. Then read `pair[rank][upcard]`. If the code is `P`, split. Otherwise ignore the pair code and continue to step 4 with the hand's total. The pair table's non-P cells already equal the hard/soft play, and continuing lets hard-total deviations (e.g. 10 vs 10 on 5,5) apply.
4. **Total**:
   - Soft hand (an ace counted as 11): read `soft[total]`. A soft 12 (A,A that cannot be split) hits.
   - Hard hand: `hilo-i18` checks hard deviations first. Then read `hard[total]`. A hard total below 5 (e.g. 2,2 that cannot be split) hits. 17+ stands.
5. **Resolve the code**: `D` doubles if doubling is allowed (two cards; after a split only with DAS), else hits. `Ds` doubles if allowed, else stands. `P` that is not allowed falls through as in step 3.

Hands of 3+ cards use the same tables by total. Only doubling and surrendering are restricted to two cards.

## Deviation overlay (hilo-i18)
For a matched entry, compute the integer TC (truncated, at decision time). If the `direction` condition holds, use `play`; otherwise use `otherwise`. **Never fall back to basic for a matched entry.** The five negative/zero-index stand plays (ids 14-18) only change the play through `otherwise` (hit). Then resolve D/P exactly as in step 5.
