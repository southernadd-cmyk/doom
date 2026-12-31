import { describe, expect, it } from 'vitest';
import { act, begin } from './rules';
import { cells, createGame, createWorld, parseGame, withPlayer, withWorld, type Game } from './state';
import { type LevelId } from '../content/levels';
import { notebook, notebookPages } from './notebook';

function scene(level: LevelId, x: number, y: number): Game {
  const game = createGame(5);
  return begin(withPlayer({ ...game, level, worlds: { [level]: { ...createWorld(level), enemies: [] } } },
    { x, y, facing: 'south' })).game;
}
describe('field notebook', () => {
  it('seen note is not read content; successful reading is saved once and does not spend a turn', () => {
    const game = scene('intake', 2, 2);
    expect(notebook(game).notes).toEqual([]);
    expect(notebook(game).rescues).toEqual([]);
    const read = act(game, { type: 'use' });
    expect(read.open?.what).toBe('note');
    expect(read.game.turn).toBe(game.turn);
    expect(notebook(read.game).notes.map(n => n.title)).toEqual(['Shift handover']);
    expect(notebook(read.game).notes[0].text).toMatch(/Every breaker/);
    expect(notebook(act(read.game, { type: 'use' }).game).notes).toHaveLength(1);
    expect(notebook(parseGame(JSON.stringify(read.game))!).notes).toEqual(notebook(read.game).notes);
    expect(notebook(game).notes).toHaveLength(0);
  });
  it('blocked note interactions do not mark notes as read', () => {
    const game = withWorld(scene('intake', 2, 2), { enemies: [{ id: 'blocker', kind: 'husk', health: 10, x: 2, y: 3 }] });
    const read = act(game, { type: 'use' });
    expect(read.open).toBeUndefined();
    expect(notebook(read.game).notes).toHaveLength(0);
  });
  it('only known missing people are listed, including the roles announced on the read notice board', () => {
    const game = scene('landing', 8, 9);
    expect(notebook(game).rescues).toHaveLength(0);
    const read = act(game, { type: 'use' }).game;
    expect(notebook(read).rescues.map(r => r.title)).toEqual(['Medic', 'Machinist', 'Archivist', 'Foreman']);
    expect(notebook(read).rescues.every(r => /Not yet spotted/.test(r.text))).toBe(true);
    const seen = scene('intake', 2, 12);
    const rescuer = withPlayer(seen, { facing: 'north' });
    expect(notebook(rescuer).rescues.map(r => r.title)).toEqual(['Osei, medic']);
    const rescued = act(rescuer, { type: 'use' }).game;
    expect(notebook(rescued).rescues[0].text).toBe('Rescued.');
    expect(notebook(rescued).rescues).toHaveLength(1);
  });
  it('records seen locked doors without secrets or hidden mechanism clues and removes unlocked doors', () => {
    const game = scene('pumps', 2, 1);
    const locked = [...cells('pumps')].find(c => c.thing?.type === 'door' && c.thing.pass === 'red')!;
    const secret = [...cells('pumps')].find(c => c.thing?.type === 'secret')!;
    const seen = withWorld(game, { seen: [locked.index, secret.index] });
    expect(notebook(game).doors).toHaveLength(0);
    expect(notebook(seen).doors).toEqual([{ title: 'Locked door', place: 'Pump Halls', text: 'Needs the Red eye pass.' }]);
    expect(notebook(withPlayer(seen, { passes: ['red'] })).doors).toHaveLength(0);
    expect(notebook(withWorld(seen, { opened: [locked.index] })).doors).toHaveLength(0);
    expect(notebook(scene('intake', 2, 2)).doors.every(d=>!d.text.includes('breaker'))).toBe(true);
  });
  it('pages preserve all read words in small pieces without changing saves', () => {
    const text = notebook(act(scene('intake', 2, 2), { type: 'use' }).game).notes;
    const pages = notebookPages(text);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.map(p=>p.text.split('\n')[1]).join(' ')).toBe(text[0].text);
    expect(pages.every(p=>p.text.split('\n')[1].length <= 108)).toBe(true);
  });
});
