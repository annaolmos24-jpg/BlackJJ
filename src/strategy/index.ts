// Strategy registry (ADR 0005). The Lab lists STRATEGIES; workers look up by id.
import { basic } from './basic';
import { hiloBasic, hiloI18 } from './hilo';
import { mimicDealer } from './mimic-dealer';
import type { Strategy, StrategyRegistry } from './types';

export const STRATEGIES: readonly Strategy[] = Object.freeze([basic, mimicDealer, hiloBasic, hiloI18]);

export function getStrategy(id: string): Strategy {
  const s = STRATEGIES.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown strategy id: "${id}"`);
  return s;
}

export const registry: StrategyRegistry = { all: STRATEGIES, get: getStrategy };

export { createHiLoCounter, trueCount, type HiLoCounter } from './count';
export { toObservation } from './observation';
export { betForTrueCount, chartDecision, deviationCode, indexDeviations } from './chart';
export type * from './types';
