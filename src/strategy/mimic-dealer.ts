import type { Strategy } from './types';

/**
 * `mimic-dealer`: hit until total >= 17 (hard or soft), else stand. Never
 * doubles, splits, surrenders or insures. Flat bet (strategies.md).
 */
export const mimicDealer: Strategy = {
  id: 'mimic-dealer',
  name: 'Mimic the dealer',
  description: 'Hit below 17, stand on 17+ (soft 17 stands); never double, split or insure. Flat bet.',
  decide: (obs) => (obs.hand.total >= 17 ? 'stand' : 'hit'),
  bet: (ctx) => ctx.unit,
  wantsInsurance: () => false,
};
