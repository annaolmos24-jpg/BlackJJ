import { basicStrategy, betSpreads, deviations } from '../specs';
import { betForTrueCount, chartDecision, deviationCode, indexDeviations } from './chart';
import type { Strategy } from './types';

const SPREAD = 'hilo-1-8';
const I18 = indexDeviations(deviations);

/** `hilo-basic`: basic play, Hi-Lo 1-8 spread, never insures. Isolates bet variation. */
export const hiloBasic: Strategy = {
  id: 'hilo-basic',
  name: 'Hi-Lo 1-8 spread (basic play)',
  description: 'Basic strategy play; bet 1-8 units by Hi-Lo true count. Never insures.',
  decide: (obs) => chartDecision(obs, basicStrategy, null),
  bet: (ctx) => betForTrueCount(betSpreads, SPREAD, ctx.trueCount) * ctx.unit,
  wantsInsurance: () => false,
};

/** `hilo-i18`: Illustrious 18 overlay on basic, Hi-Lo 1-8 spread, insures at TC >= +3. */
export const hiloI18: Strategy = {
  id: 'hilo-i18',
  name: 'Hi-Lo 1-8 + Illustrious 18',
  description: 'Hi-Lo 1-8 spread with Illustrious 18 play deviations; insurance (even money) at TC >= +3.',
  decide: (obs) => chartDecision(obs, basicStrategy, I18),
  bet: (ctx) => betForTrueCount(betSpreads, SPREAD, ctx.trueCount) * ctx.unit,
  wantsInsurance: (obs) => {
    const d = I18.insurance;
    return d !== undefined && obs.dealerUpKey === d.upcard && deviationCode(d, obs.count.true) === 'INSURE';
  },
};
