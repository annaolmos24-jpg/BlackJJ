import { basicStrategy, betSpreads } from '../specs';
import { betForTrueCount, chartDecision } from './chart';
import type { Strategy } from './types';

/** `basic`: chart-perfect basic strategy, flat bet, never insures (strategies.md). */
export const basic: Strategy = {
  id: 'basic',
  name: 'Basic strategy',
  description: 'Chart-perfect basic strategy (6D S17 DAS), flat 1-unit bet, never insures.',
  decide: (obs) => chartDecision(obs, basicStrategy, null),
  bet: (ctx) => betForTrueCount(betSpreads, 'flat', ctx.trueCount) * ctx.unit,
  wantsInsurance: () => false,
};
