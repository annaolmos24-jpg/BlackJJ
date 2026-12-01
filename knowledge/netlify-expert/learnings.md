# Nettie's learnings

Append dated entries: `- YYYY-MM-DD: <what was learned> (source)`.
- 2026-12-01: BlackJJ deploy is manual by the user (Git-connected from `main` recommended, drag-and-drop as fallback); Nettie writes `netlify.toml` + `docs/deploy.md` only, never deploys. (Ace task)
- 2026-12-01: CSP for BlackJJ must allow deckofcardsapi.com in connect-src and img-src, and worker-src 'self' blob: for the Lab worker. Keep script-src 'self' — HTML shells have no inline scripts. (Ace task)
- 2026-12-01: Gotcha: drag-and-drop deploys only see the dropped folder; copy netlify.toml into dist/ first. Whether Netlify Drop applies it is unverified — check headers and /lab in the smoke test. (own reasoning)
- 2026-12-01: Conflict: ADR 0007 calls the Deck of Cards API "CORS-enabled"; Ace's brief says unverified. docs/deploy.md treats it as unverified until a live smoke test. (ADR 0007 vs Ace)
