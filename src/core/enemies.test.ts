import { describe, expect, it } from 'vitest';
import { canSpawnEnemy, damageEnemy, enemyAt, isAlive, spawnEnemy } from './enemies';
import { createRun } from './run-state';
import { starterSector } from './sector';

describe('enemy entities', () => {
  it('creates distinct enemies with kind-specific health', () => {
    expect(spawnEnemy('a', 'guard', 2, 1).health).toBe(20);
    expect(spawnEnemy('b', 'imp', 3, 1).health).toBe(35);
    expect(() => spawnEnemy('', 'guard', 2, 1)).toThrow();
  });
  it('applies immutable damage, clamps lethal hits and preserves corpses', () => {
    const guard = spawnEnemy('a', 'guard', 2, 1);
    const hurt = damageEnemy(guard, 7);
    expect(hurt.health).toBe(13);
    expect(guard.health).toBe(20);
    const corpse = damageEnemy(hurt, 100);
    expect(corpse.health).toBe(0);
    expect(isAlive(corpse)).toBe(false);
    expect(damageEnemy(corpse, 5)).toBe(corpse);
    expect(enemyAt([corpse], 2, 1)).toBeUndefined();
    expect(() => damageEnemy(guard, -1)).toThrow();
    expect(() => damageEnemy(guard, NaN)).toThrow();
  });
  it('rejects walls, player overlap, living enemy overlap and duplicate ids', () => {
    const state = createRun(0);
    const guard = spawnEnemy('a', 'guard', 2, 1);
    expect(canSpawnEnemy(starterSector, state, [], guard)).toBe(true);
    expect(canSpawnEnemy(starterSector, state, [], spawnEnemy('b', 'imp', 0, 0))).toBe(false);
    expect(canSpawnEnemy(starterSector, state, [], spawnEnemy('b', 'imp', 1, 1))).toBe(false);
    expect(canSpawnEnemy(starterSector, state, [guard], spawnEnemy('b', 'imp', 2, 1))).toBe(false);
    expect(canSpawnEnemy(starterSector, state, [guard], spawnEnemy('a', 'imp', 3, 1))).toBe(false);
    expect(canSpawnEnemy(starterSector, state, [damageEnemy(guard, 20)], spawnEnemy('b', 'imp', 2, 1))).toBe(true);
  });
});
