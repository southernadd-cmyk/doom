import { describe, expect, it } from 'vitest';
import { resolveEnemyTurn } from '../src/core/enemy-turn';
import { createRun } from '../src/core/run-state';
import { spawnEnemy } from '../src/core/enemies';
import type { Grid } from '../src/core/grid';

const grid: Grid = Array.from({length: 5}, () => Array.from({length: 5}, () => 'floor' as const));
describe('enemy phase', () => {
  it('moves once toward the player without spending another turn', () => {
    const state = createRun(0);
    const enemy = spawnEnemy('a','guard',3,1);
    const phase = resolveEnemyTurn(state,grid,[enemy]);
    expect(phase.enemies[0].x).toBe(2);
    expect(phase.state.turn).toBe(state.turn);
    expect(enemy.x).toBe(3);
    expect(resolveEnemyTurn(state,grid,[enemy])).toEqual(phase);
  });
  it('attacks adjacent players and ignores corpses', () => {
    const state = createRun(0);
    const enemy = spawnEnemy('a','guard',2,1);
    const corpse = {...spawnEnemy('b','imp',1,2),health:0};
    const phase = resolveEnemyTurn(state,grid,[enemy,corpse]);
    expect(phase.state.player.health).toBe(95);
    expect(phase.enemies[1]).toEqual(corpse);
  });
  it('does not overlap living enemies', () => {
    const state = createRun(0);
    const phase = resolveEnemyTurn(state,grid,[spawnEnemy('a','guard',2,1),spawnEnemy('b','imp',3,1)]);
    expect(phase.enemies[1].x).toBe(3);
  });
});
