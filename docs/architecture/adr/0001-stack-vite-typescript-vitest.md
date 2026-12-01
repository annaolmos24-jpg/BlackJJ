# 0001. Stack: Vite + TypeScript + Vitest, vanilla DOM
Status: Accepted
Date: 2026-12-01

## Context
A one-person POC, built today by two developers working in parallel, deployed
as static files to Netlify. The rules spec has many enumerated flags
(`doubleOn`, `surrender`, payouts) that are easy to mistype. The UI is two
small screens: a table and a lab form with a results table.

## Decision
- TypeScript (strict, ES2022) for all source, including types for the spec JSON.
- Vite for dev server and build to `dist/`.
- Vitest for unit tests (same transform pipeline as Vite, no extra config).
- No UI framework: vanilla TS DOM code with small render functions.
- devDependencies are exactly `vite`, `typescript`, `vitest`. No runtime dependencies.
- Scripts: `dev`, `build` (`tsc --noEmit && vite build`), `preview`, `test` (`vitest run`).

## Alternatives
- Plain JS: faster to start, but loses compile-time checks on rule/strategy shapes.
- React/Svelte/Vue: nicer state handling, but adds dependencies and build
  concepts for two simple screens. The Table already emits snapshots, so a
  render-from-snapshot loop in vanilla TS is enough.
- Jest: needs separate TS transform config. Playwright e2e: deferred (Quinn may add later with Ace's approval).
- Chart library: none for the POC (results are a table; charts are Later).

## Consequences
- Good: zero runtime deps, fast builds, one toolchain for app and tests.
- Bad: no component model; Juno keeps rendering code disciplined by hand.
- Note: `npm install` resolved TypeScript 7.x, Vite 8.x, Vitest 5.x (2026-12-01). If a tool misbehaves, pin versions instead of adding new tools.
- `vitest run` exits non-zero while there are no test files; Rory's first tests fix that.
