import { nextRandom, type RunState } from './run-state';

export const pistol = { id: 'pistol', name: 'Pistol', ammo: 'bullets', cost: 1, minDamage: 5, maxDamage: 15 } as const;
export type ShotResult =
  | { ok: true; state: RunState; damage: number }
  | { ok: false; state: RunState; reason: 'dead' | 'empty' };

/** Resolve one pistol discharge. Target selection and damage application belong to combat. */
export function firePistol(state: RunState): ShotResult {
  if (state.player.health <= 0) return { ok: false, state, reason: 'dead' };
  if (state.player.bullets < pistol.cost) return { ok: false, state, reason: 'empty' };
  const roll = nextRandom(state);
  const damage = pistol.minDamage + Math.floor(roll.value * (pistol.maxDamage - pistol.minDamage + 1));
  return { ok: true, damage, state: {
    ...roll.state, turn: state.turn + 1,
    player: { ...state.player, bullets: state.player.bullets - pistol.cost },
  } };
}
