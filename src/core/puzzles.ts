import type { PuzzleId } from '../content/levels';

/** Every puzzle is pure and seeded, so answers differ between games but survive a save. */
function pick(seed: number, salt: number, size: number): number {
  let t = (seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) % size;
}

// Breakers: each switch also throws its neighbours. Any starting state of four is solvable.
export function startBreakers(seed: number): number[] {
  const starts = [[1, 3], [0, 2], [0, 1, 3], [0, 2, 3]];
  let state = [1, 1, 1, 1];
  for (const press of starts[pick(seed, 1, starts.length)]) state = throwBreaker(state, press);
  return state;
}
export function throwBreaker(state: readonly number[], index: number): number[] {
  return state.map((on, i) => Math.abs(i - index) <= 1 ? 1 - on : on);
}

// Valves: three valves, three gauges that each read the sum of two of them.
export const gaugePairs = [[0, 1], [1, 2], [0, 2]] as const;
export function valveTargets(seed: number): number[] {
  const answers = [[3, 1, 2], [1, 3, 2], [2, 0, 3], [2, 3, 1], [3, 2, 0]];
  const answer = answers[pick(seed, 2, answers.length)];
  return gaugePairs.map(([a, b]) => answer[a] + answer[b]);
}
export const gaugeReadings = (valves: readonly number[]) => gaugePairs.map(([a, b]) => valves[a] + valves[b]);

// Records: a small relational database the player really queries.
export type Row = Readonly<Record<string, string>>;
export type Database = Readonly<Record<string, readonly Row[]>>;
const names = ['Okafor', 'Brandt', 'Ilic', 'Tamura', 'Moss', 'Pryce'];
const roles = ['Geologist', 'Welder', 'Pump tech', 'Clerk', 'Welder', 'Security'];
const lockers = ['08', '12', '19', '27', '31', '44'];
export function database(seed: number): Database {
  const last = pick(seed, 3, 6);
  const at = (step: number) => String((last + step) % 6 + 1);
  const turn = 1 + pick(seed, 4, 5);
  return {
    staff: names.map((name, i) => ({ id: String(i + 1), name, role: roles[i], locker: lockers[(i + turn) % 6] })),
    doorlog: [
      ['21:10', 'VAULT', at(1)], ['21:40', 'PUMPS', at(2)], ['22:05', 'VAULT', at(3)],
      ['22:30', 'FOUNDRY', at(4)], ['23:15', 'VAULT', at(0)], ['23:50', 'PUMPS', at(5)],
    ].map(([time, door, staff_id]) => ({ time, door, staff_id })),
  };
}
export interface Query { readonly table?: string; readonly column?: string; readonly value?: string }
export function sql(query: Query): string {
  return `SELECT * FROM ${query.table ?? '…'}` + (query.column ? ` WHERE ${query.column} = ${query.value ? `'${query.value}'` : '…'}` : '');
}
export function runQuery(db: Database, query: Query): readonly Row[] {
  const rows = (query.table && db[query.table]) || [];
  return query.column && query.value ? rows.filter(row => row[query.column!] === query.value) : rows;
}
export function describeRow(row: Row): string {
  return Object.entries(row).map(([key, value]) => key.replace('_', ' ') + ' ' + value).join(', ');
}
export const lockerNumbers = lockers;
export function vaultLocker(seed: number): string {
  const db = database(seed);
  const visits = runQuery(db, { table: 'doorlog', column: 'door', value: 'VAULT' });
  const last = [...visits].sort((a, b) => a.time.localeCompare(b.time)).at(-1)!;
  return runQuery(db, { table: 'staff', column: 'id', value: last.staff_id })[0].locker;
}

// Furnace: three notes around the level allow exactly one order.
export const metals = ['Nickel', 'Glass', 'Iron', 'Chrome'] as const;
export function pourFault(order: readonly string[]): string | undefined {
  if (order.indexOf('Glass') !== 3) return 'The glass boils off and the mix spits at you.';
  if (order.indexOf('Chrome') !== order.indexOf('Iron') + 1) return 'The iron cools before the chrome takes. The mix cracks.';
  if (order.indexOf('Nickel') < order.indexOf('Chrome')) return 'The nickel will not take. The mix splits.';
}

// Depth gauge: halve, then add four.
export const gaugeSeries = [96, 48, 52, 26, 30, 15];
export const gaugeChoices = [34, 28, 19, 60];
export const gaugeAnswer = 19;

export const puzzleHints: Record<PuzzleId, string> = {
  breakers: 'Breakers: work from one end. Use each breaker to fix the one before it.',
  valves: 'Valves: add all three gauge targets and halve it. That is all three valves together. Take away a gauge and you have the valve it does not read.',
  query: 'Records: ask the door log for VAULT and find the latest time. Then look that staff number up in the staff table.',
  lockers: 'Records: the locker number is in the staff table.',
  pour: 'Furnace: glass is last, iron and chrome go together, and nickel needs chrome first.',
  gauge: 'Depth gauge: look at what happens every second number.',
};
