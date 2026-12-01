// Default house rules for both pages. Owner: Juno.
//
// CONTRACT GAP (flagged to Bea/Rory): Table and SimConfig both need a
// validated HouseRules, but nothing outside src/engine exports one, and the
// import table in docs/architecture/overview.md says ui/ must not import
// engine functions. This is the ONLY place ui/ touches an engine function,
// and only to validate config. Swap for a DEFAULT_RULES export when one exists.

import type { HouseRules } from '../engine/types';
import { parseHouseRules } from '../engine/index';
import { rawDefaultHouseRules } from '../specs';

export const DEFAULT_RULES: HouseRules = parseHouseRules(rawDefaultHouseRules);

/** One-line summary, e.g. "6 decks, S17, DAS, 3:2, peek, no surrender, 75% penetration". */
export function describeRules(r: HouseRules): string {
  const payout = r.blackjackPayout === 1.5 ? '3:2' : r.blackjackPayout === 1.2 ? '6:5' : '1:1';
  return [
    `${r.decks} deck${r.decks === 1 ? '' : 's'}`,
    r.dealerHitsSoft17 ? 'H17' : 'S17',
    r.doubleAfterSplit ? 'DAS' : 'no DAS',
    `blackjack pays ${payout}`,
    r.dealerPeeks ? 'dealer peeks' : 'no peek',
    r.surrender === 'late' ? 'late surrender' : 'no surrender',
    `${Math.round(r.penetration * 100)}% penetration`,
  ].join(', ');
}
