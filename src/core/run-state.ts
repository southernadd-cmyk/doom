/** Pure simulation state; never reads clocks, DOM or global randomness. */
export type Facing = 'north' | 'east' | 'south' | 'west';
export interface RunState {
  readonly version: 1;
  readonly seed: number;
  readonly rngState: number;
  readonly turn: number;
  readonly floor: number;
  readonly player: Readonly<{
    x: number; y: number; facing: Facing;
    health: number; armour: number; bullets: number;
  }>;
}
export function createRun(seed: number): RunState {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError('Seed must be an unsigned 32-bit integer');
  }
  return {
    version: 1, seed, rngState: seed, turn: 0, floor: 1,
    player: { x: 1, y: 1, facing: 'north', health: 100, armour: 0, bullets: 24 },
  };
}
/** Mulberry32: explicit serializable state, including seed zero. */
export function nextRandom(state: RunState): { state: RunState; value: number } {
  const rngState = (state.rngState + 0x6d2b79f5) >>> 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), rngState | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { state: { ...state, rngState }, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}
