import type { Grid } from './grid';
import type { RunState } from './run-state';

const layout = [
  '#########',
  '#.......#',
  '#.###.#.#',
  '#.....#.#',
  '###.###.#',
  '#.......#',
  '#########',
];
export const starterSector: Grid = layout.map(row =>
  Array.from(row, cell => cell === '#' ? 'wall' : 'floor'));
export const TILE_SIZE = 3.5;
const headings = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] } as const;
export function cameraPose(player: RunState['player']) {
  const [dx, dz] = headings[player.facing];
  const x = player.x * TILE_SIZE, z = player.y * TILE_SIZE;
  return { x, z, targetX: x + dx, targetZ: z + dz };
}
