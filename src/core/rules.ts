import { drumBlast, enemyInfo, type EnemyKind } from '../content/enemies';
import { levels, passNames, type Fixture, type LevelId, type PersonId, type Pickup } from '../content/levels';
import { people } from '../content/people';
import { inWords, roomAt } from '../content/rooms';
import { ammoKinds, weaponInfo, type AmmoKind, type WeaponId } from '../content/weapons';
import { facingTowards, findPath, gap, headings, isWalkable, offsets, relativeFacing, type Facing, type Grid, type Point, type Tile } from './grid';
import { hasLineOfSight, visibleCells } from './visibility';
import {
  ammoCap, difficulties, cellIndex, cells, createWorld, hasFlag, roll, startOf, thingAt, withFlag, withPlayer, withWorld, worldOf, xpNeeded,
  type Enemy, type Game, type PerkId,
} from './state';

export type Sound = 'door' | 'item' | 'weapon' | 'power' | 'switch' | 'deny' | 'hurt' | 'die' | 'explode' | 'lift' | 'secret'
  | `fire:${WeaponId}` | `wake:${Enemy['kind']}` | `hit:${Enemy['kind']}` | `kill:${Enemy['kind']}` | `attack:${Enemy['kind']}`;
/** What an action did: the next state, plus plain sentences and sounds for the presentation layer. */
export interface Outcome {
  readonly game: Game;
  readonly messages: readonly string[];
  readonly sounds: readonly Sound[];
  /** Tiles walked, for animation. */
  readonly path: readonly Point[];
  /** A fixture the player is now using. The interface decides how to show it. */
  readonly open?: Fixture;
}
class Turn {
  messages: string[] = [];
  sounds: Sound[] = [];
  path: Point[] = [];
  open?: Fixture;
  constructor(public game: Game) {}
  say(text: string) { this.messages.push(text); }
  play(sound: Sound) { this.sounds.push(sound); }
  done(): Outcome { return { game: rememberCreatures(this.game), messages: this.messages, sounds: this.sounds, path: this.path, open: this.open }; }
}
const refuse = (game: Game, message: string): Outcome => ({ game, messages: [message], sounds: ['deny'], path: [] });
export const isAlive = (enemy: Enemy) => enemy.health > 0;

// ---- Reading the world ----

export function personPresent(game: Game, fixture: Extract<Fixture, { what: 'person' }>): boolean {
  const rescued = hasFlag(game, 'rescued-' + fixture.id);
  return fixture.captive ? !rescued : rescued || fixture.id === 'quartermaster';
}
/** The fixture standing on a tile, if it is there at the moment. */
export function fixtureAt(game: Game, x: number, y: number): Fixture | undefined {
  const thing = thingAt(game.level, x, y);
  if (thing?.type !== 'fixture') return undefined;
  return thing.fixture.what === 'person' && !personPresent(game, thing.fixture) ? undefined : thing.fixture;
}
export function pickupAt(game: Game, x: number, y: number): Pickup | undefined {
  const thing = thingAt(game.level, x, y);
  return thing?.type === 'pickup' && !worldOf(game).taken.includes(cellIndex(game.level, x, y)) ? thing.pickup : undefined;
}
export function tileAt(game: Game, x: number, y: number): Tile {
  const symbol = levels[game.level].map[y]?.[x];
  if (symbol === undefined || symbol === '#') return 'wall';
  const thing = thingAt(game.level, x, y);
  if (thing?.type === 'door' || thing?.type === 'secret') {
    return worldOf(game).opened.includes(cellIndex(game.level, x, y)) ? 'floor' : 'wall';
  }
  if (thing?.type === 'flood') return hasFlag(game, thing.flag) ? 'floor' : 'block';
  return fixtureAt(game, x, y) ? 'block' : 'floor';
}
let cached: { game: Game; grid: Grid } | undefined;
export function gridOf(game: Game): Grid {
  if (cached && cached.game.level === game.level && cached.game.flags === game.flags
    && cached.game.worlds[game.level]?.opened === game.worlds[game.level]?.opened) return cached.grid;
  const grid = levels[game.level].map.map((row, y) => Array.from(row, (_, x) => tileAt(game, x, y)));
  cached = { game, grid };
  return grid;
}
export function ahead(game: Game, facing = game.player.facing, distance = 1): Point {
  const [dx, dy] = offsets[facing];
  return { x: game.player.x + dx * distance, y: game.player.y + dy * distance };
}
export const enemyAt = (game: Game, x: number, y: number) => worldOf(game).enemies.find(e => isAlive(e) && e.x === x && e.y === y);
const sight = 9;
/** Everything alive the player can see, nearest first. */
export function visibleEnemies(game: Game): Enemy[] {
  const grid = gridOf(game);
  return worldOf(game).enemies
    .filter(e => isAlive(e) && gap(e, game.player) <= (enemyInfo(e.kind).stealth ?? sight) && hasLineOfSight(grid, game.player, e))
    .sort((a, b) => gap(a, game.player) - gap(b, game.player) || a.id.localeCompare(b.id));
}
export const visibleThreats = (game: Game) => visibleEnemies(game).filter(e => !enemyInfo(e.kind).inert);

/** Only the same living creatures that the UI can announce are remembered.
 * Retained sightings can be supplied when returning to a level checkpoint. */
export function rememberCreatures(game: Game, retained: readonly EnemyKind[] = []): Game {
  const known = game.encountered ?? [];
  const encountered = [...new Set([...known, ...retained, ...visibleThreats(game).map(e => e.kind)])];
  return encountered.length === known.length ? game : { ...game, encountered };
}
export function anchorsLeft(game: Game): number {
  return ['anchor-1', 'anchor-2', 'anchor-3'].filter(id => !hasFlag(game, id)).length;
}
export function targets(game: Game, weapon = game.player.weapon): Enemy[] {
  return visibleEnemies(game).filter(e => gap(e, game.player) <= weaponInfo(weapon).range);
}
const plasmaRange = 2, plasmaHealth = 12;

