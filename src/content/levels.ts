import type { Facing } from '../core/grid';
import type { AmmoKind, WeaponId } from './weapons';
import type { EnemyKind } from './enemies';

export type LevelId = 'intake' | 'landing' | 'pumps' | 'archive' | 'foundry' | 'overrun' | 'core';
export type PassId = 'blue' | 'amber' | 'red';
export const passNames: Record<PassId, string> = {
  blue: 'Blue cross pass', amber: 'Amber sun pass', red: 'Red eye pass',
};
export type PersonId = 'medic' | 'machinist' | 'archivist' | 'foreman' | 'quartermaster';
export type PuzzleId = 'breakers' | 'valves' | 'query' | 'lockers' | 'pour' | 'gauge';

export type Pickup =
  | { what: 'ammo'; kind: AmmoKind; amount: number }
  | { what: 'medkit' } | { what: 'vest'; amount: number } | { what: 'credits'; amount: number }
  | { what: 'weapon'; id: WeaponId } | { what: 'pass'; id: PassId };
export type Fixture =
  | { what: 'lift' }
  | { what: 'note'; title: string; text: string }
  | { what: 'puzzle'; id: PuzzleId; name: string }
  | { what: 'person'; id: PersonId; captive?: boolean }
  | { what: 'cabinet' }
  | { what: 'seal' }
  | { what: 'anchor'; id: string }
  | { what: 'bore' };
export type Thing =
  | { type: 'enemy'; kind: EnemyKind }
  | { type: 'pickup'; pickup: Pickup }
  | { type: 'door'; pass?: PassId; flag?: string; locked?: string }
  | { type: 'secret' }
  | { type: 'flood'; flag: string }
  | { type: 'fixture'; fixture: Fixture };

export interface Level {
  readonly name: string;
  readonly intro: string;
  readonly facing: Facing;
  readonly theme: 'intake' | 'landing' | 'pumps' | 'archive' | 'foundry' | 'core';
  readonly music: string;
  readonly map: readonly string[];
  readonly legend: Readonly<Record<string, Thing>>;
}
const enemy = (kind: EnemyKind): Thing => ({ type: 'enemy', kind });
const pickup = (value: Pickup): Thing => ({ type: 'pickup', pickup: value });
const fixture = (value: Fixture): Thing => ({ type: 'fixture', fixture: value });
const note = (title: string, text: string) => fixture({ what: 'note', title, text });

/** Symbols that mean the same thing on every map. `#` wall, `.` floor and `@` start are built in. */
export const common: Readonly<Record<string, Thing>> = {
  D: { type: 'door' }, S: { type: 'secret' }, L: fixture({ what: 'lift' }),
  h: enemy('husk'), r: enemy('bailiff'), c: enemy('weaver'), g: enemy('borer'),
  l: enemy('drifter'), k: enemy('stoker'), o: enemy('drum'), u: enemy('tank'), y: enemy('steward'), n: enemy('gunner'),
  q: enemy('ember'), i: enemy('skitter'), j: enemy('shade'), t: enemy('tangle'), p: enemy('brood'), z: enemy('mender'),
  x: enemy('smelter'), f: enemy('bellower'), w: enemy('loom'),
  a: pickup({ what: 'ammo', kind: 'bullets', amount: 7 }),
  s: pickup({ what: 'ammo', kind: 'shells', amount: 4 }),
  b: pickup({ what: 'ammo', kind: 'rockets', amount: 2 }),
  e: pickup({ what: 'ammo', kind: 'cells', amount: 9 }),
  m: pickup({ what: 'medkit' }), v: pickup({ what: 'vest', amount: 25 }),
  $: pickup({ what: 'credits', amount: 15 }),
};

