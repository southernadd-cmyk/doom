import { mountActions } from './actions';
import { mountSector } from './render/sector';
import { mountHud } from './render/hud';
import { createRun } from './core/run-state';
import { resolveAction } from './core/turn';
import { starterSector } from './core/sector';
import './style.css';

const status = document.querySelector<HTMLElement>('#status')!;
const viewport = document.querySelector<HTMLElement>('#viewport')!;
let state = resolveAction(createRun(0), starterSector, { type: 'look', direction: 'east' }).state;
try {
  const sector = mountSector(viewport, starterSector, state);
  mountActions();
  status.textContent = 'Industrial sector movement preview. Arrow keys move; switch gameplay controls are not yet available.';
  const directions = { ArrowUp: 'north', ArrowRight: 'east', ArrowDown: 'south', ArrowLeft: 'west' } as const;
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || document.hidden ||
        event.repeat || !Object.hasOwn(directions, event.key)) return;
    if (event.target instanceof HTMLElement && event.target.closest('button, input, select, textarea')) return;
    event.preventDefault();
    const result = resolveAction(state, starterSector, {
      type: 'move', direction: directions[event.key as keyof typeof directions],
    });
    state = result.state;
    sector.update(state);
    status.textContent = result.ok
      ? 'Turn ' + state.turn + '. Facing ' + state.player.facing + '.'
      : 'Movement blocked. Turn ' + state.turn + '.';
  });
} catch {
  viewport.hidden = true;
  status.classList.remove('sr-only');
  status.textContent = '3D preview unavailable on this device.';
}

mountHud(document.querySelector<HTMLElement>('#hud')!, document.querySelector<HTMLElement>('#values')!)
  .catch(() => console.warn('HUD graphics unavailable. Showing text values.'));
