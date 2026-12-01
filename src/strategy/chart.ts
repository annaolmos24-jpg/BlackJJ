// Harper's lookup algorithm (strategies.md "Lookup algorithm") with the
// optional Illustrious 18 overlay (deviations.json).
//
// Orchestrator decision (2026-12-01): pair deviations apply only to an
// UNSPLIT original pair (deviations.json "matching" wins over strategies.md).
// A matched deviation uses `play` or `otherwise`, never basic.

import type { Action, RankKey } from '../engine/types';
import type {
  BasicStrategyChart,
  BetSpreadsFile,
  ChartCode,
  Deviation,
  DeviationCode,
  DeviationsFile,
  Observation,
} from './types';

export interface DeviationIndex {
  readonly insurance: Deviation | undefined;
  readonly byKey: ReadonlyMap<string, Deviation>;
}

const pairKey = (rank: RankKey, up: RankKey) => `pair:${rank}:${up}`;
const hardKey = (total: number, up: RankKey) => `hard:${total}:${up}`;

export function indexDeviations(file: DeviationsFile): DeviationIndex {
  const byKey = new Map<string, Deviation>();
  let insurance: Deviation | undefined;
  for (const d of file.deviations) {
    if (d.hand.type === 'insurance') insurance = d;
    else if (d.hand.type === 'pair') byKey.set(pairKey(d.hand.rank, d.upcard), d);
    else byKey.set(hardKey(d.hand.total, d.upcard), d);
  }
  return { insurance, byKey };
}

/** `play` if the index condition holds at this TC, else `otherwise`. */
export function deviationCode(d: Deviation, tc: number): DeviationCode {
  const holds = d.direction === 'gte' ? tc >= d.index : tc <= d.index;
  return holds ? d.play : d.otherwise;
}

/** Step 5: resolve a chart code to an action using the hand's can* flags. */
function resolve(code: DeviationCode, obs: Observation): Action {
  const h = obs.hand;
  switch (code) {
    case 'H': return 'hit';
    case 'S': return 'stand';
    case 'D': return h.canDouble ? 'double' : 'hit';
    case 'Ds': return h.canDouble ? 'double' : 'stand';
    case 'Rh': return h.canSurrender ? 'surrender' : 'hit';
    case 'P': return h.canSplit ? 'split' : 'hit'; // not reached: P is only resolved when canSplit
    default: throw new Error(`Code ${code} is not a play code`);
  }
}

/**
 * Chart decision for basic / hilo-* strategies.
 * `devs` = null for basic play; the I18 index for hilo-i18.
 */
export function chartDecision(
  obs: Observation,
  chart: BasicStrategyChart,
  devs: DeviationIndex | null,
): Action {
  const h = obs.hand;
  const up = obs.dealerUpKey;
  const tc = obs.count.true;

  // 2. Surrender (rules allow late surrender; two-card, unsplit, non-pair hard 15/16).
  if (h.canSurrender && !h.soft && !h.isPair && (h.total === 15 || h.total === 16)) {
    const code = chart.surrender[String(h.total)]?.[up];
    if (code === 'Rh') return 'surrender';
  }

  // 3. Pairs (only if a split is allowed for this hand).
  if (h.isPair && h.canSplit && h.pairRank) {
    if (devs && !h.fromSplit) {
      const d = devs.byKey.get(pairKey(h.pairRank, up));
      if (d) {
        const code = deviationCode(d, tc);
        return code === 'P' ? 'split' : resolve(code, obs);
      }
    }
    if (chart.pair[h.pairRank]?.[up] === 'P') return 'split';
  }

  // 4. Totals.
  let code: ChartCode;
  if (h.soft) {
    if (h.total <= 12) {
      // Soft 12 = A,A that cannot be split: hit. A split ace that may only stand/resplit
      // cannot hit, so it stands.
      return h.fromSplit && isSplitAceLocked(obs) ? 'stand' : 'hit';
    }
    code = (chart.soft[String(h.total)]?.[up] ?? 'S') as ChartCode;
  } else {
    if (devs) {
      const d = devs.byKey.get(hardKey(h.total, up));
      if (d) return resolve(deviationCode(d, tc), obs);
    }
    if (h.total < 5) code = 'H';
    else if (h.total >= 17) code = 'S';
    else code = (chart.hard[String(h.total)]?.[up] ?? 'H') as ChartCode;
  }
  return resolve(code, obs);
}

/**
 * A split-ace hand under hitSplitAces=false is only ever active when it holds
 * A-A and a resplit is allowed; its legal set is {stand, split}.
 */
function isSplitAceLocked(obs: Observation): boolean {
  return !obs.rules.hitSplitAces && obs.hand.pairRank === 'A';
}

/** Initial bet in units for a spread and integer TC (bet-spreads.json). */
export function betForTrueCount(spreads: BetSpreadsFile, spreadId: string, tc: number): number {
  const spread = spreads.spreads[spreadId];
  if (!spread) throw new Error(`Unknown bet spread: ${spreadId}`);
  for (const t of spread.tiers) {
    if ((t.minTc === null || tc >= t.minTc) && (t.maxTc === null || tc <= t.maxTc)) return t.units;
  }
  throw new Error(`No tier in ${spreadId} for TC ${tc}`);
}
