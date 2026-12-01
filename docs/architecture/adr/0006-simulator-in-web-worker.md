# 0006. Simulator runs in a Web Worker, chunked, seeded
Status: Accepted
Date: 2026-12-01

## Context
S-05/M3: 100k rounds per strategy in under 10 s, progress at least once per
second, cancel within 1 s, page stays responsive. S-07: same seed, same table.
No network in the sim.

## Decision
- `sim/runner.ts`: `runSimulation(config, hooks)`, pure and DOM-free, runs each
  strategy in turn on a fresh `LocalShoe` with the **same seed** (common random
  numbers). Works in chunks of about 5,000 rounds, all synchronous
  (`drawSync`); between chunks it reports progress (at most every 250 ms) and
  yields one macrotask so cancel messages arrive.
- `sim/worker.ts`: adapter that maps `SimRequest`/`SimResponse` messages to the runner.
- `sim/client.ts`: `startSimulation(config, onProgress) -> { result, cancel }`.
  It creates a module Worker via `new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })`,
  one per run, and terminates it afterwards. Cancel returns partial stats with `status: 'cancelled'`.
- Messages are plain data (ids, numbers, rules object). No functions.
- Stats: Welford running mean/variance of per-round net. `edgePerInitial` primary, `edgePerWagered` secondary.

## Alternatives
- Main thread with `setTimeout` chunks: freezes the page between chunks and competes with rendering.
- One worker per strategy in parallel: faster on multi-core, but more coordination; revisit if M3 is missed.
- Terminate the worker to cancel: loses partial results.

## Consequences
- Good: runner is testable headless in Vitest (Quinn's M2 checks need no browser).
- Good: reproducible: (seed, config) fully determines the result.
- Bad: `bankroll` in `BetContext` is unbounded in the sim (no ruin) for the POC; risk-of-ruin is Next.
