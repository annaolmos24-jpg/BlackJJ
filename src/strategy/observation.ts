// toObservation: shared by the Table (Play) and the sim runner.
import { rankKey } from '../engine/hand';
import type { Card, Hand, RoundState } from '../engine/types';
import type { CountSnapshot, Observation } from './types';

/**
 * Observation for hands[activeHand] (or H1 during the insurance phase).
 * can* flags come straight from state.legalActions.
 */
export function toObservation(state: RoundState, count: CountSnapshot): Observation {
  const idx = state.activeHand >= 0 ? state.activeHand : 0;
  const h = state.hands[idx] as Hand | undefined;
  const up = state.dealer.cards[0] as Card | undefined;
  if (!h || !up) throw new Error('toObservation: no hand or dealer upcard yet');
  const legal = state.legalActions;
  return {
    hand: {
      cards: h.cards,
      total: h.value.total,
      soft: h.value.soft,
      isPair: h.value.isPair,
      pairRank: h.value.pairRank,
      fromSplit: h.fromSplit,
      canDouble: legal.includes('double'),
      canSplit: legal.includes('split'),
      canSurrender: legal.includes('surrender'),
    },
    dealerUp: up,
    dealerUpKey: rankKey(up),
    rules: state.rules,
    count,
  };
}
