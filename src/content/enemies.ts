export interface EnemyKindInfo {
  readonly name: string;
  readonly health: number;
  readonly damage: readonly [number, number];
  /** 1 is melee. Ranged attackers spend a turn aiming first, so you can break line of sight. */
  readonly range: number;
  readonly speed: number;
  readonly xp: number;
  readonly credits: number;
  readonly note: string;
  /** What the player hears on the aiming turn. */
  readonly aim?: string;
  /** Hits per attack. */
  readonly burst?: number;
  /** Once aimed, the shot lands even after line of sight is broken. */
  readonly homing?: boolean;
  /** Cannot be seen beyond this many tiles. */
  readonly stealth?: number;
  readonly summons?: { readonly kind: 'ember' | 'husk'; readonly every: number; readonly cap: number };
  readonly mends?: boolean;
  /** Scenery that can be shot but never acts. */
  readonly inert?: 'drum' | 'tank';
  /** Sprite prefix, frame suffixes and height in metres. */
  readonly art: { readonly sprite: string; readonly idle: string; readonly walk?: string; readonly attack?: string;
    readonly pain?: string; readonly corpse?: string; readonly height: number; readonly float?: number };
}
export const enemyKinds = {
  // Freedoom's human soldiers
  husk: { name: 'Husk', health: 14, damage: [2, 4], range: 1, speed: 1, xp: 6, credits: 2,
    note: 'What is left of the night shift. Slow, and only dangerous up close.',
    art: { sprite: 'poss', idle: 'a1', walk: 'b1', attack: 'f1', pain: 'h0', corpse: 'l0', height: 2.1 } },
  bailiff: { name: 'Bailiff', health: 22, damage: [4, 7], range: 5, speed: 1, xp: 10, credits: 4, aim: 'raises a shotgun',
    note: 'Company security, still following orders. Aims for a turn, then fires.',
    art: { sprite: 'spos', idle: 'a1', walk: 'b1', attack: 'f1', pain: 'g1', corpse: 'l0', height: 2.1 } },
  steward: { name: 'Steward', health: 18, damage: [3, 5], range: 4, speed: 1, xp: 8, credits: 14, aim: 'fumbles for a pistol',
    note: 'Paid the wages. Still carrying them.',
    art: { sprite: 'sswv', idle: 'a1', walk: 'b1', attack: 'g1', pain: 'h1', corpse: 'm0', height: 2 } },
  gunner: { name: 'Gunner', health: 38, damage: [2, 4], range: 6, speed: 1, xp: 18, credits: 7, aim: 'spins up a heavy gun', burst: 3,
    note: 'Spins up for a turn, then hits three times.',
    art: { sprite: 'cpos', idle: 'a1', walk: 'b1', attack: 'f1', pain: 'g1', corpse: 'n0', height: 2.2 } },
  // Things from below
  weaver: { name: 'Weaver', health: 20, damage: [4, 7], range: 6, speed: 1, xp: 10, credits: 3, aim: 'gathers a ball of fire',
    note: 'Gathers fire for a turn, then throws it.',
    art: { sprite: 'troo', idle: 'a1', walk: 'b1', attack: 'g1', pain: 'i0', corpse: 'm0', height: 2.2 } },
  ember: { name: 'Ember', health: 10, damage: [3, 5], range: 1, speed: 3, xp: 5, credits: 1,
    note: 'Fragile, but crosses three tiles a turn.',
    art: { sprite: 'skul', idle: 'a1', walk: 'b1', attack: 'c1', pain: 'e1', height: 1.2, float: 0.9 } },
  borer: { name: 'Borer', health: 34, damage: [6, 9], range: 1, speed: 2, xp: 14, credits: 4,
    note: 'Moves two tiles a turn and bites hard. Shoot it before it arrives.',
    art: { sprite: 'sarg', idle: 'a1', walk: 'b1', attack: 'f1', pain: 'h1', corpse: 'n0', height: 2.1 } },
  shade: { name: 'Shade borer', health: 30, damage: [6, 9], range: 1, speed: 2, xp: 18, credits: 5, stealth: 3,
    note: 'A borer you can barely see. Only shows itself within three tiles.',
    art: { sprite: 'sarg', idle: 'a1', walk: 'b1', attack: 'f1', pain: 'h1', corpse: 'n0', height: 2.1 } },
  skitter: { name: 'Skitter', health: 30, damage: [2, 4], range: 5, speed: 2, xp: 16, credits: 5, aim: 'lights up yellow', burst: 2,
    note: 'Small, quick, and fires twice.',
    art: { sprite: 'bspi', idle: 'a1d1', walk: 'b1e1', attack: 'g1', pain: 'i1', corpse: 'p0', height: 1.5 } },
  drifter: { name: 'Drifter', health: 42, damage: [6, 10], range: 7, speed: 1, xp: 18, credits: 6, aim: 'begins to glow',
    note: 'Glows for a turn, then spits. Long reach.',
    art: { sprite: 'head', idle: 'a1', attack: 'd1', pain: 'f1', corpse: 'l0', height: 2.1, float: 0.6 } },
  tangle: { name: 'Tangle', health: 52, damage: [6, 9], range: 7, speed: 1, xp: 24, credits: 8, aim: 'locks on to you', homing: true,
    note: 'Its shot follows you round corners. Hiding will not help, so hit it first.',
    art: { sprite: 'skel', idle: 'a1d1', walk: 'b1e1', attack: 'k1', pain: 'l1', corpse: 'q0', height: 2.3 } },
  brood: { name: 'Brood', health: 55, damage: [0, 0], range: 0, speed: 1, xp: 30, credits: 10,
    summons: { kind: 'ember', every: 3, cap: 2 },
    note: 'Never attacks. Breathes out embers instead, two at a time.',
    art: { sprite: 'pain', idle: 'a1', attack: 'f1', pain: 'g1', corpse: 'm0', height: 2.1, float: 0.6 } },
  mender: { name: 'Mender', health: 50, damage: [4, 7], range: 5, speed: 2, xp: 34, credits: 12, aim: 'raises its arms', mends: true,
    note: 'Raises the fallen. Always the first one to deal with.',
    art: { sprite: 'vile', idle: 'a1d1', walk: 'b1e1', attack: 'g0', pain: 'q0', corpse: 'z0', height: 2.6 } },
  stoker: { name: 'Stoker', health: 65, damage: [8, 12], range: 6, speed: 1, xp: 30, credits: 12, aim: 'draws back a burning fist',
    note: 'Armoured and strong. Break line of sight when it draws back.',
    art: { sprite: 'bos2', idle: 'a1', walk: 'b1', attack: 'g1', pain: 'h1', corpse: 'o0', height: 2.6 } },
  smelter: { name: 'Smelter', health: 95, damage: [10, 14], range: 6, speed: 1, xp: 42, credits: 18, aim: 'draws back a white-hot fist',
    note: 'A stoker that has been down here much longer.',
    art: { sprite: 'boss', idle: 'a1', walk: 'b1', attack: 'g1', pain: 'h1', corpse: 'o0', height: 2.8 } },
  bellower: { name: 'Bellower', health: 80, damage: [5, 8], range: 6, speed: 1, xp: 38, credits: 14, aim: 'fills its lungs', burst: 2,
    note: 'Fires from both shoulders at once.',
    art: { sprite: 'fatt', idle: 'a1', walk: 'b1', attack: 'h1', pain: 'j1', corpse: 't0', height: 2.5 } },
  loom: { name: 'The Loom', health: 130, damage: [3, 5], range: 7, speed: 1, xp: 70, credits: 30, aim: 'opens a row of red eyes', burst: 4,
    note: 'Guards the way down. Four hits an attack, so never stay in the open.',
    art: { sprite: 'spid', idle: 'a1', walk: 'b1', attack: 'h1', pain: 'i1', corpse: 's0', height: 2.6 } },
  choir: { name: 'The Choir', health: 70, damage: [0, 0], range: 0, speed: 0, xp: 40, credits: 15,
    summons: { kind: 'husk', every: 4, cap: 2 },
    note: 'Cannot move. Calls the dead shift back to work until you silence it.',
    art: { sprite: 'bbrn', idle: 'a0', pain: 'b0', height: 2.9 } },
  undertow: { name: 'The Undertow', health: 180, damage: [11, 15], range: 8, speed: 1, xp: 120, credits: 50,
    aim: 'opens its shell and floods the room with light',
    note: 'The thing the drill woke. Cannot be hurt while any anchor is running, but hits harder as each one stops.',
    art: { sprite: 'cybr', idle: 'a1', walk: 'b1', attack: 'f1', pain: 'g1', corpse: 'p0', height: 3.2 } },
  // Scenery that can be shot
  drum: { name: 'Fuel drum', health: 5, damage: [0, 0], range: 0, speed: 0, xp: 0, credits: 0, inert: 'drum',
    note: 'Explodes when shot, hurting everything beside it.',
    art: { sprite: 'bar1', idle: 'a0', height: 1.2 } },
  tank: { name: 'Plasma tank', health: 5, damage: [0, 0], range: 0, speed: 0, xp: 0, credits: 0, inert: 'tank',
    note: 'Medical plasma. Break it from close by to recover 12 health.',
    art: { sprite: 'keen', idle: 'a0', pain: 'b0', height: 1.7 } },
} as const satisfies Record<string, EnemyKindInfo>;
export type EnemyKind = keyof typeof enemyKinds;
export const enemyInfo = (kind: EnemyKind): EnemyKindInfo => enemyKinds[kind];
export const drumBlast = 16;
