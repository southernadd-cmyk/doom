export const ammoKinds = {
  bullets: { name: 'bullets', cap: 60 },
  shells: { name: 'shells', cap: 24 },
  rockets: { name: 'rockets', cap: 12 },
  cells: { name: 'cells', cap: 45 },
} as const;
export type AmmoKind = keyof typeof ammoKinds;

export interface Weapon {
  readonly name: string;
  readonly ammo?: AmmoKind;
  readonly cost: number;
  readonly min: number;
  readonly max: number;
  readonly range: number;
  /** Beyond this many tiles the weapon does half damage. */
  readonly close?: number;
  /** Damage dealt to everything next to the target, the player included. */
  readonly splash?: number;
  readonly note: string;
}
export const weapons = {
  fists: { name: 'Fists', cost: 0, min: 4, max: 7, range: 1, note: 'Next to you only. Never runs out.' },
  pistol: { name: 'Pistol', ammo: 'bullets', cost: 1, min: 6, max: 10, range: 7, note: 'Steady at any distance.' },
  scattergun: { name: 'Scattergun', ammo: 'shells', cost: 1, min: 15, max: 22, range: 5, close: 2, note: 'Best within 2 tiles, half damage beyond.' },
  repeater: { name: 'Repeater', ammo: 'bullets', cost: 3, min: 16, max: 24, range: 7, note: 'Three bullets a burst.' },
  launcher: { name: 'Launcher', ammo: 'rockets', cost: 1, min: 30, max: 40, range: 7, splash: 14, note: 'Blast hits everything beside the target, including you.' },
  lance: { name: 'Arc lance', ammo: 'cells', cost: 3, min: 26, max: 36, range: 7, note: 'Three cells a shot.' },
} as const satisfies Record<string, Weapon>;
export type WeaponId = keyof typeof weapons;
export const weaponOrder = Object.keys(weapons) as WeaponId[];
export const weaponInfo = (id: WeaponId): Weapon => weapons[id];
