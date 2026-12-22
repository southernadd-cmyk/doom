export type Facing = 'north' | 'east' | 'south' | 'west';
/** `wall` stops movement and sight; `block` (furniture, water) stops movement only. */
export type Tile = 'floor' | 'wall' | 'block';
export type Grid = readonly (readonly Tile[])[];
export interface Point { readonly x: number; readonly y: number }

export const headings: readonly Facing[] = ['north', 'east', 'south', 'west'];
export const offsets: Record<Facing, readonly [number, number]> = {
  north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0],
};
export function isWalkable(grid: Grid, x: number, y: number): boolean {
  return grid[y]?.[x] === 'floor';
}
export function isSeeThrough(grid: Grid, x: number, y: number): boolean {
  const tile = grid[y]?.[x];
  return tile === 'floor' || tile === 'block';
}
export function relativeFacing(facing: Facing, offset: number): Facing {
  return headings[(headings.indexOf(facing) + offset + 4) % 4];
}
/** The cardinal heading closest to the direction from one point to another. */
export function facingTowards(from: Point, to: Point, fallback: Facing): Facing {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (!dx && !dy) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'east' : 'west';
  return dy > 0 ? 'south' : 'north';
}
export function gap(a: Point, b: Point): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/** Breadth-first shortest path, excluding the start. Stable cardinal tie breaks. */
export function findPath(grid: Grid, from: Point, reached: (p: Point) => boolean,
  passable: (p: Point) => boolean = () => true): Point[] | undefined {
  const queue: { p: Point; parent: number }[] = [{ p: from, parent: -1 }];
  const seen = new Set([from.x + ',' + from.y]);
  for (let i = 0; i < queue.length; i++) {
    const { p } = queue[i];
    if (reached(p)) {
      const path: Point[] = [];
      for (let n = i; queue[n].parent >= 0; n = queue[n].parent) path.unshift(queue[n].p);
      return path;
    }
    for (const heading of headings) {
      const [dx, dy] = offsets[heading];
      const next = { x: p.x + dx, y: p.y + dy }, key = next.x + ',' + next.y;
      if (seen.has(key) || !isWalkable(grid, next.x, next.y) || !passable(next)) continue;
      seen.add(key);
      queue.push({ p: next, parent: i });
    }
  }
}
