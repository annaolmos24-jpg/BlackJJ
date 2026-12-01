---
name: e2e-testing
description: Runs end-to-end browser tests of the table and lab using Playwright. Use before a milestone or deploy.
metadata:
  owner: qa-engineer
---

# E2E testing

- Playwright against `npm run preview` or `netlify dev`.
- Flows: load → deal → play a hand to settlement → new round; lab: choose two strategies → run 10k hands → results table and chart render.
- Mock deckofcardsapi.com with route interception for deterministic runs; one optional test against the live API.
- Check keyboard-only play and the live-region announcements. Pass `--trace off` unless debugging.
