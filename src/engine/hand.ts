// Hand evaluation (rules spec 4). Pure, allocation-light: called on every card.

import type { Card, CardValue, EvaluateHand, HandValue, RankKey } from './types';

/** Blackjack points by API `value` (Ace = 1 here; soft handling is in evaluateHand). */
const POINTS: Readonly<Record<CardValue, number>> = {
  ACE: 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
  '10': 10, JACK: 10, QUEEN: 10, KING: 10,
};

const RANK_BY_POINTS: readonly (RankKey | null)[] = [
  null, 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10',
];

/** Points of one card (Ace = 1). Throws on an unknown value: never parse `code`. */
export function cardPoints(card: Card): number {
  const p = POINTS[card.value];
  if (p === undefined) throw new Error(`Unknown card value: ${String(card.value)}`);
  return p;
}

/** Chart key for a card: "2".."10" or "A"; J/Q/K map to "10". */
export function rankKey(card: Card): RankKey {
  return RANK_BY_POINTS[cardPoints(card)] as RankKey;
}

export function isTenValue(card: Card): boolean {
  return cardPoints(card) === 10;
}

export function isAce(card: Card): boolean {
  return card.value === 'ACE';
}

export const evaluateHand: EvaluateHand = (cards: readonly Card[]): HandValue => {
  let hard = 0;
  let hasAce = false;
  for (let i = 0; i < cards.length; i++) {
    const p = cardPoints(cards[i] as Card);
    hard += p;
    if (p === 1) hasAce = true;
  }
  const soft = hasAce && hard + 10 <= 21;
  const total = soft ? hard + 10 : hard;
  let isPair = false;
  let pairRank: RankKey | null = null;
  if (cards.length === 2) {
    const a = cardPoints(cards[0] as Card);
    if (a === cardPoints(cards[1] as Card)) {
      isPair = true;
      pairRank = RANK_BY_POINTS[a] as RankKey;
    }
  }
  return { hard, total, soft, bust: hard > 21, isPair, pairRank };
};

/** Two-card 21. Whether it counts as a natural also depends on the hand not coming from a split. */
export function isTwoCard21(cards: readonly Card[]): boolean {
  return cards.length === 2 && evaluateHand(cards).total === 21;
}
