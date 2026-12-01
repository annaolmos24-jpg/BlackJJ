---
name: env-and-domains
description: Manages Netlify environment variables, custom domains and HTTPS. Use when configuring site settings beyond the build.
metadata:
  owner: netlify-expert
---

# Env vars and domains

- Env vars: Site configuration → Environment variables, or `netlify env:set`. Scope per context (production, deploy-preview, branch). Client-side code only sees vars baked in at build (e.g. `VITE_*`) — never put secrets there.
- POC needs no secrets (the Deck of Cards API has no key).
- Domain: the free `*.netlify.app` subdomain is enough for the POC; rename the site for a nicer URL. Custom domain: Domain management → Add domain → follow DNS steps. HTTPS certificates are provisioned automatically.
