import { describe, expect, it } from 'vitest';
import { nextRandom } from './random';
describe('seeded random', () => { it('replays deterministically', () => { expect(nextRandom(42)).toEqual(nextRandom(42)); expect(nextRandom(42).seed).toBe(1083814273); }); it('stays in range', () => { let seed = 0; for(let i=0;i<1000;i++){const n=nextRandom(seed);expect(n.value).toBeGreaterThanOrEqual(0);expect(n.value).toBeLessThan(1);seed=n.seed;} }); });
