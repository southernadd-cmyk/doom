import { rooms } from '../content/rooms';
import { levels, type Fixture } from '../content/levels';
import { fixtureAt, pickupAt, tileAt, visibleThreats } from '../core/rules';
import { cells, hasFlag, worldOf, type Game } from '../core/state';

const marks: Record<Fixture['what'], string> = { lift: 'L', note: 'i', puzzle: '?', person: 'P', cabinet: '+', seal: 'B', anchor: 'A', bore: 'B' };
const turns = { north: 0, east: 90, south: 180, west: 270 };

/** Draws what the player has seen, north up. The menu says the same in words, so this is decoration to a screen reader. */
export function drawMap(svg: SVGSVGElement, game: Game): void {
  const { map } = levels[game.level], seen = new Set(worldOf(game).seen), { player } = game;
  const parts: string[] = [], labels: string[] = [], known = new Set<string>();
  const at = (x: number, y: number) => `x="${x * 10}" y="${y * 10}"`;
  const mark = (x: number, y: number, text: string) => labels.push(`<text class="mark" x="${x * 10 + 5}" y="${y * 10 + 8}">${text}</text>`);
  for (const { x, y, index, thing } of cells(game.level)) {
    if (!seen.has(index)) continue;
    const tile = tileAt(game, x, y), closed = tile === 'wall';
    const flood = thing?.type === 'flood' && !hasFlag(game, thing.flag);
    parts.push(`<rect class="${closed && thing?.type !== 'door' ? 'wall' : flood ? 'water' : 'floor'}" ${at(x, y)} width="10.2" height="10.2"/>`);
    if (!closed) known.add(x + ',' + y);
    if (closed && thing?.type === 'door') {
      const locked = (thing.pass && !player.passes.includes(thing.pass)) || (thing.flag && !hasFlag(game, thing.flag));
      parts.push(`<rect class="${locked ? 'locked' : 'door'}" x="${x * 10 + 1}" y="${y * 10 + 1}" width="8" height="8" rx="1"/>`);
    }
    if (closed && thing?.type === 'secret' && worldOf(game).hinted.includes(index)) mark(x, y, '!');
    const fixture = fixtureAt(game, x, y);
    if (fixture && !(fixture.what === 'anchor' && hasFlag(game, fixture.id))) mark(x, y, marks[fixture.what]);
    if (pickupAt(game, x, y)) parts.push(`<circle class="item" cx="${x * 10 + 5}" cy="${y * 10 + 5}" r="2"/>`);
  }
  const named = new Set<string>();
  for (const [name, x1, y1, x2, y2] of rooms[game.level]) {
    if (named.has(name)) continue;
    // Centred on the part that has been seen, so a name never floats over the dark.
    const xs: number[] = [], ys: number[] = [];
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) if (known.has(x + ',' + y)) { xs.push(x); ys.push(y); }
    if (!xs.length) continue;
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys);
    named.add(name);
    const words = name.split(' '), lines = (right - left + 1) * 10 >= name.length * 2.7 ? [name] : words;
    lines.forEach((line, i) => labels.push(`<text class="room" x="${(left + right + 1) * 5}" y="${top * 10 + 5 + i * 5}">${line}</text>`));
  }
  for (const e of visibleThreats(game)) parts.push(`<path class="foe" d="M${e.x * 10 + 5} ${e.y * 10 + 1}l4 4-4 4-4-4z"/>`);
  parts.push(`<path class="you" d="M0-4.6 3.8 4 0 2-3.8 4z" transform="translate(${player.x * 10 + 5} ${player.y * 10 + 5}) rotate(${turns[player.facing]})"/>`);
  svg.setAttribute('viewBox', `0 0 ${map[0].length * 10} ${map.length * 10}`);
  svg.innerHTML = parts.join('') + labels.join('');
}
