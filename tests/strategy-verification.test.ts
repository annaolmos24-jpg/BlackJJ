// Quinn: strategy verification. Every cell of Harper's basic-strategy.json is
// checked against getStrategy('basic').decide() using observations built by the
// real engine (startRound -> applyCards -> [applyInsurance] -> toObservation).
// Source of truth: docs/specs/strategy/basic-strategy.json (read from disk, not via src/specs.ts).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { applyAction, applyCards, applyInsurance, parseHouseRules, startRound } from '../src/engine/index';
import type { Action, Card, RankKey, RoundState } from '../src/engine/types';
import { cardFromCode } from '../src/shoe/cards';
import { rawDefaultHouseRules } from '../src/specs';
import { getStrategy, toObservation } from '../src/strategy/index';
import type { CountSnapshot } from '../src/strategy/types';

const chartPath = fileURLToPath(new URL('../docs/specs/strategy/basic-strategy.json', import.meta.url));
const chart = JSON.parse(readFileSync(chartPath, 'utf8')) as {
  hard: Record<string, Record<RankKey, string>>;
  soft: Record<string, Record<RankKey, string>>;
  pair: Record<string, Record<RankKey, string>>;
};

const rules = parseHouseRules(rawDefaultHouseRules);
const basic = getStrategy('basic');
const UPS: RankKey[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
const ZERO: CountSnapshot = { running: 0, true: 0, decksRemaining: 6 };

const code = (r: RankKey | number, suit = 'S'): Card => {
  const k = String(r);
  const ch = k === '10' ? '0' : k === '11' || k === 'A' ? 'A' : k;
  return cardFromCode(ch + suit);
};

/** Deal player [a,b] vs upcard; hole card 5 so the dealer never has a natural. */
function deal(a: Card, b: Card, up: RankKey): RoundState {
  let s = applyCards(startRound(rules, 1), [a, code(up, 'H'), b, code(5, 'C')]);
  if (s.phase === 'insurance') s = applyInsurance(s, false);
  expect(s.phase).toBe('player');
  return s;
}

/** Three-card hand: deal [a,b], hit, receive c. */
function deal3(a: Card, b: Card, c: Card, up: RankKey): RoundState {
  let s = deal(a, b, up);
  s = applyAction(s, 'hit');
  s = applyCards(s, [c]);
  expect(s.phase).toBe('player');
  return s;
}

function expected(cell: string, canDouble: boolean, canSplit: boolean): Action {
  switch (cell) {
    case 'H': return 'hit';
    case 'S': return 'stand';
    case 'D': return canDouble ? 'double' : 'hit';
    case 'Ds': return canDouble ? 'double' : 'stand';
    case 'P': if (!canSplit) throw new Error('P cell on unsplittable hand'); return 'split';
    default: throw new Error(`Unexpected chart code ${cell}`);
  }
}

type Mismatch = { cell: string; expected: Action; actual: Action };

function check(label: string, s: RoundState, cell: string, out: Mismatch[]): void {
  const obs = toObservation(s, ZERO);
  const exp = expected(cell, obs.hand.canDouble, obs.hand.canSplit);
  const act = basic.decide(obs);
  if (act !== exp) out.push({ cell: label, expected: exp, actual: act });
}

/** Two distinct-rank cards making hard total t (5..19). */
function hard2(t: number): [Card, Card] {
  const a = t >= 12 ? t - 10 : 2;
  return [code(a), code(t - a, 'D')];
}

/** Three cards (2..10, no ace) making hard total t, first two not a pair. */
function hard3(t: number): [Card, Card, Card] {
  for (let a = 2; a <= 10; a++)
    for (let b = a + 1; b <= 10; b++) {
      const c = t - a - b;
      if (c >= 2 && c <= 10 && a + b < 21) return [code(a), code(b, 'D'), code(c, 'C')];
    }
  throw new Error(`no 3-card hard ${t}`);
}

describe('basic strategy matches basic-strategy.json cell by cell', () => {
  it('hard totals, fresh 2-card hands (5..19 x 10 upcards)', () => {
    const bad: Mismatch[] = [];
    let n = 0;
    for (let t = 5; t <= 19; t++) {
      const [a, b] = hard2(t);
      for (const up of UPS) {
        const s = deal(a, b, up);
        const obs = toObservation(s, ZERO);
        expect(obs.hand.soft).toBe(false);
        expect(obs.hand.total).toBe(t);
        expect(obs.hand.canDouble).toBe(true);
        check(`hard ${t} v ${up}`, s, chart.hard[String(t)]![up], bad);
        n++;
      }
    }
    expect(n).toBe(150);
    expect(bad).toEqual([]);
  });

  it('hard totals, 3-card hands (no double: D->hit, Ds->stand), 8..20', () => {
    const bad: Mismatch[] = [];
    for (let t = 8; t <= 20; t++) {
      const [a, b, c] = hard3(t);
      for (const up of UPS) {
        const s = deal3(a, b, c, up);
        const obs = toObservation(s, ZERO);
        expect(obs.hand.total).toBe(t);
        expect(obs.hand.soft).toBe(false);
        expect(obs.hand.canDouble).toBe(false);
        check(`hard ${t} (3 cards) v ${up}`, s, chart.hard[String(t)]![up], bad);
      }
    }
    expect(bad).toEqual([]);
  });

  it('soft totals, fresh 2-card hands (A,2..A,9 = soft 13..20 x 10 upcards)', () => {
    const bad: Mismatch[] = [];
    let n = 0;
    for (let t = 13; t <= 20; t++) {
      for (const up of UPS) {
        const s = deal(code('A'), code(t - 11, 'D'), up);
        const obs = toObservation(s, ZERO);
        expect(obs.hand.soft).toBe(true);
        expect(obs.hand.total).toBe(t);
        check(`soft ${t} v ${up}`, s, chart.soft[String(t)]![up], bad);
        n++;
      }
    }
    expect(n).toBe(80);
    expect(bad).toEqual([]);
  });

  it('soft totals, 3-card hands (no double) where reachable: A+2+x', () => {
    const bad: Mismatch[] = [];
    for (let t = 15; t <= 20; t++) {
      for (const up of UPS) {
        const s = deal3(code('A'), code(2, 'D'), code(t - 13, 'C'), up);
        const obs = toObservation(s, ZERO);
        expect(obs.hand.soft).toBe(true);
        expect(obs.hand.total).toBe(t);
        expect(obs.hand.canDouble).toBe(false);
        check(`soft ${t} (3 cards) v ${up}`, s, chart.soft[String(t)]![up], bad);
      }
    }
    expect(bad).toEqual([]);
  });

  it('pairs, fresh 2-card hands (10 ranks x 10 upcards; non-P cells fall through to total)', () => {
    const bad: Mismatch[] = [];
    let n = 0;
    for (const r of UPS) {
      for (const up of UPS) {
        const s = deal(code(r), code(r, 'D'), up);
        const obs = toObservation(s, ZERO);
        expect(obs.hand.isPair).toBe(true);
        expect(obs.hand.canSplit).toBe(true);
        let cell = chart.pair[r]![up];
        if (cell !== 'P') {
          // strategies.md step 3: fall through to the total table.
          if (r === 'A') cell = 'H'; // soft 12 always hits
          else cell = obs.hand.total < 5 ? 'H' : chart.hard[String(obs.hand.total)]![up]; // chart: totals below 5 hit
        }
        check(`pair ${r},${r} v ${up}`, s, cell, bad);
        n++;
      }
    }
    expect(n).toBe(100);
    expect(bad).toEqual([]);
  });

  it('mixed ten-value pairs (K,Q) are treated as a 10,10 pair', () => {
    const s = deal(cardFromCode('KS'), cardFromCode('QD'), '6');
    expect(basic.decide(toObservation(s, ZERO))).toBe(expected(chart.pair['10']!['6'] === 'P' ? 'P' : 'S', true, true));
  });
});
