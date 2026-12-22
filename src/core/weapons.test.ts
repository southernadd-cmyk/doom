import { describe, expect, it } from 'vitest';
import { createRun } from './run-state';
import { firePistol, pistol } from './weapons';

describe('pistol', () => {
  it('consumes one bullet and one turn without mutating the original state', () => {
    const start = createRun(42);
    const shot = firePistol(start);
    expect(shot.ok).toBe(true);
    expect(shot.state.player.bullets).toBe(23);
    expect(shot.state.turn).toBe(1);
    expect(start.player.bullets).toBe(24);
    expect(start.turn).toBe(0);
    expect(shot.state.rngState).not.toBe(start.rngState);
  });
  it('produces reproducible bounded damage', () => {
    for (let seed = 0; seed < 100; seed++) {
      const shot = firePistol(createRun(seed));
      expect(shot).toEqual(firePistol(createRun(seed)));
      if (!shot.ok) throw new Error('Expected shot');
      expect(shot.damage).toBeGreaterThanOrEqual(pistol.minDamage);
      expect(shot.damage).toBeLessThanOrEqual(pistol.maxDamage);
    }
  });
  it('rejects empty and dead players without advancing time or RNG', () => {
    const start = createRun(0);
    for (const [player, reason] of [
      [{ ...start.player, bullets: 0 }, 'empty'],
      [{ ...start.player, health: 0 }, 'dead'],
    ] as const) {
      const state = { ...start, player };
      expect(firePistol(state)).toEqual({ ok: false, state, reason });
      expect(firePistol(state).state).toBe(state);
    }
  });
});
