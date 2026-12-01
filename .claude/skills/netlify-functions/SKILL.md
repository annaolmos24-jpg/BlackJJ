---
name: netlify-functions
description: Adds Netlify Functions (serverless) only when the POC truly needs server-side code, such as caching or proxying the Deck of Cards API. Use when a server-side need is identified.
metadata:
  owner: netlify-expert
---

# Netlify Functions

Default: **not needed** — the browser calls the Deck of Cards API directly.
Justified uses: proxy/cache the API, hide a future secret, server-side result storage.
```ts
// netlify/functions/deck.mts
export default async (req: Request) => {
  const url = new URL(req.url);
  const r = await fetch(`https://deckofcardsapi.com/api/deck/${url.searchParams.get('path') ?? 'new/shuffle/?deck_count=6'}`);
  return new Response(await r.text(), { headers: { 'content-type': 'application/json' } });
};
export const config = { path: '/api/deck' };
```
Validate inputs (never proxy arbitrary URLs). Test with `netlify dev`. Mind free-tier invocation limits.
