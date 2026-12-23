import type { LevelId } from './levels';

/** A name and the map tiles it covers: left, top, right, bottom. A room can have several entries. The first match wins. */
export type Room = readonly [name: string, x1: number, y1: number, x2: number, y2: number];

export const rooms: Record<LevelId, readonly Room[]> = {
  intake: [
    ['Locker room', 1, 1, 3, 3], ['Muster hall', 5, 1, 11, 6], ['Canteen', 13, 1, 19, 3], ['Tool store', 1, 5, 4, 8],
    ['Lower hall', 5, 7, 11, 8], ['Fuel store', 13, 5, 15, 8], ['Pay office', 17, 5, 19, 8], ['Hidden store', 1, 10, 3, 12],
    ['Repair bay', 5, 10, 9, 12], ['Breaker room', 11, 10, 15, 12], ['Lift lobby', 17, 10, 19, 12],
  ],
  landing: [
    ['Infirmary', 1, 1, 3, 3], ['Quartermaster\'s store', 13, 1, 15, 3], ['Archivist\'s office', 1, 5, 3, 7], ['Workshop', 13, 5, 15, 7],
    ['Foreman\'s office', 1, 9, 3, 11], ['First aid room', 13, 9, 15, 11], ['Main hall', 5, 1, 11, 10],
  ],
  pumps: [
    ['Lift lobby', 1, 1, 3, 3], ['Upper pump hall', 5, 1, 13, 6], ['Filter room', 15, 1, 21, 2], ['Filter room', 15, 3, 17, 6],
    ['Strongroom', 19, 4, 21, 6], ['Crew room', 1, 5, 3, 9], ['Valve room', 5, 8, 8, 10], ['Tool store', 10, 8, 13, 10],
    ['Flooded hall', 15, 8, 21, 11], ['Machinist\'s bunk', 1, 11, 3, 13], ['Service tunnel', 5, 12, 13, 13], ['Shift lead\'s office', 15, 13, 21, 13],
  ],
  archive: [
    ['Lift lobby', 1, 1, 3, 4], ['Card stacks', 5, 1, 15, 8], ['Microfilm room', 17, 1, 21, 3], ['Reading room', 17, 5, 21, 8],
    ['Locker room', 1, 6, 3, 10], ['Cleaner\'s store', 1, 12, 3, 13], ['Server room', 5, 10, 11, 13], ['Vault', 13, 10, 17, 13],
    ['Hidden stack', 19, 10, 21, 13],
  ],
  foundry: [
    ['Lift lobby', 1, 1, 3, 3], ['Control booth', 8, 5, 8, 7], ['Casting floor', 5, 1, 11, 11], ['Mould shop', 13, 1, 17, 3],
    ['Slag room', 19, 1, 23, 3], ['Crew room', 1, 5, 3, 7], ['Powder store', 1, 9, 3, 11], ['Furnace hall', 13, 5, 19, 11],
    ['Assay office', 21, 5, 23, 8], ['Sealed store', 21, 10, 23, 14], ['Foreman\'s store', 1, 13, 3, 14],
    ['Foreman\'s office', 5, 13, 9, 14], ['First aid post', 11, 13, 13, 14], ['Lance store', 15, 13, 19, 14],
  ],
  overrun: [
    ['Infirmary', 1, 1, 3, 3], ['Quartermaster\'s store', 13, 1, 15, 3], ['Archivist\'s office', 1, 5, 3, 7], ['Workshop', 13, 5, 15, 7],
    ['Weapon cache', 13, 9, 15, 10], ['Main hall', 5, 1, 11, 10],
  ],
  core: [
    ['Lift lobby', 1, 1, 3, 3], ['Drill control', 5, 1, 9, 6], ['Gantry', 11, 1, 15, 4], ['Supply room', 17, 1, 19, 3],
    ['Blast store', 1, 5, 3, 6], ['Access tunnel', 11, 6, 13, 7], ['Anchor bay', 15, 5, 19, 7], ['Bore hall', 1, 8, 19, 13],
  ],
};
export const roomAt = (level: LevelId, x: number, y: number): string | undefined =>
  rooms[level].find(([, x1, y1, x2, y2]) => x >= x1 && x <= x2 && y >= y1 && y <= y2)?.[0];
/** Mid-sentence form: "the lift lobby". */
export const inWords = (room: string) => 'the ' + room.charAt(0).toLowerCase() + room.slice(1);
