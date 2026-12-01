// Dot's rule scenarios SC-01..SC-20 (docs/specs/rules/scenarios.md).
// Each runs on a stacked LocalShoe holding exactly the listed cards, so
// drawing one card too many throws and the test fails.
import { describe, expect, it } from 'vitest';
import { rawDefaultHouseRules } from '../specs';
import { cards } from '../shoe/cards';
import { createLocalShoe } from '../shoe/local-shoe';
import type { SyncShoe } from '../shoe/types';
import { applyAction, applyCards, applyInsurance, parseHouseRules, startRound } from './index';
import type { Action, HouseRules, RoundState } from './types';

const DEFAULT = parseHouseRules(rawDefaultHouseRules);
const rulesWith = (o: Partial<HouseRules> = {}): HouseRules => parseHouseRules({ ...DEFAULT, ...o });

interface Script {
  rules?: Partial<HouseRules>;
  /** Every card in consumption order (deal + draws). */
  shoe: string;
  insurance?: boolean;
  actions?: Action[];
}

interface Run {
  final: RoundState;
  /** State at each player decision, before the scripted action is applied. */
  decisions: RoundState[];
  shoe: SyncShoe;
  insuranceOffered: boolean;
}

function play(s: Script, existingShoe?: SyncShoe): Run {
  const rules = rulesWith(s.rules);
  const shoe = existingShoe ?? createLocalShoe({ decks: rules.decks, seed: 1, stacked: cards(s.shoe) });
  const actions = [...(s.actions ?? [])];
  const decisions: RoundState[] = [];
  let insuranceOffered = false;
  let st = startRound(rules, 1);
  while (st.phase !== 'settled') {
    if (st.needCards > 0) st = applyCards(st, shoe.drawSync(st.needCards));
    else if (st.phase === 'insurance') {
      insuranceOffered = true;
      if (s.insurance === undefined) throw new Error('insurance offered but not scripted');
      st = applyInsurance(st, s.insurance);
    } else if (st.phase === 'player') {
      const a = actions.shift();
      if (!a) throw new Error(`no scripted action left (hand ${st.activeHand})`);
      decisions.push(st);
      st = applyAction(st, a);
    }
  }
  expect(actions).toEqual([]); // every scripted action was used
  return { final: st, decisions, shoe, insuranceOffered };
}

const nets = (r: Run) => r.final.result!.hands.map((h) => h.net);
const net = (r: Run) => r.final.result!.roundNet;
const noIllegal = (r: Run) =>
  expect(r.final.events.filter((e) => e.type === 'illegalAction')).toEqual([]);
/** Exactly the listed cards were consumed. */
const consumedAll = (r: Run, n: number) => {
  expect(r.final.cardsConsumed).toHaveLength(n);
  expect(r.shoe.remaining()).toBe(0);
};

