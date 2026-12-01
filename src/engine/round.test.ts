// Engine behaviour not covered by Dot's scenarios: phase guards, illegal-action fallback, events.
import { describe, expect, it } from 'vitest';
import { rawDefaultHouseRules } from '../specs';
import { cards } from '../shoe/cards';
import { applyAction, applyCards, applyInsurance, parseHouseRules, startRound } from './index';

const rules = parseHouseRules(rawDefaultHouseRules);

describe('round state machine', () => {
  it('starts in dealing with needCards 4 and rejects a bad bet', () => {
    const s = startRound(rules, 1);
    expect(s).toMatchObject({ phase: 'dealing', needCards: 4, activeHand: -1 });
    expect(() => startRound(rules, 0)).toThrow();
  });

  it('throws on out-of-phase calls (driver bugs)', () => {
    const s = startRound(rules, 1);
    expect(() => applyAction(s, 'hit')).toThrow();
    expect(() => applyInsurance(s, true)).toThrow();
    expect(() => applyCards(s, cards('AS'))).toThrow(/expected 4/);
    const p = applyCards(s, cards('0S 7H 6D 0C'));
    expect(() => applyCards(p, cards('2S'))).toThrow(/no cards needed/);
  });

  it('does not mutate its input snapshot', () => {
    const s = applyCards(startRound(rules, 1), cards('0S 7H 6D 0C'));
    const before = JSON.stringify(s);
    applyAction(s, 'hit');
    expect(JSON.stringify(s)).toBe(before);
  });

  it('falls back on an illegal action and records it', () => {
    const s = applyCards(startRound(rules, 1), cards('0S 7H 6D 0C'));
    const a = applyAction(s, 'split'); // 10-6 is not a pair
    expect(a.events.at(-1)).toEqual({ type: 'illegalAction', requested: 'split', used: 'hit' });
    expect(a.needCards).toBe(1);
    const b = applyAction(s, 'surrender'); // surrender 'none'
    expect(b.events.at(-1)).toMatchObject({ used: 'hit' });
  });

  it('emits cardVisible for 3 deal cards and holeRevealed only at the end', () => {
    const s = applyCards(startRound(rules, 1), cards('0S 7H 6D 0C'));
    expect(s.events.filter((e) => e.type === 'cardVisible')).toHaveLength(3);
    expect(s.events.some((e) => e.type === 'holeRevealed')).toBe(false);
    const done = applyAction(s, 'stand');
    expect(done.events.at(-1)).toEqual({ type: 'holeRevealed', card: cards('0C')[0] });
    expect(done.phase).toBe('settled');
  });

  it('scales nets and wagers with the initial bet', () => {
    let s = applyCards(startRound(rules, 4), cards('5H 3S 4D 0C'));
    s = applyAction(s, 'double');
    s = applyCards(s, cards('0S'));
    s = applyCards(s, cards('0H'));
    expect(s.result).toMatchObject({ roundNet: 8, totalWagered: 8, initialBet: 4 });
  });

  it('pays a natural at 3:2 on a 10-unit bet', () => {
    const s = applyCards(startRound(rules, 10), cards('AS 9H KD 7C'));
    expect(s.result!.roundNet).toBe(15);
  });
});
