// Table: the Play-screen session controller (async driver, ADR 0003/0004).
// Owns the shoe (ApiShoe, falling back to LocalShoe), the bankroll and the
// Hi-Lo count, and drives the pure engine. No DOM.
//
// Bankroll: a stake is debited when placed (deal, double, split, insurance) and
// stake + net is credited at settlement (bankroll += totalWagered + roundNet).
// Orchestrator decision (2026-12-01): if the bankroll cannot cover the extra
// stake, double/split are removed from legalActions and insurance is auto-declined.

import { applyAction, applyCards, applyInsurance, startRound } from '../engine/index';
import type { Action, Card, RoundState } from '../engine/types';
import { createApiShoe } from '../shoe/api-shoe';
import { createLocalShoe } from '../shoe/local-shoe';
import { randomSeed } from '../shoe/rng';
import { ShoeError, type Shoe, type SyncShoe } from '../shoe/types';
import { createHiLoCounter } from '../strategy/count';
import {
  MAX_BET,
  MIN_BET,
  STARTING_BANKROLL,
  type CreateTable,
  type Table,
  type TableEvent,
  type TableListener,
  type TableSnapshot,
} from './types';

const NO_ACTIONS: readonly Action[] = Object.freeze([]);

export const createTable: CreateTable = async (opts) => {
  const { rules } = opts;
  const startingBankroll = opts.startingBankroll ?? STARTING_BANKROLL;
  const minBet = opts.minBet ?? MIN_BET;
  const maxBet = opts.maxBet ?? MAX_BET;
  const seed = opts.seed ?? randomSeed();

  const newLocalShoe = (): SyncShoe => createLocalShoe({ decks: rules.decks, seed });

  let shoe: Shoe;
  /** Reason the API could not be used at startup; replayed to each new subscriber. */
  let startupOffline: string | null = null;
  if (opts.forceOffline) {
    shoe = newLocalShoe();
  } else {
    try {
      shoe = await createApiShoe({ decks: rules.decks });
    } catch (e) {
      shoe = newLocalShoe();
      startupOffline = errorMessage(e);
    }
  }

  const counter = createHiLoCounter();
  const listeners = new Set<TableListener>();
  let bankroll = startingBankroll;
  let round: RoundState | null = null;
  let busy = false;
  let seenEvents = 0;

  const roundInProgress = () => round !== null && round.phase !== 'settled';

  function filteredActions(): readonly Action[] {
    if (busy || !round || round.phase !== 'player' || round.needCards > 0) return NO_ACTIONS;
    const hand = round.hands[round.activeHand];
    if (!hand) return NO_ACTIONS;
    return round.legalActions.filter((a) => {
      if (a === 'double') return bankroll >= hand.bet;
      if (a === 'split') return bankroll >= round!.initialBet;
      return true;
    });
  }

  function snapshot(): TableSnapshot {
    const remaining = shoe.remaining();
    return {
      round,
      bankroll,
      minBet,
      maxBet,
      busy,
      legalActions: filteredActions(),
      canInsure: !busy && round?.phase === 'insurance' && bankroll >= round.initialBet / 2,
      canDeal: !busy && !roundInProgress() && bankroll >= minBet,
      shoe: {
        kind: shoe.kind,
        totalCards: shoe.totalCards,
        remaining,
        cutIndex: Math.floor(rules.penetration * shoe.totalCards),
        dealtSinceShuffle: shoe.dealtSinceShuffle(),
      },
      count: counter.snapshot(remaining),
    };
  }

  function emit(event: TableEvent): void {
    const s = snapshot();
    for (const l of [...listeners]) {
      try { l(s, event); } catch { /* a broken listener must not break the table */ }
    }
  }

  function feedCounter(): void {
    if (!round) return;
    const ev = round.events;
    for (; seenEvents < ev.length; seenEvents++) {
      const e = ev[seenEvents]!;
      if (e.type === 'cardVisible' || e.type === 'holeRevealed') counter.observe(e.card);
    }
  }

  /** Swap to a LocalShoe for the rest of the session (ADR 0004). */
  function goOffline(reason: string): void {
    const local = newLocalShoe();
    if (round && roundInProgress()) local.reshuffleExceptSync(round.cardsConsumed);
    shoe = local;
    counter.reset();
    emit({ type: 'offline', reason });
  }

  async function withFallback<T>(op: () => Promise<T>): Promise<T> {
    try {
      return await op();
    } catch (e) {
      if (shoe.kind === 'api' && !(e instanceof ShoeError && e.code === 'exhausted')) {
        goOffline(errorMessage(e));
        return await op();
      }
      throw e;
    }
  }

  async function draw(n: number): Promise<Card[]> {
    try {
      return await withFallback(() => shoe.draw(n));
    } catch (e) {
      if (!(e instanceof ShoeError && e.code === 'exhausted')) throw e;
      // Emergency reshuffle (rules spec 2): everything not on the table, then retry.
      await withFallback(() => shoe.reshuffleExcept(round ? round.cardsConsumed : []));
      counter.reset();
      emit({ type: 'shuffled', reason: 'exhausted' });
      return await withFallback(() => shoe.draw(n));
    }
  }

  /** Feed cards until the engine waits for the player (or the round settles). */
  async function pump(): Promise<void> {
    while (round) {
      if (round.needCards > 0) {
        const cards = await draw(round.needCards);
        round = applyCards(round, cards);
        feedCounter();
        if (round.phase === 'settled') settle();
        emit({ type: 'change' });
        continue;
      }
      if (round.phase === 'insurance' && bankroll < round.initialBet / 2) {
        round = applyInsurance(round, false); // cannot afford it: auto-decline
        feedCounter();
        if (round.phase === 'settled') settle();
        emit({ type: 'change' });
        continue;
      }
      return;
    }
  }

  function settle(): void {
    const r = round?.result;
    if (r) bankroll += r.totalWagered + r.roundNet;
  }

  /** Run one user command: serialise, mark busy, surface errors as events. */
  async function run(step: () => void | Promise<void>): Promise<void> {
    busy = true;
    try {
      await step();
      await pump();
    } catch (e) {
      busy = false;
      emit({ type: 'error', message: errorMessage(e) });
      throw e;
    }
    busy = false;
    emit({ type: 'change' });
  }

  const table: Table = {
    snapshot,

    subscribe(listener) {
      listeners.add(listener);
      if (startupOffline !== null) listener(snapshot(), { type: 'offline', reason: startupOffline });
      return () => { listeners.delete(listener); };
    },

    deal(bet) {
      if (busy || roundInProgress()) return Promise.reject(new Error('A round is already in progress'));
      if (!Number.isFinite(bet) || bet < minBet || bet > maxBet) {
        return Promise.reject(new Error(`Bet must be between ${minBet} and ${maxBet}`));
      }
      if (bet > bankroll) return Promise.reject(new Error('Bet is larger than the bankroll'));
      return run(async () => {
        emit({ type: 'change' }); // busy = true
        if (shoe.needsShuffle(rules.penetration)) {
          await withFallback(() => shoe.shuffle());
          counter.reset();
          emit({ type: 'shuffled', reason: 'cut' });
        }
        bankroll -= bet;
        round = startRound(rules, bet);
        seenEvents = 0;
        emit({ type: 'change' });
      });
    },

    insurance(take) {
      if (busy || !round || round.phase !== 'insurance') {
        return Promise.reject(new Error('Insurance is not on offer'));
      }
      const stake = round.initialBet / 2;
      if (take && bankroll < stake) return Promise.reject(new Error('Bankroll cannot cover insurance'));
      return run(() => {
        if (take) bankroll -= stake;
        round = applyInsurance(round!, take);
        feedCounter();
        if (round.phase === 'settled') settle();
      });
    },

    act(action) {
      if (busy || !round || round.phase !== 'player') return Promise.reject(new Error('No player action expected'));
      if (!filteredActions().includes(action)) return Promise.reject(new Error(`Action not allowed: ${action}`));
      return run(() => {
        const r = round!;
        if (action === 'double') bankroll -= r.hands[r.activeHand]!.bet;
        if (action === 'split') bankroll -= r.initialBet;
        round = applyAction(r, action);
        feedCounter();
        if (round.phase === 'settled') settle();
      });
    },

    resetBankroll() {
      if (busy || roundInProgress()) throw new Error('Cannot reset the bankroll during a round');
      bankroll = startingBankroll;
      emit({ type: 'change' });
    },
  };
  return table;
};

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
