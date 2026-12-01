// Sample of chart cells and the I18 overlay (strategies.md lookup order).
import { describe, expect, it } from 'vitest';
import { parseHouseRules } from '../engine/rules';
import type { HouseRules } from '../engine/types';
import { cards } from '../shoe/cards';
import { basicStrategy, betSpreads, deviations, rawDefaultHouseRules } from '../specs';
import { betForTrueCount } from './chart';
import { getStrategy, STRATEGIES } from './index';
import { evaluateHand, rankKey } from '../engine/hand';
import type { Observation } from './types';

const RULES = parseHouseRules(rawDefaultHouseRules);

interface ObsOpts {
  canDouble?: boolean; canSplit?: boolean; canSurrender?: boolean; fromSplit?: boolean;
  tc?: number; rules?: HouseRules;
}
function obs(hand: string, up: string, o: ObsOpts = {}): Observation {
  const hc = cards(hand);
  const v = evaluateHand(hc);
  const two = hc.length === 2;
  const upCard = cards(up)[0]!;
  return {
    hand: {
      cards: hc, total: v.total, soft: v.soft, isPair: v.isPair, pairRank: v.pairRank,
      fromSplit: o.fromSplit ?? false,
      canDouble: o.canDouble ?? two,
      canSplit: o.canSplit ?? (two && v.isPair),
      canSurrender: o.canSurrender ?? false,
    },
    dealerUp: upCard,
    dealerUpKey: rankKey(upCard),
    rules: o.rules ?? RULES,
    count: { running: 0, true: o.tc ?? 0, decksRemaining: 6 },
  };
}

const basic = getStrategy('basic');
const i18 = getStrategy('hilo-i18');
const mimic = getStrategy('mimic-dealer');

describe('spec JSON validation (ADR 0008)', () => {
  const CODES = new Set(['H', 'S', 'D', 'Ds', 'P', 'Rh']);
  const UPS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
  it('every basic-strategy cell is a known code, every row covers all upcards', () => {
    for (const table of [basicStrategy.hard, basicStrategy.soft, basicStrategy.pair, basicStrategy.surrender]) {
      for (const row of Object.values(table)) {
        expect(Object.keys(row).sort()).toEqual([...UPS].sort());
        for (const code of Object.values(row)) expect(CODES.has(code)).toBe(true);
      }
    }
    expect(Object.keys(basicStrategy.hard)).toHaveLength(17);
    expect(Object.keys(basicStrategy.soft)).toHaveLength(9);
    expect(Object.keys(basicStrategy.pair)).toHaveLength(10);
  });
  it('deviations reference known codes', () => {
    for (const d of deviations.deviations) {
      expect(['gte', 'lte']).toContain(d.direction);
      expect(UPS).toContain(d.upcard);
    }
    expect(deviations.deviations).toHaveLength(18);
  });
});

describe('basic strategy lookups (sample cells)', () => {
  it.each([
    ['0S 6H', '0D', 'hit'],        // hard 16 v 10
    ['0S 6H', '6D', 'stand'],      // hard 16 v 6
    ['0S 2H', '3D', 'hit'],        // hard 12 v 3
    ['0S 2H', '4D', 'stand'],      // hard 12 v 4
    ['6S 5H', '0D', 'double'],     // 11 v 10
    ['6S 5H', 'AD', 'hit'],        // 11 v A (S17 6D chart)
    ['5S 4H', '2D', 'hit'],        // 9 v 2
    ['5S 4H', '3D', 'double'],     // 9 v 3
    ['AS 7H', '2D', 'stand'],      // soft 18 v 2
    ['AS 7H', '6D', 'double'],     // soft 18 v 6 (Ds)
    ['AS 7H', '9D', 'hit'],        // soft 18 v 9
    ['AS 2H', '5D', 'double'],     // soft 13 v 5
    ['8S 8H', '0D', 'split'],
    ['AS AH', 'AD', 'split'],
    ['9S 9H', '7D', 'stand'],      // pair 9 v 7: S
    ['9S 9H', '8D', 'split'],
    ['5S 5H', '9D', 'double'],     // 5,5 plays as hard 10
    ['KS QH', '6D', 'stand'],      // never split tens in basic
    ['4S 4H', '5D', 'split'],
    ['4S 4H', '4D', 'hit'],
    ['2S 3H', '6D', 'hit'],        // hard 5
  ])('%s v %s -> %s', (hand, up, want) => {
    expect(basic.decide(obs(hand, up))).toBe(want);
  });

  it('D without double allowed hits; Ds without double stands', () => {
    expect(basic.decide(obs('6S 3H 2C', '6D'))).toBe('hit');           // 3-card 11
    expect(basic.decide(obs('AS 4H 3C', '6D'))).toBe('stand');         // 3-card soft 18 v 6
    expect(basic.decide(obs('6S 5H', '6D', { canDouble: false }))).toBe('hit');
  });

  it('non-splittable pairs fall through to totals; A,A that cannot split hits', () => {
    expect(basic.decide(obs('8S 8H', '0D', { canSplit: false }))).toBe('hit');
    expect(basic.decide(obs('AS AH', '6D', { canSplit: false }))).toBe('hit');
    expect(basic.decide(obs('2S 2H', '6D', { canSplit: false }))).toBe('hit');
  });

  it('surrender table used only when surrender is allowed', () => {
    expect(basic.decide(obs('0S 6H', '0D', { canSurrender: true }))).toBe('surrender');
    expect(basic.decide(obs('0S 5H', '0D', { canSurrender: true }))).toBe('surrender');
    expect(basic.decide(obs('0S 5H', 'AD', { canSurrender: true }))).toBe('hit');
    expect(basic.decide(obs('8S 8H', '0D', { canSurrender: true }))).toBe('split');
  });
});

