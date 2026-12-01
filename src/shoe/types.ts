// Shoe abstraction. See ADR 0004 and docs/architecture/overview.md.
// Only ApiShoe touches the network. LocalShoe is synchronous internally and
// exposes a sync fast path (SyncShoe) that the simulator must use.

import type { Card } from '../engine/types';

export type ShoeKind = 'api' | 'local';

export interface Shoe {
  readonly kind: ShoeKind;
  /** decks x 52. */
  readonly totalCards: number;
  /** Undealt cards (API `remaining`). Used for true count. */
  remaining(): number;
  /** Cards dealt since the last shuffle. */
  dealtSinceShuffle(): number;
  /** true when dealtSinceShuffle() >= floor(penetration * totalCards) (rules spec 2). Check only between rounds. */
  needsShuffle(penetration: number): boolean;
  /** Draw n cards (default 1) in order. Rejects with ShoeError. */
  draw(n?: number): Promise<Card[]>;
  /** Return every card to the shoe and shuffle (start of a round only). */
  shuffle(): Promise<void>;
  /**
   * Emergency only (rules spec 2, shoe ran out mid-round): shuffle every card
   * NOT in `onTable` back into the stack. ApiShoe approximates this (see ADR 0004).
   */
  reshuffleExcept(onTable: readonly Card[]): Promise<void>;
}

/** LocalShoe implements this. The simulator calls only the *Sync methods. */
export interface SyncShoe extends Shoe {
  readonly kind: 'local';
  drawSync(n?: number): Card[];
  shuffleSync(): void;
  reshuffleExceptSync(onTable: readonly Card[]): void;
}

export type ShoeErrorCode =
  | 'timeout'    // ApiShoe request exceeded API_TIMEOUT_MS
  | 'network'    // fetch failed or non-2xx
  | 'api'        // API answered success:false
  | 'exhausted'; // no cards left; caller should reshuffleExcept() and retry

export class ShoeError extends Error {
  readonly code: ShoeErrorCode;
  constructor(code: ShoeErrorCode, message: string) {
    super(message);
    this.name = 'ShoeError';
    this.code = code;
  }
}

/** Per-request timeout for ApiShoe. After it, Play switches to LocalShoe. */
export const API_TIMEOUT_MS = 5000;
export const API_BASE = 'https://deckofcardsapi.com/api/deck';
export const CARD_IMAGE_BASE = 'https://deckofcardsapi.com/static/img';
export const CARD_BACK_IMAGE = `${CARD_IMAGE_BASE}/back.png`;

export interface ApiShoeOptions {
  readonly decks: number;
  readonly timeoutMs?: number;       // default API_TIMEOUT_MS
  readonly fetchFn?: typeof fetch;   // injectable for tests
}

export interface LocalShoeOptions {
  readonly decks: number;
  /** uint32 seed for the seeded RNG (src/shoe/rng.ts). */
  readonly seed: number;
  /**
   * Stacked shoe for tests and scenarios: cards are dealt in exactly this
   * order (index 0 first) and no shuffle happens until the stack runs out.
   */
  readonly stacked?: readonly Card[];
}

// Factories Rory exports from src/shoe/index.ts:
/** Calls new/shuffle/?deck_count=N. Rejects with ShoeError on timeout/network failure. */
export type CreateApiShoe = (opts: ApiShoeOptions) => Promise<Shoe>;
export type CreateLocalShoe = (opts: LocalShoeOptions) => SyncShoe;

/** Seeded PRNG returning floats in [0, 1). Deterministic for a given seed. */
export type Rng = () => number;
export type CreateRng = (seed: number) => Rng;
