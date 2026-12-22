import { enemyAt, damageEnemy, type Enemy } from './enemies';
import { isWalkable, type Grid } from './grid';
import type { RunState } from './run-state';
import { firePistol } from './weapons';
import { hasLineOfSight } from './visibility';

const headings = { north: [0,-1], east: [1,0], south: [0,1], west: [-1,0] } as const;
export function targetAhead(state: RunState, grid: Grid, enemies: readonly Enemy[], range = 8): Enemy | undefined {
  const [dx,dy] = headings[state.player.facing];
  for (let distance = 1; distance <= range; distance++) {
    const x = state.player.x + dx * distance, y = state.player.y + dy * distance;
    if (!isWalkable(grid,x,y) || !hasLineOfSight(grid,state.player,{x,y})) return undefined;
    const enemy = enemyAt(enemies,x,y);
    if (enemy) return enemy;
  }
}
export function attackAhead(state: RunState, grid: Grid, enemies: readonly Enemy[]) {
  const target = targetAhead(state,grid,enemies);
  if (!target) return { ok: false as const, state, enemies, reason: 'no-target' as const };
  const shot = firePistol(state);
  if (!shot.ok) return { ...shot, enemies };
  const hit = damageEnemy(target,shot.damage);
  return { ...shot, target: hit, enemies: enemies.map(enemy => enemy.id === target.id ? hit : enemy) };
}
