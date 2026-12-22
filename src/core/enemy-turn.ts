import { enemyAt, isAlive, enemyKinds, type Enemy } from './enemies';
import { isWalkable, type Grid } from './grid';
import { hasLineOfSight } from './visibility';
import type { RunState } from './run-state';

const directions = [[0,-1],[1,0],[0,1],[-1,0]] as const;
// Breadth-first search finds a shortest legal route, with stable cardinal tie breaks.
function nextStep(grid: Grid, roster: readonly Enemy[], enemy: Enemy, player: {x:number;y:number}, target = player, exact = false) {
  const queue = [{x:enemy.x,y:enemy.y,first:null as {x:number;y:number}|null}];
  const seen = new Set([enemy.x + ',' + enemy.y]);
  for (let i=0;i<queue.length;i++) {
    const node = queue[i];
    if (Math.abs(node.x-target.x)+Math.abs(node.y-target.y) === (exact ? 0 : 1)) return node.first;
    for (const [dx,dy] of directions) {
      const x=node.x+dx,y=node.y+dy,key=x+','+y;
      if (seen.has(key) || !isWalkable(grid,x,y) || enemyAt(roster,x,y) || (x===player.x && y===player.y)) continue;
      seen.add(key);
      queue.push({x,y,first:node.first ?? {x,y}});
    }
  }
  return null;
}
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
    const range = distance(enemy.x,enemy.y);
    const visible = range <= 8 && hasLineOfSight(grid,enemy,player);
    if (!visible) {
      if (!enemy.lastSeen) continue;
      const target = enemy.lastSeen;
      const step = nextStep(grid,roster,enemy,player,target,true);
      if (step) {
        roster[i] = {...enemy,...step};
        messages.push(name + ' searches.');
      }
      if ((step?.x ?? enemy.x) === target.x && (step?.y ?? enemy.y) === target.y) {
        const rest = {...roster[i]};
        delete rest.lastSeen;
        roster[i] = rest;
      }
      continue;
    }
    roster[i] = {...enemy,lastSeen:{x:player.x,y:player.y}};
    // Guards fire from a distance; imps close in for stronger melee attacks.
    const ranged = enemy.kind === 'guard' && range > 1 && range <= 4;
    if (range === 1 || ranged) {
      const damage = ranged ? 3 : enemy.kind === 'guard' ? 5 : 8;
      const absorbed = Math.min(player.armour, Math.floor(damage / 2));
      const health = Math.max(0, player.health - damage + absorbed);
      current = {...current, player: {...player, health, armour: player.armour-absorbed}};
      messages.push(name + (ranged ? ' fires for ' : ' attacks for ') + (player.health-health) + ' health damage.');
      if (health === 0) messages.push('You died.');
      continue;
    }
    const step = nextStep(grid,roster,enemy,player);
    if (step) {
      roster[i] = {...roster[i],...step};
      messages.push(name + ' approaches.');
    }
  }
  return {state:current,enemies:roster,messages};
}
