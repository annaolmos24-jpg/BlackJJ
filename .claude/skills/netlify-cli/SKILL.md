---
name: netlify-cli
description: Uses the Netlify CLI for local dev, linking and manual deploys. Use when running the site locally like Netlify or deploying without Git.
metadata:
  owner: netlify-expert
---

# Netlify CLI

```bash
npm install -g netlify-cli   # or: npx netlify-cli <command>
netlify login
netlify init                 # create + connect a site, or: netlify link
netlify dev                  # local server with Netlify redirects/functions/env
netlify build                # run the build like Netlify does
netlify deploy               # draft deploy → unique preview URL
netlify deploy --prod        # production (only with user approval)
netlify env:set KEY value    # env vars
netlify status
```
Non-interactive use needs `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` — the user must create the token; never commit it.
