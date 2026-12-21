import { REVISION } from 'three';
import { mountRoom } from './render/room';
import './style.css';
const status = document.querySelector('#status');
const viewport = document.querySelector<HTMLElement>('#viewport');
if (status && viewport) {
  try {
    mountRoom(viewport);
    status.textContent = 'Renderer library ready — industrial showcase (Three.js r' + REVISION + ').';
  } catch {
    status.textContent = '3D preview unavailable on this device. Gameplay is not yet available.';
  }
}
