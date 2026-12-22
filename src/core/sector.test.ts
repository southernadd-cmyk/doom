import { describe, expect, it } from 'vitest';
import { cameraPose, starterSector, TILE_SIZE } from './sector';
import { createRun } from './run-state';
import { isWalkable } from './grid';
import { resolveAction } from './turn';

describe('starter sector', () => {
  it('has a walkable spawn and closed perimeter', () => {
    const { player } = createRun(0);
    expect(isWalkable(starterSector, player.x, player.y)).toBe(true);
    for (const row of starterSector) {
      expect(row[0]).toBe('wall');
      expect(row.at(-1)).toBe('wall');
    }
    expect(starterSector[0].every(t => t === 'wall')).toBe(true);
    expect(starterSector.at(-1)?.every(t => t === 'wall')).toBe(true);
  });
  it('maps successful moves and blocked moves to consistent camera positions', () => {
    const initial = createRun(0);
    const moved = resolveAction(initial, starterSector, { type: 'move', direction: 'east' }).state;
    expect(cameraPose(moved.player)).toEqual({ x: 2 * TILE_SIZE, z: TILE_SIZE, targetX: 2 * TILE_SIZE + 1, targetZ: TILE_SIZE });
    const blocked = resolveAction(moved, starterSector, { type: 'move', direction: 'south' }).state;
    expect(cameraPose(blocked.player)).toEqual(cameraPose(moved.player));
  });
});
