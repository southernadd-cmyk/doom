import type { Facing, Point } from './grid';
import { enemyInfo, enemyKinds, type EnemyKind } from '../content/enemies';
import { ammoKinds, weaponOrder, type AmmoKind, type WeaponId } from '../content/weapons';
import { common, levelIds, levels, type LevelId, type PassId, type Thing } from '../content/levels';

export interface Enemy extends Point {
  readonly id: string;
  readonly kind: EnemyKind;
  readonly health: number;
  /** Where the enemy last saw the player. Absent while it is unaware. */
  readonly lastSeen?: Point;
  readonly aiming?: boolean;
  /** Called up or raised during play, so worth no experience or credits. */
  readonly called?: boolean;
}
export type PerkId = 'tough' | 'aim' | 'pockets';
/** How hard enemies hit, relative to their listed damage. */
export const difficulties = {
  story: { name: 'Story', harm: 0.5, note: 'Enemies hit half as hard. For exploring and puzzles.' },
  standard: { name: 'Standard', harm: 1.1, note: 'Supplies are tight and mistakes cost you.' },
  hard: { name: 'Hard', harm: 1.4, note: 'Every shot and every step matters.' },
} as const;
export type Difficulty = 'story' | 'standard' | 'hard';
export interface World {
  readonly enemies: readonly Enemy[];
  /** Map cells, as y * width + x. */
  readonly seen: readonly number[];
  readonly taken: readonly number[];
  readonly opened: readonly number[];
  readonly hinted: readonly number[];
  /** Note cells actually read, not merely seen. Optional for older saves. */
  readonly readNotes?: readonly number[];
}
export interface Player extends Point {
  readonly facing: Facing;
  readonly health: number;
  readonly maxHealth: number;
  readonly armour: number;
  readonly level: number;
  readonly xp: number;
  readonly credits: number;
  readonly medkits: number;
  readonly weapon: WeaponId;
  readonly weapons: readonly WeaponId[];
  readonly ammo: Readonly<Record<AmmoKind, number>>;
  readonly passes: readonly PassId[];
  /** Flat bonus damage from perks and the machinist. */
  readonly power: number;
  readonly pockets: number;
}
export interface Game {
  readonly version: 1;
  readonly seed: number;
  readonly rngState: number;
  readonly turn: number;
  readonly difficulty: Difficulty;
  readonly level: LevelId;
  readonly player: Player;
  readonly worlds: Partial<Record<LevelId, World>>;
  readonly flags: readonly string[];
  readonly puzzles: Readonly<Record<string, readonly (number | string)[]>>;
  readonly perksDue: number;
  readonly stats: { readonly kills: number; readonly secrets: number; readonly deaths: number };
  readonly finished: boolean;
  /** Creature kinds actually sighted in this journey. Absent in older saves. */
  readonly encountered?: readonly EnemyKind[];
}

