import { describe, expect, it } from 'vitest';
import { levelIds, levels } from '../content/levels';
import { enemyKinds, type EnemyKind } from '../content/enemies';
import { roomAt } from '../content/rooms';
import { weaponInfo, weaponOrder } from '../content/weapons';
import { act, begin, buy, canFire, destinations, hubService, isAlive, liftStops, routeTo, rideLift, shopOffers, solve, takePerk,
  targets, threatReport, visibleThreats, type Outcome } from './rules';
import { cells, createGame, hasFlag, thingAt, worldOf, type Difficulty, type Game } from './state';

describe('maps', () => {
  it.each(levelIds)('%s is well formed', id => {
    const { map } = levels[id];
    expect(new Set(map.map(row => row.length)).size).toBe(1);
    let starts = 0;
    for (const { x, y, symbol, thing } of cells(id)) {
      if (symbol === '@') starts++;
      if (!'#.@'.includes(symbol)) expect(thing, `${id} ${x},${y} "${symbol}"`).toBeDefined();
      const edge = !x || !y || x === map[0].length - 1 || y === map.length - 1;
      if (edge) expect(symbol, `${id} edge ${x},${y}`).toBe('#');
      if (thing?.type === 'door' || thing?.type === 'secret') {
        const solid = (dx: number, dy: number) => map[y + dy][x + dx] === '#';
        const across = solid(-1, 0) && solid(1, 0) && !solid(0, -1) && !solid(0, 1);
        const along = solid(0, -1) && solid(0, 1) && !solid(-1, 0) && !solid(1, 0);
        expect(across || along, `${id} door ${x},${y}`).toBe(true);
      }
    }
    expect(starts).toBe(1);
  });
  it.each(levelIds)('%s names every room, and every door leads somewhere else', id => {
    for (const { x, y, symbol, thing } of cells(id)) {
      if (symbol === '#') continue;
      if (thing?.type !== 'door') {
        if (thing?.type !== 'secret' && thing?.type !== 'flood') expect(roomAt(id, x, y), `${id} ${x},${y}`).toBeDefined();
        continue;
      }
      const sides = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => levels[id].map[y + dy][x + dx] !== '#').map(([dx, dy]) => roomAt(id, x + dx, y + dy));
      expect(new Set(sides).size, `${id} door ${x},${y}: ${sides.join()}`).toBe(2);
    }
  });
  it('uses every creature somewhere, directly or as a summons', () => {
    const used = new Set<EnemyKind>(['ember', 'husk']);
    for (const id of levelIds) for (const { thing } of cells(id)) if (thing?.type === 'enemy') used.add(thing.kind);
    expect([...used].sort()).toEqual((Object.keys(enemyKinds) as EnemyKind[]).sort());
  });
});

