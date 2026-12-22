import { describe, expect, it } from 'vitest';
import { starterEnemies, resolveEncounterAction } from './encounter';
import { canSpawnEnemy, damageEnemy, spawnEnemy } from './enemies';
import { starterSector } from './sector';
import { createRun } from './run-state';
import { look } from './grid';

describe('encounter occupancy', () => {
  const state = look(createRun(0),'east');
  it('places valid distinct starter enemies', () => {
    const enemies = starterEnemies();
    for (const enemy of enemies) expect(canSpawnEnemy(starterSector,state,enemies.filter(e=>e!==enemy),enemy)).toBe(true);
  });
  it('blocks movement into a living enemy without spending a turn', () => {
    const enemy = spawnEnemy('test','guard',2,1);
    const action = {type:'step',direction:'forward'};
    expect(resolveEncounterAction(state,starterSector,[enemy],action)).toEqual({ok:false,state,spentTurn:false,reason:'blocked'});
    expect(resolveEncounterAction(state,starterSector,[damageEnemy(enemy,20)],action).state.player.x).toBe(2);
  });
  it('does not block free rotation', () => {
    expect(resolveEncounterAction(state,starterSector,starterEnemies(),{type:'rotate',direction:'right'}).state.player.facing).toBe('south');
  });
});
