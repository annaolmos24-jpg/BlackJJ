// Strategy plugin contract (ADR 0005) and the shapes of Harper's JSON files
// in docs/specs/strategy/. Strategies are pure: same Observation -> same answer.
// The driver owns the count and passes it in; strategies keep no hidden state.

import type { Action, Card, HouseRules, RankKey } from '../engine/types';

// ---------------------------------------------------------------- contract

export interface CountSnapshot {
  readonly running: number;
  /** Integer, Math.trunc(running / decksRemaining); 0 if no cards remain. */
  readonly true: number;
  /** remainingCards / 52 ("exact" mode). */
  readonly decksRemaining: number;
}

export interface ObservedHand {
  readonly cards: readonly Card[];
  readonly total: number;
  readonly soft: boolean;
  /** Two cards of equal point value (any two 10-values). */
  readonly isPair: boolean;
  readonly pairRank: RankKey | null;
  readonly fromSplit: boolean;
  readonly canDouble: boolean;
  readonly canSplit: boolean;
  readonly canSurrender: boolean;
}

export interface Observation {
  readonly hand: ObservedHand;
  readonly dealerUp: Card;
  readonly dealerUpKey: RankKey;
  readonly rules: HouseRules;
  /** Always supplied by the driver (Hi-Lo, exact decks). Strategies may ignore it. */
  readonly count: CountSnapshot;
}

export interface BetContext {
  /** True count before the first card of the round (counting.md). */
  readonly trueCount: number;
  readonly bankroll: number;
  /** 1 unit = table minimum. */
  readonly unit: number;
}

export interface Strategy {
  /** Stable id from strategies.md: 'basic' | 'mimic-dealer' | 'hilo-basic' | 'hilo-i18'. */
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Should return a member of the legal set implied by obs.hand.can*. Illegal -> engine fallback, counted in stats. */
  decide(obs: Observation): Action;
  /** Initial bet in units. 0 = sit out (still counts). Default: flat 1 unit. */
  bet?(ctx: BetContext): number;
  /** Asked only when the dealer shows an Ace and insurance is offered. Default: never. */
  wantsInsurance?(obs: Observation): boolean;
  /** Optional hooks for future custom counts. Hi-Lo strategies do not need them. */
  observe?(card: Card): void;
  reset?(): void;
}

/** Lab lists these; Workers look strategies up by id (functions cannot be posted). */
export interface StrategyRegistry {
  readonly all: readonly Strategy[];
  get(id: string): Strategy;   // throws on unknown id
}

// ---------------------------------------------------------------- Harper's JSON shapes

/** basic-strategy.json codes. */
export type ChartCode = 'H' | 'S' | 'D' | 'Ds' | 'P' | 'Rh';
export type ChartRow = Readonly<Record<RankKey, ChartCode>>;

export interface BasicStrategyChart {
  readonly ruleSet: string;
  readonly codes: Readonly<Record<string, string>>;
  /** Keys "5".."21". Totals below 5 hit; 17+ stand. */
  readonly hard: Readonly<Record<string, ChartRow>>;
  /** Keys "13".."21". Soft 12 (A,A unsplittable) hits. */
  readonly soft: Readonly<Record<string, ChartRow>>;
  /** Keys RankKey. Only 'P' cells matter; others fall through to total (strategies.md step 3). */
  readonly pair: Readonly<Record<string, ChartRow>>;
  /** Keys "15","16". Used only when rules.surrender === 'late'. */
  readonly surrender: Readonly<Record<string, ChartRow>>;
}

export type DeviationCode = ChartCode | 'INSURE' | 'NO_INSURE';

export type DeviationHand =
  | { readonly type: 'insurance' }
  | { readonly type: 'hard'; readonly total: number }
  | { readonly type: 'pair'; readonly rank: RankKey };

/**
 * Matched entry: if (direction === 'gte' ? TC >= index : TC <= index) use `play`,
 * else use `otherwise`. Never fall back to basic for a matched entry.
 */
export interface Deviation {
  readonly id: number;
  readonly hand: DeviationHand;
  readonly upcard: RankKey;
  readonly index: number;
  readonly play: DeviationCode;
  readonly direction: 'gte' | 'lte';
  readonly otherwise: DeviationCode;
  readonly note?: string;
}

export interface DeviationsFile {
  readonly name: string;
  readonly ruleSet: string;
  readonly deviations: readonly Deviation[];
}

export interface CountingSystem {
  readonly system: string;
  readonly balanced: boolean;
  /** Keyed by Card.value. */
  readonly tags: Readonly<Record<string, number>>;
}

export interface BetTier {
  readonly minTc: number | null;   // inclusive; null = unbounded
  readonly maxTc: number | null;
  readonly units: number;
}

export interface BetSpreadsFile {
  readonly spreads: Readonly<Record<string, { readonly description: string; readonly tiers: readonly BetTier[] }>>;
}
