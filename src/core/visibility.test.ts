import { describe, expect, it } from 'vitest';
import { hasLineOfSight, visibleCells } from './visibility';
import type { Grid } from './grid';

describe('grid visibility', () => {
  it('sees walls but not cells behind them', () => {
    const grid: Grid = [['floor','wall','floor']];
    expect(hasLineOfSight(grid, { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(true);
    expect(hasLineOfSight(grid, { x: 0, y: 0 }, { x: 2, y: 0 })).toBe(false);
  });
  it('blocks diagonal rays through two touching walls', () => {
    const grid: Grid = [['floor','wall'], ['wall','floor']];
    expect(hasLineOfSight(grid, { x: 0, y: 0 }, { x: 1, y: 1 })).toBe(false);
    expect(hasLineOfSight(grid, { x: 1, y: 1 }, { x: 0, y: 0 })).toBe(false);
  });
  it('allows open diagonals and reciprocal clear rays', () => {
    const grid: Grid = Array.from({ length: 4 }, () => Array<'floor'>(4).fill('floor'));
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      expect(hasLineOfSight(grid, { x: 0, y: 0 }, { x, y })).toBe(true);
      expect(hasLineOfSight(grid, { x, y }, { x: 0, y: 0 })).toBe(true);
    }
  });
  it('limits visibility by radius in stable row-major order', () => {
    const grid: Grid = Array.from({ length: 3 }, () => Array<'floor'>(3).fill('floor'));
    expect(visibleCells(grid, { x: 1, y: 1 }, 1)).toEqual([
      { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 },
    ]);
    expect(visibleCells(grid, { x: 1, y: 1 }, 0)).toEqual([{ x: 1, y: 1 }]);
  });
  it('rejects missing cells, invalid origins and invalid radii', () => {
    const grid: Grid = [['floor'], [], ['floor']];
    expect(hasLineOfSight(grid, { x: 0, y: 0 }, { x: 0, y: 2 })).toBe(false);
    expect(hasLineOfSight(grid, { x: 0, y: 0 }, { x: 0.5, y: 0 })).toBe(false);
    expect(visibleCells(grid, { x: 0, y: 1 }, 3)).toEqual([]);
    expect(visibleCells(grid, { x: 0, y: 0 }, Infinity)).toEqual([]);
    expect(visibleCells(grid, { x: 0, y: 0 }, -1)).toEqual([]);
  });
});