describe('Dot scenarios (scenarios.md)', () => {
  it('SC-01 player natural vs dealer 9: +1.5, dealer does not draw', () => {
    const r = play({ shoe: 'AS 9H KD 7C' });
    expect(r.decisions).toHaveLength(0);
    expect(r.final.result!.hands[0]!.outcome).toBe('blackjack');
    expect(net(r)).toBe(1.5);
    expect(r.final.dealer.holeRevealed).toBe(true);
    consumedAll(r, 4);
  });

  it('SC-02 natural vs 10-up, peek no natural, 6:5 pays +1.2', () => {
    const r = play({ rules: { blackjackPayout: 1.2 }, shoe: 'AD 0S QH 8C' });
    expect(r.insuranceOffered).toBe(false);
    expect(r.final.events).toContainEqual({ type: 'peek', dealerNatural: false });
    expect(net(r)).toBe(1.2);
    consumedAll(r, 4);
  });

  it('SC-03 both naturals, even money declined: push 0', () => {
    const r = play({ shoe: 'AH AS 0D KC', insurance: false });
    expect(r.insuranceOffered).toBe(true);
    expect(r.final.insurance).toBe('declined');
    expect(r.final.result!.hands[0]!.outcome).toBe('push');
    expect(net(r)).toBe(0);
    expect(r.final.result!.insuranceBet).toBe(0);
    consumedAll(r, 4);
  });

  it('SC-04 dealer natural on 10-up beats 20: -1, no actions offered', () => {
    const r = play({ shoe: 'KS QD 0C AH' });
    expect(r.insuranceOffered).toBe(false);
    expect(r.decisions).toHaveLength(0);
    expect(r.final.legalActions).toEqual([]);
    expect(nets(r)).toEqual([-1]);
    expect(net(r)).toBe(-1);
    consumedAll(r, 4);
  });

  it('SC-05 insurance taken, dealer natural: hand -1, insurance +1, net 0', () => {
    const r = play({ shoe: '0H AC 9S KD', insurance: true });
    expect(nets(r)).toEqual([-1]);
    expect(r.final.result!.insuranceNet).toBe(1);
    expect(net(r)).toBe(0);
    consumedAll(r, 4);
  });

  it('SC-06 insurance taken, no dealer natural, player wins: +0.5', () => {
    const r = play({ shoe: '0H AC 9S 7D', insurance: true, actions: ['stand'] });
    expect(nets(r)).toEqual([1]);
    expect(r.final.result!.insuranceNet).toBe(-0.5);
    expect(net(r)).toBe(0.5);
    expect(r.final.result!.totalWagered).toBe(1.5);
    consumedAll(r, 4);
  });

  it('SC-07 even money taken, no dealer natural: +1.0, dealer soft 17 does not draw', () => {
    const r = play({ shoe: 'AS AD KH 6C', insurance: true });
    expect(nets(r)).toEqual([1.5]);
    expect(r.final.result!.insuranceNet).toBe(-0.5);
    expect(net(r)).toBe(1);
    consumedAll(r, 4);
  });

  it('SC-08 player soft 17 turns hard then improves: +1', () => {
    const r = play({ shoe: 'AH 7S 6D 0C 9C 4D', actions: ['hit', 'hit', 'stand'] });
    const [d0, d1, d2] = r.decisions as [RoundState, RoundState, RoundState];
    expect(d0.hands[0]!.value).toMatchObject({ total: 17, soft: true });
    expect(d1.hands[0]!.value).toMatchObject({ total: 16, soft: false });
    expect(d2.hands[0]!.value).toMatchObject({ total: 20, soft: false });
    expect(net(r)).toBe(1);
    noIllegal(r);
    consumedAll(r, 6);
  });

  it('SC-09 multiple aces stay soft, auto-stand on soft 21: +1', () => {
    const r = play({ shoe: 'AS 0D 2H 8C AD 7H', actions: ['hit', 'hit'] });
    expect(r.decisions[1]!.hands[0]!.value).toMatchObject({ total: 14, soft: true });
    const h = r.final.hands[0]!;
    expect(h.value).toMatchObject({ total: 21, soft: true });
    expect(h.status).toBe('done');
    expect(net(r)).toBe(1);
    consumedAll(r, 6);
  });

  it('SC-10 player busts, dealer does not draw: -1, exactly 5 cards', () => {
    const rules = rulesWith();
    const shoe = createLocalShoe({ decks: 6, seed: 1, stacked: cards('0S 6H 5D 0C 0H 2C') });
    const r = play({ shoe: '', actions: ['hit'] }, shoe);
    expect(rules.decks).toBe(6);
    expect(nets(r)).toEqual([-1]);
    expect(r.final.result!.hands[0]!.outcome).toBe('bust');
    expect(r.final.dealer.cards).toHaveLength(2);
    expect(r.final.dealer.holeRevealed).toBe(true);
    expect(r.final.cardsConsumed).toHaveLength(5);
    expect(shoe.remaining()).toBe(1); // the next card stays undrawn
  });

  it('SC-11 split, one hand busts, dealer busts: the bust still loses, net 0', () => {
    const r = play({ shoe: '8S 6H 8D 0C 5H 0D 0S 0H', actions: ['split', 'hit', 'stand'] });
    expect(nets(r)).toEqual([-1, 1]);
    expect(r.final.result!.dealer.value.bust).toBe(true);
    expect(net(r)).toBe(0);
    consumedAll(r, 8);
  });

  describe('SC-12 double after split', () => {
    const shoe = '8H 5C 8C 0S 3D 0H 2S 7D 2D';
    it('SC-12a DAS on: +2 / 0, net +2', () => {
      const r = play({ shoe, actions: ['split', 'double', 'double'] });
      expect(r.decisions[1]!.legalActions).toContain('double');
      expect(nets(r)).toEqual([2, 0]);
      expect(net(r)).toBe(2);
      noIllegal(r);
      consumedAll(r, 9);
    });
    it('SC-12b DAS off: double not offered, net +1', () => {
      const r = play({ rules: { doubleAfterSplit: false }, shoe, actions: ['split', 'hit', 'hit', 'stand'] });
      expect(r.decisions[1]!.legalActions).not.toContain('double'); // H1 at 11
      expect(r.decisions[2]!.legalActions).not.toContain('double'); // H2 at 10
      expect(nets(r)).toEqual([1, 0]);
      expect(net(r)).toBe(1);
      noIllegal(r);
      consumedAll(r, 9);
    });
  });

  it('SC-13 split aces get one card; A+K is 21 not blackjack: net -1', () => {
    const r = play({ shoe: 'AH 6S AD 0C KH 5C 5D', actions: ['split'] });
    const res = r.final.result!;
    expect(res.hands[0]!.outcome).toBe('push');
    expect(res.hands[0]!.value.total).toBe(21);
    expect(res.hands[1]!.value).toMatchObject({ total: 16, soft: true });
    expect(nets(r)).toEqual([0, -1]);
    expect(net(r)).toBe(-1);
    consumedAll(r, 7);
  });

  describe('SC-14 split aces draw an ace', () => {
    it('SC-14a no resplit: split not offered, hand complete; net 0', () => {
      const r = play({ shoe: 'AS 7H AC 0D AH 9S', actions: ['split'] });
      expect(r.decisions).toHaveLength(1); // no decision on the A-A split hand
      expect(r.final.hands[0]!.status).toBe('done');
      expect(nets(r)).toEqual([-1, 1]);
      expect(net(r)).toBe(0);
      consumedAll(r, 6);
    });
    it('SC-14b resplit allowed: three hands, net +3', () => {
      const r = play({ rules: { resplitAces: true }, shoe: 'AS 7H AC 0D AH 0S 8D 9S', actions: ['split', 'split'] });
      expect(r.decisions[1]!.legalActions).toContain('split');
      expect(r.decisions[1]!.legalActions).not.toContain('hit');
      const hs = r.final.hands.map((h) => h.cards.map((c) => c.code).join(','));
      expect(hs).toEqual(['AS,0S', 'AH,8D', 'AC,9S']);
      expect(nets(r)).toEqual([1, 1, 1]);
      expect(r.final.result!.hands[0]!.outcome).toBe('win'); // 21, not blackjack
      expect(net(r)).toBe(3);
      consumedAll(r, 8);
    });
  });

  it('SC-15 resplit to the 4-hand cap, double on a resplit hand: net -1', () => {
    const r = play({
      shoe: '8S 0H 8D 9C 8C 8H 8S 0S 3H 0D 0C',
      actions: ['split', 'split', 'split', 'stand', 'stand', 'double', 'stand'],
    });
    const capped = r.decisions[3]!;
    expect(capped.hands).toHaveLength(4);
    expect(capped.hands[0]!.value.isPair).toBe(true);
    expect(capped.legalActions).not.toContain('split');
    expect(r.final.hands.map((h) => h.cards.map((c) => c.code).join(','))).toEqual([
      '8S,8S', '8H,0S', '8C,3H,0D', '8D,0C',
    ]);
    expect(nets(r)).toEqual([-1, -1, 2, -1]);
    expect(net(r)).toBe(-1);
    noIllegal(r);
    consumedAll(r, 11);
  });

  describe('SC-16 dealer A-6', () => {
    it('SC-16a S17 stands on soft 17: +1', () => {
      const r = play({ shoe: '0S 6H 9D AC', actions: ['stand'] });
      expect(r.final.result!.dealer.value).toMatchObject({ total: 17, soft: true });
      expect(net(r)).toBe(1);
      consumedAll(r, 4);
    });
    it('SC-16b H17 hits soft 17, turns hard, makes 19: push 0', () => {
      const r = play({ rules: { dealerHitsSoft17: true }, shoe: '0S 6H 9D AC 5C 7D', actions: ['stand'] });
      expect(r.final.result!.dealer.value).toMatchObject({ total: 19, soft: false });
      expect(net(r)).toBe(0);
      consumedAll(r, 6);
    });
  });

  describe('SC-17 late surrender', () => {
    it('SC-17a surrender late: -0.5, dealer does not draw', () => {
      const r = play({ rules: { surrender: 'late' }, shoe: '0H 0S 6D 9C', actions: ['surrender'] });
      expect(r.decisions[0]!.legalActions).toContain('surrender');
      expect(r.final.result!.hands[0]!.outcome).toBe('surrender');
      expect(net(r)).toBe(-0.5);
      consumedAll(r, 4);
    });
    it('SC-17a extra: after a hit, surrender is no longer offered', () => {
      const r = play({ rules: { surrender: 'late' }, shoe: '0H 0S 6D 9C 2C', actions: ['hit', 'stand'] });
      expect(r.decisions[1]!.legalActions).not.toContain('surrender');
    });
    it('SC-17b surrender none: not offered, stand 16 loses -1', () => {
      const r = play({ shoe: '0H 0S 6D 9C', actions: ['stand'] });
      expect(r.decisions[0]!.legalActions).not.toContain('surrender');
      expect(net(r)).toBe(-1);
      consumedAll(r, 4);
    });
  });

  describe('SC-18 doubleOn restrictions on hard 9', () => {
    const shoe = '5H 3S 4D 0C 0S 0H';
    it('SC-18a any2: double, +2', () => {
      const r = play({ shoe, actions: ['double'] });
      expect(net(r)).toBe(2);
      consumedAll(r, 6);
    });
    it('SC-18b 9-11: double, +2', () => {
      const r = play({ rules: { doubleOn: '9-11' }, shoe, actions: ['double'] });
      expect(net(r)).toBe(2);
      noIllegal(r);
      consumedAll(r, 6);
    });
    it('SC-18c 10-11: double not offered, hit then stand, +1', () => {
      const r = play({ rules: { doubleOn: '10-11' }, shoe, actions: ['hit', 'stand'] });
      expect(r.decisions[0]!.legalActions).not.toContain('double');
      expect(net(r)).toBe(1);
      consumedAll(r, 6);
    });
  });

  describe('SC-19 reshuffle at penetration (cut-card boundary)', () => {
    const roundCards = cards('0S 7H 9D 0C');
    const filler = cards('2S 3S 4S 5S 6S 8S 2D 3D 4D 5D 6D 8D 2C 3C 4C 5C 6C 8C 2H 3H 4H 5H 6H 8H AS AD AC AH KS KD KC KH QS QD QC QH JS JD');
    /** 52-card stack: positions 0-3 and 38-41 hold the scenario's round. */
    const stack = [...roundCards, ...filler.slice(0, 34), ...roundCards, ...filler.slice(34), ...filler.slice(0, 6)];

    it('cutIndex is 39 for 1 deck at 0.75 and 234 for 6 decks', () => {
      const one = createLocalShoe({ decks: 1, seed: 1 });
      one.drawSync(38);
      expect(one.needsShuffle(0.75)).toBe(false);
      one.drawSync(1);
      expect(one.needsShuffle(0.75)).toBe(true);
      const six = createLocalShoe({ decks: 6, seed: 1 });
      six.drawSync(233);
      expect(six.needsShuffle(0.75)).toBe(false);
      six.drawSync(1);
      expect(six.needsShuffle(0.75)).toBe(true);
    });

    it('SC-19a/b passes the cut mid-round without a shuffle, then reshuffles before the next round', () => {
      expect(stack).toHaveLength(52);
      const rules = rulesWith({ decks: 1 });
      const shoe = createLocalShoe({ decks: 1, seed: 1, stacked: stack });
      shoe.drawSync(4);
      shoe.drawSync(34); // counter at 38
      // (a) round start at 38 < 39: no reshuffle.
      expect(shoe.needsShuffle(rules.penetration)).toBe(false);
      const a = play({ rules: { decks: 1 }, shoe: '', actions: ['stand'] }, shoe);
      expect(net(a)).toBe(1);
      expect(shoe.dealtSinceShuffle()).toBe(42);
      // (b) next round start at 42 >= 39: reshuffle first (stacked shoe restarts its order).
      expect(shoe.needsShuffle(rules.penetration)).toBe(true);
      shoe.shuffleSync();
      expect(shoe.dealtSinceShuffle()).toBe(0);
      const b = play({ rules: { decks: 1 }, shoe: '', actions: ['stand'] }, shoe);
      expect(net(b)).toBe(1);
      expect(shoe.dealtSinceShuffle()).toBe(4);
    });
  });

  it('SC-20 no peek, dealer natural: OBO, H1 -1 (double refunded), H2 0, net -1', () => {
    const r = play({
      rules: { dealerPeeks: false },
      shoe: '8S 0H 8D AC 3H 9C 0S',
      actions: ['split', 'double', 'stand'],
    });
    expect(r.insuranceOffered).toBe(false);
    expect(r.final.events.some((e) => e.type === 'peek')).toBe(false);
    expect(r.final.result!.dealer.natural).toBe(true);
    expect(nets(r)).toEqual([-1, 0]);
    expect(net(r)).toBe(-1);
    expect(r.final.result!.totalWagered).toBe(3);
    consumedAll(r, 7);
  });

  it('SC-20 contrast: with peek the round ends after the deal at -1', () => {
    const r = play({ shoe: '8S 0H 8D AC' });
    expect(r.decisions).toHaveLength(0);
    expect(net(r)).toBe(-1);
  });
});