export const cellIndex = (level: LevelId, x: number, y: number) => y * levels[level].map[0].length + x;
export function thingAt(level: LevelId, x: number, y: number): Thing | undefined {
  const symbol = levels[level].map[y]?.[x];
  return symbol === undefined ? undefined : levels[level].legend[symbol] ?? common[symbol];
}
export function* cells(level: LevelId): Generator<{ x: number; y: number; symbol: string; index: number; thing?: Thing }> {
  const { map } = levels[level];
  for (let y = 0; y < map.length; y++) {
    for (let x = 0; x < map[y].length; x++) {
      yield { x, y, symbol: map[y][x], index: cellIndex(level, x, y), thing: thingAt(level, x, y) };
    }
  }
}
export function createWorld(level: LevelId): World {
  const enemies: Enemy[] = [];
  for (const { x, y, index, thing } of cells(level)) {
    if (thing?.type === 'enemy') enemies.push({ id: `${thing.kind}-${index}`, kind: thing.kind, x, y, health: enemyInfo(thing.kind).health });
  }
  return { enemies, seen: [], taken: [], opened: [], hinted: [] };
}
export function startOf(level: LevelId): Point {
  for (const { x, y, symbol } of cells(level)) if (symbol === '@') return { x, y };
  throw new Error('No start on ' + level);
}
export function createGame(seed: number, difficulty: Difficulty = 'standard'): Game {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Seed must be an unsigned 32-bit integer');
  return {
    version: 1, seed, rngState: seed, turn: 0, difficulty, level: 'intake',
    player: {
      ...startOf('intake'), facing: levels.intake.facing, health: 40, maxHealth: 40, armour: 0, level: 1, xp: 0,
      credits: 0, medkits: 1, weapon: 'pistol', weapons: ['fists', 'pistol'],
      ammo: { bullets: 12, shells: 0, rockets: 0, cells: 0 }, passes: [], power: 0, pockets: 0,
    },
    worlds: { intake: createWorld('intake') }, flags: [], puzzles: {}, perksDue: 0,
    stats: { kills: 0, secrets: 0, deaths: 0 }, finished: false,
  };
}
export const worldOf = (game: Game): World => game.worlds[game.level] ?? createWorld(game.level);
export const withWorld = (game: Game, change: Partial<World>): Game =>
  ({ ...game, worlds: { ...game.worlds, [game.level]: { ...worldOf(game), ...change } } });
export const withPlayer = (game: Game, change: Partial<Player>): Game => ({ ...game, player: { ...game.player, ...change } });
export const hasFlag = (game: Game, flag: string) => game.flags.includes(flag);
export const withFlag = (game: Game, flag: string): Game =>
  hasFlag(game, flag) ? game : { ...game, flags: [...game.flags, flag] };
export const ammoCap = (player: Player, kind: AmmoKind) => Math.round(ammoKinds[kind].cap * (1 + player.pockets * 0.25));
export const xpNeeded = (level: number) => 25 + level * 25;

/** Mulberry32: explicit serialisable state, including seed zero. */
export function roll(game: Game, min: number, max: number): { game: Game; value: number } {
  const rngState = (game.rngState + 0x6d2b79f5) >>> 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), rngState | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const fraction = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { game: { ...game, rngState }, value: min + Math.floor(fraction * (max - min + 1)) };
}

/** Reads a save, returning nothing rather than a half-valid game. */
export function parseGame(text: string | null): Game | undefined {
  try {
    const game = JSON.parse(text ?? 'null') as Game | null;
    if (!game || game.version !== 1 || !levelIds.includes(game.level)) return undefined;
    const { player, worlds } = game;
    const numbers = [game.seed, game.rngState, game.turn, game.perksDue, player.x, player.y, player.health, player.maxHealth,
      player.armour, player.level, player.xp, player.credits, player.medkits, player.power, player.pockets,
      ...Object.keys(ammoKinds).map(kind => player.ammo[kind as AmmoKind])];
    const here = worlds[game.level];
    const sound = numbers.every(Number.isFinite) && player.weapons.includes(player.weapon)
      && player.weapons.every(id => weaponOrder.includes(id)) && Array.isArray(game.flags) && Array.isArray(player.passes)
      && here && [here.enemies, here.seen, here.taken, here.opened, here.hinted].every(Array.isArray)
      && here.enemies.every(e => enemyInfo(e.kind) && Number.isFinite(e.health))
      && Object.values(worlds).every(world => world?.readNotes === undefined || (Array.isArray(world.readNotes) && world.readNotes.every(Number.isInteger)))
      && (game.encountered === undefined || (Array.isArray(game.encountered) && game.encountered.every(kind =>
        Object.hasOwn(enemyKinds, kind) && !enemyInfo(kind).inert)))
      && typeof game.puzzles === 'object' && Number.isFinite(game.stats.kills);
    return sound ? game : undefined;
  } catch {
    return undefined;
  }
}
