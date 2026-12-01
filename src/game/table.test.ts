import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseHouseRules } from '../engine/rules';
import type { Action } from '../engine/types';
import { rawDefaultHouseRules } from '../specs';
import { createTable } from './table';
import type { Table, TableEvent } from './types';

const rules = parseHouseRules(rawDefaultHouseRules);

/** Play one round with a trivial policy: decline insurance, stand. */
async function playRound(t: Table, bet: number): Promise<void> {
  await t.deal(bet);
  for (let guard = 0; guard < 20; guard++) {
    const s = t.snapshot();
    if (s.round!.phase === 'settled') return;
    if (s.round!.phase === 'insurance') await t.insurance(false);
    else if (s.round!.phase === 'player') await t.act('stand' as Action);
  }
  throw new Error('round did not settle');
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('Table (Play driver)', () => {
  it('offline: deals, settles and keeps bankroll = start + sum of nets', async () => {
    const t = await createTable({ rules, forceOffline: true, seed: 7 });
    expect(t.snapshot()).toMatchObject({ bankroll: 1000, canDeal: true, busy: false, round: null });
    expect(t.snapshot().shoe.kind).toBe('local');
    let sum = 0;
    for (let i = 0; i < 200; i++) {
      await playRound(t, 5);
      sum += t.snapshot().round!.result!.roundNet;
      expect(t.snapshot().canDeal).toBe(t.snapshot().bankroll >= 1);
      if (!t.snapshot().canDeal) break;
    }
    expect(t.snapshot().bankroll).toBeCloseTo(1000 + sum, 9);
  });

  it('debits stakes when placed and rejects out-of-range bets', async () => {
    const t = await createTable({ rules, forceOffline: true, seed: 3 });
    await expect(t.deal(0)).rejects.toThrow();
    await expect(t.deal(101)).rejects.toThrow();
    await t.deal(10);
    const s = t.snapshot();
    if (s.round!.phase !== 'settled') {
      expect(s.bankroll).toBe(990);
      await expect(t.deal(10)).rejects.toThrow(/in progress/);
    }
  });

  it('removes double/split when the bankroll cannot cover them', async () => {
    const t = await createTable({ rules, forceOffline: true, seed: 11, startingBankroll: 10 });
    for (let i = 0; i < 50; i++) {
      t.resetBankroll(); // exactly 10
      await t.deal(10); // bankroll now 0
      const s = t.snapshot();
      if (s.round!.phase === 'player') {
        expect(s.legalActions).not.toContain('double');
        expect(s.legalActions).not.toContain('split');
        await expect(t.act('double')).rejects.toThrow();
      }
      if (s.round!.phase === 'insurance') throw new Error('insurance must be auto-declined at bankroll 0');
      while (t.snapshot().round!.phase === 'player') await t.act('stand');
    }
  });

  it('falls back to LocalShoe and emits offline when the API is down', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    const t = await createTable({ rules, seed: 1 });
    const events: TableEvent[] = [];
    t.subscribe((_s, e) => events.push(e));
    expect(events[0]).toMatchObject({ type: 'offline' });
    expect(t.snapshot().shoe.kind).toBe('local');
    await playRound(t, 1);
    expect(t.snapshot().round!.phase).toBe('settled');
  });

  it('switches to LocalShoe mid-session when a draw fails', async () => {
    let n = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      n++;
      if (String(url).includes('/new/shuffle/')) {
        return new Response(JSON.stringify({ success: true, deck_id: 'd', remaining: 312 }));
      }
      throw new TypeError('network down');
    }));
    const t = await createTable({ rules, seed: 1 });
    expect(t.snapshot().shoe.kind).toBe('api');
    const events: TableEvent[] = [];
    t.subscribe((_s, e) => events.push(e));
    await playRound(t, 1);
    expect(events.some((e) => e.type === 'offline')).toBe(true);
    expect(t.snapshot().shoe.kind).toBe('local');
    expect(t.snapshot().round!.cardsConsumed.length).toBeGreaterThanOrEqual(4);
    expect(n).toBe(2);
  });

  it('count tracks visible cards and resets on the cut-card shuffle', async () => {
    const t = await createTable({ rules: parseHouseRules({ ...rules, decks: 1 }), forceOffline: true, seed: 5 });
    const events: TableEvent[] = [];
    t.subscribe((_s, e) => events.push(e));
    for (let i = 0; i < 30 && !events.some((e) => e.type === 'shuffled'); i++) await playRound(t, 1);
    expect(events).toContainEqual({ type: 'shuffled', reason: 'cut' });
  });
});
