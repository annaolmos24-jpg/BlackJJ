// Simulator message types (ADR 0006). Everything here is structured-clone
// safe: plain data only, strategies referenced by id.
//
// runner.ts  - pure, sync-chunked loop: engine + LocalShoe (drawSync) + strategy.
//              Importable from Vitest/Node for headless sanity runs (Quinn).
// worker.ts  - thin Web Worker adapter around runner.ts.
// client.ts  - main-thread helper the Lab UI calls (SimClient below).

import type { HouseRules } from '../engine/types';

export interface SimConfig {
  /** Run sequentially, each on a fresh LocalShoe with the same seed (common random numbers). */
  readonly strategyIds: readonly string[];
  /** Rounds per strategy. */
  readonly rounds: number;
  /** uint32. The UI picks a random one when the field is blank and shows it with results. */
  readonly seed: number;
  readonly rules: HouseRules;
  /** Minimum ms between progress messages. Default 250. */
  readonly progressIntervalMs?: number;
}

export interface SimProgress {
  readonly strategyId: string;
  readonly strategyIndex: number;   // 0-based within config.strategyIds
  readonly roundsDone: number;      // for this strategy
  readonly roundsTotal: number;     // config.rounds
  /** 0..1 across all strategies. */
  readonly overall: number;
  readonly elapsedMs: number;
}

export interface StrategyStats {
  readonly strategyId: string;
  readonly name: string;
  readonly rounds: number;            // rounds dealt (incl. sat-out)
  readonly roundsPlayed: number;      // rounds with bet > 0
  readonly initialUnits: number;      // sum of initial bets
  readonly totalWagered: number;      // incl. doubles, splits, insurance
  readonly netUnits: number;
  /** net / initialUnits. Primary figure; matches Harper's benchmarks. */
  readonly edgePerInitial: number;
  /** net / totalWagered (Sterling's "edge %" wording). Labelled separately. */
  readonly edgePerWagered: number;
  /** Sample SD of per-round net, units. */
  readonly sdPerRound: number;
  /** SE of edgePerInitial: sdPerRound / sqrt(roundsPlayed) / avgBet. */
  readonly stdError: number;
  readonly avgBet: number;
  readonly unitsPer100Rounds: number;
  readonly wins: number;
  readonly pushes: number;
  readonly losses: number;
  readonly playerNaturals: number;
  readonly dealerNaturals: number;
  readonly doubles: number;
  readonly splits: number;
  readonly surrenders: number;
  readonly insurancesTaken: number;
  readonly shuffles: number;
  /** Must be 0 for shipped strategies; QA asserts it. */
  readonly illegalActions: number;
  // ---- Added by Rory (2026-12-01, Ace's brief): additive, nothing above changed.
  /** 95% CI of edgePerInitial: edgePerInitial -/+ 1.96 * stdError. */
  readonly ci95Low: number;
  readonly ci95High: number;
  /** wins / pushes / losses as fractions of roundsPlayed (sign of the round net). */
  readonly winRate: number;
  readonly pushRate: number;
  readonly lossRate: number;
  /** playerNaturals / roundsPlayed. */
  readonly playerNaturalRate: number;
  /** Rounds where the dealer's final hand busted (the dealer only draws when a player hand is live). */
  readonly dealerBusts: number;
  readonly dealerBustRate: number;
  /** Cumulative net units sampled every bankrollCurveStep rounds played; at most 1,000 points. */
  readonly bankrollCurve: readonly number[];
  readonly bankrollCurveStep: number;
  /** Largest peak-to-trough fall of cumulative net, units (>= 0). */
  readonly maxDrawdown: number;
}

export interface SimResult {
  readonly config: SimConfig;
  readonly status: 'complete' | 'cancelled';
  readonly elapsedMs: number;
  /** Partial stats when cancelled; strategies not started are omitted. */
  readonly strategies: readonly StrategyStats[];
}

// ---------------------------------------------------------------- worker protocol

export type SimRequest =
  | { readonly type: 'start'; readonly runId: number; readonly config: SimConfig }
  | { readonly type: 'cancel'; readonly runId: number };

export type SimResponse =
  | { readonly type: 'progress'; readonly runId: number; readonly progress: SimProgress }
  | { readonly type: 'done'; readonly runId: number; readonly result: SimResult }
  | { readonly type: 'error'; readonly runId: number; readonly message: string };

// ---------------------------------------------------------------- APIs

export interface RunHooks {
  onProgress?(p: SimProgress): void;
  /** Polled between chunks; return true to stop and return partial results. */
  shouldCancel?(): boolean;
}

/**
 * runner.ts export. Async only so it can yield between chunks
 * (await a macrotask every ~5k rounds) to receive cancel messages.
 * Inside a chunk everything is synchronous (SyncShoe.drawSync).
 */
export type RunSimulation = (config: SimConfig, hooks?: RunHooks) => Promise<SimResult>;

export interface SimRun {
  readonly result: Promise<SimResult>;   // resolves with status 'cancelled' after cancel()
  cancel(): void;
}

/** client.ts export, used by src/ui/lab.ts. One worker per run; terminated when done. */
export type StartSimulation = (config: SimConfig, onProgress: (p: SimProgress) => void) => SimRun;
