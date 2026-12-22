import { mountActions } from './actions';
import { mountRoom } from './render/room';
import { mountHud } from './render/hud';
import './style.css';

const status = document.querySelector<HTMLElement>('#status')!;
const viewport = document.querySelector<HTMLElement>('#viewport')!;
try {
  mountRoom(viewport);
  mountActions();
  status.textContent = 'Industrial sector preview. Gameplay is not yet available.';
} catch {
  viewport.hidden = true;
  status.classList.remove('sr-only');
  status.textContent = '3D preview unavailable on this device.';
}

mountHud(document.querySelector<HTMLElement>('#hud')!, document.querySelector<HTMLElement>('#values')!)
  .catch(() => console.warn('HUD graphics unavailable. Showing text values.'));
