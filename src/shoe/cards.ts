// Card construction in the Deck of Cards API shape (docs/deck-of-cards-api.md).
import type { Card, CardSuit, CardValue } from '../engine/types';
import { CARD_IMAGE_BASE } from './types';

const VALUE_BY_CHAR: Readonly<Record<string, CardValue>> = {
  A: 'ACE', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
  '0': '10', J: 'JACK', Q: 'QUEEN', K: 'KING',
};
const SUIT_BY_CHAR: Readonly<Record<string, CardSuit>> = {
  S: 'SPADES', D: 'DIAMONDS', C: 'CLUBS', H: 'HEARTS',
};

export const VALUE_CHARS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'J', 'Q', 'K'] as const;
export const SUIT_CHARS = ['S', 'D', 'C', 'H'] as const;
export const CARD_VALUES: readonly CardValue[] = Object.values(VALUE_BY_CHAR);
export const CARD_SUITS: readonly CardSuit[] = Object.values(SUIT_BY_CHAR);

const cache = new Map<string, Card>();

/** "AS", "0H" (ten), "KD" -> Card. Cards are shared frozen objects (duplicates are normal in a shoe). */
export function cardFromCode(code: string): Card {
  const key = code.toUpperCase();
  const hit = cache.get(key);
  if (hit) return hit;
  const value = VALUE_BY_CHAR[key[0] ?? ''];
  const suit = SUIT_BY_CHAR[key[1] ?? ''];
  if (key.length !== 2 || !value || !suit) throw new Error(`Bad card code: "${code}"`);
  const png = `${CARD_IMAGE_BASE}/${key}.png`;
  const card: Card = Object.freeze({
    code: key,
    value,
    suit,
    image: png,
    images: Object.freeze({ svg: `${CARD_IMAGE_BASE}/${key}.svg`, png }),
  });
  cache.set(key, card);
  return card;
}

/** Parse a list like "AS, 9H, KD" or ["AS","9H"]. */
export function cards(codes: string | readonly string[]): Card[] {
  const list = typeof codes === 'string' ? codes.split(/[\s,]+/).filter(Boolean) : codes;
  return list.map(cardFromCode);
}

/** One 52-card deck in API order (spades, diamonds, clubs, hearts). */
export function oneDeck(): Card[] {
  const out: Card[] = [];
  for (const s of SUIT_CHARS) for (const v of VALUE_CHARS) out.push(cardFromCode(v + s));
  return out;
}

export function isCardValue(v: unknown): v is CardValue {
  return typeof v === 'string' && (CARD_VALUES as readonly string[]).includes(v);
}
export function isCardSuit(v: unknown): v is CardSuit {
  return typeof v === 'string' && (CARD_SUITS as readonly string[]).includes(v);
}
