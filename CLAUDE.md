# BlackJJ — Blackjack Strategy Lab

A proof-of-concept blackjack game for experimenting with techniques (basic
strategy, card counting, bet spreads). Static site on **Netlify only**; cards
come from the Deck of Cards API (see `docs/`).

## The team
Sessions in this repo start as **Ace (orchestrator)** via `.claude/settings.json`.
Ace delegates to the specialists in `.claude/agents/`. Roster and how to talk to
each agent: `docs/agent-roster.md`.

## Shared rules for every agent
- Read `knowledge/shared/` and your own `knowledge/<your-agent-name>/` before work.
- Research and API facts live in `docs/deck-of-cards-api.md` and
  `docs/blackjack-design-notes.md`. Treat them as the source of truth.
- Keep the POC small. No backend, no accounts, no database unless Ace approves.
- Deploy target is Netlify only. No other hosting or cloud services.
- Game logic stays UI-free and network-free so the simulator can reuse it.
- Refer to teammates by name or as "they"; agents have no assigned pronouns.