/** Only describe visible neighbours of a target. No turn simulation or hidden enemies. */
export function sceneryCue(game: Game, target: Enemy): string {
  if (game.level !== 'intake') return '';
  const distance = gap(target, game.player);
  if (target.kind === 'tank') {
    if (distance > plasmaRange) return 'Too far to heal';
    const gain = Math.min(plasmaHealth, game.player.maxHealth - game.player.health);
    return gain > 0 ? 'Heal ' + gain : 'Full health';
  }
  if (target.kind !== 'drum') return '';
  const nearby = visibleThreats(game).filter(e => gap(e, target) === 1);
  const caught = nearby.length === 1 ? enemyInfo(nearby[0].kind).name : nearby.length ? nearby.length + ' foes' : '';
  const hits = [distance <= 1 ? 'you' : '', caught].filter(Boolean);
  return hits.length ? 'Blast hits ' + hits.join(' and ') : '';
}

export function canFire(game: Game, weapon = game.player.weapon): boolean {
  const { ammo, cost } = weaponInfo(weapon);
  return !ammo || game.player.ammo[ammo] >= cost;
}

export function pickupName(pickup: Pickup): string {
  switch (pickup.what) {
    case 'ammo': return pickup.amount + ' ' + ammoKinds[pickup.kind].name;
    case 'medkit': return 'a medkit';
    case 'vest': return 'an armoured vest';
    case 'credits': return pickup.amount + ' credits';
    case 'weapon': return 'the ' + weaponInfo(pickup.id).name.toLowerCase();
    case 'pass': return 'the ' + passNames[pickup.id];
  }
}
export function fixtureName(fixture: Fixture): string {
  switch (fixture.what) {
    case 'lift': return 'Lift';
    case 'note': return fixture.title;
    case 'puzzle': return fixture.name;
    case 'person': return people[fixture.id].name;
    case 'cabinet': return 'First aid cabinet';
    case 'seal': return 'Breach door';
    case 'anchor': return 'Anchor ' + fixture.id.slice(-1);
    case 'bore': return 'Bore seal';
  }
}
/** Names a closed door after the room beyond it, which is whichever side is further by the given measure. */
export function doorName(game: Game, p: Point, distance: (side: Point) => number = side => gap(side, game.player)): string {
  const thing = thingAt(game.level, p.x, p.y);
  if (thing?.type !== 'door') return 'door';
  const sides = headings.map(h => ({ x: p.x + offsets[h][0], y: p.y + offsets[h][1] })).filter(side => roomAt(game.level, side.x, side.y));
  const beyond = sides.reduce((a, b) => distance(b) > distance(a) ? b : a);
  const locked = !!thing.flag && !hasFlag(game, thing.flag);
  return (locked ? 'locked door' : 'door') + ' to ' + inWords(roomAt(game.level, beyond.x, beyond.y)!)
    + (thing.pass && !game.player.passes.includes(thing.pass) ? ', needs the ' + passNames[thing.pass] : '');
}
export function describeTile(game: Game, p: Point): string {
  const enemy = enemyAt(game, p.x, p.y);
  if (enemy) return enemyInfo(enemy.kind).name;
  const thing = thingAt(game.level, p.x, p.y), closed = tileAt(game, p.x, p.y) === 'wall';
  if (thing?.type === 'door' && closed) return doorName(game, p);
  if (thing?.type === 'secret' && closed) return worldOf(game).hinted.includes(cellIndex(game.level, p.x, p.y)) ? 'loose panel' : 'wall';
  if (thing?.type === 'flood' && !hasFlag(game, thing.flag)) return 'deep water';
  const fixture = fixtureAt(game, p.x, p.y);
  if (fixture) return fixtureName(fixture);
  const pickup = pickupAt(game, p.x, p.y);
  if (pickup) return pickupName(pickup);
  return closed ? 'wall' : 'open floor';
}
export function objective(game: Game): string {
  const has = (id: 'blue' | 'amber' | 'red') => game.player.passes.includes(id);
  if (game.finished) return 'The bore is sealed. You made it.';
  if (!hasFlag(game, 'intake-power')) return 'Restore power at the breaker panel, then take the lift.';
  // Somewhere else to be: say how to get there before what to do there.
  const lift = (to: string) => 'Take the lift to ' + to;
  if (!has('blue')) {
    if (game.level !== 'pumps') return game.worlds.landing ? lift('the Pump Halls and find the blue pass.') : lift('the Landing.');
    return hasFlag(game, 'pumps-drained') ? 'Find the blue pass beyond the drained hall.' : 'Set the valves to drain the flooded hall and reach the blue pass.';
  }
  if (!has('amber')) {
    if (game.level !== 'archive') return lift('Records and find the amber pass.');
    return hasFlag(game, 'vault-card') ? 'Open the vault and take the amber pass.' : 'Find whose locker holds the vault card.';
  }
  if (!has('red')) return game.level === 'foundry' ? 'Cast the red pass at the furnace.' : lift('the Foundry and cast the red pass.');
  if (!hasFlag(game, 'breach-sealed')) return game.level === 'overrun' ? 'Close the breach at the north end of the main hall.' : lift('the Landing and close the breach.');
  if (game.level !== 'core') return lift('the Bore and ' + (anchorsLeft(game) ? 'shut down the anchors.' : 'finish the Undertow.'));
  if (anchorsLeft(game)) return 'Shut down the anchors. ' + anchorsLeft(game) + ' left.';
  return worldOf(game).enemies.some(e => e.kind === 'undertow' && isAlive(e)) ? 'Defeat the Undertow, then seal the bore.' : 'Seal the bore.';
}
/** A spoken picture of the surroundings, relative to the way the player is facing. */
export function surroundings(game: Game): string {
  const sides = ([['Ahead', 0], ['left', -1], ['right', 1], ['behind', 2]] as const).map(([name, turn]) => {
    const facing = relativeFacing(game.player.facing, turn), grid = gridOf(game);
    let distance = 1;
    while (distance < sight) {
      const p = ahead(game, facing, distance);
      if (!isWalkable(grid, p.x, p.y) || enemyAt(game, p.x, p.y) || pickupAt(game, p.x, p.y)) break;
      distance++;
    }
    return name + ', ' + describeTile(game, ahead(game, facing, distance)) + (distance > 1 ? ' at ' + distance + ' tiles' : '');
  });
  return sides.join('; ') + '.';
}
/** Which way to turn for something, in the player's own terms. */
export function bearing(game: Game, to: Point): string {
  const { facing } = game.player, turn = (headings.indexOf(facingTowards(game.player, to, facing)) - headings.indexOf(facing) + 4) % 4;
  return ['ahead', 'right', 'behind', 'left'][turn];
}
const compass = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const;
/** The compass direction from one point to another, to the nearest eighth of a turn. */
export const compassTo = (from: Point, to: Point) =>
  compass[(Math.round(Math.atan2(to.x - from.x, from.y - to.y) / (Math.PI / 4)) + 8) % 8];
