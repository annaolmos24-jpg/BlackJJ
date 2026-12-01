// ApiShoe: Deck of Cards API client (ADR 0004, docs/deck-of-cards-api.md).
// One HTTP call per draw; every request has a timeout via AbortController.
// The only module in the app that calls fetch. Never used by the simulator.

import type { Card } from '../engine/types';
import { isCardSuit, isCardValue } from './cards';
import { API_BASE, API_TIMEOUT_MS, ShoeError, type CreateApiShoe, type Shoe } from './types';

interface ApiResponse {
  success?: boolean;
  deck_id?: string;
  remaining?: number;
  cards?: unknown[];
  error?: string;
}

function toCard(raw: unknown): Card {
  const c = raw as Partial<Card> | null;
  if (!c || typeof c.code !== 'string' || !isCardValue(c.value) || !isCardSuit(c.suit)) {
    throw new ShoeError('api', `Unexpected card from API: ${JSON.stringify(raw)}`);
  }
  const card: { -readonly [K in keyof Card]: Card[K] } = { code: c.code, value: c.value, suit: c.suit };
  if (typeof c.image === 'string') card.image = c.image;
  if (c.images && typeof c.images.svg === 'string' && typeof c.images.png === 'string') {
    card.images = { svg: c.images.svg, png: c.images.png };
  }
  return card;
}

export const createApiShoe: CreateApiShoe = async (opts) => {
  const { decks } = opts;
  const timeoutMs = opts.timeoutMs ?? API_TIMEOUT_MS;
  const fetchFn: typeof fetch = opts.fetchFn ?? ((input, init) => fetch(input, init));
  if (!Number.isInteger(decks) || decks < 1) throw new Error(`ApiShoe: bad decks ${decks}`);
  const totalCards = decks * 52;

  async function request(path: string): Promise<ApiResponse> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      let res: Response;
      try {
        res = await fetchFn(`${API_BASE}/${path}`, { signal: ctrl.signal });
      } catch (e) {
        if (ctrl.signal.aborted) throw new ShoeError('timeout', `Deck API timed out after ${timeoutMs} ms`);
        throw new ShoeError('network', `Deck API unreachable: ${(e as Error)?.message ?? String(e)}`);
      }
      if (!res.ok) throw new ShoeError('network', `Deck API HTTP ${res.status}`);
      let body: ApiResponse;
      try {
        body = (await res.json()) as ApiResponse;
      } catch {
        if (ctrl.signal.aborted) throw new ShoeError('timeout', `Deck API timed out after ${timeoutMs} ms`);
        throw new ShoeError('api', 'Deck API returned invalid JSON');
      }
      return body;
    } finally {
      clearTimeout(timer);
    }
  }

  const created = await request(`new/shuffle/?deck_count=${decks}`);
  if (!created.success || typeof created.deck_id !== 'string') {
    throw new ShoeError('api', `Deck API could not create a shoe: ${created.error ?? 'unknown error'}`);
  }
  const deckId = created.deck_id;
  let remaining = typeof created.remaining === 'number' ? created.remaining : totalCards;

  const shuffleAll = async (): Promise<void> => {
    const r = await request(`${deckId}/shuffle/`);
    if (!r.success) throw new ShoeError('api', `Deck API shuffle failed: ${r.error ?? 'unknown error'}`);
    remaining = typeof r.remaining === 'number' ? r.remaining : totalCards;
  };

  const shoe: Shoe = {
    kind: 'api',
    totalCards,
    remaining: () => remaining,
    dealtSinceShuffle: () => totalCards - remaining,
    needsShuffle: (penetration) => totalCards - remaining >= Math.floor(penetration * totalCards),
    async draw(n = 1) {
      if (remaining < n) throw new ShoeError('exhausted', `ApiShoe: ${remaining} card(s) left, need ${n}`);
      const r = await request(`${deckId}/draw/?count=${n}`);
      if (!r.success) {
        if (typeof r.remaining === 'number') remaining = r.remaining;
        if (remaining < n) throw new ShoeError('exhausted', r.error ?? 'Not enough cards');
        throw new ShoeError('api', `Deck API draw failed: ${r.error ?? 'unknown error'}`);
      }
      const cards = (r.cards ?? []).map(toCard);
      if (cards.length !== n) throw new ShoeError('api', `Deck API returned ${cards.length} card(s), asked for ${n}`);
      remaining = typeof r.remaining === 'number' ? r.remaining : remaining - n;
      return cards;
    },
    shuffle: shuffleAll,
    // Approximation (ADR 0004): shuffle/ returns every card, including those on the table.
    reshuffleExcept: async () => { await shuffleAll(); },
  };
  return shoe;
};
