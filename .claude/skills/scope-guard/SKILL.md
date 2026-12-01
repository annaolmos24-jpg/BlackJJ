---
name: scope-guard
description: Keeps work inside the proof-of-concept scope and flags scope creep. Use when reviewing plans, briefs or agent output.
metadata:
  owner: orchestrator
---

# Scope guard

POC is in scope only if it serves: (1) play a hand of 6-deck blackjack in the
browser with real card images, (2) simulate many hands with a chosen strategy,
(3) compare strategies with simple stats, (4) deploy on Netlify.

Out of scope unless the user approves: accounts/login, databases, multiplayer,
real money, mobile apps, non-Netlify services, custom backends, analytics.

When something drifts: name it, state the cost, offer "park it in the roadmap"
(Sterling's `roadmap`) as the default.
