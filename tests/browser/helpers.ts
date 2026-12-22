import type { Page } from '@playwright/test';
import { createGame, createWorld, startOf, type Game, type Player } from '../../src/core/state';
import { begin } from '../../src/core/rules';
import { levels, type LevelId } from '../../src/content/levels';

/** A saved game standing on any level, so screens can be tested without playing up to them. */
export function gameOn(level: LevelId, player: Partial<Player> = {}, flags: string[] = []): Game {
  const game = createGame(5);
  return begin({ ...game, level, flags, worlds: { ...game.worlds, [level]: createWorld(level) },
    player: { ...game.player, ...startOf(level), facing: levels[level].facing, ...player } }).game;
}
export async function seed(page: Page, settings: Record<string, unknown>, game?: Game) {
  await page.addInitScript(([s, g]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('hell-descent:scanner:v1', s);
    if (g) for (const key of ['save', 'checkpoint']) localStorage.setItem(`hell-descent:${key}:v1`, g);
  }, [JSON.stringify({ speech: false, sound: 0, music: 0, ...settings }), game ? JSON.stringify(game) : ''] as const);
}
export const click = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click();
