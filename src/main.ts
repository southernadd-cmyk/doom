import { drawLogo, loadLetters } from './ui/lettering';
import { GameAudio } from './audio/audio';
import { hub } from './hub';
import { levels } from './content/levels';
import { objective, surroundings, threatReport, whereAmI, type Outcome } from './core/rules';
import type { Game } from './core/state';
import { roomAt } from './content/rooms';
import { drawMap } from './render/map';
import { mountHud, updateStatusText } from './render/hud';
import { mountSector } from './render/sector';
import { mountWeapon } from './render/weapon';
import { mountMenu } from './ui/menu';
import { startGame } from './ui/play';
import { Saves } from './ui/saves';
import './style.css';

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const viewport = $('#viewport'), status = $('#status'), values = $('#values'), place = $('#place'), goal = $('#goal');
const map = document.querySelector<SVGSVGElement>('#map')!;
const weapon = mountWeapon($<HTMLImageElement>('.weapon')), audio = new GameAudio();
let sector: ReturnType<typeof mountSector> | undefined;
try {
  sector = mountSector(viewport);
} catch {
  document.body.classList.add('flat');
  status.classList.remove('sr-only');
  status.textContent = '3D is unavailable here, so you will see a map instead. Everything else works as usual.';
}
let drawHud: ReturnType<typeof mountHud> | undefined = mountHud($('#hud'));
const menu = mountMenu({
  settings: s => audio.volumes(s.sound, s.music),
  speaking: on => audio.duck(on),
  input: () => audio.unlock(),
});
document.addEventListener('visibilitychange', () => audio.pause(document.hidden));

function present(game: Game, outcome?: Outcome) {
  weapon.hold(game.player.weapon);
  if (outcome?.sounds.some(s => s.startsWith('fire:'))) weapon.fire();
  else if (outcome?.path.length) weapon.step();
  if (outcome) audio.play(outcome.sounds);
  sector?.show(game, outcome?.path);
  updateStatusText(values, game.player);
  drawHud?.(game.player).then(() => values.classList.add('summary')).catch(() => {
    drawHud = undefined;
    $('#hud').hidden = true;
    values.classList.remove('summary');
  });
  drawMap(map, game);
  const room = roomAt(game.level, game.player.x, game.player.y);
  place.textContent = levels[game.level].name + (room ? ': ' + room.toLowerCase() : '');
  goal.textContent = objective(game);
  // The renderer and flat map share one description. Keep it available
  // for review independently of the short labels used by the switch scanner.
  const scene = [whereAmI(game), threatReport(game), surroundings(game), goal.textContent].filter(Boolean).join(' ');
  viewport.setAttribute('aria-label', `Turn ${game.turn}. ${scene}`);
  const description = $('#scene-description');
  if (description.textContent !== scene) description.textContent = scene;
}
void Promise.all([loadLetters(), hub?.ready]).then(() => {
  void drawLogo(document.querySelector<SVGSVGElement>('#logo')!);
  startGame(menu, {
    present,
    music: name => audio.music(name),
    title: on => {
      document.body.classList.toggle('at-title', on);
      $('header').hidden = on;
      $('#scene-description').hidden = on;
      $('#logo').toggleAttribute('hidden', !on);
    },
  }, new Saves(), () => crypto.getRandomValues(new Uint32Array(1))[0]);
});
