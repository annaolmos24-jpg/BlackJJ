# 0002. Static multi-page site: index.html (Play) and lab.html (Lab)
Status: Accepted
Date: 2026-12-01

## Context
Two screens with no shared runtime state (Play has a bankroll, Lab has runs).
Netlify serves static files. Nothing is persisted across sessions.

## Decision
Two HTML entry points built by Vite's multi-page `rollupOptions.input`:
`index.html` -> `src/ui/play.ts`, `lab.html` -> `src/ui/lab.ts`. Each has one
`<div id="app">`. Navigation is plain links. Output is `dist/` with no server code.

## Alternatives
- Single-page app with a client router: more code, and needs a Netlify SPA
  redirect rule. No benefit for two independent screens.
- One page with tabs: forces both screens' code into one bundle and mixes their state.

## Consequences
- Good: each page loads only what it needs (Play never loads the simulator; Lab never loads ApiShoe).
- Good: no redirects needed on Netlify; any static host would work.
- Bad: shared header/nav is duplicated in two HTML files (acceptable for two pages).
