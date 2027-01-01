import { enemyInfo } from '../content/enemies';
import { visibleThreats } from './rules';
import { levelIds, levels, passNames, type LevelId, type PersonId } from '../content/levels';
import { people } from '../content/people';
import { roomAt } from '../content/rooms';
import { headings, offsets } from './grid';
import { cells, cellIndex, hasFlag, type Game } from './state';

export interface NotebookEntry {
  readonly title: string;
  readonly place: string;
  readonly text: string;
}
export type NotebookSection = 'notes' | 'doors' | 'rescues';

/** The notebook is a read-only view of save state and authored text that was
 * actually read. Seen floor is enough to know a door or captive exists,
 * never enough to know the text of a note or an unhinted secret. */
export function notebook(game: Game): Record<NotebookSection, NotebookEntry[]> {
  const notes: NotebookEntry[] = [], doors: NotebookEntry[] = [];
  const sightings = new Map<PersonId, { level: LevelId; room?: string }>();
  let noticeRead = false, foremanLogRead = false;
  for (const level of levelIds) {
    const world = game.worlds[level];
    if (!world || !Array.isArray(world.seen) || !Array.isArray(world.opened)) continue;
    const seen = new Set(world.seen), read = new Set(Array.isArray(world.readNotes) ? world.readNotes : []);
    for (const { x, y, index, thing } of cells(level)) {
      if (!thing) continue;
      const room = roomAt(level, x, y);
      const place = levels[level].name + (room ? ', ' + room : '');
      if (thing.type === 'fixture' && thing.fixture.what === 'note' && read.has(index)) {
        const { title, text } = thing.fixture;
        notes.push({ title, place, text });
        if (level === 'landing' && title === 'Notice board') noticeRead = true;
        if (level === 'foundry' && title === "Foreman's log") foremanLogRead = true;
      }
      if (!seen.has(index)) continue;
      if (thing.type === 'fixture' && thing.fixture.what === 'person' && thing.fixture.captive) {
        sightings.set(thing.fixture.id, { level, room });
      }
      if (thing.type !== 'door' || world.opened.includes(index)) continue;
      const needsPass = thing.pass && !game.player.passes.includes(thing.pass);
      const needsMechanism = thing.flag && !hasFlag(game, thing.flag);
      if (!needsPass && !needsMechanism) continue;
      // Only name adjacent rooms on the explored side of this door, not
      // the undiscovered area beyond it. Never record the door's hidden hint.
      const near = [...new Set(headings.flatMap(facing => {
        const [dx, dy] = offsets[facing], nx = x + dx, ny = y + dy;
        if (nx < 0 || nx >= levels[level].map[0].length || ny < 0 || ny >= levels[level].map.length
          || !seen.has(cellIndex(level, nx, ny))) return [];
        const adjacent = roomAt(level, nx, ny);
        return adjacent ? [adjacent] : [];
      }))];
      doors.push({ title: 'Locked door', place: levels[level].name + (near.length ? ', near ' + near.join(' / ') : ''),
        text: (needsPass ? 'Needs the ' + passNames[thing.pass!] + '.' : '') +
          (needsMechanism ? (needsPass ? ' ' : '') + 'Locked by an unresolved mechanism.' : '') });
    }
  }
  // Roles and last-known areas are stated on the notice board. If the board
  // has not been read, do not enumerate the missing crew from the level data.
  const roster = [
    ['medic', 'intake'], ['machinist', 'pumps'], ['archivist', 'archive'], ['foreman', 'foundry'],
  ] as const;
  const rescues: NotebookEntry[] = [];
  for (const [id, last] of roster) {
    const rescued = hasFlag(game, 'rescued-' + id), sight = sightings.get(id);
    if (!rescued && !sight && !noticeRead && !(id === 'foreman' && foremanLogRead)) continue;
    const role = id.charAt(0).toUpperCase() + id.slice(1);
    rescues.push({
      title: rescued || sight ? people[id].name : role,
      place: sight ? levels[sight.level].name + (sight.room ? ', ' + sight.room : '') : levels[last].name,
      text: rescued ? 'Rescued.' : sight ? 'Spotted. Rescue still outstanding.' : 'Last known location from a read note. Not yet spotted.',
    });
  }
  return { notes, doors, rescues };
}

/** Current sightings first, then the creatures encountered earlier in the
 * same journey. Never infer a creature from explored floor or map data. */
export function creatureGuide(game: Game): NotebookEntry[] {
  const visible = new Set(visibleThreats(game).map(e => e.kind));
  return [...new Set([...visible, ...(game.encountered ?? [])])].map(kind => ({
    title: enemyInfo(kind).name,
    place: visible.has(kind) ? 'In sight now' : 'Seen earlier',
    text: enemyInfo(kind).note,
  }));
}

export interface NotebookPage {
  readonly title: string;
  readonly text: string;
}
/** Small page-sized chunks. Preserve all words even at large text, without
 * requiring a player to scroll or re-read unrevealed source entries. */
export function notebookPages(entries: readonly NotebookEntry[]): NotebookPage[] {
  return entries.flatMap(entry => {
    const parts: string[] = [];
    let line = '';
    for (const word of entry.text.split(/\s+/)) {
      if (line && (line + ' ' + word).length > 108) { parts.push(line); line = ''; }
      line += (line ? ' ' : '') + word;
    }
    if (line) parts.push(line);
    return parts.map((part, i) => ({ title: entry.title, text: entry.place + (parts.length > 1 ? ' · Part ' + (i + 1) + ' of ' + parts.length : '') + '\n' + part }));
  });
}
