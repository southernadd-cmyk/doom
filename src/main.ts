import { REVISION } from 'three';
import './style.css';
const status = document.querySelector('#status');
if (status) status.textContent = `Renderer library ready (Three.js r${REVISION}).`;
