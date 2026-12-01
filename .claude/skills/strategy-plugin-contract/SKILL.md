---
name: strategy-plugin-contract
description: Defines the interface every playing and betting strategy plugin must implement. Use when designing or adding a technique to test.
metadata:
  owner: architect
---

# Strategy plugin contract

```ts
type Action = 'hit' | 'stand' | 'double' | 'split' | 'surrender';
interface Observation {
  hand: { cards: Card[]; total: number; soft: boolean; isPair: boolean; canDouble: boolean; canSplit: boolean; canSurrender: boolean };
  dealerUp: Card;
  rules: HouseRules;
  count?: { running: number; true: number; decksRemaining: number };
}
interface Strategy {
  id: string; name: string; description: string;
  decide(obs: Observation): Action;          // must return a legal action
  bet?(ctx: { trueCount: number; bankroll: number; unit: number }): number; // 0 = sit out
  wantsInsurance?(obs: Observation): boolean;
  observe?(card: Card): void;                // for counting
  reset?(): void;                            // on shuffle
}
```
If `decide` returns an illegal action, the engine falls back (double→hit, surrender→hit, split→play as total) and logs it. Register plugins in `src/strategy/index` so the lab lists them automatically.
