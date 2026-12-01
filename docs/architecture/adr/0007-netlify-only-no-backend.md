# 0007. Netlify-only static hosting, no backend
Status: Accepted
Date: 2026-12-01

## Context
CLAUDE.md: deploy to Netlify only; no backend, accounts or database without
Ace's approval. The POC has one user and nothing to store across sessions.

## Decision
Publish `dist/` from `npm run build` as static files on Netlify. No Netlify
Functions, Blobs, Identity or edge code. The only external call is the
browser's request to deckofcardsapi.com (public, no key, CORS-enabled). No
secrets, no environment variables. Nettie owns `netlify.toml` and `docs/deploy.md`.

## Alternatives
- Netlify Function proxy to the API: would hide CORS/latency issues but adds a
  server for no POC benefit; the LocalShoe fallback covers outages.
- Storing runs in Netlify Blobs: saved runs are Next and can use localStorage first.

## Consequences
- Good: free tier, nothing to operate, trivial rollback.
- Bad: no shared or saved results; accepted for the POC.
- If a server need appears later, it must be Netlify Functions/Blobs (roadmap), via a new ADR.
