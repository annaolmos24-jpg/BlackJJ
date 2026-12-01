---
name: state-management
description: Manages client-side UI state and persistence for the game and lab. Use when wiring UI to the engine or saving settings.
metadata:
  owner: frontend-developer
---

# State management

- Single source of truth: the engine's round state; UI derives from it, never mutates it directly.
- Small store (plain object + subscribe) for UI-only state: settings, selected strategies, last results.
- Persist settings and recent results in localStorage under versioned keys (`bjlab:v1:settings`); handle corrupt data by resetting.
- No server state in the POC.
