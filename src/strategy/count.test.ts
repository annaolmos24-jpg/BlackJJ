import { describe, expect, it } from 'vitest';
import { cards, oneDeck } from '../shoe/cards';
import { hiLo } from '../specs';
import { createHiLoCounter, trueCount } from './count';

interface Vector { runningCount: number; remainingCards: number; trueCount: number }
const vectors = (hiLo as unknown as { testVectors: Vector[] }).testVectors;

describe('Hi-Lo counter', () => {
  it.each(vectors)('RC $runningCount, $remainingCards left -> TC $trueCount', (v) => {
    expect(trueCount(v.runningCount, v.remainingCards)).toBe(v.trueCount);
  });

  it('truncates toward zero and never returns -0; 0 when no cards remain', () => {
    expect(Object.is(trueCount(-2, 260), 0)).toBe(true);
    expect(trueCount(5, 0)).toBe(0);
  });

  it('tags 2-6 +1, 7-9 0, tens and aces -1; a full deck sums to 0', () => {
    const c = createHiLoCounter();
    for (const card of cards('2S 6H 7D 9C 0S KH AS')) c.observe(card);
    expect(c.running).toBe(-1);
    c.reset();
    for (const card of oneDeck()) c.observe(card);
    expect(c.snapshot(260)).toEqual({ running: 0, true: 0, decksRemaining: 5 });
  });
});