export function whereAmI(game: Game): string {
  const { x, y, facing } = game.player, room = roomAt(game.level, x, y);
  return `You are in ${room ? inWords(room) : 'a doorway'}, facing ${facing}.`;
}
export function threatReport(game: Game): string {
  return visibleThreats(game).map(e => {
    const { name, health } = enemyInfo(e.kind), distance = gap(e, game.player);
    return `${name}, ${distance} tile${distance === 1 ? '' : 's'} ${bearing(game, e)}, health ${e.health} of ${health}` + (e.aiming ? ', about to attack' : '') + '.';
  }).join(' ');
}

// ---- Changing the world ----

/** Records what can be seen and points out loose panels within two tiles. */
export function lookAround(turn: Turn): void {
  const world = worldOf(turn.game), seen = new Set(world.seen), before = seen.size;
  for (const p of visibleCells(gridOf(turn.game), turn.game.player, sight)) seen.add(cellIndex(turn.game.level, p.x, p.y));
  if (seen.size !== before) turn.game = withWorld(turn.game, { seen: [...seen] });
  for (const facing of headings) {
    const next = ahead(turn.game, facing);
    const p = isWalkable(gridOf(turn.game), next.x, next.y) ? ahead(turn.game, facing, 2) : next, index = cellIndex(turn.game.level, p.x, p.y);
    if (thingAt(turn.game.level, p.x, p.y)?.type !== 'secret' || tileAt(turn.game, p.x, p.y) !== 'wall'
      || worldOf(turn.game).hinted.includes(index)) continue;
    turn.game = withWorld(turn.game, { hinted: [...worldOf(turn.game).hinted, index] });
    turn.say('A draught comes from a loose panel in the ' + facing + ' wall.');
  }
}
function hurtPlayer(turn: Turn, amount: number): number {
  const { player, difficulty } = turn.game;
  const scaled = Math.max(1, Math.round(amount * difficulties[difficulty].harm));
  const absorbed = Math.min(player.armour, Math.floor(scaled / 2));
  const health = Math.max(0, player.health - scaled + absorbed);
  turn.game = withPlayer(turn.game, { health, armour: player.armour - absorbed });
  turn.play(health ? 'hurt' : 'die');
  return player.health - health;
}
function gainXp(turn: Turn, amount: number) {
  let { xp, level, maxHealth, health } = turn.game.player, perks = 0;
  xp += amount;
  while (xp >= xpNeeded(level)) {
    xp -= xpNeeded(level);
    level++; perks++; maxHealth += 5;
    health = Math.min(maxHealth, health + 15);
    turn.say('You reach level ' + level + '.');
    turn.play('power');
  }
  turn.game = { ...withPlayer(turn.game, { xp, level, maxHealth, health }), perksDue: turn.game.perksDue + perks };
}
function hurtEnemy(turn: Turn, id: string, amount: number) {
  const enemy = worldOf(turn.game).enemies.find(e => e.id === id);
  if (!enemy || !isAlive(enemy)) return;
  const info = enemyInfo(enemy.kind);
  if (enemy.kind === 'undertow' && anchorsLeft(turn.game)) {
    turn.say('The anchors shield the Undertow. No damage.');
    return;
  }
  const hit: Enemy = { ...enemy, health: Math.max(0, enemy.health - amount), lastSeen: { x: turn.game.player.x, y: turn.game.player.y } };
  if (!isAlive(hit)) delete (hit as { aiming?: boolean }).aiming;
  turn.game = withWorld(turn.game, { enemies: worldOf(turn.game).enemies.map(e => e.id === id ? hit : e) });
  if (isAlive(hit)) {
    turn.say(`${info.name} hit for ${amount}. ${hit.health} left.`);
    turn.play(`hit:${enemy.kind}`);
    return;
  }
  if (info.inert === 'tank') {
    turn.play('explode');
    const near = gap(enemy, turn.game.player) <= plasmaRange, { player } = turn.game;
    turn.say('The tank bursts.' + (near ? ' You recover some health.' : ' You were too far away to use it.'));
    if (near) turn.game = withPlayer(turn.game, { health: Math.min(player.maxHealth, player.health + plasmaHealth) });
    return;
  }
  if (info.inert) {
    turn.say('The fuel drum explodes.');
    turn.play('explode');
    blast(turn, enemy, drumBlast);
    return;
  }
  turn.say(info.name + ' defeated.');
  turn.play(`kill:${enemy.kind}`);
  const earned = !enemy.called;
  turn.game = { ...withPlayer(turn.game, { credits: turn.game.player.credits + (earned ? info.credits : 0) }),
    stats: { ...turn.game.stats, kills: turn.game.stats.kills + 1 } };
  if (earned) gainXp(turn, info.xp);
}
function blast(turn: Turn, centre: Point, damage: number, except?: string) {
  for (const other of worldOf(turn.game).enemies) {
    if (other.id !== except && isAlive(other) && gap(other, centre) <= 1) hurtEnemy(turn, other.id, damage);
  }
  if (gap(turn.game.player, centre) <= 1) turn.say('The blast catches you for ' + hurtPlayer(turn, Math.ceil(damage / 2)) + '.');
}

