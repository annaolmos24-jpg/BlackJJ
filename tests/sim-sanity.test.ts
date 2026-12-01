// Quinn: simulation sanity vs docs/specs/strategy/benchmarks.md.
// Headless runSimulation, fixed seeds. Basic gets 1M rounds; the rest use
// smaller runs sized to the effect being tested.
import { beforeAll, describe, expect, it } from 'vitest';
import { parseHouseRules } from '../src/engine/rules';
import { runSimulation } from '../src/sim/runner';
import type { SimResult, StrategyStats } from '../src/sim/types';
import { rawDefaultHouseRules } from '../src/specs';

const rules = parseHouseRules(rawDefaultHouseRules);
const SEED = 20261201;
const BENCH_BASIC = -0.004; // benchmarks.md: house edge ~0.40%

const run = (ids: string[], rounds: number, seed = SEED, r = rules): Promise<SimResult> =>
  runSimulation({ strategyIds: ids, rounds, seed, rules: r, progressIntervalMs: 1e9 });

const pct = (x: number) => (x * 100).toFixed(3) + '%';
const log = (s: StrategyStats) =>
  console.log(
    `[sim] ${s.strategyId} n=${s.rounds} edge=${pct(s.edgePerInitial)} SE=${pct(s.stdError)} sd=${s.sdPerRound.toFixed(3)} ` +
      `W/P/L=${pct(s.winRate)}/${pct(s.pushRate)}/${pct(s.lossRate)} nat=${pct(s.playerNaturalRate)} ` +
      `dBust=${pct(s.dealerBustRate)} dbl=${pct(s.doubles / s.rounds)} spl=${pct(s.splits / s.rounds)} illegal=${s.illegalActions}`,
  );

describe('simulation sanity (benchmarks.md)', () => {
  let basic1M: StrategyStats;

  beforeAll(async () => {
    const t0 = Date.now();
    basic1M = (await run(['basic'], 1_000_000)).strategies[0]!;
    console.log(`[sim] basic 1M took ${Date.now() - t0} ms`);
    log(basic1M);
  }, 120_000);

  it('basic 1M rounds: EV within 3 SE + 0.10% of -0.40%', () => {
    expect(basic1M.rounds).toBe(1_000_000);
    expect(basic1M.illegalActions).toBe(0);
    expect(basic1M.stdError).toBeGreaterThan(0.0009);
    expect(basic1M.stdError).toBeLessThan(0.0015);
    expect(Math.abs(basic1M.edgePerInitial - BENCH_BASIC)).toBeLessThanOrEqual(3 * basic1M.stdError + 0.001);
  });

  it('basic 1M rounds: outcome frequencies inside benchmark ranges (+-1 pt)', () => {
    const s = basic1M;
    expect(s.winRate).toBeGreaterThan(0.41);
    expect(s.winRate).toBeLessThan(0.44);
    expect(s.pushRate).toBeGreaterThan(0.07);
    expect(s.pushRate).toBeLessThan(0.10);
    expect(s.lossRate).toBeGreaterThan(0.47);
    expect(s.lossRate).toBeLessThan(0.50);
    expect(Math.abs(s.playerNaturalRate - 0.0475)).toBeLessThan(0.001);
    expect(Math.abs(s.dealerNaturals / s.rounds - 0.0475)).toBeLessThan(0.002);
    // Ace's ruling: dealer bust = "dealer's final hand busted", ~23% of all rounds acceptable.
    expect(s.dealerBustRate).toBeGreaterThan(0.21);
    expect(s.dealerBustRate).toBeLessThan(0.30);
    // Ace's ruling: doubles ~10% acceptable (benchmark 9-10%).
    expect(s.doubles / s.rounds).toBeGreaterThan(0.08);
    expect(s.doubles / s.rounds).toBeLessThan(0.115);
    expect(s.splits / s.rounds).toBeGreaterThan(0.015);
    expect(s.splits / s.rounds).toBeLessThan(0.035);
    expect(s.sdPerRound).toBeGreaterThan(1.05);
    expect(s.sdPerRound).toBeLessThan(1.25);
  });

  it('same seed twice gives identical results; a different seed differs within SE', async () => {
    const a = (await run(['basic', 'mimic-dealer'], 50_000, 777)).strategies;
    const b = (await run(['basic', 'mimic-dealer'], 50_000, 777)).strategies;
    const strip = (x: readonly StrategyStats[]) => JSON.stringify(x);
    expect(strip(a)).toBe(strip(b));
    const c = (await run(['basic'], 50_000, 778)).strategies[0]!;
    expect(c.netUnits).not.toBe(a[0]!.netUnits);
    const seDiff = Math.hypot(a[0]!.stdError, c.stdError);
    expect(Math.abs(c.edgePerInitial - a[0]!.edgePerInitial)).toBeLessThan(4 * seDiff);
  }, 60_000);

  it('mimic-dealer is clearly worse than basic and inside -6.5%..-4.5%', async () => {
    const [b, m] = (await run(['basic', 'mimic-dealer'], 300_000)).strategies;
    log(b!);
    log(m!);
    expect(m!.illegalActions).toBe(0);
    expect(m!.doubles).toBe(0);
    expect(m!.splits).toBe(0);
    expect(m!.insurancesTaken).toBe(0);
    expect(m!.edgePerInitial).toBeGreaterThan(-0.065);
    expect(m!.edgePerInitial).toBeLessThan(-0.045);
    const seDiff = Math.hypot(b!.stdError, m!.stdError);
    expect(b!.edgePerInitial - m!.edgePerInitial).toBeGreaterThan(3 * seDiff);
  }, 60_000);

  it('6:5 payout lowers basic EV by about 1.4% (+-0.4) with the same seed', async () => {
    const r65 = parseHouseRules({ ...(rawDefaultHouseRules as object), blackjackPayout: 1.2 });
    const s32 = (await run(['basic'], 300_000)).strategies[0]!;
    const s65 = (await run(['basic'], 300_000, SEED, r65)).strategies[0]!;
    log(s65);
    const shift = s32.edgePerInitial - s65.edgePerInitial;
    console.log(`[sim] 6:5 shift = ${pct(shift)}`);
    expect(shift).toBeGreaterThan(0.010);
    expect(shift).toBeLessThan(0.018);
  }, 60_000);
});
