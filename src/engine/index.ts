// Public engine API (docs/architecture/overview.md section 4).
import { evaluateHand } from './hand';
import { applyAction, applyCards, applyInsurance, startRound } from './round';
import { parseHouseRules } from './rules';
import type { EngineApi } from './types';

export { cardPoints, evaluateHand, isAce, isTenValue, rankKey } from './hand';
export { applyAction, applyCards, applyInsurance, startRound } from './round';
export { parseHouseRules, RULE_KEYS } from './rules';
export type * from './types';

export const engine: EngineApi = {
  parseHouseRules,
  evaluateHand,
  startRound,
  applyCards,
  applyInsurance,
  applyAction,
};