/** A mender brings back one fallen enemy it can see. Each body can be raised once. */
function raise(turn: Turn, mender: Enemy): boolean {
  const grid = gridOf(turn.game), { player } = turn.game;
  const body = worldOf(turn.game).enemies.find(e => !isAlive(e) && !e.called && !enemyInfo(e.kind).inert && gap(e, mender) <= 5
    && !enemyAt(turn.game, e.x, e.y) && !(e.x === player.x && e.y === player.y) && hasLineOfSight(grid, mender, e));
  if (!body) return false;
  const back: Enemy = { ...body, health: Math.ceil(enemyInfo(body.kind).health / 2), called: true, lastSeen: { x: player.x, y: player.y } };
  turn.game = withWorld(turn.game, { enemies: worldOf(turn.game).enemies.map(e => e.id === body.id ? back : e) });
  turn.say(`Mender raises a ${enemyInfo(body.kind).name}.`);
  turn.play('attack:mender');
  return true;
}
function summon(turn: Turn, caller: Enemy): boolean {
  const { kind, cap } = enemyInfo(caller.kind).summons!, { enemies } = worldOf(turn.game), { player } = turn.game;
  const prefix = caller.id + '/';
  if (enemies.filter(e => isAlive(e) && e.id.startsWith(prefix)).length >= cap) return false;
  const grid = gridOf(turn.game);
  const spot = headings.map(h => ({ x: caller.x + offsets[h][0], y: caller.y + offsets[h][1] }))
    .find(p => isWalkable(grid, p.x, p.y) && !enemyAt(turn.game, p.x, p.y) && gap(p, player) > 0);
  if (!spot) return false;
  // Reusing the slot of a fallen follower keeps long fights from growing the save.
  const kept = enemies.filter(e => isAlive(e) || !e.id.startsWith(prefix));
  const next: Enemy = { id: prefix + turn.game.turn, kind, ...spot, health: enemyInfo(kind).health, called: true, lastSeen: { x: player.x, y: player.y } };
  turn.game = withWorld(turn.game, { enemies: [...kept, next] });
  turn.say(`${enemyInfo(caller.kind).name} calls up ${kind === 'ember' ? 'an ember' : 'a husk'}.`);
  turn.play(`attack:${caller.kind}`);
  return true;
}
/** The share of the Undertow's strength each running anchor takes. */
const anchorDrain = 0.08;
function enemyPhase(turn: Turn): void {
  turn.game = { ...turn.game, turn: turn.game.turn + 1 };
  const grid = gridOf(turn.game);
  for (const { id } of worldOf(turn.game).enemies) {
    if (turn.game.player.health <= 0) return;
    const current = worldOf(turn.game).enemies.find(e => e.id === id);
    if (!current) continue;
    let enemy = current;
    const info = enemyInfo(enemy.kind);
    if (!isAlive(enemy) || info.inert) continue;
    const { player } = turn.game;
    const store = (next: Enemy) => {
      enemy = next;
      turn.game = withWorld(turn.game, { enemies: worldOf(turn.game).enemies.map(e => e.id === id ? next : e) });
    };
    const sees = () => gap(enemy, player) <= 8 && hasLineOfSight(grid, enemy, player);
    const free = (p: Point) => !enemyAt(turn.game, p.x, p.y) && !(p.x === player.x && p.y === player.y);
    if (sees()) {
      if (!enemy.lastSeen) {
        // Noticing the player takes the whole turn, so nothing strikes without warning.
        store({ ...enemy, lastSeen: { x: player.x, y: player.y } });
        turn.say(info.name + ' notices you.');
        turn.play(`wake:${enemy.kind}`);
        continue;
      }
      store({ ...enemy, lastSeen: { x: player.x, y: player.y } });
    } else {
      if (enemy.aiming && !info.homing) {
        turn.say(info.name + ' loses sight of you.');
        store({ ...enemy, aiming: false });
        continue;
      }
      if (!enemy.lastSeen) continue;
    }
    const strike = (verb: string) => {
      let total = 0;
      for (let shot = 0; shot < (info.burst ?? 1); shot++) {
        const hit = roll(turn.game, info.damage[0], info.damage[1]);
        turn.game = hit.game;
        total += hit.value;
      }
      // Holding the bore open takes most of its strength. Each dead anchor gives some back.
      if (enemy.kind === 'undertow') total = Math.round(total * (1 - anchorsLeft(turn.game) * anchorDrain));
      turn.play(`attack:${enemy.kind}`);
      turn.say(`${info.name} ${verb} you for ${hurtPlayer(turn, total)}.`);
    };
    if (enemy.aiming) {
      store({ ...enemy, aiming: false });
      if (info.homing || gap(enemy, player) <= info.range + 1) strike(info.homing && !sees() ? 'follows and hits' : 'hits');
      else turn.say(info.name + ' falls short.');
      continue;
    }
    if (info.mends && raise(turn, enemy)) continue;
    if (info.summons && sees() && turn.game.turn % info.summons.every === 0 && summon(turn, enemy)) continue;
    if (info.range > 1 && sees() && gap(enemy, player) <= info.range) {
      store({ ...enemy, aiming: true });
      turn.say(`${info.name} ${info.aim}.`);
      continue;
    }
    // Summoners hang back; everything else closes in.
    if (info.summons && sees()) continue;
    for (let step = 0; step < info.speed; step++) {
      if (gap(enemy, player) === 1 || !info.speed) break;
      const goal = enemy.lastSeen!, visible = sees();
      const route = findPath(grid, enemy, p => visible ? gap(p, player) === 1 : gap(p, goal) === 0, free);
      if (!route?.length) {
        if (!visible) store({ ...enemy, lastSeen: undefined });
        break;
      }
      store({ ...enemy, ...route[0] });
    }
    // A fast mover can close in and be ready, but only bites from the next turn.
    if (info.range === 1 && gap(enemy, player) === 1 && worldOf(turn.game).enemies.find(e => e.id === id) === enemy) {
      const before = enemyBefore.get(id);
      if (before && before.x === enemy.x && before.y === enemy.y) strike('hits');
    }
  }
}
/** Positions at the start of the enemy phase, so arriving and striking never share a turn. */
const enemyBefore = new Map<string, Point>();
function endTurn(turn: Turn) {
  enemyBefore.clear();
  for (const e of worldOf(turn.game).enemies) enemyBefore.set(e.id, { x: e.x, y: e.y });
  if (turn.game.player.health > 0) enemyPhase(turn);
  lookAround(turn);
  if (turn.game.player.health <= 0) turn.say('You have died.');
}

