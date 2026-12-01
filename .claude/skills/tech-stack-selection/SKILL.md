---
name: tech-stack-selection
description: Recommends the technology stack within the Netlify-only constraint. Use when choosing languages, build tools, test tools or libraries.
metadata:
  owner: architect
---

# Tech stack selection

Recommended POC stack:
- **Language:** TypeScript (types catch rule-spec mismatches); plain JS acceptable if the user prefers.
- **Build:** Vite → static `dist/` (Netlify publishes it).
- **UI:** vanilla TS + small components, or a light framework only if justified.
- **Charts:** a small library (e.g. Chart.js) or hand-rolled SVG.
- **Tests:** Vitest (unit), Playwright (e2e).
- **Runtime:** browser only; Web Worker for simulation.
- **Hosting:** Netlify; Functions/Blobs only if a server-side need appears.
Criteria: fewest dependencies, runs offline except ApiShoe, deploys as static files. Record the choice in an ADR.
