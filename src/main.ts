import { mountWeapon } from './render/weapon';
import { mountActions } from './actions';
import { mountSector } from './render/sector';
import { mountHud, updateStatusText } from './render/hud';
import { createRun } from './core/run-state';
import { resolveAction, relativeFacing, type Action } from './core/turn';
import { starterSector } from './core/sector';
import { isWalkable } from './core/grid';
import { starterEnemies, resolveEncounterAction } from './core/encounter';
import { enemyAt, enemyKinds } from './core/enemies';
import { attackAhead, targetAhead } from './core/combat';
import { resolveEnemyTurn } from './core/enemy-turn';
import './style.css';

const status = document.querySelector<HTMLElement>('#status')!;
const viewport = document.querySelector<HTMLElement>('#viewport')!;
const weapon = mountWeapon(document.querySelector<HTMLImageElement>('.weapon')!);
let state = resolveAction(createRun(0), starterSector, { type: 'look', direction: 'east' }).state;
let enemies = starterEnemies();
let sector: ReturnType<typeof mountSector> | undefined;
try {
  sector = mountSector(viewport, starterSector, state, enemies);
} catch {
  viewport.hidden = true;
  status.classList.remove('sr-only');
  status.textContent = '3D unavailable. You can still explore using the spoken or text descriptions.';
}
function summary() {
  const { x, y, facing, health, armour, bullets } = state.player;
  const offsets = {north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]};
  const exits = ([['ahead',0],['behind',2],['left',-1],['right',1]] as const)
    .filter(([,offset]) => { const [dx,dy] = offsets[relativeFacing(facing,offset)]; return isWalkable(starterSector,x+dx,y+dy) && !enemyAt(enemies,x+dx,y+dy); }).map(([name]) => name);
  const target = targetAhead(state,starterSector,enemies);
  return 'Turn ' + state.turn + '. Open passages: ' +
    (exits.join(', ') || 'none') + '. Health ' + health + '%, armour ' + armour + '%, bullets ' + bullets + '.' + (target ? ' Enemy ahead: ' + enemyKinds[target.kind].name + ', ' + (Math.abs(target.x-x)+Math.abs(target.y-y)) + ' tiles away, health ' + target.health + ' of ' + enemyKinds[target.kind].maxHealth + '.' : '');
}
const values = document.querySelector<HTMLElement>('#values')!;
let updateHud: ((player: typeof state.player) => void) | undefined;
function refreshHud() {
  if (updateHud) updateHud(state.player);
  else updateStatusText(values,state.player);
}
function enemyPhase(previousTurn: number) {
  if (state.turn === previousTurn) return '';
  const phase = resolveEnemyTurn(state, starterSector, enemies);
  state = phase.state;
  enemies = phase.enemies;
  return phase.messages.length ? phase.messages.join(' ') + ' ' : '';
}
function play(action: Action) {
  const previousTurn = state.turn;
  if (action.type === 'fire') {
    const shot = attackAhead(state, starterSector, enemies);
    state = shot.state;
    enemies = shot.enemies;
    if (shot.ok) weapon.fire();
    const response = enemyPhase(previousTurn);
    refreshHud();
    sector?.update(state, enemies);
    const description = shot.ok
      ? enemyKinds[shot.target.kind].name + (shot.target.health === 0 ? ' defeated. ' : ' hit for ' + shot.damage + ' damage. ' + shot.target.health + ' health remaining. ')
      : shot.reason === 'no-target' ? 'No enemy ahead. ' : shot.reason === 'empty' ? 'Out of bullets. ' : 'Unable to fire. ';
    viewport.setAttribute('aria-label', summary());
    return { spoken: description + response + summary(), feedback: (description + response).trim() };
  }
  const result = resolveEncounterAction(state, starterSector, enemies, action);
  state = result.state;
  if (result.ok && action.type === 'step') weapon.step();
  const response = enemyPhase(previousTurn);
  refreshHud();
  sector?.update(state, enemies);
  const description = (result.ok ? action.type === 'step' ? 'Moved ' + action.direction + '. ' :
    action.type === 'rotate' ? 'Turned ' + action.direction + '. ' :
    action.type === 'wait' ? 'Waited. ' : '' : 'Movement blocked. ') + response + summary();
  viewport.setAttribute('aria-label', summary());
  return { spoken: description, feedback: (result.ok ? response : 'Movement blocked. ' + response).trim() };
}
viewport.setAttribute('aria-label', summary());
mountActions(play, summary);
mountHud(document.querySelector<HTMLElement>('#hud')!, document.querySelector<HTMLElement>('#values')!, state.player)
  .then(update => {updateHud = update; refreshHud();})
  .catch(() => console.warn('HUD graphics unavailable. Showing text values.'));
