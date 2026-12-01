import { describe, expect, it } from 'vitest';
import { createRng, shuffleInPlace } from './rng';

describe('createRng (mulberry32)', () => {
  it('is deterministic per seed and differs across seeds', () => {
    const a = createRng(42), b = createRng(42), c = createRng(43);
    const sa = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(sa);
    expect(Array.from({ length: 5 }, c)).not.toEqual(sa);
  });

  it('returns floats in [0, 1) with a sane mean', () => {
    const r = createRng(7);
    let sum = 0;
    for (let i = 0; i < 100_000; i++) {
      const x = r();
      expect(x >= 0 && x < 1).toBe(true);
      sum += x;
    }
    expect(Math.abs(sum / 100_000 - 0.5)).toBeLessThan(0.01);
  });

  it('Fisher-Yates keeps the multiset and is seed-deterministic', () => {
    const base = Array.from({ length: 52 }, (_, i) => i);
    const x = base.slice(), y = base.slice();
    shuffleInPlace(x, createRng(1));
    shuffleInPlace(y, createRng(1));
    expect(x).toEqual(y);
    expect(x).not.toEqual(base);
    expect(x.slice().sort((p, q) => p - q)).toEqual(base);
  });
});
