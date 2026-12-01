---
name: poc-scoping
description: Defines the proof-of-concept scope as in, out and later. Use when starting the project or when a new feature request arrives.
metadata:
  owner: product-owner
---

# POC scoping

Produce `docs/product/poc-scope.md`:
- **Problem:** the user wants to test blackjack techniques cheaply.
- **Users:** the project owner (solo experimenter).
- **In:** the smallest set that proves the idea (play hands; simulate; compare; deploy).
- **Out:** explicitly excluded items.
- **Later:** parked ideas, linked to the roadmap.
- **Assumptions & risks:** e.g. Deck of Cards API uptime, latency per draw.

Rule of thumb: if removing a feature still proves the idea, it goes to Later.
