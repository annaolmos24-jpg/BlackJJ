# 0005. Strategy plugin contract: pure plugins, driver-owned count, registry by id
Status: Accepted
Date: 2026-12-01

## Context
The Lab compares `basic`, `mimic-dealer`, `hilo-basic` and `hilo-i18`
(strategies.md), and more systems come later. Strategies run inside a Worker,
so they cannot be passed through `postMessage`. Counting must follow
counting.md exactly (count on visibility, reset on shuffle, truncated TC).

## Decision
- `Strategy` (`src/strategy/types.ts`): `id`, `name`, `description`,
  `decide(obs): Action`, optional `bet(ctx)`, `wantsInsurance(obs)`,
  `observe(card)`, `reset()`.
- `Observation` carries the hand (cards, total, soft, isPair, pairRank,
  fromSplit, canDouble/canSplit/canSurrender), dealer upcard and its `RankKey`,
  rules, and **always** a `count` snapshot (running, true, decksRemaining).
- The **driver owns one Hi-Lo counter** fed by engine `cardVisible`/`holeRevealed`
  events and reset on shuffle. POC strategies are stateless; `observe`/`reset`
  are reserved for future custom counts.
- Strategies resolve D/Ds/P/Rh themselves using `can*` flags (strategies.md step 5).
  The engine's fallback for an illegal action (double/surrender/split -> hit,
  else stand) is a safety net; the sim counts it in `illegalActions`, which must be 0.
- Deviations follow deviations.json: a matched entry uses `play` or
  `otherwise`, never basic.
- Registry `src/strategy/index.ts` exports `STRATEGIES` and `getStrategy(id)`.
  The Lab lists the registry; `SimConfig` carries ids only.
- Harper's JSON is typed by shape in `strategy/types.ts` and imported via `src/specs.ts` (ADR 0008).

## Alternatives
- Each strategy keeps its own count via `observe`: duplicated counting logic per plugin and easy to desync from shuffles.
- Strategies as data only (tables): cannot express mimic-dealer or bet logic cleanly.

## Consequences
- Good: one counter implementation, tested once against counting.json test vectors.
- Good: strategies are pure functions, easy to unit-test from Observation fixtures.
- Bad: a future system with a different tag table needs the driver to run that counter; extend `Strategy` with an optional `countingSystem` id then (supersede this ADR).
