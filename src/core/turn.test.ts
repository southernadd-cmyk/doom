import { describe, expect, it } from 'vitest';
import { createRun } from './run-state';
import { resolveAction } from './turn';
import type { Grid } from './grid';

const grid: Grid = [['wall','wall','wall'], ['wall','floor','floor'], ['wall','wall','wall']];
describe('turn resolution', () => {
  it('charges exactly one turn for movement and waiting', () => {
    const initial = createRun(5);
    const moved = resolveAction(initial, grid, { type: 'move', direction: 'east' });
    expect(moved).toMatchObject({ ok: true, spentTurn: true, state: { turn: 1 } });
    const waited = resolveAction(moved.state, grid, { type: 'wait' });
    expect(waited).toMatchObject({ ok: true, spentTurn: true, state: { turn: 2 } });
    expect(initial.turn).toBe(0);
    expect(waited.state.rngState).toBe(initial.rngState);
  });
  it('does not charge for looking, inspecting or blocked movement', () => {
    const initial = createRun(5);
    const looked = resolveAction(initial, grid, { type: 'look', direction: 'west' });
    expect(looked).toMatchObject({ ok: true, spentTurn: false, state: { turn: 0, player: { facing: 'west' } } });
    expect(resolveAction(looked.state, grid, { type: 'inspect' }).state).toBe(looked.state);
    expect(resolveAction(initial, grid, { type: 'move', direction: 'west' })).toEqual({ ok: false, state: initial, spentTurn: false, reason: 'blocked' });
  });
  it('rejects malformed and unknown actions without mutating state', () => {
    const state = createRun(5);
    for (const action of [null, undefined, 'wait', {}, { type: 'fire' }, { type: 'move' }, { type: 'look', direction: 'up' }]) {
      expect(resolveAction(state, grid, action)).toEqual({ ok: false, state, spentTurn: false, reason: 'invalid-action' });
    }
  });
  it('prevents dead players from spending turns', () => {
    const initial = createRun(5);
    const state = { ...initial, player: { ...initial.player, health: 0 } };
    for (const action of [{ type: 'wait' }, { type: 'move', direction: 'east' }]) {
      expect(resolveAction(state, grid, action)).toEqual({ ok: false, state, spentTurn: false, reason: 'dead' });
    }
  });
});
