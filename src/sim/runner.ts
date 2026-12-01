// runSimulation (ADR 0006): pure, DOM-free, sync inside chunks.
// Each strategy runs on a fresh LocalShoe with the SAME seed (common random numbers).

import { applyAction, applyCards, applyInsurance, startRound } from '../engine/index';
import type { RoundState } from '../engine/types';
import { createLocalShoe } from '../shoe/local-shoe';
import { ShoeError, type SyncShoe } from '../shoe/types';
import { createHiLoCounter, type HiLoCounter } from '../strategy/count';
import { getStrategy } from '../strategy/index';
import { toObservation } from '../strategy/observation';
import type { Strategy } from '../strategy/types';
import { createStats, type StatsAccumulator } from './stats';
import type { RunSimulation, SimConfig, SimResult, StrategyStats } from './types';

export const CHUNK_ROUNDS = 5000;
const DEFAULT_PROGRESS_MS = 250;

const now = (): number =>
  typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();

const yieldMacrotask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Play one round to settlement, synchronously. Feeds visible cards to the
 * counter. Exported for tests (and for Quinn's headless checks).
 */
export function playRoundSync(
  state: RoundState,
  shoe: SyncShoe,
  counter: HiLoCounter,
  strategy: Strategy,
  onEmergencyShuffle?: () => void,
): RoundState {
  let s = state;
  let seen = 0;
  while (s.phase !== 'settled') {
    if (s.needCards > 0) {
      let cards;
      try {
        cards = shoe.drawSync(s.needCards);
      } catch (e) {
        if (!(e instanceof ShoeError) || e.code !== 'exhausted') throw e;
        // Rules spec 2 (emergency): reshuffle everything not on the table, reset the count.
        shoe.reshuffleExceptSync(s.cardsConsumed);
        counter.reset();
        onEmergencyShuffle?.();
        cards = shoe.drawSync(s.needCards);
      }
      s = applyCards(s, cards);
    } else if (s.phase === 'insurance') {
      const take = strategy.wantsInsurance
        ? strategy.wantsInsurance(toObservation(s, counter.snapshot(shoe.remaining())))
        : false;
      s = applyInsurance(s, take);
    } else if (s.phase === 'player') {
      s = applyAction(s, strategy.decide(toObservation(s, counter.snapshot(shoe.remaining()))));
    } else {
      throw new Error(`playRoundSync: stuck in phase ${s.phase}`);
    }
    const ev = s.events;
    for (; seen < ev.length; seen++) {
      const e = ev[seen]!;
      if (e.type === 'cardVisible' || e.type === 'holeRevealed') counter.observe(e.card);
    }
  }
  return s;
}

export const runSimulation: RunSimulation = async (config, hooks = {}) => {
  validateConfig(config);
  const t0 = now();
  const progressMs = config.progressIntervalMs ?? DEFAULT_PROGRESS_MS;
  const { rules, rounds, seed } = config;
  const ids = config.strategyIds;
  const strategies = ids.map(getStrategy); // throws on an unknown id before any work
  const done: StrategyStats[] = [];
  let lastProgress = -Infinity;
  let cancelled = false;

  for (let si = 0; si < strategies.length && !cancelled; si++) {
    const strategy = strategies[si]!;
    strategy.reset?.();
    const shoe = createLocalShoe({ decks: rules.decks, seed });
    const counter = createHiLoCounter();
    const stats: StatsAccumulator = createStats(rounds);
    const onShuffle = () => stats.addShuffle();
    let r = 0;

    const report = (force: boolean) => {
      const t = now();
      if (!hooks.onProgress || (!force && t - lastProgress < progressMs)) return;
      lastProgress = t;
      hooks.onProgress({
        strategyId: strategy.id,
        strategyIndex: si,
        roundsDone: r,
        roundsTotal: rounds,
        overall: (si * rounds + r) / (strategies.length * rounds),
        elapsedMs: t - t0,
      });
    };

    while (r < rounds) {
      const end = Math.min(rounds, r + CHUNK_ROUNDS);
      for (; r < end; r++) {
        if (shoe.needsShuffle(rules.penetration)) {
          shoe.shuffleSync();
          counter.reset();
          stats.addShuffle();
        }
        const tc = counter.snapshot(shoe.remaining()).true;
        const bet = strategy.bet ? strategy.bet({ trueCount: tc, bankroll: Infinity, unit: 1 }) : 1;
        const sitOut = !(bet > 0);
        const final = playRoundSync(startRound(rules, sitOut ? 1 : bet), shoe, counter, strategy, onShuffle);
        stats.add(final, !sitOut);
      }
      report(r === rounds);
      if (r < rounds) {
        await yieldMacrotask();
        if (hooks.shouldCancel?.()) { cancelled = true; break; }
      }
    }
    done.push(stats.finish(strategy.id, strategy.name));
    if (!cancelled && si < strategies.length - 1) {
      await yieldMacrotask();
      if (hooks.shouldCancel?.()) cancelled = true;
    }
  }

  const result: SimResult = {
    config,
    status: cancelled ? 'cancelled' : 'complete',
    elapsedMs: now() - t0,
    strategies: done,
  };
  return result;
};

function validateConfig(c: SimConfig): void {
  if (!Array.isArray(c.strategyIds) || c.strategyIds.length === 0) throw new Error('SimConfig: no strategies');
  if (!Number.isInteger(c.rounds) || c.rounds < 1) throw new Error(`SimConfig: bad rounds ${c.rounds}`);
  if (!Number.isInteger(c.seed) || c.seed < 0 || c.seed > 0xffffffff) throw new Error(`SimConfig: seed must be uint32, got ${c.seed}`);
}
