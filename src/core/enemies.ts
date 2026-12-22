import { isWalkable, type Grid } from './grid';
import type { RunState } from './run-state';

export const enemyKinds = {
  guard: { name: 'Guard', maxHealth: 20 },
  imp: { name: 'Imp', maxHealth: 35 },
} as const;
export type EnemyKind = keyof typeof enemyKinds;
export interface Enemy {
  readonly id: string;
  readonly kind: EnemyKind;
  readonly x: number;
  readonly y: number;
  readonly health: number;
  readonly lastSeen?: {readonly x:number; readonly y:number};
}
export function spawnEnemy(id: string, kind: EnemyKind, x: number, y: number): Enemy {
  if (!id.trim() || !Number.isInteger(x) || !Number.isInteger(y)) throw new RangeError('Invalid enemy');
  return { id, kind, x, y, health: enemyKinds[kind].maxHealth };
}
export function isAlive(enemy: Enemy): boolean { return enemy.health > 0; }
export function enemyAt(enemies: readonly Enemy[], x: number, y: number): Enemy | undefined {
  return enemies.find(enemy => isAlive(enemy) && enemy.x === x && enemy.y === y);
}
export function canSpawnEnemy(grid: Grid, state: RunState, enemies: readonly Enemy[], enemy: Enemy): boolean {
  return isAlive(enemy) && isWalkable(grid, enemy.x, enemy.y)
    && !(state.player.x === enemy.x && state.player.y === enemy.y)
    && !enemyAt(enemies, enemy.x, enemy.y)
    && !enemies.some(other => other.id === enemy.id);
}
export function damageEnemy(enemy: Enemy, damage: number): Enemy {
  if (!Number.isSafeInteger(damage) || damage < 0) throw new RangeError('Invalid damage');
  if (!isAlive(enemy) || damage === 0) return enemy;
  return { ...enemy, health: Math.max(0, enemy.health - damage) };
}
