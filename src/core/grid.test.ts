import { describe, expect, it } from 'vitest';
import { createRun } from './run-state';
import { isWalkable, look, movePlayer, type Grid } from './grid';

const grid: Grid = [
  ['wall', 'floor', 'wall'],
  ['wall', 'floor', 'floor'],
  ['wall', 'floor', 'wall'],
];
describe('grid movement', () => {
  it('moves cardinally and spends exactly one turn', () => {
    const state = createRun(42);
    for (const [direction, x, y] of [
      ['north', 1, 0], ['east', 2, 1], ['south', 1, 2],
    ] as const) {
      const result = movePlayer(state, grid, direction);
      expect(result.ok).toBe(true);
      expect(result.state.player).toMatchObject({ x, y, facing: direction });
      expect(result.state.turn).toBe(1);
      expect(result.state.rngState).toBe(state.rngState);
    }
    expect(state.player).toMatchObject({ x: 1, y: 1 });
    expect(state.turn).toBe(0);
  });
  it('rejects walls without spending a turn', () => {
    const state = createRun(42);
    expect(movePlayer(state, grid, 'west')).toEqual({ ok: false, state, reason: 'blocked' });
    expect(movePlayer(state, grid, 'west').state).toBe(state);
  });
  it('rejects boundaries, fractional coordinates and missing cells', () => {
    for (const [x, y] of [[-1, 0], [0, -1], [3, 1], [1, 3], [1.5, 1], [NaN, 1]]) {
      expect(isWalkable(grid, x, y)).toBe(false);
    }
    expect(isWalkable([['floor'], []], 0, 1)).toBe(false);
    const state = movePlayer(createRun(0), grid, 'north').state;
    expect(movePlayer(state, grid, 'north').state).toBe(state);
  });
  it('rejects invalid origins and dead players', () => {
    const state = createRun(0);
    expect(movePlayer(state, [], 'east').ok).toBe(false);
    const dead = { ...state, player: { ...state.player, health: 0 } };
    expect(movePlayer(dead, grid, 'east')).toEqual({ ok: false, state: dead, reason: 'dead' });
  });
  it('allows free orientation changes and deterministic round trips', () => {
    const state = createRun(7);
    const turned = look(state, 'west');
    expect(turned.player.facing).toBe('west');
    expect(turned.turn).toBe(0);
    expect(turned.rngState).toBe(state.rngState);
    const roundTrip = () => movePlayer(movePlayer(state, grid, 'east').state, grid, 'west').state;
    expect(roundTrip()).toEqual(roundTrip());
    expect(roundTrip().player).toMatchObject({ x: 1, y: 1 });
    expect(roundTrip().turn).toBe(2);
  });
});
