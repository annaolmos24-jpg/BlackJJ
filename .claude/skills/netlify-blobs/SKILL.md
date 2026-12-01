---
name: netlify-blobs
description: Uses Netlify Blobs for simple server-side key/value storage if the POC ever needs to save results beyond the browser. Use only when localStorage is not enough.
metadata:
  owner: netlify-expert
---

# Netlify Blobs

Default: **not needed** — use localStorage. Use Blobs only if results must be shared across devices.
```ts
import { getStore } from '@netlify/blobs';
export default async (req: Request) => {
  const store = getStore('sim-results');
  if (req.method === 'POST') { const body = await req.json(); const id = crypto.randomUUID(); await store.setJSON(id, body); return Response.json({ id }); }
  const id = new URL(req.url).searchParams.get('id');
  return Response.json(id ? await store.get(id, { type: 'json' }) : null);
};
```
Accessed from Functions; no extra setup on Netlify. Validate size and shape of stored data; no personal data.
