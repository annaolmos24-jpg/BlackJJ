---
name: netlify-config
description: Writes and maintains netlify.toml for the static site (build command, publish directory, headers, redirects). Use when setting up or changing Netlify build configuration.
metadata:
  owner: netlify-expert
---

# netlify.toml

```toml
[build]
  command = "npm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "20"

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"

# Only for a single-page app with client-side routing:
# [[redirects]]
#   from = "/*"
#   to = "/index.html"
#   status = 200
```
If adding a Content-Security-Policy, allow `connect-src https://deckofcardsapi.com` and `img-src https://deckofcardsapi.com`. Keep the file at repo root; settings in the file override the Netlify UI.
