// Table: the Play-screen session controller (owner: Rory; caller: Juno).
// UI-free but async: it owns the Shoe (ApiShoe, falling back to LocalShoe),
// the bankroll, the Hi-Lo count, and drives the pure engine.
// Juno's src/ui/play.ts talks ONLY to this interface (plus engine/shoe types).

import type { Action, HouseRules, RoundState } from '../engine/types';
import type { ShoeKind } from '../shoe/types';
import type { CountSnapshot } from '../strategy/types';

export const STARTING_BANKROLL = 1000;
export const MIN_BET = 1;
export const MAX_BET = 100;

export interface TableOptions {
  readonly rules: HouseRules;
  readonly startingBankroll?: number;  // default STARTING_BANKROLL
  readonly minBet?: number;            // default MIN_BET
  readonly maxBet?: number;            // default MAX_BET
  /** Skip the API and start on LocalShoe (tests, or a "play offline" toggle). */
  readonly forceOffline?: boolean;
  /** Seed for the LocalShoe fallback. Default: random. */
  readonly seed?: number;
}

export interface ShoeInfo {
  readonly kind: ShoeKind;             // 'local' => show "Offline shoe in use"
  readonly totalCards: number;
  readonly remaining: number;
  readonly cutIndex: number;           // floor(penetration * totalCards)
  readonly dealtSinceShuffle: number;
}

export interface TableSnapshot {
  /** null before the first deal. Stays set (phase 'settled') after a round ends. */
  readonly round: RoundState | null;
  /** Bankroll after all settled rounds; bets in play are already deducted. */
  readonly bankroll: number;
  readonly minBet: number;
  readonly maxBet: number;
  /** True while a draw is in flight. Disable action buttons. */
  readonly busy: boolean;
  /**
   * Buttons to enable: round.legalActions minus double/split when the bankroll
   * cannot cover the extra stake. Empty while busy. Use this, not round.legalActions.
   */
  readonly legalActions: readonly Action[];
  /** Insurance phase only: false if bankroll < initialBet / 2 (Table then auto-declines). */
  readonly canInsure: boolean;
  /** deal() is allowed: not busy, no round in progress, bankroll >= minBet. */
  readonly canDeal: boolean;
  readonly shoe: ShoeInfo;
  /** Hi-Lo over cards visible so far. Display is Juno's toggle (S-10). */
  readonly count: CountSnapshot;
}

export type TableEvent =
  | { readonly type: 'change' }
  | { readonly type: 'shuffled'; readonly reason: 'cut' | 'exhausted' }
  | { readonly type: 'offline'; readonly reason: string }   // switched to LocalShoe
  | { readonly type: 'error'; readonly message: string };

export type TableListener = (snapshot: TableSnapshot, event: TableEvent) => void;

export interface Table {
  snapshot(): TableSnapshot;
  /** Returns an unsubscribe function. Fires after every state change. */
  subscribe(listener: TableListener): () => void;
  /** Reshuffle check, place bet, deal 4 cards (one draw call). Rejects if !canDeal or bet out of range. */
  deal(bet: number): Promise<void>;
  /** Only in phase 'insurance'. Covers "even money" too (UI labels it). */
  insurance(take: boolean): Promise<void>;
  /** Only actions in round.legalActions are accepted; others reject. */
  act(action: Action): Promise<void>;
  /** Shown when bankroll < minBet. */
  resetBankroll(): void;
}

/**
 * Rory exports `createTable` from src/game/table.ts. It tries ApiShoe
 * (5 s timeout per request); on any ShoeError it switches to LocalShoe,
 * emits 'offline', and carries on (also mid-round). It never rejects
 * because the API is down.
 */
export type CreateTable = (opts: TableOptions) => Promise<Table>;
