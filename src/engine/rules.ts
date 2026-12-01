// parseHouseRules: validate raw JSON against house-rules.md section 1.
// Rejects unknown keys, missing keys and out-of-range values. Never clamps.

import type { HouseRules, ParseHouseRules } from './types';

type Check = (v: unknown) => boolean;

const isBool: Check = (v) => typeof v === 'boolean';
const intIn = (lo: number, hi: number): Check => (v) =>
  typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const oneOf = (...allowed: readonly unknown[]): Check => (v) => allowed.includes(v);

const CHECKS: Readonly<Record<keyof HouseRules, { check: Check; allowed: string }>> = {
  decks: { check: intIn(1, 8), allowed: 'integer 1-8' },
  dealerHitsSoft17: { check: isBool, allowed: 'boolean' },
  blackjackPayout: { check: oneOf(1.5, 1.2, 1.0), allowed: '1.5 | 1.2 | 1.0' },
  dealerPeeks: { check: isBool, allowed: 'boolean' },
  doubleOn: { check: oneOf('any2', '9-11', '10-11'), allowed: '"any2" | "9-11" | "10-11"' },
  doubleAfterSplit: { check: isBool, allowed: 'boolean' },
  maxSplitHands: { check: intIn(1, 4), allowed: 'integer 1-4' },
  resplitAces: { check: isBool, allowed: 'boolean' },
  hitSplitAces: { check: isBool, allowed: 'boolean' },
  surrender: { check: oneOf('none', 'late'), allowed: '"none" | "late"' },
  insurance: { check: isBool, allowed: 'boolean' },
  penetration: {
    check: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0.5 && v <= 0.9,
    allowed: 'number 0.50-0.90',
  },
};

export const RULE_KEYS = Object.keys(CHECKS) as readonly (keyof HouseRules)[];

export const parseHouseRules: ParseHouseRules = (raw: unknown): HouseRules => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('House rules must be a JSON object');
  }
  const obj = raw as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!(key in CHECKS)) throw new Error(`Unknown house rule key: "${key}"`);
  }
  const out: Record<string, unknown> = {};
  for (const key of RULE_KEYS) {
    if (!(key in obj)) throw new Error(`Missing house rule: "${key}"`);
    const v = obj[key];
    const { check, allowed } = CHECKS[key];
    if (!check(v)) throw new Error(`Bad value for "${key}": ${JSON.stringify(v)} (allowed: ${allowed})`);
    out[key] = v;
  }
  return Object.freeze(out) as unknown as HouseRules;
};