function collect(turn: Turn) {
  const { player, level } = turn.game, pickup = pickupAt(turn.game, player.x, player.y);
  if (!pickup) return;
  switch (pickup.what) {
    case 'ammo': {
      const held = player.ammo[pickup.kind], amount = Math.min(ammoCap(player, pickup.kind), held + pickup.amount);
      if (amount === held) { turn.say('You cannot carry more ' + ammoKinds[pickup.kind].name + '.'); return; }
      turn.game = withPlayer(turn.game, { ammo: { ...player.ammo, [pickup.kind]: amount } });
      break;
    }
    case 'medkit': turn.game = withPlayer(turn.game, { medkits: player.medkits + 1 }); break;
    case 'vest': turn.game = withPlayer(turn.game, { armour: Math.min(100, player.armour + pickup.amount) }); break;
    case 'credits': turn.game = withPlayer(turn.game, { credits: player.credits + pickup.amount }); break;
    case 'weapon': {
      const { ammo } = weaponInfo(pickup.id);
      const gift = { bullets: 12, shells: 6, rockets: 3, cells: 12 };
      turn.game = withPlayer(turn.game, {
        weapon: pickup.id, weapons: player.weapons.includes(pickup.id) ? player.weapons : [...player.weapons, pickup.id],
        ammo: ammo ? { ...player.ammo, [ammo]: Math.min(ammoCap(player, ammo), player.ammo[ammo] + gift[ammo]) } : player.ammo,
      });
      break;
    }
    case 'pass': turn.game = withPlayer(turn.game, { passes: [...player.passes, pickup.id] }); break;
  }
  turn.game = withWorld(turn.game, { taken: [...worldOf(turn.game).taken, cellIndex(level, player.x, player.y)] });
  turn.say('Picked up ' + pickupName(pickup) + '.' + (pickup.what === 'weapon' ? ' ' + weaponInfo(pickup.id).note : ''));
  turn.play(pickup.what === 'weapon' ? 'weapon' : pickup.what === 'pass' ? 'power' : 'item');
}
function moveTo(turn: Turn, p: Point, facing: Facing) {
  turn.game = withPlayer(turn.game, { x: p.x, y: p.y, facing });
  turn.path.push(p);
  collect(turn);
  endTurn(turn);
}

// ---- Player actions ----

export type Command =
  | { type: 'step'; direction: 'forward' | 'back' }
  | { type: 'rotate'; direction: 'left' | 'right' }
  | { type: 'attack'; target: string }
  | { type: 'equip'; weapon: WeaponId }
  | { type: 'use' } | { type: 'wait' } | { type: 'medkit' }
  | { type: 'walk' }
  | { type: 'travel'; to: Point };

export function act(game: Game, command: Command): Outcome {
  if (game.player.health <= 0) return refuse(game, 'You have died.');
  const turn = new Turn(game), { player } = game;
  switch (command.type) {
    case 'rotate':
      turn.game = withPlayer(game, { facing: relativeFacing(player.facing, command.direction === 'left' ? -1 : 1) });
      return turn.done();
    case 'step': {
      const p = ahead(game, relativeFacing(player.facing, command.direction === 'back' ? 2 : 0));
      if (!isWalkable(gridOf(game), p.x, p.y) || enemyAt(game, p.x, p.y)) return refuse(game, 'Blocked by ' + describeTile(game, p) + '.');
      moveTo(turn, p, player.facing);
      return turn.done();
    }
    case 'walk': return walk(turn);
    case 'travel': return travel(turn, command.to);
    case 'wait': endTurn(turn); return turn.done();
    case 'medkit': {
      if (!player.medkits) return refuse(game, 'You have no medkits.');
      if (player.health >= player.maxHealth) return refuse(game, 'You are not hurt.');
      const health = Math.min(player.maxHealth, player.health + 25);
      turn.game = withPlayer(game, { medkits: player.medkits - 1, health });
      turn.say('Medkit used. Health ' + health + '.');
      turn.play('item');
      endTurn(turn);
      return turn.done();
    }
    case 'equip': {
      if (!player.weapons.includes(command.weapon)) return refuse(game, 'You do not have that.');
      turn.game = withPlayer(game, { weapon: command.weapon });
      turn.say(weaponInfo(command.weapon).name + ' ready.');
      turn.play('weapon');
      return turn.done();
    }
    case 'attack': return attack(turn, command.target);
    case 'use': return use(turn);
  }
}
function attack(turn: Turn, id: string): Outcome {
  const { game } = turn, { player } = game, info = weaponInfo(player.weapon);
  const target = targets(game).find(e => e.id === id);
  if (!target) return refuse(game, 'No target in range.');
  if (!canFire(game)) return refuse(game, 'Not enough ' + ammoKinds[info.ammo!].name + '. Change weapon.');
  const shot = roll(game, info.min, info.max), distance = gap(target, player);
  turn.game = withPlayer(shot.game, { facing: facingTowards(player, target, player.facing),
    ammo: info.ammo ? { ...player.ammo, [info.ammo]: player.ammo[info.ammo] - info.cost } : player.ammo });
  turn.play(`fire:${player.weapon}`);
  const base = shot.value + player.power;
  hurtEnemy(turn, id, info.close && distance > info.close ? Math.ceil(base / 2) : base);
  if (info.splash) { turn.play('explode'); blast(turn, target, info.splash, id); }
  endTurn(turn);
  return turn.done();
}
function use(turn: Turn): Outcome {
  const { game } = turn, p = ahead(game), thing = thingAt(game.level, p.x, p.y), index = cellIndex(game.level, p.x, p.y);
  if (enemyAt(game, p.x, p.y)) return refuse(game, 'Something is in the way.');
  if ((thing?.type === 'door' || thing?.type === 'secret') && tileAt(game, p.x, p.y) === 'wall') {
    if (thing.type === 'door') {
      if (thing.pass && !game.player.passes.includes(thing.pass)) return refuse(game, 'This door needs the ' + passNames[thing.pass] + '.');
      if (thing.flag && !hasFlag(game, thing.flag)) return refuse(game, thing.locked ?? 'Locked.');
    }
    turn.game = withWorld(game, { opened: [...worldOf(game).opened, index] });
    if (thing.type === 'secret') {
      turn.game = { ...turn.game, stats: { ...turn.game.stats, secrets: turn.game.stats.secrets + 1 } };
      turn.say('The panel gives way. You found a secret.');
      turn.play('secret');
      gainXp(turn, 10);
    } else turn.say('The door opens.');
    turn.play('door');
    endTurn(turn);
    return turn.done();
  }
  const fixture = fixtureAt(game, p.x, p.y);
  if (!fixture) return refuse(game, 'Nothing to use here.');
  if (visibleThreats(game).length && fixture.what !== 'anchor' && fixture.what !== 'bore' && fixture.what !== 'seal') {
    return refuse(game, 'Not while something can see you.');
  }
  switch (fixture.what) {
    case 'note': {
      // Record only a successful read. Being able to see a note is not
      // enough; refused interactions and unread fixtures reveal nothing.
      const readNotes = worldOf(game).readNotes ?? [];
      if (!readNotes.includes(index)) turn.game = withWorld(game, { readNotes: [...readNotes, index] });
      break;
    }
    case 'person':
      if (fixture.captive) {
        turn.game = withFlag(game, 'rescued-' + fixture.id);
        turn.say(people[fixture.id].rescued);
        turn.play('power');
        gainXp(turn, 20);
        return turn.done();
      }
      break;
    case 'anchor':
      if (hasFlag(game, fixture.id)) return refuse(game, 'This anchor is already dead.');
      turn.game = withFlag(game, fixture.id);
      turn.say('The anchor winds down. ' + (anchorsLeft(turn.game) ? anchorsLeft(turn.game) + ' left.' : 'The Undertow screams. It can be hurt now.')
        + (anchorsLeft(turn.game) && worldOf(game).enemies.some(e => e.kind === 'undertow' && isAlive(e)) ? ' The Undertow turns more of its strength on you.' : ''));
      turn.play('switch');
      endTurn(turn);
      return turn.done();
    case 'seal':
      if (hasFlag(game, 'breach-sealed')) return refuse(game, 'The breach is closed.');
      turn.game = withFlag(game, 'breach-sealed');
      turn.say('You drop the breach door. The lift can reach the Bore now.');
      turn.play('door');
      endTurn(turn);
      return turn.done();
    case 'bore':
      if (worldOf(game).enemies.some(e => e.kind === 'undertow' && isAlive(e))) return refuse(game, 'The Undertow is holding the bore open. Deal with it first.');
      turn.game = { ...game, finished: true };
      turn.say('The seal drops. The pull stops.');
      turn.play('lift');
      return turn.done();
  }
  turn.open = fixture;
  turn.play('switch');
  return turn.done();
}

