---
name: accessibility
description: Ensures the game and lab are keyboard- and screen-reader-accessible. Use when building or reviewing any UI.
metadata:
  owner: frontend-developer
---

# Accessibility

- All actions reachable by keyboard with visible focus; shortcuts listed on screen.
- Card images have alt text ("Queen of hearts"); hole card "Dealer's face-down card".
- Announce outcomes and new cards via an `aria-live="polite"` region.
- Contrast ≥ 4.5:1 for text; don't rely on colour alone (win/loss also in text).
- Respect `prefers-reduced-motion` for deal animations.
- Charts have a data-table alternative.
