import { describe, expect, it } from 'vitest';
import { cards } from './cards';
import { createLocalShoe } from './local-shoe';
import { ShoeError } from './types';

describe('LocalShoe', () => {
  it('holds decks x 52 cards: one copy of each card per deck', () => {
    const shoe = createLocalShoe({ decks: 6, seed: 9 });
    expect(shoe.totalCards).toBe(312);
    const all = shoe.drawSync(312);
    const counts = new Map<string, number>();
    for (const c of all) counts.set(c.code, (counts.get(c.code) ?? 0) + 1);
    expect(counts.size).toBe(52);
    expect([...counts.values()].every((n) => n === 6)).toBe(true);
    expect(all.filter((c) => c.value === '10')[0]!.code[0]).toBe('0');
    expect(all[0]!.image).toMatch(/^https:\/\/deckofcardsapi\.com\/static\/img\/..\.png$/);
  });

  it('same seed -> same order; different seed -> different order', () => {
    const a = createLocalShoe({ decks: 6, seed: 5 }).drawSync(20).map((c) => c.code);
    const b = createLocalShoe({ decks: 6, seed: 5 }).drawSync(20).map((c) => c.code);
    const c = createLocalShoe({ decks: 6, seed: 6 }).drawSync(20).map((c) => c.code);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('tracks remaining / dealtSinceShuffle and the penetration cut', () => {
    const shoe = createLocalShoe({ decks: 6, seed: 1 });
    shoe.drawSync(4);
    expect(shoe.remaining()).toBe(308);
    expect(shoe.dealtSinceShuffle()).toBe(4);
    shoe.drawSync(229);
    expect(shoe.needsShuffle(0.75)).toBe(false); // 233
    shoe.drawSync();
    expect(shoe.needsShuffle(0.75)).toBe(true); // 234 = floor(0.75 * 312)
    shoe.shuffleSync();
    expect(shoe.remaining()).toBe(312);
    expect(shoe.dealtSinceShuffle()).toBe(0);
  });

  it('stacked mode deals in order and throws exhausted past the end', () => {
    const shoe = createLocalShoe({ decks: 1, seed: 1, stacked: cards('AS 0H 5D') });
    expect(shoe.drawSync(2).map((c) => c.code)).toEqual(['AS', '0H']);
    expect(() => shoe.drawSync(2)).toThrow(ShoeError);
    expect(shoe.drawSync().map((c) => c.code)).toEqual(['5D']); // failed draw consumed nothing
  });

  it('reshuffleExcept keeps on-table cards out of the stack', () => {
    const shoe = createLocalShoe({ decks: 1, seed: 3 });
    const onTable = shoe.drawSync(50);
    shoe.reshuffleExceptSync(onTable.slice(0, 5));
    expect(shoe.remaining()).toBe(47);
    expect(shoe.dealtSinceShuffle()).toBe(5);
    const rest = shoe.drawSync(47).map((c) => c.code);
    for (const c of onTable.slice(0, 5)) expect(rest).not.toContain(c.code);
  });

  it('async draw rejects with exhausted', async () => {
    const shoe = createLocalShoe({ decks: 1, seed: 1, stacked: cards('AS') });
    await expect(shoe.draw(2)).rejects.toMatchObject({ code: 'exhausted' });
  });
});
