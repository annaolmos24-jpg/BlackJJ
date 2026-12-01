---
name: deploy-pipeline
description: Sets up Git-connected continuous deployment on Netlify with deploy previews. Use when connecting the GitHub repo or troubleshooting deploys.
metadata:
  owner: netlify-expert
---

# Deploy pipeline

Steps the user does in the Netlify UI (state them clearly):
1. Add new site → Import from Git → GitHub → choose the repo.
2. Production branch: `main`. Build settings come from `netlify.toml`.
3. Deploy previews for pull requests: on by default; branch deploys optional.
Then:
- Every push to `main` deploys production; PRs get a preview URL (hand it to Quinn for `deploy-smoke-test`).
- Rollback: Deploys → pick a previous deploy → "Publish deploy".
- Read failed builds from the deploy log; most failures are wrong publish dir, Node version, or missing build script.
