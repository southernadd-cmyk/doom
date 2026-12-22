import { enemyAt, spawnEnemy, type Enemy } from './enemies';
import type { Grid } from './grid';
import type { RunState } from './run-state';
import { resolveAction } from './turn';

export function starterEnemies(): readonly Enemy[] {
  return [spawnEnemy('guard-1','guard',5,1), spawnEnemy('imp-1','imp',7,5)];
}

export function resolveEncounterAction(state: RunState, grid: Grid, enemies: readonly Enemy[], input: unknown): ReturnType<typeof resolveAction> {
  const result = resolveAction(state,grid,input);
  if (result.ok && (result.state.player.x !== state.player.x || result.state.player.y !== state.player.y)
    && enemyAt(enemies,result.state.player.x,result.state.player.y)) {
    return {ok:false,state,spentTurn:false,reason:'blocked'};
  }
  return result;
}
