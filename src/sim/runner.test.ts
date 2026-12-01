import { describe, expect, it } from 'vitest';
import { parseHouseRules } from '../engine/rules';
import { rawDefaultHouseRules } from '../specs';
import { runSimulation } from './runner';
import type { SimConfig, SimProgress } from './types';

const rules = parseHouseRules(rawDefaultHouseRules);
const cfg = (o: Partial<SimConfig> = {}): SimConfig => ({
  strategyIds: ['basic'], rounds: 20_000, seed: 12345, rules, ...o,
});
const pct = (x: number) => `${(x * 100).toFixed(3)}%`;

describe('runSimulation', () => {
  it('same seed + config -> identical stats (S-07); different seed differs', async () => {
    const a = await runSimulation(cfg({ strategyIds: ['basic', 'hilo-i18'] }));
    const b = await runSimulation(cfg({ strategyIds: ['basic', 'hilo-i18'] }));
    expect(b.strategies).toEqual(a.strategies);
    const c = await runSimulation(cfg({ seed: 999 }));
    expect(c.strategies[0]!.netUnits).not.toBe(a.strategies[0]!.netUnits);
  });

  it('reports consistent counts, CIs and a <= 1000 point curve', async () => {
    const r = await runSimulation(cfg({ strategyIds: ['basic', 'mimic-dealer', 'hilo-basic', 'hilo-i18'] }));
    expect(r.status).toBe('complete');
    for (const s of r.strategies) {
      expect(s.rounds).toBe(20_000);
      expect(s.wins + s.pushes + s.losses).toBe(s.roundsPlayed);
      expect(s.illegalActions).toBe(0);
      expect(s.ci95Low).toBeLessThan(s.edgePerInitial);
      expect(s.ci95High).toBeGreaterThan(s.edgePerInitial);
      expect(s.bankrollCurve.length).toBeLessThanOrEqual(1000);
      expect(s.bankrollCurve.at(-1)).toBeCloseTo(s.netUnits, 9);
      expect(s.shuffles).toBeGreaterThan(0);
    }
    const mimic = r.strategies[1]!;
    expect(mimic.doubles + mimic.splits + mimic.insurancesTaken).toBe(0);
    expect(r.strategies[2]!.avgBet).toBeGreaterThan(1);
  });

  it('posts progress and can be cancelled with partial results', async () => {
    const seen: SimProgress[] = [];
    let polls = 0;
    const r = await runSimulation(cfg({ strategyIds: ['basic', 'mimic-dealer'], rounds: 50_000, progressIntervalMs: 0 }), {
      onProgress: (p) => seen.push(p),
      shouldCancel: () => ++polls >= 3,
    });
    expect(r.status).toBe('cancelled');
    expect(r.strategies).toHaveLength(1);
    expect(r.strategies[0]!.rounds).toBe(15_000);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.at(-1)!.overall).toBeLessThan(1);
  });

  it('rejects unknown strategy ids and bad seeds', async () => {
    await expect(runSimulation(cfg({ strategyIds: ['nope'] }))).rejects.toThrow(/Unknown strategy/);
    await expect(runSimulation(cfg({ seed: -1 }))).rejects.toThrow(/seed/);
  });

  it('smoke: 200k rounds of basic strategy (prints edge and speed; Quinn owns strict checks)', async () => {
    const N = 200_000;
    const r = await runSimulation(cfg({ rounds: N, seed: 20261201 }));
    const s = r.strategies[0]!;
    const rps = Math.round(N / (r.elapsedMs / 1000));
    console.log(
      `[smoke] basic ${N} rounds seed 20261201: edge/initial ${pct(s.edgePerInitial)} ` +
      `(95% CI ${pct(s.ci95Low)}..${pct(s.ci95High)}), edge/wagered ${pct(s.edgePerWagered)}, ` +
      `SD ${s.sdPerRound.toFixed(3)}, W/P/L ${pct(s.winRate)}/${pct(s.pushRate)}/${pct(s.lossRate)}, ` +
      `naturals ${pct(s.playerNaturalRate)}, dealer bust ${pct(s.dealerBustRate)}, ` +
      `${(r.elapsedMs / 1000).toFixed(2)} s = ${rps} rounds/s`,
    );
    expect(s.illegalActions).toBe(0);
    expect(Math.abs(s.edgePerInitial)).toBeLessThan(0.03); // loose: catches gross bugs only
  }, 60_000);
});
