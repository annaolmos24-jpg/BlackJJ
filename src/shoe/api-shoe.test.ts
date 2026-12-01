import { describe, expect, it } from 'vitest';
import { createApiShoe } from './api-shoe';
import { API_BASE } from './types';

type Handler = (url: string) => unknown;

function fakeFetch(handler: Handler, calls: string[] = []): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const body = handler(url);
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

const apiCard = (code: string, value: string, suit: string) => ({
  code, value, suit, image: `https://deckofcardsapi.com/static/img/${code}.png`,
  images: { svg: `https://deckofcardsapi.com/static/img/${code}.svg`, png: `https://deckofcardsapi.com/static/img/${code}.png` },
});

describe('ApiShoe', () => {
  it('creates a shoe, draws in one call per draw, reshuffles', async () => {
    const calls: string[] = [];
    let remaining = 312;
    const shoe = await createApiShoe({
      decks: 6,
      fetchFn: fakeFetch((url) => {
        if (url.includes('/new/shuffle/')) return { success: true, deck_id: 'abc', shuffled: true, remaining };
        if (url.includes('/draw/')) {
          remaining -= 2;
          return { success: true, deck_id: 'abc', remaining, cards: [apiCard('0H', '10', 'HEARTS'), apiCard('AS', 'ACE', 'SPADES')] };
        }
        if (url.endsWith('/shuffle/')) { remaining = 312; return { success: true, deck_id: 'abc', remaining }; }
        throw new Error(url);
      }, calls),
    });
    expect(calls[0]).toBe(`${API_BASE}/new/shuffle/?deck_count=6`);
    const got = await shoe.draw(2);
    expect(got.map((c) => c.value)).toEqual(['10', 'ACE']);
    expect(calls[1]).toBe(`${API_BASE}/abc/draw/?count=2`);
    expect(shoe.remaining()).toBe(310);
    expect(shoe.dealtSinceShuffle()).toBe(2);
    await shoe.shuffle();
    expect(shoe.remaining()).toBe(312);
  });

  it('times out with ShoeError timeout via AbortController', async () => {
    const hang: typeof fetch = ((_u: RequestInfo | URL, init?: RequestInit) =>
      new Promise((_res, rej) => {
        init?.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')));
      })) as typeof fetch;
    await expect(createApiShoe({ decks: 6, timeoutMs: 20, fetchFn: hang })).rejects.toMatchObject({ code: 'timeout' });
  });

  it('maps a network failure, HTTP error and success:false to typed errors', async () => {
    const boom = (() => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch;
    await expect(createApiShoe({ decks: 6, fetchFn: boom })).rejects.toMatchObject({ code: 'network' });
    const http500 = (() => Promise.resolve(new Response('x', { status: 500 }))) as typeof fetch;
    await expect(createApiShoe({ decks: 6, fetchFn: http500 })).rejects.toMatchObject({ code: 'network' });
    const nope = fakeFetch(() => ({ success: false, error: 'nope' }));
    await expect(createApiShoe({ decks: 6, fetchFn: nope })).rejects.toMatchObject({ code: 'api' });
  });

  it('throws exhausted before drawing more than remain', async () => {
    const shoe = await createApiShoe({
      decks: 1,
      fetchFn: fakeFetch(() => ({ success: true, deck_id: 'x', remaining: 1 })),
    });
    await expect(shoe.draw(2)).rejects.toMatchObject({ code: 'exhausted' });
  });
});
