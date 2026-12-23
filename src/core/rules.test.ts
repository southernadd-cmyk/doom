import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseMidi } from '../audio/midi';
import { levelIds, levels } from '../content/levels';
import { act, destinations, liftStops, objective, rideLift, solve } from './rules';
import { database, gaugeReadings, metals, pourFault, runQuery, startBreakers, throwBreaker, valveTargets, vaultLocker } from './puzzles';
import { createGame, createWorld, parseGame, withPlayer, withWorld, type Enemy, type Game } from './state';

/** The Landing is open floor, so fights can be staged exactly. */
function arena(enemies: Partial<Enemy>[], player: Partial<Game['player']> = {}): Game {
  const game = createGame(1);
  const roster = enemies.map((e, i) => ({ id: 'e' + i, kind: 'husk', x: 0, y: 0, health: 20, lastSeen: { x: 5, y: 1 }, ...e }) as Enemy);
  return withWorld(withPlayer({ ...game, level: 'landing', worlds: { landing: createWorld('landing') } },
    { x: 5, y: 1, facing: 'east', health: 100, maxHealth: 100, ...player }), { enemies: roster });
}
const roster = (game: Game) => game.worlds.landing!.enemies;

describe('turns', () => {
  it('gives the same result for the same seed and action', () => {
    const game = arena([{ x: 7, y: 1 }]);
    expect(act(game, { type: 'attack', target: 'e0' })).toEqual(act(game, { type: 'attack', target: 'e0' }));
  });
  it('costs nothing to turn, change weapon or try something impossible', () => {
    const game = arena([{ x: 6, y: 1 }], { facing: 'north' });
    for (const command of [{ type: 'rotate', direction: 'left' }, { type: 'equip', weapon: 'fists' }, { type: 'walk' }, { type: 'use' }] as const) {
      expect(act(game, command).game.turn, command.type).toBe(0);
    }
  });
  it('warns before a new enemy can strike', () => {
    const first = act(arena([{ x: 6, y: 1, lastSeen: undefined }]), { type: 'wait' });
    expect(first.game.player.health).toBe(100);
    expect(first.messages).toContain('Husk notices you.');
    expect(act(first.game, { type: 'wait' }).game.player.health).toBeLessThan(100);
  });
  it('lets you dodge an aimed shot by leaving sight, but not a homing one', () => {
    // From the doorway of the medic's room, one step west breaks the line to the hall.
    for (const [kind, hurt] of [['bailiff', false], ['tangle', true]] as const) {
      let game = arena([{ kind, x: 5, y: 4, aiming: true, health: 50 }], { x: 5, y: 2, facing: 'west' });
      game = withWorld(game, { opened: [2 * 17 + 4] });
      const next = act(game, { type: 'step', direction: 'forward' });
      expect(next.game.player.x).toBe(4);
      expect(next.game.player.health < 100, kind).toBe(hurt);
    }
  });
  it('summons up to a limit, and raises each body once for no reward', () => {
    let game = arena([{ kind: 'brood', x: 9, y: 1, health: 55 }], { health: 9999, maxHealth: 9999 });
    for (let i = 0; i < 30; i++) game = act(game, { type: 'wait' }).game;
    expect(roster(game).filter(e => e.kind === 'ember' && e.health > 0)).toHaveLength(2);
    const raised = act(arena([{ kind: 'mender', x: 9, y: 1, health: 50 }, { x: 8, y: 3, health: 0 }]), { type: 'wait' });
    expect(raised.messages).toContain('Mender raises a Husk.');
    expect(roster(raised.game)[1]).toMatchObject({ called: true, health: 7 });
  });
  it('chains drum explosions and shares the blast', () => {
    const { game } = act(arena([{ kind: 'drum', x: 8, y: 1, health: 5 }, { kind: 'drum', x: 9, y: 1, health: 5 }, { x: 10, y: 1, health: 14 }]), { type: 'attack', target: 'e0' });
    expect(roster(game).map(e => e.health)).toEqual([0, 0, 0]);
  });
  it('makes the Undertow hit harder as its anchors stop', () => {
    const lost = (flags: string[]) => 9999 - act({ ...arena([{ kind: 'undertow', x: 8, y: 1, health: 180, aiming: true }], { health: 9999, maxHealth: 9999 }), flags }, { type: 'wait' }).game.player.health;
    expect(lost([])).toBeLessThan(lost(['anchor-1', 'anchor-2', 'anchor-3']));
  });
  it('shields the Undertow until every anchor is down', () => {
    const boss = { kind: 'undertow' as const, x: 8, y: 1, health: 180 };
    expect(roster(act(arena([boss]), { type: 'attack', target: 'e0' }).game)[0].health).toBe(180);
    const open = { ...arena([boss]), flags: ['anchor-1', 'anchor-2', 'anchor-3'] };
    expect(roster(act(open, { type: 'attack', target: 'e0' }).game)[0].health).toBeLessThan(180);
  });
});

