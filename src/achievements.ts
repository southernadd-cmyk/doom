import type { Game } from './core/state';

/** Messages for the Switch Game Hub (switch/docs/game-achievements.md). public/hub.config.json lists the achievements. */
export type Achieved = { type: 'hub-achievement-unlocked'; achievementId: string } | { type: 'hub-achievement-progress'; eventId: string; occurrenceId: string };

/** What a game has earned so far. The hub ignores repeats, so this can be worked out again at any time. */
export function achieved(game: Game): Achieved[] {
  const rescued = game.flags.filter(f => f.startsWith('rescued-'))
    .map(f => ({ type: 'hub-achievement-progress' as const, eventId: 'person-rescued', occurrenceId: f.slice('rescued-'.length) }));
  const unlocked = {
    'going-down': !!game.worlds.landing,
    'loose-panel': game.stats.secrets > 0,
    'the-bore': !!game.worlds.core,
    'bore-sealed': game.finished,
    'never-fell': game.finished && game.stats.deaths === 0,
    'hard-way-down': game.finished && game.difficulty === 'hard',
  };
  return [...rescued, ...Object.entries(unlocked).filter(([, yes]) => yes).map(([achievementId]) => ({ type: 'hub-achievement-unlocked' as const, achievementId }))];
}
