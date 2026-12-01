# Dot's learnings

Append dated entries: `- YYYY-MM-DD: <what was learned> (source)`.

- 2026-12-01: v1 house rules written to docs/specs/rules/ (default 6D S17 3:2 peek DAS, split to 4, no RSA, one card to split aces, no surrender, insurance, 75% pen). JSON keys fixed by Ace's brief. (Ace task)
- 2026-12-01: Decisions in v1: any two 10-value cards may split; auto-stand on any 21; no burn card; reshuffle check only at round start (cardsDealt >= floor(pen*total)); split hand draws its 2nd card when play reaches it, new hand inserted right of current; insurance fixed at half bet; no-peek uses OBO with H1 carrying -1, round loss capped at -1. (self)
- 2026-12-01: Gotcha: the API partial deck (`?cards=`) shuffles, and duplicate codes are unverified, so deterministic tests must use a stacked LocalShoe. (docs/deck-of-cards-api.md)