/** Walks one step along a route. Reports whether anything happened that deserves a fresh decision. */
function advance(turn: Turn, next: Point): boolean {
  const { player } = turn.game;
  const wary = new Set(visibleThreats(turn.game).map(e => e.id)), said = turn.messages.length;
  moveTo(turn, next, facingTowards(player, next, player.facing));
  return turn.game.player.health < player.health || turn.messages.length > said || visibleThreats(turn.game).some(e => !wary.has(e.id));
}
/** Forward until a junction, an object, a threat or a wall. One tile at a time near enemies. */
function walk(turn: Turn): Outcome {
  const { facing } = turn.game.player;
  const open = (side: Facing) => {
    const p = ahead(turn.game, side);
    return isWalkable(gridOf(turn.game), p.x, p.y) || thingAt(turn.game.level, p.x, p.y) !== undefined;
  };
  const sidesOf = () => [relativeFacing(facing, -1), relativeFacing(facing, 1)].map(open).join();
  const first = ahead(turn.game);
  if (!isWalkable(gridOf(turn.game), first.x, first.y) || enemyAt(turn.game, first.x, first.y)) {
    return refuse(turn.game, 'Blocked by ' + describeTile(turn.game, first) + '.');
  }
  for (let steps = 0; steps < 12; steps++) {
    const p = ahead(turn.game), sides = sidesOf();
    if (!isWalkable(gridOf(turn.game), p.x, p.y) || enemyAt(turn.game, p.x, p.y)) break;
    if (advance(turn, p) || visibleThreats(turn.game).length || sidesOf() !== sides) break;
  }
  return turn.done();
}
function travel(turn: Turn, to: Point): Outcome {
  for (let steps = 0; steps < 200; steps++) {
    const route = routeTo(turn.game, to);
    if (!route) return steps ? turn.done() : refuse(turn.game, 'No clear way there.');
    if (!route.length) break;
    if (advance(turn, route[0])) return turn.done();
  }
  turn.game = withPlayer(turn.game, { facing: facingTowards(turn.game.player, to, turn.game.player.facing) });
  return turn.done();
}
const seenPassable = (game: Game) => {
  const seen = new Set(worldOf(game).seen);
  return (p: Point) => seen.has(cellIndex(game.level, p.x, p.y)) && !enemyAt(game, p.x, p.y);
};
/** Route over known floor to a tile, or to beside it when it cannot be stood on. */
export function routeTo(game: Game, to: Point): Point[] | undefined {
  const grid = gridOf(game), standing = isWalkable(grid, to.x, to.y);
  return findPath(grid, game.player, p => gap(p, to) === (standing ? 0 : 1), seenPassable(game));
}

