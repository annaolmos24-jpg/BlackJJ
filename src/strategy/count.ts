// Hi-Lo counter (counting.md). Driver-owned (ADR 0005): fed from engine
// `cardVisible` / `holeRevealed` events, reset on every shuffle.

import type { Card } from '../engine/types';
import { hiLo } from '../specs';
import type { CountSnapshot } from './types';

export interface HiLoCounter {
  observe(card: Card): void;
  reset(): void;
  /** remainingCards = undealt cards in the shoe (the hole card is already dealt). */
  snapshot(remainingCards: number): CountSnapshot;
  readonly running: number;
}

const TAGS: Readonly<Record<string, number>> = hiLo.tags;

/** Integer TC, truncated toward zero, exact decks. 0 when no cards remain. */
export function trueCount(running: number, remainingCards: number): number {
  if (remainingCards <= 0) return 0;
  // running * 52 / remaining avoids the extra rounding of remaining / 52.
  return Math.trunc((running * 52) / remainingCards) + 0; // + 0 turns -0 into 0
}

export function createHiLoCounter(): HiLoCounter {
  let running = 0;
  return {
    observe(card) {
      const tag = TAGS[card.value];
      if (tag === undefined) throw new Error(`No Hi-Lo tag for ${card.value}`);
      running += tag;
    },
    reset() { running = 0; },
    snapshot(remainingCards) {
      return {
        running,
        true: trueCount(running, remainingCards),
        decksRemaining: remainingCards / 52,
      };
    },
    get running() { return running; },
  };
}
