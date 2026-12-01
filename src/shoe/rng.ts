// Seeded PRNG (mulberry32). Not cryptographic; fine for simulation.
// Same seed -> same sequence, which makes every sim run replayable (S-07).
import type { CreateRng } from './types';

export const createRng: CreateRng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** In-place Fisher-Yates over arr[from..end). */
export function shuffleInPlace<T>(arr: T[], rng: () => number, from = 0): void {
  for (let i = arr.length - 1; i > from; i--) {
    const j = from + Math.floor(rng() * (i - from + 1));
    const tmp = arr[i] as T;
    arr[i] = arr[j] as T;
    arr[j] = tmp;
  }
}

/** A fresh uint32 seed for when the user leaves the seed blank (not used inside the engine). */
export function randomSeed(): number {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.getRandomValues === 'function') {
    return c.getRandomValues(new Uint32Array(1))[0] as number;
  }
  return Math.floor(Math.random() * 4294967296) >>> 0;
}