const isFull = ({ player }: Game, pickup: Pickup) =>
  pickup.what === 'ammo' && player.ammo[pickup.kind] >= ammoCap(player, pickup.kind);

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export interface Destination { readonly label: string; readonly to: Point; readonly steps: number }
/** Useful known places, nearest first, with unexplored ground at the front. */
export function destinations(game: Game): Destination[] {
  const world = worldOf(game), seen = new Set(world.seen), grid = gridOf(game), found: Destination[] = [];
  // One flood fill gives the distance to everything, rather than a search per item.
  const passable = seenPassable(game), reach = new Map([[cellIndex(game.level, game.player.x, game.player.y), 0]]);
  const queue: Point[] = [game.player];
  let edge: Point | undefined;
  for (const p of queue) {
    const steps = reach.get(cellIndex(game.level, p.x, p.y))!;
    for (const heading of headings) {
      const next = { x: p.x + offsets[heading][0], y: p.y + offsets[heading][1] }, index = cellIndex(game.level, next.x, next.y);
      if (steps && !edge && !seen.has(index)) edge = p;
      if (reach.has(index) || !isWalkable(grid, next.x, next.y) || !passable(next)) continue;
      reach.set(index, steps + 1);
      queue.push(next);
    }
  }
  const add = (label: string, to: Point) => {
    const standing = isWalkable(grid, to.x, to.y);
    const near = (standing ? [to] : headings.map(h => ({ x: to.x + offsets[h][0], y: to.y + offsets[h][1] })))
      .map(p => reach.get(cellIndex(game.level, p.x, p.y))).filter(d => d !== undefined);
    const steps = Math.min(...near);
    if (near.length && (steps || !standing)) found.push({ label, to, steps });
  };
  for (const { x, y, index, thing } of cells(game.level)) {
    if (!seen.has(index) || !thing) continue;
    const closed = tileAt(game, x, y) === 'wall';
    if (thing.type === 'door' && closed) add(capital(doorName(game, { x, y }, side => reach.get(cellIndex(game.level, side.x, side.y)) ?? Infinity)), { x, y });
    if (thing.type === 'secret' && closed && world.hinted.includes(index)) add('Loose panel', { x, y });
    if (thing.type === 'fixture' && fixtureAt(game, x, y) && !(thing.fixture.what === 'anchor' && hasFlag(game, thing.fixture.id))
      && !(thing.fixture.what === 'seal' && hasFlag(game, 'breach-sealed'))) add(fixtureName(thing.fixture), { x, y });
    if (thing.type === 'pickup' && pickupAt(game, x, y) && !isFull(game, thing.pickup)) add('Take ' + pickupName(thing.pickup).replace(/^(an?|the) /, ''), { x, y });
  }
  found.sort((a, b) => a.steps - b.steps || a.label.localeCompare(b.label));
  // Two of the same thing are told apart by direction first.
  const splitTwins = (detail: (d: Destination) => string) => {
    const count = new Map<string, number>();
    for (const { label } of found) count.set(label, (count.get(label) ?? 0) + 1);
    found.forEach((d, i) => { if (count.get(d.label)! > 1) found[i] = { ...d, label: d.label + detail(d) }; });
  };
  splitTwins(d => ', ' + compassTo(game.player, d.to));
  // Two doors into one room can lie the same way, so say which room each opens from.
  splitTwins(({ to }) => {
    const near = thingAt(game.level, to.x, to.y)?.type === 'door' && headings.map(h => ({ x: to.x + offsets[h][0], y: to.y + offsets[h][1] }))
      .find(p => reach.has(cellIndex(game.level, p.x, p.y)));
    const from = near && roomAt(game.level, near.x, near.y);
    return from ? ', from ' + inWords(from) : '';
  });
  if (edge) found.unshift({ label: 'Explore onward', to: edge, steps: reach.get(cellIndex(game.level, edge.x, edge.y))! });
  return found;
}

// ---- The lift, the hub and progression ----

