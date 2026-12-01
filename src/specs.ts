// The ONLY module that imports the spec JSON (ADR 0008). The files stay in
// docs/specs/ as the single source of truth; Vite bundles them at build time.
// Do not copy them into src/. Rules are `unknown` until parseHouseRules()
// validates them; strategy files are typed by shape (Harper owns the content).

import houseRulesJson from '../docs/specs/rules/house-rules.default.json';
import basicStrategyJson from '../docs/specs/strategy/basic-strategy.json';
import deviationsJson from '../docs/specs/strategy/deviations.json';
import countingJson from '../docs/specs/strategy/counting.json';
import betSpreadsJson from '../docs/specs/strategy/bet-spreads.json';

import type {
  BasicStrategyChart,
  BetSpreadsFile,
  CountingSystem,
  DeviationsFile,
} from './strategy/types';

/** Pass through parseHouseRules() before use. */
export const rawDefaultHouseRules: unknown = houseRulesJson;

export const basicStrategy = basicStrategyJson as BasicStrategyChart;
export const deviations = deviationsJson as DeviationsFile;
export const hiLo = countingJson as CountingSystem;
export const betSpreads = betSpreadsJson as BetSpreadsFile;
