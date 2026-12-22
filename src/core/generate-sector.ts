import type { Grid, Tile } from './grid';
import { createRun, nextRandom } from './run-state';

export interface GeneratedSector {
  grid: Grid;
  start: { x: number; y: number };
  exit: { x: number; y: number };
}

/** Seeded perfect maze with a reachable exit at maximum walking distance. */
export function generateSector(seed: number, width = 15, height = 15): GeneratedSector {
  if (![width, height].every(n => Number.isInteger(n) && n >= 7 && n <= 63 && n % 2 === 1)) {
    throw new RangeError('Sector dimensions must be odd integers from 7 to 63');
  }
  let rng = createRun(seed);
  const grid: Tile[][] = Array.from({ length: height }, () => Array<Tile>(width).fill('wall'));
  const start = { x: 1, y: 1 };
  const stack = [start];
  grid[1][1] = 'floor';
  const directions = [[0,-1],[1,0],[0,1],[-1,0]] as const;
  while (stack.length) {
    const { x, y } = stack[stack.length - 1];
    const options = directions.filter(([dx,dy]) => {
      const nx = x + dx * 2, ny = y + dy * 2;
      return nx > 0 && nx < width - 1 && ny > 0 && ny < height - 1 && grid[ny][nx] === 'wall';
    });
    if (!options.length) { stack.pop(); continue; }
    const random = nextRandom(rng);
    rng = random.state;
    const [dx,dy] = options[Math.floor(random.value * options.length)];
    const nx = x + dx * 2, ny = y + dy * 2;
    grid[y + dy][x + dx] = 'floor';
    grid[ny][nx] = 'floor';
    stack.push({ x: nx, y: ny });
  }
  const queue = [start];
  const seen = new Set(['1,1']);
  for (let i = 0; i < queue.length; i++) {
    const { x, y } = queue[i];
    for (const [dx,dy] of directions) {
      const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
      if (grid[ny]?.[nx] !== 'floor' || seen.has(key)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return { grid, start, exit: queue[queue.length - 1] };
}
