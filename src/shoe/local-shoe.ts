// LocalShoe: seeded, synchronous, offline (ADR 0004). The simulator uses the
// *Sync methods; Play uses it as the fallback when the API fails.
//
// Stacked mode (tests/scenarios): cards are dealt in exactly the given order.
// shuffle() restarts the same stacked order (so a test can "inject the stacked
// order for the new shoe", SC-19). Drawing past the end of the stack throws
// ShoeError('exhausted'), so over-consumption fails loudly. reshuffleExcept()
// leaves stacked mode and switches to a seeded full shoe minus the on-table cards.

import type { Card } from '../engine/types';
import { oneDeck } from './cards';
import { createRng, shuffleInPlace } from './rng';
import { ShoeError, type CreateLocalShoe, type SyncShoe } from './types';

export const createLocalShoe: CreateLocalShoe = (opts) => {
  const { decks, seed } = opts;
  if (!Number.isInteger(decks) || decks < 1) throw new Error(`LocalShoe: bad decks ${decks}`);
  const totalCards = decks * 52;
  const rng = createRng(seed);

  const fullShoe = (): Card[] => {
    const deck = oneDeck();
    const out: Card[] = [];
    for (let i = 0; i < decks; i++) for (const c of deck) out.push(c);
    return out;
  };

  let stacked: readonly Card[] | null = opts.stacked ? opts.stacked.slice() : null;
  let cards: Card[] = stacked ? stacked.slice() : fullShoe();
  let pos = 0;
  if (!stacked) shuffleInPlace(cards, rng);

  const drawSync = (n = 1): Card[] => {
    if (!Number.isInteger(n) || n < 1) throw new Error(`LocalShoe: bad draw count ${n}`);
    if (pos + n > cards.length) {
      throw new ShoeError('exhausted', `LocalShoe: ${cards.length - pos} card(s) left, need ${n}`);
    }
    const out = cards.slice(pos, pos + n);
    pos += n;
    return out;
  };

  const shuffleSync = (): void => {
    if (stacked) {
      cards = stacked.slice();
    } else {
      shuffleInPlace(cards, rng);
    }
    pos = 0;
  };

  const reshuffleExceptSync = (onTable: readonly Card[]): void => {
    // Rebuild the full shoe, move one copy of each on-table card to the front
    // (they count as dealt), shuffle the rest behind them.
    const all = fullShoe();
    const front: Card[] = [];
    const rest: Card[] = [];
    const need = new Map<string, number>();
    for (const c of onTable) need.set(c.code, (need.get(c.code) ?? 0) + 1);
    for (const c of all) {
      const k = need.get(c.code) ?? 0;
      if (k > 0) { need.set(c.code, k - 1); front.push(c); } else rest.push(c);
    }
    shuffleInPlace(rest, rng);
    stacked = null;
    cards = front.concat(rest);
    pos = front.length;
  };

  const shoe: SyncShoe = {
    kind: 'local',
    totalCards,
    remaining: () => cards.length - pos,
    dealtSinceShuffle: () => pos,
    needsShuffle: (penetration: number) => pos >= Math.floor(penetration * totalCards),
    drawSync,
    shuffleSync,
    reshuffleExceptSync,
    draw: (n?: number) => {
      try { return Promise.resolve(drawSync(n)); } catch (e) { return Promise.reject(e); }
    },
    shuffle: () => { shuffleSync(); return Promise.resolve(); },
    reshuffleExcept: (onTable) => { reshuffleExceptSync(onTable); return Promise.resolve(); },
  };
  return shoe;
};
