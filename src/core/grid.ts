import type { Facing, RunState } from './run-state';

export type Tile = 'floor' | 'wall';
export type Grid = readonly (readonly Tile[])[];
const offsets: Record<Facing, readonly [number, number]> = {
  north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0],
};
export function isWalkable(grid: Grid, x: number, y: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 &&
    grid[y]?.[x] === 'floor';
}
export type MoveResult =
  | { ok: true; state: RunState }
  | { ok: false; state: RunState; reason: 'blocked' | 'invalid-origin' | 'dead' };

/** A cardinal movement costs one turn only when successful. */
export function movePlayer(state: RunState, grid: Grid, direction: Facing): MoveResult {
  if (state.player.health <= 0) return { ok: false, state, reason: 'dead' };
  if (!isWalkable(grid, state.player.x, state.player.y)) {
    return { ok: false, state, reason: 'invalid-origin' };
  }
  const [dx, dy] = offsets[direction];
  const x = state.player.x + dx;
  const y = state.player.y + dy;
  if (!isWalkable(grid, x, y)) return { ok: false, state, reason: 'blocked' };
  return { ok: true, state: { ...state, turn: state.turn + 1,
    player: { ...state.player, x, y, facing: direction } } };
}
/** Looking changes orientation without spending a turn or consuming randomness. */
export function look(state: RunState, facing: Facing): RunState {
  return state.player.facing === facing ? state : {
    ...state, player: { ...state.player, facing },
  };
}
