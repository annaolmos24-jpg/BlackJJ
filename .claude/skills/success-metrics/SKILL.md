---
name: success-metrics
description: Defines measurable success criteria for the POC. Use when scoping or reviewing whether the POC worked.
metadata:
  owner: product-owner
---

# Success metrics

Pick 3–6 metrics, each with a target and how it is measured. Suggested:
- Correctness: 100% of Dot's scenario tests pass.
- Credibility: basic-strategy sim house edge within Harper's benchmark range over ≥1M hands.
- Speed: 100k simulated hands finish in under ~10s in a desktop browser.
- Usability: user can play a hand and run a comparison without instructions.
- Deploy: site live on Netlify with deploy previews working.
Save in `docs/product/success-metrics.md`.
