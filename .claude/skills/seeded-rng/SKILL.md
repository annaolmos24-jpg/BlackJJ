---
name: seeded-rng
description: Implements a fast, seedable random number generator and Fisher–Yates shuffle for reproducible simulations. Use when building LocalShoe or replaying a run.
metadata:
  owner: engine-developer
---

# Seeded RNG

Use a small fast PRNG such as mulberry32 or sfc32 (seeded from a 32-bit or string-hashed seed):
```ts
function mulberry32(a: number) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
```
Fisher–Yates: for i from n−1 down to 1, j = floor(rng()·(i+1)), swap. Store the seed with every sim result so runs can be replayed exactly. Not cryptographic — fine for simulation.
