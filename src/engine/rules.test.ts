import { describe, expect, it } from 'vitest';
import { rawDefaultHouseRules } from '../specs';
import { parseHouseRules } from './rules';

const base = rawDefaultHouseRules as Record<string, unknown>;

describe('parseHouseRules', () => {
  it('accepts the default JSON (6D S17 3:2 peek any2 DAS split-to-4 no surrender, 0.75)', () => {
    const r = parseHouseRules(base);
    expect(r).toMatchObject({ decks: 6, dealerHitsSoft17: false, blackjackPayout: 1.5, penetration: 0.75, maxSplitHands: 4 });
  });

  it('rejects unknown keys', () => {
    expect(() => parseHouseRules({ ...base, burnCard: true })).toThrow(/Unknown/);
  });

  it('rejects missing keys', () => {
    const { decks: _d, ...rest } = base;
    expect(() => parseHouseRules(rest)).toThrow(/Missing/);
  });

  it.each([
    ['decks', 0], ['decks', 9], ['decks', 2.5], ['blackjackPayout', 2], ['doubleOn', '9-10'],
    ['maxSplitHands', 5], ['surrender', 'early'], ['penetration', 0.95], ['penetration', 0.4],
    ['insurance', 'yes'],
  ])('rejects %s = %j without clamping', (k, v) => {
    expect(() => parseHouseRules({ ...base, [k]: v })).toThrow(/Bad value/);
  });

  it('rejects non-objects', () => {
    expect(() => parseHouseRules(null)).toThrow();
    expect(() => parseHouseRules([])).toThrow();
  });
});
