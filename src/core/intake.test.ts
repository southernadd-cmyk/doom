import { describe, expect, it } from 'vitest';
import { act, begin, sceneryCue, targets } from './rules';
import { createGame, parseGame, withPlayer, withWorld, worldOf, type Difficulty, type Enemy, type Game } from './state';

function doorway(x: number, y: number, difficulty: Difficulty = 'standard', seed = 5) {
  const at = withPlayer(createGame(seed, difficulty), { x, y, facing: 'east', health: 15 });
  return act(begin(at).game, { type: 'use' }).game;
}
const find = (game: Game, kind: Enemy['kind']) => targets(game).find(e => e.kind === kind)!;

describe('Intake encounters', () => {
  it('offers a one-shot blast until the Husk moves away', () => {
    const game = doorway(3, 2);
    const drum = find(game, 'drum');
    expect(sceneryCue(game, drum)).toBe('Blast hits Husk');
    const shot = act(game, { type: 'attack', target: drum.id }).game;
    expect(shot.stats.kills).toBe(1);
    expect(shot.player.ammo.bullets).toBe(game.player.ammo.bullets - 1);
    expect(shot.player.health).toBe(game.player.health);
    const moved = act(game, { type: 'walk' }).game;
    expect(sceneryCue(moved, drum)).toBe('');
    expect(act(moved, { type: 'attack', target: drum.id }).game.stats.kills).toBe(0);
  });

  it('warns about a close blast and never identifies an unseen neighbour', () => {
    const game = doorway(3, 2);
    const drum = find(game, 'drum');
    expect(sceneryCue(withPlayer(game, { x: 6, y: 1 }), drum)).toBe('Blast hits you and Husk');
    const hidden = withWorld(game, { enemies: [drum, { ...find(game, 'husk'), kind: 'shade' }] });
    expect(sceneryCue(hidden, drum)).toBe('');
  });

  it('keeps the plasma hidden until the doorway and caps healing at missing health', () => {
    const outside = doorway(15, 7);
    expect(find(outside, 'tank')).toBeUndefined();
    const game = act(outside, { type: 'walk' }).game;
    const tank = find(game, 'tank');
    expect(find(game, 'steward').aiming).toBe(true);
    expect(sceneryCue(game, tank)).toBe('Heal 12');
    expect(sceneryCue(withPlayer(game, { health: 38 }), tank)).toBe('Heal 2');
    expect(sceneryCue(withPlayer(game, { health: 40 }), tank)).toBe('Full health');
    const restored = parseGame(JSON.stringify(game))!;
    const result = act(restored, { type: 'attack', target: tank.id });
    expect(result.game.player.health).toBeGreaterThan(game.player.health);
    expect(result.game.player.health).toBeLessThan(game.player.health + 12);
    expect(find(result.game, 'tank')).toBeUndefined();
    expect(worldOf(restored).enemies).toEqual(worldOf(game).enemies);
  });
});
