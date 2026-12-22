import { describe, expect, it } from 'vitest';
import { resolveEnemyTurn } from '../src/core/enemy-turn';
import { createRun } from '../src/core/run-state';
import { spawnEnemy } from '../src/core/enemies';
import type { Grid } from '../src/core/grid';

const grid: Grid = Array.from({length: 5}, () => Array.from({length: 5}, () => 'floor' as const));
describe('enemy phase', () => {
  it('moves once toward the player without spending another turn', () => {
    const state = createRun(0);
    const enemy = spawnEnemy('a','imp',3,1);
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
  it('guards fire at visible distant players without moving', () => {
    const state = createRun(0);
    const guard = spawnEnemy('a','guard',4,1);
    const phase = resolveEnemyTurn(state,grid,[guard]);
    expect(phase.state.player.health).toBe(97);
    expect(phase.enemies[0]).toEqual({...guard,lastSeen:{x:1,y:1}});
  });
  it('searches a remembered location without seeing or damaging the player', () => {
    const state = createRun(0);
    const blocked: Grid = grid.map((row,y) => row.map((tile,x) => x === 2 && y === 1 ? 'wall' : tile));
    const guard = {...spawnEnemy('a','guard',3,1),lastSeen:{x:3,y:2}};
    const phase = resolveEnemyTurn(state,blocked,[guard]);
    expect(phase.state).toEqual(state);
    expect(phase.enemies[0]).toEqual({...spawnEnemy('a','guard',3,2)});
    expect(phase.messages).toEqual(['Guard searches.']);
  });
  it('walls prevent detection and ranged damage', () => {
    const blocked: Grid = grid.map((row,y) => row.map((tile,x) => x === 2 && y === 1 ? 'wall' : tile));
    const state = createRun(0);
    const guard = spawnEnemy('a','guard',3,1);
    const phase = resolveEnemyTurn(state,blocked,[guard]);
    expect(phase.state).toEqual(state);
    expect(phase.enemies[0]).toEqual(guard);
    expect(phase.messages).toEqual([]);
  });
  it('routes around a living enemy rather than getting stuck', () => {
    const state = createRun(0);
    const phase = resolveEnemyTurn(state,grid,[spawnEnemy('a','guard',2,1),spawnEnemy('b','imp',3,1)]);
    expect(phase.enemies[1]).toMatchObject({x:3,y:0});
    expect(phase.state.turn).toBe(state.turn);
  });
  it('does not overlap living enemies', () => {
    const state = createRun(0);
    const phase = resolveEnemyTurn(state,grid,[spawnEnemy('a','guard',2,1),spawnEnemy('b','imp',3,1)]);
    expect(phase.enemies[1]).not.toMatchObject({x:2,y:1});
  });
});

describe('enemy awareness serialization', () => {
  it('resumes the same search after a JSON round trip', () => {
    const state = createRun(0);
    const blocked: Grid = grid.map((row,y) => row.map((tile,x) => x === 2 && y === 1 ? 'wall' : tile));
    const enemies = [{...spawnEnemy('a','guard',3,1),lastSeen:{x:3,y:2}}];
    const restored = JSON.parse(JSON.stringify({state,enemies}));
    expect(restored.enemies[0].lastSeen).toEqual({x:3,y:2});
    const phase = resolveEnemyTurn(restored.state,blocked,restored.enemies);
    expect(phase).toEqual(resolveEnemyTurn(state,blocked,enemies));
    expect(phase.enemies[0].lastSeen).toBeUndefined();
    expect(phase.state.player.health).toBe(state.player.health);
  });
  it('preserves enemies without awareness and dead enemies', () => {
    const enemies = [spawnEnemy('a','guard',3,1), {...spawnEnemy('b','imp',4,1),health:0}];
    const restored = JSON.parse(JSON.stringify(enemies));
    expect(restored).toEqual(enemies);
    expect(restored[0]).not.toHaveProperty('lastSeen');
  });
});
