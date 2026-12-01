# Deck of Cards API — Research Notes

Research for a future blackjack game used to experiment with playing techniques
(basic strategy, card counting, bet sizing, etc.). Nothing is built yet; this is
reference material only.

- **Docs:** https://deckofcardsapi.com/
- **Source:** https://github.com/crobertsbmw/deckofcards (MIT license, Python/Django)
- **Base URL:** `https://deckofcardsapi.com/api/deck/`
- **Auth:** none. No sign-up, no API key.
- **Difficulty:** beginner. Plain `GET` requests return JSON, so you can try any
  endpoint by pasting the URL into a browser address bar.
- **Method:** every parameter can be sent as a GET query string or POST form field.
- **Deck lifetime:** a deck is deleted after **two weeks** with no activity.
- **Etiquette:** cache results and don't hammer the server (it's a free hobby
  service). No official rate limit is published.

---

## Core concepts

| Concept | Meaning |
|---|---|
| `deck_id` | Server-side ID for your deck (shoe). Every later call uses it. |
| `remaining` | Cards left in the main draw stack. |
| Pile | A named group of drawn cards (e.g. `player`, `dealer`, `discard`). Created automatically the first time you add to it. |
| Card code | Two characters: value + suit, e.g. `AS`, `0H`, `KD`. |

### Card codes
- **Value:** `A`, `2`–`9`, `0` (**ten** — note it's a zero, not `10`), `J`, `Q`, `K`
- **Suit:** `S` spades, `D` diamonds, `C` clubs, `H` hearts
- Case-insensitive.

### Card object (as returned by draw)
```json
{
  "code": "6H",
  "image": "https://deckofcardsapi.com/static/img/6H.png",
  "images": {
    "svg": "https://deckofcardsapi.com/static/img/6H.svg",
    "png": "https://deckofcardsapi.com/static/img/6H.png"
  },
  "value": "6",
  "suit": "HEARTS"
}
```
`value` is one of `"ACE"`, `"2"`…`"10"`, `"JACK"`, `"QUEEN"`, `"KING"`.
`suit` is one of `"SPADES"`, `"DIAMONDS"`, `"CLUBS"`, `"HEARTS"`.

Card back image: `https://deckofcardsapi.com/static/img/back.png`

---

## Endpoints

### 1. New shuffled deck (shoe)
```
GET /api/deck/new/shuffle/?deck_count=6
```
`deck_count` = number of 52-card decks combined (default 1). The docs note
blackjack typically uses 6.
```json
{ "success": true, "deck_id": "3p40paa87x90", "shuffled": true, "remaining": 312 }
```

### 2. New unshuffled deck
```
GET /api/deck/new/
GET /api/deck/new/?jokers_enabled=true   # adds 2 jokers (not useful for blackjack)
```
Order: A♠, 2♠ … then diamonds, clubs, hearts. Response has `"shuffled": false`.

### 3. Partial / custom deck
```
GET /api/deck/new/shuffle/?cards=AS,2S,KS,AD,2D,KD
```
Builds a deck from only the listed cards. **Very useful for testing specific
blackjack scenarios** (e.g. force a pair of 8s vs. dealer 10 to test splitting).

### 4. Draw cards
```
GET /api/deck/<deck_id>/draw/?count=2
GET /api/deck/new/draw/?count=2          # create + shuffle + draw in one call
```
```json
{
  "success": true,
  "deck_id": "kxozasf3edqu",
  "cards": [ { "code": "6H", ... }, { "code": "5S", ... } ],
  "remaining": 50
}
```
When the stack runs out, `success` becomes `false` and an `error` message is
returned — handle this (reshuffle) in the game.

### 5. Reshuffle
```
GET /api/deck/<deck_id>/shuffle/
GET /api/deck/<deck_id>/shuffle/?remaining=true
```
- Without params: returns **all** cards (drawn + piles) to the deck and shuffles.
- `remaining=true`: shuffles only the cards still in the main stack; drawn cards
  and piles are left alone.

### 6. Piles ⚠️ single-deck only
Per the docs, pile endpoints **do not work with multiple decks** (`deck_count > 1`).
```
GET /api/deck/<deck_id>/pile/<pile_name>/add/?cards=AS,2S
GET /api/deck/<deck_id>/pile/<pile_name>/shuffle/
GET /api/deck/<deck_id>/pile/<pile_name>/list/
GET /api/deck/<deck_id>/pile/<pile_name>/draw/?cards=AS
GET /api/deck/<deck_id>/pile/<pile_name>/draw/?count=2
GET /api/deck/<deck_id>/pile/<pile_name>/draw/bottom/
GET /api/deck/<deck_id>/pile/<pile_name>/draw/random/
```
Piles behave like a stack (draw from top by default). `list` shows the cards in
the named pile and just counts for other piles. Example add response:
```json
{ "success": true, "deck_id": "3p40paa87x90", "remaining": 12,
  "piles": { "discard": { "remaining": 2 } } }
```

### 7. Return cards to the deck
```
GET /api/deck/<deck_id>/return/
GET /api/deck/<deck_id>/return/?cards=AS,2S
GET /api/deck/<deck_id>/pile/<pile_name>/return/
GET /api/deck/<deck_id>/pile/<pile_name>/return/?cards=AS,2S
```
Puts drawn or piled cards back into the main stack for reuse.

---

## Quick try in the browser
1. Open `https://deckofcardsapi.com/api/deck/new/shuffle/?deck_count=6` and copy the `deck_id`.
2. Open `https://deckofcardsapi.com/api/deck/<deck_id>/draw/?count=4`
   (two cards for you, two for the dealer).
3. Open `https://deckofcardsapi.com/api/deck/<deck_id>/shuffle/` to start over.

## Minimal JavaScript example
```js
const BASE = "https://deckofcardsapi.com/api/deck";

async function newShoe(decks = 6) {
  const res = await fetch(`${BASE}/new/shuffle/?deck_count=${decks}`);
  return (await res.json()).deck_id;
}

async function draw(deckId, count = 1) {
  const res = await fetch(`${BASE}/${deckId}/draw/?count=${count}`);
  const data = await res.json();
  if (!data.success) throw new Error(data.error || "draw failed");
  return data; // { cards, remaining }
}
```

## Self-hosting
The project is open source (MIT). To run your own copy (no network dependence,
no rate-limit worries):
```
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```
or with Docker: `docker build -t deckofcards . && docker run -p 8000:8000 deckofcards:latest`
