---
name: agent-routing
description: Maps a task to the right specialist agent and resolves ownership conflicts. Use when deciding who should do a piece of work.
metadata:
  owner: orchestrator
---

# Agent routing

| Topic | Owner |
|---|---|
| Scope, stories, priorities, metrics | product-owner (Sterling) |
| Game rules, totals, dealer, payouts, rule edge cases | blackjack-rules-expert (Dot) |
| Player strategy, counting, betting, EV figures | blackjack-strategy-expert (Harper) |
| Structure, interfaces, stack, ADRs | architect (Bea) |
| Engine, shoes, API client, simulator, stats code | engine-developer (Rory) |
| Screens, charts, UI state, a11y code | frontend-developer (Juno) |
| Flows, layout, visual style, usability | ux-designer (Iris) |
| Anything Netlify | netlify-expert (Nettie) |
| Tests, verification, smoke tests | qa-engineer (Quinn) |
| Agents and skills themselves | meta-agent (Echo) |

Rules:
- One owner per task. Reviewers are named separately.
- Rules vs strategy: "what is allowed / what happens" = Dot; "what should the player do" = Harper.
- Design vs build: interfaces = Bea; implementation = Rory/Juno.
- If nobody fits, do not force it: ask Echo whether a new agent or skill is needed.
