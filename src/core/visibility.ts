import { isWalkable, type Grid } from './grid';

export interface Point { readonly x: number; readonly y: number }
function exists(grid: Grid, x: number, y: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 &&
    (grid[y]?.[x] === 'floor' || grid[y]?.[x] === 'wall');
}

/** Trace cell centres. Walls are visible themselves, but block cells behind them.
 * At exact corner crossings, two touching opaque cells block the ray.
 */
export function hasLineOfSight(grid: Grid, from: Point, to: Point): boolean {
  if (!isWalkable(grid, from.x, from.y) || !exists(grid, to.x, to.y)) return false;
  let { x, y } = from;
  const dx = Math.abs(to.x - x), dy = Math.abs(to.y - y);
  const sx = Math.sign(to.x - x), sy = Math.sign(to.y - y);
  let ix = 0, iy = 0;
  while (ix < dx || iy < dy) {
    const a = (2 * ix + 1) * dy, b = (2 * iy + 1) * dx;
    if (a === b) {
      if (!isWalkable(grid, x + sx, y) && !isWalkable(grid, x, y + sy)) return false;
      x += sx; y += sy; ix++; iy++;
    } else if (a < b) { x += sx; ix++; }
    else { y += sy; iy++; }
    if (x === to.x && y === to.y) return true;
    if (!isWalkable(grid, x, y)) return false;
  }
  return true;
}

/** Row-major, omnidirectional visibility within a Euclidean tile radius. */
export function visibleCells(grid: Grid, from: Point, radius: number): Point[] {
  if (!Number.isFinite(radius) || radius < 0 || !isWalkable(grid, from.x, from.y)) return [];
  const result: Point[] = [];
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      if ((x - from.x) ** 2 + (y - from.y) ** 2 <= radius ** 2 &&
          hasLineOfSight(grid, from, { x, y })) result.push({ x, y });
    }
  }
  return result;
}
