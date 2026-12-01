// Shared UI helpers for Play and Lab. Owner: Juno.
// DOM-only utilities: element builder, nav, live region, card rendering,
// versioned localStorage. No game rules live here.

import type { Card, CardSuit, CardValue } from '../engine/types';
import { CARD_BACK_IMAGE } from '../shoe/types';

// ---------------------------------------------------------------- element builder

type Attrs = Record<string, string | number | boolean | null | undefined>;
type Child = Node | string | null | undefined | false;

/** Tiny hyperscript. Boolean true sets an empty attribute; false/null/undefined skip it. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue;
    el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child);
  }
  return el;
}

export function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
}

// ---------------------------------------------------------------- page shell

export type PageId = 'play' | 'lab';

/** Header with nav links between the two pages. Returns <main> for page content. */
export function mountShell(page: PageId, title: string): { main: HTMLElement; live: LiveRegion } {
  const app = byId('app');
  const link = (id: PageId, href: string, label: string) =>
    h('a', { href, 'aria-current': id === page ? 'page' : null }, label);
  const header = h(
    'header',
    { class: 'site-header' },
    h('a', { class: 'skip-link', href: '#main' }, 'Skip to content'),
    h('span', { class: 'brand' }, 'BlackJJ'),
    h('nav', { 'aria-label': 'Main' }, h('ul', {}, h('li', {}, link('play', './', 'Play')), h('li', {}, link('lab', './lab.html', 'Strategy lab')))),
  );
  const main = h('main', { id: 'main', tabindex: -1 }, h('h1', {}, title));
  const liveEl = h('div', { class: 'visually-hidden', 'aria-live': 'polite', 'aria-atomic': 'false', role: 'status' });
  app.replaceChildren(header, main, liveEl);
  return { main, live: new LiveRegion(liveEl) };
}

/** Polite announcements. Batches messages that arrive in the same tick. */
export class LiveRegion {
  private pending: string[] = [];
  private scheduled = false;
  constructor(private readonly el: HTMLElement) {}
  say(message: string): void {
    if (!message) return;
    this.pending.push(message);
    if (this.scheduled) return;
    this.scheduled = true;
    queueMicrotask(() => {
      this.scheduled = false;
      const text = this.pending.join('. ');
      this.pending = [];
      // Re-set the text so repeated identical messages are still announced.
      this.el.textContent = '';
      requestAnimationFrame(() => { this.el.textContent = text; });
    });
  }
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// ---------------------------------------------------------------- cards

const VALUE_NAMES: Record<CardValue, string> = {
  ACE: 'Ace', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9', '10': '10',
  JACK: 'Jack', QUEEN: 'Queen', KING: 'King',
};
const VALUE_SHORT: Record<CardValue, string> = {
  ACE: 'A', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9', '10': '10',
  JACK: 'J', QUEEN: 'Q', KING: 'K',
};
const SUIT_SYMBOL: Record<CardSuit, string> = { SPADES: '♠', HEARTS: '♥', DIAMONDS: '♦', CLUBS: '♣' };

/** "Ace of spades". */
export function cardLabel(card: Card): string {
  return `${VALUE_NAMES[card.value]} of ${card.suit.toLowerCase()}`;
}

/** "Ace", "King", "7". */
export function rankName(card: Card): string {
  return VALUE_NAMES[card.value];
}

/** Text card face, used when the image fails (always the case offline without cache). */
function textFace(card: Card | null): HTMLElement {
  if (!card) {
    return h('span', { class: 'card card--text card--back', role: 'img', 'aria-label': "Dealer's face-down card" }, h('span', { 'aria-hidden': 'true' }, 'Hidden'));
  }
  const red = card.suit === 'HEARTS' || card.suit === 'DIAMONDS';
  return h(
    'span',
    { class: `card card--text${red ? ' card--red' : ''}`, role: 'img', 'aria-label': cardLabel(card) },
    h('span', { class: 'card__rank', 'aria-hidden': 'true' }, VALUE_SHORT[card.value]),
    h('span', { class: 'card__suit', 'aria-hidden': 'true' }, SUIT_SYMBOL[card.suit]),
  );
}

/**
 * A card element. `card === null` renders the face-down hole card.
 * Falls back to a text face on image error.
 */
export function renderCard(card: Card | null, isNew: boolean): HTMLElement {
  const src = card ? card.image ?? card.images?.png : CARD_BACK_IMAGE;
  const alt = card ? cardLabel(card) : "Dealer's face-down card";
  const wrap = h('span', { class: `card-slot${isNew ? ' card-slot--new' : ''}` });
  if (!src) {
    wrap.append(textFace(card));
    return wrap;
  }
  const img = h('img', { class: 'card', src, alt, width: 113, height: 157, decoding: 'async', draggable: 'false' });
  img.addEventListener('error', () => img.replaceWith(textFace(card)), { once: true });
  wrap.append(img);
  return wrap;
}

// ---------------------------------------------------------------- storage

/**
 * Versioned localStorage JSON. Corrupt or wrong-shape data resets to the
 * fallback (and is removed). `validate` returns the parsed value or null.
 */
export function loadJson<T>(key: string, fallback: T, validate: (raw: unknown) => T | null): T {
  try {
    const text = localStorage.getItem(key);
    if (text === null) return fallback;
    const value = validate(JSON.parse(text));
    if (value !== null) return value;
  } catch {
    /* fall through */
  }
  try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
  return fallback;
}

export function saveJson(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode / quota: ignore */ }
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

// ---------------------------------------------------------------- formatting

export function fmtUnits(n: number): string {
  return String(Math.round(n * 100) / 100);
}

export function fmtSigned(n: number): string {
  if (n === 0) return '0';
  return (n > 0 ? '+' : '−') + fmtUnits(Math.abs(n));
}

export function fmtPct(fraction: number, digits = 2): string {
  const v = fraction * 100;
  const s = Math.abs(v).toFixed(digits);
  return `${v < 0 && Number(s) !== 0 ? '−' : v > 0 && Number(s) !== 0 ? '+' : ''}${s}%`;
}

export function fmtInt(n: number): string {
  return n.toLocaleString('en-US');
}
