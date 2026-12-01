---
name: deploy-smoke-test
description: Smoke-tests a Netlify deploy (preview or production) right after it goes live. Use after every deploy.
metadata:
  owner: qa-engineer
---

# Deploy smoke test

On the deploy URL:
1. Page loads with HTTP 200, no console errors.
2. Assets load (no 404s); card images from deckofcardsapi.com load.
3. Deal one hand via the live API.
4. Run a 10k-hand simulation in the lab.
5. Headers from `netlify.toml` present.
Report pass/fail with the deploy URL and deploy ID; on failure recommend rollback to Nettie.
