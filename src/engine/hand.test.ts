import { describe, expect, it } from 'vitest';
import { cards } from '../shoe/cards';
import { evaluateHand, rankKey } from './hand';

const ev = (s: string) => evaluateHand(cards(s));

describe('evaluateHand (rules spec 4.2/4.3)', () => {
  it.each([
    ['AS 6H', 17, true],
    ['AS 6H 0D', 17, false],
    ['AS AD', 12, true],
    ['AS AD 9C', 21, true],
    ['AS 6H 9C', 16, false],
    ['AS 5H 5C', 21, true],
    ['0S 6H', 16, false],
    ['AS KD', 21, true],
  ])('%s = %i (soft %s)', (hand, total, soft) => {
    expect(ev(hand)).toMatchObject({ total, soft, bust: false });
  });

  it('reads a ten from value "10" (code 0)', () => {
    expect(ev('0H 5C').total).toBe(15);
  });

  it('busts on hard > 21 and keeps the hard total', () => {
    expect(ev('0S 5D 0H')).toMatchObject({ hard: 25, total: 25, bust: true, soft: false });
  });

  it('pairs: same point value, any two 10-values', () => {
    expect(ev('KS QD')).toMatchObject({ isPair: true, pairRank: '10' });
    expect(ev('0S JD')).toMatchObject({ isPair: true, pairRank: '10' });
    expect(ev('AS AH')).toMatchObject({ isPair: true, pairRank: 'A' });
    expect(ev('8S 8D')).toMatchObject({ isPair: true, pairRank: '8' });
    expect(ev('8S 9D').isPair).toBe(false);
    expect(ev('8S 8D 2C').isPair).toBe(false);
  });

  it('rankKey maps J/Q/K to 10 and ACE to A', () => {
    expect(cards('JS QS KS 0S AS 7S').map(rankKey)).toEqual(['10', '10', '10', '10', 'A', '7']);
  });
});