describe('getting around', () => {
  it('never lists loose panels that have not been noticed', () => {
    const game = { ...createGame(1), worlds: { intake: { ...createWorld('intake'), enemies: [], seen: levels.intake.map.flatMap((r, y) => [...r].map((_, x) => y * r.length + x)) } } };
    expect(destinations(game).map(d => d.label)).not.toContain('Loose panel');
  });
  it('names doors after the room beyond and tells twins apart by direction', () => {
    const labels = destinations(rideLift(createGame(1), 'landing').game).map(d => d.label);
    expect(labels).toContain('Door to the infirmary');
    expect(new Set(labels).size).toBe(labels.length);
  });
  it('says to take the lift whenever the next task is on another level', () => {
    const at = (level: Game['level'], passes: Game['player']['passes'], flags: string[]) =>
      objective({ ...withPlayer(createGame(1), { passes }), level, flags, worlds: { landing: createWorld('landing'), [level]: createWorld(level) } });
    const on = ['intake-power'], sealed = [...on, 'breach-sealed'];
    expect(objective({ ...createGame(1), flags: on })).toBe('Take the lift to the Landing.');
    expect(at('intake', [], on)).toMatch(/^Take the lift to the Pump Halls/);
    expect(at('pumps', [], on)).not.toMatch(/lift/);
    expect(at('pumps', ['blue'], on)).toMatch(/^Take the lift to Records/);
    expect(at('archive', ['blue', 'amber'], on)).toMatch(/^Take the lift to the Foundry/);
    expect(at('foundry', ['blue', 'amber', 'red'], on)).toMatch(/^Take the lift to the Landing/);
    expect(at('overrun', ['blue', 'amber', 'red'], sealed)).toMatch(/^Take the lift to the Bore/);
    expect(at('core', ['blue', 'amber', 'red'], sealed)).toBe('Shut down the anchors. 3 left.');
  });
  it('keeps the lift locked until its pass is held', () => {
    const game = arena([]);
    expect(rideLift(game, 'archive').game).toBe(game);
    expect(rideLift(withPlayer(game, { passes: ['blue'] }), 'archive').game.level).toBe('archive');
    expect(liftStops(withPlayer(game, { passes: ['red'] }))[0].level).toBe('overrun');
  });
  it('restores saves exactly and rejects damaged ones', () => {
    const game = act(arena([{ x: 7, y: 1 }]), { type: 'attack', target: 'e0' }).game;
    expect(parseGame(JSON.stringify(game))).toEqual(game);
    for (const bad of [null, '', '{', '{}', '{"version":1,"level":"intake"}', JSON.stringify({ ...game, player: { ...game.player, health: null } })]) expect(parseGame(bad)).toBeUndefined();
  });
});

describe('puzzles', () => {
  const seeds = Array.from({ length: 200 }, (_, i) => i * 7919);
  it('always starts the breakers solvable and unsolved', () => {
    for (const seed of seeds) {
      const start = startBreakers(seed);
      expect(start.every(Boolean)).toBe(false);
      expect(Array.from({ length: 16 }, (_, n) => [0, 1, 2, 3].filter(i => n >> i & 1).reduce(throwBreaker, start)).some(s => s.every(Boolean))).toBe(true);
    }
  });
  it('gives the valves exactly one answer', () => {
    for (const seed of seeds) {
      const goal = valveTargets(seed).join();
      const answers = Array.from({ length: 64 }, (_, n) => [n & 3, n >> 2 & 3, n >> 4 & 3]).filter(v => gaugeReadings(v).join() === goal);
      expect(answers).toHaveLength(1);
      expect(answers[0]).not.toEqual([0, 0, 0]);
    }
  });
  it('gives every member of staff their own locker, and varies the answer', () => {
    for (const seed of seeds) expect(new Set(runQuery(database(seed), { table: 'staff' }).map(r => r.locker)).size).toBe(6);
    expect(new Set(seeds.map(vaultLocker)).size).toBe(6);
  });
  it('allows one furnace order', () => {
    const orders = (left: readonly string[]): string[][] => left.length ? left.flatMap(m => orders(left.filter(o => o !== m)).map(rest => [m, ...rest])) : [[]];
    expect(orders(metals).filter(o => !pourFault(o))).toEqual([['Iron', 'Chrome', 'Nickel', 'Glass']]);
  });
  it('rewards a solution once', () => {
    const { game } = solve(createGame(1), 'pour');
    expect(game.player.passes).toEqual(['red']);
    expect(solve(game, 'pour').game).toBe(game);
  });
});

describe('assets', () => {
  const root = 'public/assets/freedoom/';
  it('has a readable score for every level', () => {
    for (const name of [...levelIds.map(id => levels[id].music), 'd_dm2int', 'd_victor']) {
      const file = readFileSync(`${root}music/${name}.mid`);
      const { notes, duration } = parseMidi(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer);
      expect(notes.length, name).toBeGreaterThan(50);
      expect(duration, name).toBeGreaterThan(10);
      expect(duration, name).toBeLessThan(900);
    }
  });
  it('ships every picture and sound the code names', () => {
    const have = new Set(['sprites', 'patches', 'flats', 'sounds'].flatMap(d => readdirSync(root + d).map(f => `${d}/${f.replace(/\..*/, '')}`)));
    const source = ['render/sector.ts', 'render/weapon.ts', 'audio/audio.ts', 'content/enemies.ts'].map(f => readFileSync('src/' + f, 'utf8'));
    for (const [, name] of source[0].matchAll(/'((?:sprites|patches|flats)\/[a-z0-9_]+[0-9])'/g)) if (!name.endsWith('aqdoor0')) expect(have, name).toContain(name);
    for (const [, name] of (source[0] + source[1]).matchAll(/'([a-z]{3}[a-z0-9][a-z]0)'/g)) expect(have, name).toContain('sprites/' + name);
    for (const [, sprite, rest] of source[3].matchAll(/sprite: '(\w+)', (.*?), height/g)) {
      for (const [, frame] of rest.matchAll(/'(\w+)'/g)) expect(have, sprite + frame).toContain('sprites/' + sprite + frame);
    }
    for (const [, file] of source[2].matchAll(/(?:wake|kill|attack): '(\w+)'/g)) expect(have, file).toContain('sounds/ds' + file);
  });
});
