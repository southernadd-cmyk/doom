import { describe, expect, it } from 'vitest';
import { creatureGuide, notebookPages } from './notebook';
import { act, begin, rememberCreatures } from './rules';
import { createGame, createWorld, parseGame, withWorld, type Enemy, type Game } from './state';

function scene(): Game {
  const game = createGame(5);
  const enemies: Enemy[] = [
    { id: 'h', kind: 'husk', x: 6, y: 1, health: 14 },
    { id: 'h2', kind: 'husk', x: 7, y: 1, health: 14 },
    { id: 'drum', kind: 'drum', x: 8, y: 1, health: 5 },
    { id: 'shade', kind: 'shade', x: 10, y: 1, health: 30 },
    { id: 'boss', kind: 'undertow', x: 2, y: 1, health: 180 },
    { id: 'corpse', kind: 'bailiff', x: 8, y: 1, health: 0 },
  ];
  return { ...game, level: 'landing', player: { ...game.player, x: 5, y: 1, facing: 'east' },
    worlds: { landing: { ...createWorld('landing'), enemies } } };
}

describe('creature field guide', () => {
  it('records genuinely visible living creatures once, not hidden enemies, scenery, or corpses', () => {
    const old = scene();
    const current = begin(old).game;
    expect(current.encountered).toEqual(['husk']);
    expect(creatureGuide(current)).toEqual([{ title: 'Husk', place: 'In sight now', text: 'What is left of the night shift. Slow, and only dangerous up close.' }]);
    expect(rememberCreatures(current)).toBe(current);
    expect(old.encountered).toBeUndefined();
    expect(current.rngState).toBe(old.rngState);
    expect(current.turn).toBe(old.turn);
  });
  it('retains sights when the creature moves away, through save/load and level retry', () => {
    let current = begin(scene()).game;
    current = withWorld(current, { enemies: [{ id: 'b', kind: 'bailiff', x: 6, y: 1, health: 22 }] });
    const before = current.turn;
    current = act(current, { type: 'rotate', direction: 'left' }).game;
    expect(current.encountered).toEqual(['husk', 'bailiff']);
    expect(current.turn).toEqual(before);
    expect(creatureGuide(current).map(n => [n.title, n.place])).toEqual([['Bailiff', 'In sight now'], ['Husk', 'Seen earlier']]);
    current = parseGame(JSON.stringify(withWorld(current, { enemies: [] })))!;
    expect(creatureGuide(current).map(n => n.title)).toEqual(['Husk', 'Bailiff']);
    const checkpoint = withWorld(scene(), { enemies: [] });
    const retried = rememberCreatures(checkpoint, current.encountered);
    expect(retried.encountered).toEqual(current.encountered);
    expect(retried.turn).toBe(checkpoint.turn);
    expect(retried.worlds).toBe(checkpoint.worlds);
    expect(checkpoint.encountered).toBeUndefined();
    expect(createGame(5).encountered).toBeUndefined();
    expect(notebookPages(creatureGuide(retried)).every(p => p.text.split('\n')[1].length <= 108)).toBe(true);
  });
  it('supports an old save and rejects malformed recorded creature kinds', () => {
    expect(parseGame(JSON.stringify(scene()))).toEqual(scene());
    for (const encountered of ['husk', ['not-a-creature'], ['drum']]) {
      expect(parseGame(JSON.stringify({ ...scene(), encountered }))).toBeUndefined();
    }
  });
});
