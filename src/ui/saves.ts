import { parseGame, type Game } from '../core/state';
import { prefix } from '../hub';

// Each hub player has their own records, and never sees the standalone ones.
const slot = prefix ? prefix + 'save' : 'hell-descent:save:v1', arrival = prefix ? prefix + 'checkpoint' : 'hell-descent:checkpoint:v1';
/** A malformed hub launch may not touch anyone's saves, so it plays from memory alone. */
const storage = () => { if (prefix === null) throw new Error('No storage for this launch'); return localStorage; };
/** The current game and the state on arriving at this level. Falls back to memory when storage is blocked. */
export class Saves {
  private memory = new Map<string, string>();
  private write(key: string, game: Game) {
    const text = JSON.stringify(game);
    this.memory.set(key, text);
    try { storage().setItem(key, text); } catch { /* This session still has the copy above. */ }
  }
  private read(key: string): Game | undefined {
    let text = this.memory.get(key) ?? null;
    try { text ??= storage().getItem(key); } catch { /* Storage is unavailable. */ }
    return parseGame(text);
  }
  save(game: Game) { this.write(slot, game); }
  checkpoint(game: Game) { this.write(arrival, game); }
  load() { return this.read(slot); }
  loadCheckpoint() { return this.read(arrival); }
  clear() {
    this.memory.clear();
    try { storage().removeItem(slot); storage().removeItem(arrival); } catch { /* Nothing stored. */ }
  }
}
