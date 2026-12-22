import { look, movePlayer, type Grid } from './grid';
import type { Facing, RunState } from './run-state';

export type Action =
  | { type: 'move'; direction: Facing }
  | { type: 'look'; direction: Facing }
  | { type: 'wait' }
  | { type: 'inspect' };
export type ActionResult =
  | { ok: true; state: RunState; spentTurn: boolean }
  | { ok: false; state: RunState; spentTurn: false; reason: 'invalid-action' | 'blocked' | 'invalid-origin' | 'dead' };

function isFacing(value: unknown): value is Facing {
  return value === 'north' || value === 'east' || value === 'south' || value === 'west';
}
export function resolveAction(state: RunState, grid: Grid, input: unknown): ActionResult {
  const reject = (reason: Extract<ActionResult, { ok: false }>['reason']): ActionResult =>
    ({ ok: false, state, spentTurn: false, reason });
  if (typeof input !== 'object' || input === null || !('type' in input)) return reject('invalid-action');
  switch (input.type) {
    case 'inspect': return { ok: true, state, spentTurn: false };
    case 'look':
    case 'move': {
      if (!('direction' in input) || !isFacing(input.direction)) return reject('invalid-action');
      if (input.type === 'look') return { ok: true, state: look(state, input.direction), spentTurn: false };
      const result = movePlayer(state, grid, input.direction);
      return result.ok ? { ok: true, state: result.state, spentTurn: true } : reject(result.reason);
    }
    case 'wait':
      if (state.player.health <= 0) return reject('dead');
      return { ok: true, state: { ...state, turn: state.turn + 1 }, spentTurn: true };
    default: return reject('invalid-action');
  }
}
