# Bea's learnings

Append dated entries: `- YYYY-MM-DD: <what was learned> (source)`.
- 2026-12-01: Engine is a pure sync state machine with `needCards`; drivers (game/table async, sim/runner sync) feed cards. This is what makes the LocalShoe sync fast path possible without an async engine. (ADR 0003)
- 2026-12-01: Spec JSON is imported in place from docs/specs/ only via src/specs.ts; never copy into src/. (ADR 0008)
- 2026-12-01: Sterling defines edge as net/wagered, Harper's benchmarks use net/initial bet. Sim reports both; edgePerInitial is primary. Watch for this mismatch in future specs.
- 2026-12-01: npm resolved TypeScript 7.0, Vite 8.4, Vitest 5.1. tsconfig with lib DOM + WebWorker together compiles fine with skipLibCheck. `vitest run` fails with no test files.
- 2026-12-01: Engine legal actions ignore bankroll; Table filters double/split/insurance by bankroll and exposes snapshot.legalActions for the UI.