export const levels: Record<LevelId, Level> = {
  intake: {
    name: 'Intake', theme: 'intake', music: 'd_e1m2', facing: 'east',
    intro: 'Harrow Deep, eleven kilometres down. You maintain the lifts. Ten minutes ago the drill broke through into something hollow, and the night shift stopped answering. Get power to the lift.',
    map: [
      '#####################',
      '#@..#...h...#..a.$..#',
      '#...D.......D.......#',
      '#.N.#...#...#..h....#',
      '###D#...#...###D#####',
      '#...#..a#...#...#.m.#',
      '#...#####.h.#.o.#...#',
      '#.a.........#...D.y.#',
      '#...#.o.#...#...#...#',
      '##S###D####D###D##P##',
      '#m$.#.....#.....#...#',
      '#.F.#..h..D..B..#.L.#',
      '#...#..a..#..h..#...#',
      '#####################',
    ],
    legend: {
      N: note('Shift handover', 'Lift is dead, breakers tripped again. The panel is by the lift doors, south side. Every breaker you throw also throws the ones next to it, so take your time. And whoever keeps hiding tins behind the loose panel by the store: we know.'),
      F: fixture({ what: 'person', id: 'medic', captive: true }),
      B: fixture({ what: 'puzzle', id: 'breakers', name: 'Breaker panel' }),
      P: { type: 'door', flag: 'intake-power', locked: 'The lift doors have no power. There is a breaker panel in the next room.' },
    },
  },
  landing: {
    name: 'The Landing', theme: 'landing', music: 'd_read_m', facing: 'south',
    intro: 'The Landing, where every shaft meets. Someone has barricaded the doors and kept the lights on. Anyone you rescue will make their way here.',
    map: [
      '#################',
      '#...#.......#...#',
      '#.M.D.......D.Q.#',
      '#...#...@...#...#',
      '#####.......#####',
      '#...#.......#...#',
      '#.A.D...L...D.K.#',
      '#...#.......#...#',
      '#####.......#####',
      '#...#.......#...#',
      '#.U.D...H...D.C.#',
      '#...#########...#',
      '#################',
    ],
    legend: {
      M: fixture({ what: 'person', id: 'medic' }), Q: fixture({ what: 'person', id: 'quartermaster' }),
      A: fixture({ what: 'person', id: 'archivist' }), K: fixture({ what: 'person', id: 'machinist' }),
      U: fixture({ what: 'person', id: 'foreman' }), C: fixture({ what: 'cabinet' }),
      H: note('Notice board', 'STILL MISSING: the medic, last seen at Intake. The machinist, last seen in the Pump Halls. The archivist, last seen in Records. The foreman, last seen in the Foundry. If you find them, send them here. Check behind loose panels. People hide.'),
    },
  },
  pumps: {
    name: 'Pump Halls', theme: 'pumps', music: 'd_e2m2', facing: 'east',
    intro: 'The Pump Halls. Water is coming up from somewhere below, and it is warm. The shift lead kept a blue pass for the lower shafts.',
    map: [
      '#######################',
      '#L@.#....h....#..a..q.#',
      '#...D.........D.......#',
      '#...#..#...#..#...#####',
      '##D##..#.h.#..#...#.m$#',
      '#...#..#####..#.h.X.b.#',
      '#.h.#....c....#...#.e.#',
      '#...###D###D###########',
      '#.a.#....#..J.#...i.s.#',
      '#...D..V.#....~....g..#',
      '#####.o..#.c..#.o.....#',
      '#..$#######S###.......#',
      '#.N.D...uG....####D####',
      '#v..#.....m...#...T.h.#',
      '#######################',
    ],
    legend: {
      V: fixture({ what: 'puzzle', id: 'valves', name: 'Valve controls' }),
      '~': { type: 'flood', flag: 'pumps-drained' },
      G: fixture({ what: 'person', id: 'machinist', captive: true }),
      J: pickup({ what: 'weapon', id: 'scattergun' }),
      T: pickup({ what: 'pass', id: 'blue' }),
      X: { type: 'door', pass: 'red' },
      N: note('Machinist\'s notebook', 'It does not dig. It pulls. Three anchors hold the way open and they run off our own power. Shut them down and it can be hurt like anything else.'),
    },
  },
  archive: {
    name: 'Records', theme: 'archive', music: 'd_e1m9', facing: 'east',
    intro: 'Records. Every door in Harrow Deep reports here. The amber pass is in the vault, and the vault card is in somebody\'s locker. The query terminal still has power.',
    map: [
      '#######################',
      '#L@.#.....h.....#.s...#',
      '#...D...#.#.#...D..r..#',
      '#...#.h.#.#.#...#...$.#',
      '#...#..j#.#.#...###D###',
      '##D##.r.#.#.#.c.#.....#',
      '#...#...........#..l..#',
      '#.h.D.....Q.....D.....#',
      '#...#...n.......#..a..#',
      '#.K.#####D###E#####S###',
      '#...#.......#.....#...#',
      '##D##..c.z..#..k..#.R.#',
      '#.a.#.......#.....#$..#',
      '#m..#...J...#..O..#v..#',
      '#######################',
    ],
    legend: {
      Q: fixture({ what: 'puzzle', id: 'query', name: 'Query terminal' }),
      K: fixture({ what: 'puzzle', id: 'lockers', name: 'Staff lockers' }),
      E: { type: 'door', flag: 'vault-card', locked: 'The vault needs its card. The last person to open it still has the card in their locker. The query terminal will know who that was.' },
      J: pickup({ what: 'weapon', id: 'repeater' }),
      O: pickup({ what: 'pass', id: 'amber' }),
      R: fixture({ what: 'person', id: 'archivist', captive: true }),
    },
  },
  foundry: {
    name: 'The Foundry', theme: 'foundry', music: 'd_e2m6', facing: 'east',
    intro: 'The Foundry casts every key in the station. Pour the right alloy and it will cast you the red pass. The crew left notes on the order, and they did not agree on much.',
    map: [
      '#########################',
      '#L@.#...g...#.....#..e..#',
      '#...D.......D..c..D..p..#',
      '#...#..o....#.....#.....#',
      '##D##..###..###D#####D###',
      '#...#..#1#..#.......#...#',
      '#.r.D..#.#..D...c...#.h.#',
      '#...#..D.#..#..###..D...#',
      '##D##..###..#..#F#..#.2.#',
      '#.b.#.......#..#.#..#####',
      '#.$.#...f...D.......#.v.#',
      '#.3.#..u....#.k...t.#.U.#',
      '###S###D#########D###...#',
      '#...#.....#.m.#.....S...#',
      '#.a.D..I..#.s.D..Y..#.e.#',
      '#########################',
    ],
    legend: {
      1: note('Scorched note', 'The glass goes in LAST or it boils straight off. I have learned this twice.'),
      2: note('Neat handwriting', 'Chrome goes in straight after the iron. Not later. Straight after.'),
      3: note('Note on a glove', 'Nickel will not take unless there is chrome in the pot already.'),
      F: fixture({ what: 'puzzle', id: 'pour', name: 'Casting furnace' }),
      I: note('Foreman\'s log', 'Sealed myself in next to the lance store when they came up the ramp. If you are reading this, knock on the walls.'),
      U: fixture({ what: 'person', id: 'foreman', captive: true }),
      Y: pickup({ what: 'weapon', id: 'lance' }),
    },
  },
  overrun: {
    name: 'The Landing, Fallen', theme: 'landing', music: 'd_e3m3', facing: 'north',
    intro: 'The barricades are down. The survivors have fallen back to the lift. Close the breach at the north end, or the lift cannot go any lower.',
    map: [
      '#################',
      '#.s.#h..Y..h#.m.#',
      '#.b.D.......D...#',
      '#.r.#...x...#.n.#',
      '#####..#.#..#####',
      '#...#.......#...#',
      '#.X.D.o...o.D.g.#',
      '#.a.#..c.i..#.e.#',
      '#####.......##S##',
      '#####...@...#.$v#',
      '#######QL.###.J.#',
      '#################',
    ],
    legend: {
      Y: fixture({ what: 'seal' }), Q: fixture({ what: 'person', id: 'quartermaster' }),
      X: fixture({ what: 'puzzle', id: 'gauge', name: 'Depth gauge' }),
      J: pickup({ what: 'weapon', id: 'launcher' }),
    },
  },
  core: {
    name: 'The Bore', theme: 'core', music: 'd_e3m8', facing: 'east',
    intro: 'The bottom of the bore. Something enormous is holding the way open. Three anchors feed it. Shut them down, finish it, and seal the bore.',
    map: [
      '#####################',
      '#L@.#..s..#..e..#.m.#',
      '#...D..j..D..n..D.b.#',
      '#...#.....#.....#.a.#',
      '#####..h..#..g..##D##',
      '#.v.D.....###D###...#',
      '#.e.#...1.#...#.....#',
      '#######D###...#..2..#',
      '#......u..........w.#',
      '#..#..#.....#..#....#',
      '#.o.....W...........#',
      '#..#..#.....#..#..m.#',
      '#.........c.........#',
      '#C..3.....Z....s....#',
      '#####################',
    ],
    legend: {
      1: fixture({ what: 'anchor', id: 'anchor-1' }), 2: fixture({ what: 'anchor', id: 'anchor-2' }),
      3: fixture({ what: 'anchor', id: 'anchor-3' }),
      W: enemy('undertow'), C: enemy('choir'), Z: fixture({ what: 'bore' }),
    },
  },
};
export const levelIds = Object.keys(levels) as LevelId[];
