import { describe, expect, it } from 'vitest';
import { createRun, nextRandom } from './run-state';

describe('deterministic run state', () => {
  it('starts with the specified resources', () => {
    const state = createRun(0);
    expect(state.turn).toBe(0);
    expect(state.floor).toBe(1);
    expect(state.player).toMatchObject({ health: 100, armour: 0, bullets: 24 });
  });
  it('replays the same sequence without mutating inputs', () => {
    let a = createRun(42);
    let b = createRun(42);
    for (let i = 0; i < 1000; i++) {
      const before = JSON.stringify(a);
      const x = nextRandom(a);
      const y = nextRandom(b);
      expect(x).toEqual(y);
      expect(JSON.stringify(a)).toBe(before);
      expect(x.value).toBeGreaterThanOrEqual(0);
      expect(x.value).toBeLessThan(1);
      a = x.state;
      b = y.state;
    }
    expect(a.turn).toBe(0);
  });
  it('supports zero and distinct seeds', () => {
    expect(nextRandom(createRun(0)).value).not.toBe(nextRandom(createRun(1)).value);
    expect(nextRandom(createRun(0)).state.rngState).not.toBe(0);
  });
  it('rejects invalid seeds', () => {
    for (const seed of [-1, 0x100000000, 1.5, NaN, Infinity]) {
      expect(() => createRun(seed)).toThrow(RangeError);
    }
  });
  it('resumes the RNG sequence after JSON serialization', () => {
    const state = nextRandom(createRun(123)).state;
    expect(nextRandom(JSON.parse(JSON.stringify(state)))).toEqual(nextRandom(state));
  });
});