describe('Illustrious 18 overlay', () => {
  it('16 v 10: stand at TC >= 0, hit below', () => {
    expect(i18.decide(obs('0S 6H', '0D', { tc: 0 }))).toBe('stand');
    expect(i18.decide(obs('0S 6H', '0D', { tc: -1 }))).toBe('hit');
    expect(i18.decide(obs('0S 4H 2C', 'KD', { tc: 1 }))).toBe('stand'); // 3-card 16
  });
  it('negative-index stands use `otherwise` (hit) below the index', () => {
    expect(i18.decide(obs('0S 2H', '4D', { tc: 0 }))).toBe('stand');
    expect(i18.decide(obs('0S 2H', '4D', { tc: -1 }))).toBe('hit');
    expect(i18.decide(obs('0S 3H', '2D', { tc: -2 }))).toBe('hit');
    expect(basic.decide(obs('0S 3H', '2D', { tc: -2 }))).toBe('stand');
  });
  it('tens split v 5 at TC >= 5 / v 6 at TC >= 4, only on an unsplit pair', () => {
    expect(i18.decide(obs('KS QH', '5D', { tc: 5 }))).toBe('split');
    expect(i18.decide(obs('KS QH', '5D', { tc: 4 }))).toBe('stand');
    expect(i18.decide(obs('KS QH', '6D', { tc: 4 }))).toBe('split');
    expect(i18.decide(obs('KS QH', '6D', { tc: 4, fromSplit: true }))).toBe('stand');
  });
  it('10 v 10 doubles at TC >= 4 including 5,5; 11 v A doubles at TC >= 1', () => {
    expect(i18.decide(obs('5S 5H', '0D', { tc: 4 }))).toBe('double');
    expect(i18.decide(obs('5S 5H', '0D', { tc: 3 }))).toBe('hit');
    expect(i18.decide(obs('6S 5H', 'AD', { tc: 1 }))).toBe('double');
    expect(i18.decide(obs('6S 5H', 'AD', { tc: 0 }))).toBe('hit');
    expect(i18.decide(obs('6S 3H 2C', 'AD', { tc: 3 }))).toBe('hit'); // D on 3 cards hits
  });
  it('insurance at TC >= 3 only for hilo-i18', () => {
    expect(i18.wantsInsurance!(obs('0S 9H', 'AD', { tc: 3 }))).toBe(true);
    expect(i18.wantsInsurance!(obs('0S 9H', 'AD', { tc: 2 }))).toBe(false);
    expect(basic.wantsInsurance!(obs('0S 9H', 'AD', { tc: 9 }))).toBe(false);
  });
  it('soft hands never match hard deviations', () => {
    expect(i18.decide(obs('AS 5H', '0D', { tc: 5 }))).toBe('hit'); // soft 16 v 10
  });
});

describe('mimic-dealer and registry', () => {
  it('hits below 17, stands on 17+ incl. soft 17; never doubles or splits', () => {
    expect(mimic.decide(obs('6S 5H', '6D'))).toBe('hit');
    expect(mimic.decide(obs('AS 6H', '6D'))).toBe('stand');
    expect(mimic.decide(obs('8S 8H', '6D'))).toBe('hit');
    expect(mimic.decide(obs('AS AH', '6D'))).toBe('hit');
  });
  it('registry lists the four ids and throws on unknown', () => {
    expect(STRATEGIES.map((s) => s.id)).toEqual(['basic', 'mimic-dealer', 'hilo-basic', 'hilo-i18']);
    expect(() => getStrategy('nope')).toThrow();
  });
  it('bet spreads match bet-spreads.json test vectors', () => {
    const tv = (betSpreads as unknown as { testVectors: { tc: number; flat: number; 'hilo-1-8': number }[] }).testVectors;
    for (const v of tv) {
      expect(betForTrueCount(betSpreads, 'flat', v.tc)).toBe(v.flat);
      expect(betForTrueCount(betSpreads, 'hilo-1-8', v.tc)).toBe(v['hilo-1-8']);
      expect(getStrategy('hilo-basic').bet!({ trueCount: v.tc, bankroll: 1000, unit: 1 })).toBe(v['hilo-1-8']);
    }
  });
});
