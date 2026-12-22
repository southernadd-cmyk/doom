import { mountActions } from './actions';
import { mountSector } from './render/sector';
import { mountHud } from './render/hud';
import { createRun } from './core/run-state';
import { resolveAction, relativeFacing, type Action } from './core/turn';
import { starterSector } from './core/sector';
import { isWalkable } from './core/grid';
import './style.css';

const status = document.querySelector<HTMLElement>('#status')!;
const viewport = document.querySelector<HTMLElement>('#viewport')!;
let state = resolveAction(createRun(0), starterSector, { type: 'look', direction: 'east' }).state;
let sector: ReturnType<typeof mountSector> | undefined;
try {
  sector = mountSector(viewport, starterSector, state);
} catch {
  viewport.hidden = true;
  status.classList.remove('sr-only');
  status.textContent = '3D unavailable. You can still explore using the spoken or text descriptions.';
}
function summary() {
  const { x, y, facing, health, armour, bullets } = state.player;
  const offsets = {north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]};
  const exits = ([['ahead',0],['behind',2],['left',-1],['right',1]] as const)
    .filter(([,offset]) => { const [dx,dy] = offsets[relativeFacing(facing,offset)]; return isWalkable(starterSector,x+dx,y+dy); }).map(([name]) => name);
  return 'Turn ' + state.turn + '. Open passages: ' +
    (exits.join(', ') || 'none') + '. Health ' + health + '%, armour ' + armour + '%, bullets ' + bullets + '.';
}
function play(action: Action) {
  const result = resolveAction(state, starterSector, action);
  state = result.state;
  sector?.update(state);
  const description = (result.ok ? action.type === 'step' ? 'Moved ' + action.direction + '. ' :
    action.type === 'rotate' ? 'Turned ' + action.direction + '. ' :
    action.type === 'wait' ? 'Waited. ' : '' : 'Movement blocked. ') + summary();
  viewport.setAttribute('aria-label', summary());
  return description;
}
viewport.setAttribute('aria-label', summary());
mountActions(play, summary);
mountHud(document.querySelector<HTMLElement>('#hud')!, document.querySelector<HTMLElement>('#values')!, state.player)
  .catch(() => console.warn('HUD graphics unavailable. Showing text values.'));
