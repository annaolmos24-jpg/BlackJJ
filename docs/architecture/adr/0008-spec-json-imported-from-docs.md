# 0008. Spec JSON is imported in place from docs/specs/ via src/specs.ts
Status: Accepted
Date: 2026-12-01

## Context
Dot's `house-rules.default.json` and Harper's strategy JSON are the source of
truth (CLAUDE.md). The code needs them at build time. Copies drift.

## Decision
Import the files where they live, e.g.
`import basicStrategyJson from '../docs/specs/strategy/basic-strategy.json'`,
**only in `src/specs.ts`**. Everything else imports from `src/specs.ts`.
House rules are exported as `unknown` and must go through `parseHouseRules()`.
Strategy files are cast to the shapes in `src/strategy/types.ts`.
`tsconfig` has `resolveJsonModule`; Vite bundles the JSON, also into the worker.
Nothing is copied into `src/data/`.

## Alternatives
- Copy into `src/data/`: decouples code from docs, but two copies of every table; a fix to one silently misses the other.
- Fetch at runtime: needs the files in `public/`, adds async loading and a failure mode.

## Consequences
- Good: when Harper or Dot edit a table, the next build uses it.
- Bad: a shape change in a spec file can break the build. Casts do not deep-check
  values, so Rory's loaders should validate (rules via `parseHouseRules`; charts
  by a unit test that every cell is a known code).
- If `docs/` ever moves out of the Vite root, switch to copying (new ADR).
