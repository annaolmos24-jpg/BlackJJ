// Per-strategy accumulator (stats-aggregation). Welford running mean/variance
// of per-round net; no per-round allocation except the sampled bankroll curve.

import type { RoundResult, RoundState } from '../engine/types';
import type { StrategyStats } from './types';

export const MAX_CURVE_POINTS = 1000;
export const Z95 = 1.96;

export interface StatsAccumulator {
  /** A dealt round. `counted` = false for sit-out rounds (bet 0): dealt and counted, not in stats. */
  add(state: RoundState, counted: boolean): void;
  addShuffle(): void;
  finish(strategyId: string, name: string): StrategyStats;
}

export function createStats(plannedRounds: number): StatsAccumulator {
  const step = Math.max(1, Math.ceil(plannedRounds / MAX_CURVE_POINTS));
  let rounds = 0, played = 0;
  let initialUnits = 0, totalWagered = 0, net = 0;
  let mean = 0, m2 = 0;
  let wins = 0, pushes = 0, losses = 0;
  let playerNaturals = 0, dealerNaturals = 0, dealerBusts = 0;
  let doubles = 0, splits = 0, surrenders = 0, insurances = 0, shuffles = 0, illegal = 0;
  let peak = 0, maxDrawdown = 0;
  const curve: number[] = [];

  return {
    addShuffle() { shuffles++; },
    add(state, counted) {
      rounds++;
      const r = state.result as RoundResult;
      const ev = state.events;
      for (let i = 0; i < ev.length; i++) {
        const e = ev[i]!;
        if (e.type === 'illegalAction') illegal++;
        else if (e.type === 'split' && counted) splits++;
      }
      if (!counted) return;
      played++;
      const x = r.roundNet;
      net += x;
      initialUnits += r.initialBet;
      totalWagered += r.totalWagered;
      const d = x - mean;
      mean += d / played;
      m2 += d * (x - mean);
      if (x > 0) wins++; else if (x < 0) losses++; else pushes++;
      if (r.dealer.natural) dealerNaturals++;
      if (r.dealer.value.bust) dealerBusts++;
      if (r.insuranceBet > 0) insurances++;
      const hs = r.hands;
      for (let i = 0; i < hs.length; i++) {
        const h = hs[i]!;
        if (h.doubled) doubles++;
        if (h.outcome === 'surrender') surrenders++;
      }
      // A natural: the unsplit two-card 21 (also when the dealer's natural pushes it).
      if (hs.length === 1 && !hs[0]!.fromSplit && hs[0]!.cards.length === 2 && hs[0]!.value.total === 21) {
        playerNaturals++;
      }
      if (net > peak) peak = net;
      else if (peak - net > maxDrawdown) maxDrawdown = peak - net;
      if (played % step === 0 && curve.length < MAX_CURVE_POINTS) curve.push(net);
    },
    finish(strategyId, name) {
      const sd = played > 1 ? Math.sqrt(m2 / (played - 1)) : 0;
      const avgBet = played > 0 ? initialUnits / played : 0;
      const edgePerInitial = initialUnits > 0 ? net / initialUnits : 0;
      const stdError = played > 0 && avgBet > 0 ? sd / Math.sqrt(played) / avgBet : 0;
      const frac = (n: number) => (played > 0 ? n / played : 0);
      return {
        strategyId,
        name,
        rounds,
        roundsPlayed: played,
        initialUnits,
        totalWagered,
        netUnits: net,
        edgePerInitial,
        edgePerWagered: totalWagered > 0 ? net / totalWagered : 0,
        sdPerRound: sd,
        stdError,
        avgBet,
        unitsPer100Rounds: frac(net) * 100,
        wins, pushes, losses,
        playerNaturals, dealerNaturals, doubles, splits, surrenders,
        insurancesTaken: insurances,
        shuffles,
        illegalActions: illegal,
        ci95Low: edgePerInitial - Z95 * stdError,
        ci95High: edgePerInitial + Z95 * stdError,
        winRate: frac(wins),
        pushRate: frac(pushes),
        lossRate: frac(losses),
        playerNaturalRate: frac(playerNaturals),
        dealerBusts,
        dealerBustRate: frac(dealerBusts),
        bankrollCurve: curve.slice(),
        bankrollCurveStep: step,
        maxDrawdown,
      };
    },
  };
}
