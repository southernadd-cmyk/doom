import { parseGame, type Game } from '../core/state';

const slot = 'hell-descent:save:v1', arrival = 'hell-descent:checkpoint:v1';
/** The current game and the state on arriving at this level. Falls back to memory when storage is blocked. */
export class Saves {
  private memory = new Map<string, string>();
  private write(key: string, game: Game) {
    const text = JSON.stringify(game);
    this.memory.set(key, text);
    try { localStorage.setItem(key, text); } catch { /* This session still has the copy above. */ }
  }
  private read(key: string): Game | undefined {
    let text = this.memory.get(key) ?? null;
    try { text ??= localStorage.getItem(key); } catch { /* Storage is unavailable. */ }
    return parseGame(text);
  }
  save(game: Game) { this.write(slot, game); }
  checkpoint(game: Game) { this.write(arrival, game); }
  load() { return this.read(slot); }
  loadCheckpoint() { return this.read(arrival); }
  clear() {
    this.memory.clear();
    try { localStorage.removeItem(slot); localStorage.removeItem(arrival); } catch { /* Nothing stored. */ }
  }
}
