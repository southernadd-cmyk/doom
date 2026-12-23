import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { achieved } from './achievements';
import { people } from './content/people';
import { createGame, createWorld, type Game } from './core/state';

const { achievements } = JSON.parse(readFileSync('public/hub.config.json', 'utf8')) as { achievements: { id: string; progress?: { event: string; target: number } }[] };
/** The listed achievements a game has earned, counted as the hub counts them. */
const earned = (change: Partial<Game> = {}) => {
  const sent = achieved({ ...createGame(1), ...change });
  return achievements.filter(({ id, progress }) => progress
    ? new Set(sent.flatMap(m => 'eventId' in m && m.eventId === progress.event ? [m.occurrenceId] : [])).size >= progress.target
    : sent.some(m => 'achievementId' in m && m.achievementId === id)).map(a => a.id);
};
const captives = Object.keys(people).filter(p => people[p as keyof typeof people].rescued).map(p => 'rescued-' + p);
const stats = { kills: 0, secrets: 0, deaths: 0 };

it('starts with none', () => expect(earned()).toEqual([]));
it('counts levels, secrets and people', () => {
  expect(earned({ worlds: { intake: createWorld('intake'), landing: createWorld('landing') } })).toEqual(['going-down']);
  expect(earned({ stats: { ...stats, secrets: 1 } })).toEqual(['loose-panel']);
  expect(earned({ flags: ['breach-sealed', captives[0]] })).toEqual(['first-rescue']);
  expect(captives).toHaveLength(4);
  expect(earned({ flags: captives })).toEqual(['first-rescue', 'everyone-out']);
});
it('tells the ways of finishing apart', () => {
  expect(earned({ finished: true, stats: { ...stats, deaths: 2 } })).toEqual(['bore-sealed']);
  expect(earned({ finished: true, stats })).toEqual(['bore-sealed', 'never-fell']);
  expect(earned({ finished: true, difficulty: 'hard', stats: { ...stats, deaths: 1 } })).toEqual(['bore-sealed', 'hard-way-down']);
});