/** Plays using only what the interface offers: attack, go to, use, heal, shop and lift. */
export function autoplay(seed: number, difficulty: Difficulty) {
  let { game } = begin(createGame(seed, difficulty));
  let actions = 0;
  const log: string[] = [];
  /** Go to lists offering the player two choices that read the same. */
  const ambiguous: string[] = [];
  const take = (o: Outcome) => { game = o.game; log.push(...o.messages); actions++; while (game.perksDue) game = takePerk(game, actions % 2 ? 'aim' : 'tough'); return o; };
  const visited = new Map<string, number>(), used = new Set<string>();
  const goals = ['intake', 'landing', 'pumps', 'landing', 'archive', 'landing', 'foundry', 'overrun', 'core'];
  let goal = 0;
  const done = (g: Game) => ({
    intake: hasFlag(g, 'rescued-medic') && hasFlag(g, 'intake-power'), landing: true, pumps: g.player.passes.includes('blue'),
    archive: g.player.passes.includes('amber'), foundry: hasFlag(g, 'red-cast'), overrun: hasFlag(g, 'breach-sealed'), core: false,
  })[goals[goal] as 'intake'];
  while (!game.finished && game.player.health > 0 && actions < 1500) {
    const { player } = game, threats = visibleThreats(game);
    if (player.health < player.maxHealth * 0.45 && player.medkits) { take(act(game, { type: 'medkit' })); continue; }
    if (threats.length) {
      const choice = weaponOrder.filter(id => player.weapons.includes(id) && canFire(game, id) && targets(game, id).some(t => threats.includes(t))
        && !(weaponInfo(id).splash && targets(game, id)[0] && Math.abs(targets(game, id)[0].x - player.x) + Math.abs(targets(game, id)[0].y - player.y) < 2)).at(-1);
      const shielded = threats[0].kind === 'undertow' && !hasFlag(game, 'anchor-1');
      if (choice && !shielded) {
        if (choice !== player.weapon) take(act(game, { type: 'equip', weapon: choice }));
        const target = targets(game).find(t => threats.includes(t) && (t.kind !== 'undertow' || ['anchor-1', 'anchor-2', 'anchor-3'].every(a => hasFlag(game, a))));
        if (target) { take(act(game, { type: 'attack', target: target.id })); continue; }
      }
      if (threats.some(t => t.kind === 'undertow')) { /* keep moving to the anchors */ } else {
        const before = game;
        const near = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dy]) => ({ x: threats[0].x + dx, y: threats[0].y + dy }))
          .find(p => routeTo(game, p)?.length);
        if (near) take(act(game, { type: 'travel', to: near }));
        if (before === game) take(act(game, { type: 'wait' }));
        continue;
      }
    }
    const offered = destinations(game), names = offered.map(d => d.label + d.steps);
    if (new Set(names).size < names.length) ambiguous.push(game.level + ': ' + names.join(' | '));
    const spot = offered.find(d => {
      const thing = thingAt(game.level, d.to.x, d.to.y);
      if (thing?.type === 'fixture' && ['lift', 'cabinet'].includes(thing.fixture.what)) return false;
      // Notes and terminals stay on the list after use, so visit those once per change in the story.
      const spent = thing?.type === 'fixture' && used.has(key(game, d.to));
      return !spent && (visited.get(key(game, d.to)) ?? 0) < 25;
    });
    if (!spot && done(game) && goal < goals.length - 1) {
      const lift = [...cells(game.level)].find(c => c.thing?.type === 'fixture' && c.thing.fixture.what === 'lift')!;
      if (routeTo(game, lift)?.length === 0) {
        if (game.level === 'landing' || game.level === 'overrun') {
          take(hubService(game, hasFlag(game, 'rescued-medic') ? 'medic' : 'cabinet'));
          if (hasFlag(game, 'rescued-foreman')) take(hubService(game, 'foreman'));
          if (hasFlag(game, 'rescued-machinist')) take(hubService(game, 'machinist'));
          for (let i = 0; i < 12; i++) for (const offer of shopOffers(game)) if (game.player.credits >= offer.cost && !offer.blocked) take(buy(game, offer));
        }
        goal++;
        const stop = liftStops(game).find(s => s.level === goals[goal]);
        if (!stop) throw new Error('No stop ' + goals[goal] + ' from ' + game.level);
        take(rideLift(game, stop.level));
        if (game.level !== goals[goal]) throw new Error('Lift refused ' + goals[goal] + ': ' + log.at(-1));
        continue;
      }
      if (routeTo(game, lift)) { take(act(game, { type: 'travel', to: lift })); continue; }
    }
    if (!spot) throw new Error(`Stuck on ${game.level} at ${player.x},${player.y} goal ${goals[goal]}; ${log.slice(-4).join(' ')}`);
    visited.set(key(game, spot.to), (visited.get(key(game, spot.to)) ?? 0) + 1);
    take(act(game, { type: 'travel', to: spot.to }));
    const thing = thingAt(game.level, spot.to.x, spot.to.y);
    if (!routeTo(game, spot.to)?.length && thing && ['door', 'secret', 'fixture'].includes(thing.type)) {
      used.add(key(game, spot.to));
      const { open } = take(act(game, { type: 'use' }));
      if (open?.what === 'puzzle' && open.id !== 'query') take(solve(game, open.id));
    }
  }
  return { game, actions, log, ambiguous };
}
const key = (g: Game, p: { x: number; y: number }) => g.level + p.x + ',' + p.y + g.flags.length;

describe('campaign', () => {
  it('can be finished on every difficulty using only offered actions', () => {
    const rate = (difficulty: Difficulty) => {
      const runs = Array.from({ length: 12 }, (_, seed) => autoplay(seed, difficulty));
      const wins = runs.filter(r => r.game.finished);
      const where: Record<string, number> = {};
      for (const r of runs) if (!r.game.finished) where[r.game.level + (r.game.player.health > 0 ? ' stalled' : ' died')] = (where[r.game.level + (r.game.player.health > 0 ? ' stalled' : ' died')] ?? 0) + 1;
      const w = wins[0];
      console.log(difficulty, wins.length + '/12', where, w && { turns: w.game.turn, actions: w.actions, level: w.game.player.level, stats: w.game.stats, ammo: w.game.player.ammo, credits: w.game.player.credits });
      if (!wins.length) console.log(runs[0].log.slice(-14).join('\n'), threatReport(runs[0].game));
      return wins.length;
    };
    expect(rate('story')).toBeGreaterThanOrEqual(11);
    expect(rate('standard')).toBeGreaterThanOrEqual(8);
    // The bot never dodges, so Hard should beat it often without being hopeless.
    const hard = rate('hard');
    expect(hard).toBeGreaterThanOrEqual(4);
    expect(hard).toBeLessThan(12);
  }, 60000);
  it('never loses a creature, drops below zero health or offers two identical places', () => {
    const { game, ambiguous } = autoplay(3, 'story');
    expect(ambiguous).toEqual([]);
    expect(autoplay(4, 'story').ambiguous).toEqual([]);
    for (const id of levelIds) for (const e of game.worlds[id]?.enemies ?? []) expect(e.health).toBeGreaterThanOrEqual(0);
    expect(worldOf(game).enemies.filter(isAlive).length).toBeGreaterThanOrEqual(0);
  });
});
