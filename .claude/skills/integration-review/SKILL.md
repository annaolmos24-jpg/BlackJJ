---
name: integration-review
description: Checks that outputs from different agents fit together before calling a milestone done. Use after parallel work merges.
metadata:
  owner: orchestrator
---

# Integration review

Check:
1. Names and types match across specs, interfaces and code (card shape, action names, rule flags).
2. The engine implements Dot's rules spec and the strategy module uses Harper's tables unchanged.
3. UI only calls the engine's public API.
4. Netlify config publishes what the build produces.
5. Quinn's tests run and pass; failures are assigned.
6. Docs updated (ADRs, specs, roster).

Output a pass/fail list with the owning agent for each failure.
