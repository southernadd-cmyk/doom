import { hub, prefix } from './hub';

// In the hub only sound and music belong to the game, so the hub's settings never overwrite the standalone ones.
const key = prefix ? prefix + 'settings' : prefix === null ? null : hub ? 'hell-descent:hub-settings:v1' : 'hell-descent:scanner:v1';
const choices = {
  interval: [2, 3, 4, 5, 1],
  filter: [50, 100, 200, 300],
  parking: ['Off', 'Chosen', 'Auto'],
  loops: [2, 3, 1],
  brake: [true, false],
  wait: [false, true],
  automatic: [true, false],
  speech: [true, false],
  rate: [1, 1.25, 1.5, 2, 0.5, 0.75],
  pitch: [1, 1.25, 1.5, 0.5, 0.75],
  volume: [100, 25, 50, 75],
  sound: [75, 100, 0, 25, 50],
  music: [50, 75, 100, 0, 25],
  highContrast: [false, true],
  largeText: [false, true],
  reducedMotion: [false, true],
  highlight: ["yellow", "cyan", "white", "pink"],
};

type Preferences = { [K in keyof typeof choices]: typeof choices[K][number] };
export const options: { [K in keyof Preferences]: Preferences[K][] } = choices;

export function preferences(): Preferences {
  let stored: Record<string, unknown> = {};
  try {
    const data = JSON.parse((key && localStorage.getItem(key)) ?? '{}');
    if (data && typeof data === 'object') stored = data;
  } catch { /* Private browsing or damaged storage. */ }
  return Object.fromEntries(Object.entries(choices).map(([name, options]) =>
    [name, options.find(value => value === stored[name]) ?? options[0]]
  )) as Preferences;
}

export function save(settings: Preferences) {
  if (!key) return;
  const { sound, music } = settings;
  try { localStorage.setItem(key, JSON.stringify(hub ? { sound, music } : settings)); }
  catch { /* Settings still apply for this session. */ }
}

// Keep switch history across panel changes. A rejected bounce must not
// extend the filter indefinitely.
export class SwitchFilter {
  private down = new Set<string>();
  private last = new Map<string, number>();

  press(key: string, delay: number) {
    const now = performance.now();
    if (this.down.has(key) || now - (this.last.get(key) ?? -Infinity) < delay) return false;
    this.down.add(key);
    this.last.set(key, now);
    return true;
  }

  release(key: string) {
    if (this.down.delete(key)) this.last.set(key, performance.now());
  }

  blur() {
    for (const key of this.down) this.release(key);
  }
}