export function liftStops(game: Game): { level: LevelId; label: string; locked?: string }[] {
  const has = (id: 'blue' | 'amber' | 'red') => game.player.passes.includes(id);
  const hub: LevelId = hasFlag(game, 'fallen') || has('red') ? 'overrun' : 'landing';
  const trapped = game.level === 'overrun' && !hasFlag(game, 'breach-sealed') ? 'Close the breach first.' : undefined;
  const stops: { level: LevelId; label: string; locked?: string }[] = [
    { level: hub, label: 'The Landing' }, { level: 'intake', label: 'Intake', locked: trapped },
    { level: 'pumps', label: 'Pump Halls', locked: trapped },
    { level: 'archive', label: 'Records', locked: has('blue') ? trapped : 'Needs the ' + passNames.blue + '.' },
    { level: 'foundry', label: 'The Foundry', locked: has('amber') ? trapped : 'Needs the ' + passNames.amber + '.' },
    { level: 'core', label: 'The Bore', locked: !has('red') ? 'Needs the ' + passNames.red + '.' : hasFlag(game, 'breach-sealed') ? undefined : 'Close the breach at the Landing first.' },
  ];
  return stops.filter(stop => stop.level !== game.level);
}
export function rideLift(game: Game, to: LevelId): Outcome {
  const stop = liftStops(game).find(s => s.level === to);
  if (!stop) return refuse(game, 'The lift does not go there.');
  if (stop.locked) return refuse(game, stop.locked);
  const first = !game.worlds[to], start = startOf(to), turn = new Turn(game);
  let arrival: Point = start, facing = levels[to].facing;
  // Return trips start beside the lift, which on some maps is not where you first came in.
  for (const { x, y, thing } of cells(to)) {
    if (first || thing?.type !== 'fixture' || thing.fixture.what !== 'lift' || gap(start, { x, y }) === 1) continue;
    for (const heading of headings) {
      const [dx, dy] = offsets[heading], p = { x: x + dx, y: y + dy }, there = thingAt(to, p.x, p.y);
      if (levels[to].map[p.y][p.x] === '#' || there?.type === 'door') continue;
      arrival = p; facing = heading;
    }
  }
  turn.game = withPlayer({ ...game, level: to, worlds: { ...game.worlds, [to]: game.worlds[to] ?? createWorld(to) } }, { ...arrival, facing });
  if (to === 'overrun') turn.game = withFlag(turn.game, 'fallen');
  turn.play('lift');
  turn.say(levels[to].name + '.' + (first ? ' ' + levels[to].intro : ''));
  lookAround(turn);
  return turn.done();
}
export function begin(game: Game): Outcome {
  const turn = new Turn(game);
  lookAround(turn);
  return { ...turn.done(), messages: [levels[game.level].intro] };
}
export const perks: Record<PerkId, { name: string; note: string }> = {
  tough: { name: 'Tougher', note: '12 more health' }, aim: { name: 'Steadier aim', note: '2 more damage' },
  pockets: { name: 'Deeper pockets', note: 'carry a quarter more ammo' },
};
export function takePerk(game: Game, perk: PerkId): Game {
  if (!game.perksDue) return game;
  const { player } = game;
  const change = perk === 'tough' ? { maxHealth: player.maxHealth + 12, health: player.health + 12 }
    : perk === 'aim' ? { power: player.power + 2 } : { pockets: player.pockets + 1 };
  return { ...withPlayer(game, change), perksDue: game.perksDue - 1 };
}
export interface Offer { readonly label: string; readonly cost: number; readonly blocked?: string; readonly buy: (game: Game) => Game }
const ammoOffer = (game: Game, kind: AmmoKind, amount: number, cost: number): Offer => ({
  label: amount + ' ' + ammoKinds[kind].name, cost,
  blocked: game.player.ammo[kind] >= ammoCap(game.player, kind) ? 'You cannot carry more.' : undefined,
  buy: g => withPlayer(g, { ammo: { ...g.player.ammo, [kind]: Math.min(ammoCap(g.player, kind), g.player.ammo[kind] + amount) } }),
});
/** Stock grows with the weapons you own. After the Landing falls, Vance also heals. */
export function shopOffers(game: Game): Offer[] {
  const owns = (id: WeaponId) => game.player.weapons.includes(id);
  return [
    ammoOffer(game, 'bullets', 15, 10),
    ...(owns('scattergun') ? [ammoOffer(game, 'shells', 6, 12)] : []),
    ...(owns('launcher') ? [ammoOffer(game, 'rockets', 3, 18)] : []),
    ...(owns('lance') ? [ammoOffer(game, 'cells', 12, 15)] : []),
    { label: 'Medkit', cost: 20, buy: g => withPlayer(g, { medkits: g.player.medkits + 1 }) },
    { label: 'Vest', cost: 25, blocked: game.player.armour >= 100 ? 'Your armour is full.' : undefined,
      buy: g => withPlayer(g, { armour: Math.min(100, g.player.armour + 25) }) },
  ];
}
export const upgradeCost = (game: Game) => 30 + 25 * game.flags.filter(f => f.startsWith('upgrade-')).length;
export type HubService = PersonId | 'cabinet';
/** What a rescued person does for you. The quartermaster and machinist sell instead. */
export function hubService(game: Game, who: HubService): Outcome {
  const turn = new Turn(game), { player } = game;
  if (who === 'medic' || who === 'cabinet') {
    const health = Math.max(player.health, who === 'medic' ? player.maxHealth : Math.ceil(player.maxHealth * 0.6));
    if (health === player.health) return refuse(game, who === 'medic' ? 'You are in good shape.' : 'The cabinet can do no more for you.');
    turn.game = withPlayer(game, { health });
    turn.say('Health ' + health + ' of ' + player.maxHealth + '.');
    turn.play('item');
  } else if (who === 'machinist') {
    const cost = upgradeCost(game);
    if (player.credits < cost) return refuse(game, 'You need ' + cost + ' credits.');
    turn.game = withFlag(withPlayer(game, { credits: player.credits - cost, power: player.power + 2 }), 'upgrade-' + cost);
    turn.say('Every weapon now does 2 more damage.');
    turn.play('weapon');
  } else if (who === 'foreman') {
    if (hasFlag(game, 'foreman-gift')) return refuse(game, '"That was my only spare."');
    turn.game = withFlag(withPlayer(game, { armour: Math.min(100, player.armour + 50), medkits: player.medkits + 1 }), 'foreman-gift');
    turn.say('Haldane hands you a vest and a medkit.');
    turn.play('power');
  }
  return turn.done();
}
export function buy(game: Game, offer: Offer): Outcome {
  if (offer.blocked) return refuse(game, offer.blocked);
  if (game.player.credits < offer.cost) return refuse(game, 'You need ' + offer.cost + ' credits.');
  const paid = withPlayer(game, { credits: game.player.credits - offer.cost });
  return { game: offer.buy(paid), messages: ['Bought ' + offer.label.toLowerCase() + '.'], sounds: ['item'], path: [] };
}

/** Solving a puzzle sets its flag and hands over anything it produces. */
export function solve(game: Game, puzzle: 'breakers' | 'valves' | 'lockers' | 'pour' | 'gauge'): Outcome {
  const flag = { breakers: 'intake-power', valves: 'pumps-drained', lockers: 'vault-card', pour: 'red-cast', gauge: 'gauge-read' }[puzzle];
  if (hasFlag(game, flag)) return { game, messages: [], sounds: [], path: [] };
  const turn = new Turn(withFlag(game, flag));
  turn.play('power');
  if (puzzle === 'breakers') turn.say('Power returns. The lift doors are live.');
  if (puzzle === 'valves') turn.say('The pumps catch. Water drains out of the flooded hall.');
  if (puzzle === 'lockers') turn.say('The vault card is taped inside the locker door.');
  if (puzzle === 'pour') {
    turn.game = withPlayer(turn.game, { passes: [...turn.game.player.passes, 'red'] });
    turn.say('The furnace casts the red eye pass. Far above, something heavy hits the Landing doors.');
  }
  if (puzzle === 'gauge') {
    turn.game = withPlayer(turn.game, { power: turn.game.player.power + 3 });
    turn.say('The gauge opens. Inside is a tuning coil: every weapon does 3 more damage.');
  }
  gainXp(turn, 20);
  return turn.done();
}
/** A mistake at a puzzle stings but never kills. */
export function sting(game: Game, message: string): Outcome {
  const health = Math.max(1, game.player.health - 3);
  return { game: withPlayer(game, { health }), messages: [message + (health < game.player.health ? ' It hurts for ' + (game.player.health - health) + '.' : '')], sounds: ['hurt'], path: [] };
}
