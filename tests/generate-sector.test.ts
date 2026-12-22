import { describe, expect, it } from 'vitest';
import { generateSector } from '../src/core/generate-sector';

describe('generated sectors', () => {
  it('reproduces seeds and varies layouts', () => {
    expect(generateSector(42)).toEqual(generateSector(42));
    expect(generateSector(42).grid).not.toEqual(generateSector(43).grid);
  });
  it('keeps all floors connected, boundaries sealed and exit distant', () => {
    for (let seed = 0; seed < 100; seed++) {
      const { grid, start, exit } = generateSector(seed, 15, 11);
      const queue = [start];
      const seen = new Map([['1,1', 0]]);
      for (let i = 0; i < queue.length; i++) {
        const { x, y } = queue[i];
        for (const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]) {
          const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
          if (grid[ny]?.[nx] !== 'floor' || seen.has(key)) continue;
          seen.set(key, seen.get(x + ',' + y)! + 1);
          queue.push({ x: nx, y: ny });
        }
      }
      expect(queue.length).toBe(grid.flat().filter(tile => tile === 'floor').length);
      expect(seen.get(exit.x + ',' + exit.y)).toBe(Math.max(...seen.values()));
      expect(exit).not.toEqual(start);
      expect(grid[0].every(tile => tile === 'wall')).toBe(true);
      expect(grid[10].every(tile => tile === 'wall')).toBe(true);
      expect(grid.every(row => row[0] === 'wall' && row[14] === 'wall')).toBe(true);
    }
  });
  it('rejects invalid dimensions and seeds', () => {
    expect(() => generateSector(0, 8)).toThrow(RangeError);
    expect(() => generateSector(-1)).toThrow(RangeError);
  });
});
