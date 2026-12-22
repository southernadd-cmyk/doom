import { enemyAt, isAlive, enemyKinds, type Enemy } from './enemies';
import { isWalkable, type Grid } from './grid';
import type { RunState } from './run-state';

const directions = [[0,-1],[1,0],[0,1],[-1,0]] as const;
export function resolveEnemyTurn(state: RunState, grid: Grid, enemies: readonly Enemy[]) {
  let current = state;
  const roster = [...enemies];
  const messages: string[] = [];
  for (let i = 0; i < roster.length; i++) {
    const enemy = roster[i];
    if (!isAlive(enemy) || current.player.health <= 0) continue;
    const player = current.player;
    const distance = (x: number, y: number) => Math.abs(x-player.x)+Math.abs(y-player.y);
    const name = enemyKinds[enemy.kind].name;
    if (distance(enemy.x,enemy.y) === 1) {
      const damage = enemy.kind === 'guard' ? 5 : 8;
      const absorbed = Math.min(player.armour, Math.floor(damage / 2));
      const health = Math.max(0, player.health - damage + absorbed);
      current = {...current, player: {...player, health, armour: player.armour-absorbed}};
      messages.push(name + ' attacks for ' + (player.health-health) + ' health damage.');
      if (health === 0) messages.push('You died.');
      continue;
    }
    for (const [dx,dy] of directions) {
      const x = enemy.x+dx, y = enemy.y+dy;
      if (distance(x,y) >= distance(enemy.x,enemy.y) || !isWalkable(grid,x,y) || enemyAt(roster,x,y)) continue;
      roster[i] = {...enemy,x,y};
      messages.push(name + ' approaches.');
      break;
    }
  }
  return {state:current,enemies:roster,messages};
}
