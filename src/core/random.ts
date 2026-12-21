// Pure seeded PRNG; no renderer or browser dependencies.
export function nextRandom(seed: number): { seed: number; value: number } {
 const next = (Math.imul(seed >>> 0, 1664525) + 1013904223) >>> 0;
 return { seed: next, value: next / 4294967296 };
}
