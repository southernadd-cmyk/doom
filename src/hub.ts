import { achieved } from './achievements';
import type { Game } from './core/state';

/**
 * The Switch Game Hub (southernadd-cmyk/switch, docs/PROTOCOL.md) opens this game in a frame on the
 * same site. It owns the player's scan, speech and display settings and says where their saves go.
 * Everything here does nothing when the game is opened on its own.
 */
const id = 'hell-descent';
const scan = 'narbe-scan-settings', voice = 'narbe-voice-settings', display = 'switch-hub-display-settings';

type Values = Record<string, unknown>;
const oneOf = (...allowed: unknown[]) => (v: unknown) => allowed.includes(v);
const flag = oneOf(true, false);
const within = (min: number, max: number) => (v: unknown) => typeof v === 'number' && v >= min && v <= max;
const parking = ['Off', 'Chosen', 'Auto'];
/** Our setting, the hub message it travels in, the hub's name for it, and how to check and convert it. */
const shared: readonly { ours: string; type: string; theirs: string; valid: (v: unknown) => boolean; read?: (v: never) => unknown; write?: (v: never) => unknown }[] = [
  { ours: 'automatic', type: scan, theirs: 'autoScan', valid: flag },
  { ours: 'interval', type: scan, theirs: 'scanInterval', valid: oneOf(1000, 2000, 3000, 4000, 5000), read: (v: number) => v / 1000, write: (v: number) => v * 1000 },
  { ours: 'filter', type: scan, theirs: 'inputSensitivity', valid: oneOf(50, 100, 200, 300) },
  { ours: 'brake', type: scan, theirs: 'spaceBrake', valid: flag },
  { ours: 'wait', type: scan, theirs: 'waitForSpeech', valid: flag },
  { ours: 'parking', type: scan, theirs: 'parking', valid: oneOf('off', 'chosen', 'auto'), read: (v: string) => parking.find(p => p.toLowerCase() === v), write: (v: string) => v.toLowerCase() },
  { ours: 'loops', type: scan, theirs: 'loopsBeforeParking', valid: oneOf(1, 2, 3) },
  { ours: 'speech', type: voice, theirs: 'ttsEnabled', valid: flag },
  { ours: 'rate', type: voice, theirs: 'rate', valid: within(0.5, 2) },
  { ours: 'pitch', type: voice, theirs: 'pitch', valid: within(0, 2) },
  { ours: 'volume', type: voice, theirs: 'volume', valid: within(0, 1), read: (v: number) => Math.round(v * 100), write: (v: number) => v / 100 },
  { ours: 'highContrast', type: display, theirs: 'highContrast', valid: flag },
  { ours: 'largeText', type: display, theirs: 'largeText', valid: flag },
  { ours: 'reducedMotion', type: display, theirs: 'reducedMotion', valid: flag },
  { ours: 'highlight', type: display, theirs: 'highlight', valid: oneOf('yellow', 'cyan', 'white', 'pink') },
];

/** Settings from a hub message, in this game's terms. Anything unexpected is left out. */
export function fromHub(data: unknown): Values {
  const { type, settings } = (data ?? {}) as { type?: unknown; settings?: Values };
  if (!settings || typeof settings !== 'object') return {};
  return Object.fromEntries(shared.filter(s => type === s.type + '-changed' && s.valid(settings[s.theirs]))
    .map(s => [s.ours, s.read ? s.read(settings[s.theirs] as never) : settings[s.theirs]]));
}
/** The message that tells the hub about a change. The hub decides display settings itself. */
export function toHub(ours: string, value: unknown) {
  const s = shared.find(s => s.ours === ours && s.type !== display);
  return s && { type: s.type + '-changed', settings: { [s.theirs]: s.write ? s.write(value as never) : value } };
}
/**
 * Where this player's records go. Undefined means the normal place; null means the launch was
 * malformed, so nothing may be read or written.
 */
export function savePrefix(search: string, inHub: boolean): string | null | undefined {
  const ids = new URLSearchParams(search).getAll('hubProfile');
  if (!ids.length) return undefined;
  return inHub && ids.length === 1 && /^[a-f0-9]{32}$/.test(ids[0]) ? `switch-hub-save-v1:${ids[0]}:${id}:` : null;
}

interface HubSpeech { version: number; speak(caller: Window, text: string, done: (reason: string) => void): boolean; cancel(caller: Window): void }
export interface HubVoice { name: string | null; index: number }
export type Hub = ReturnType<typeof connect>;

function insideHub() {
  try { return parent !== window && parent.location.origin === location.origin && /^\/switch\/(index\.html)?$/.test(parent.location.pathname); }
  catch { return false; }
}
function connect() {
  const heard = new Set<string>(), told = new Set<string>();
  let listener: (settings: Values, voice?: HubVoice) => void = () => {};
  let settings: Values = {}, chosen: HubVoice | undefined, arrived = () => {};
  const post = (message: unknown) => parent.postMessage(message, location.origin);
  const ready = new Promise<void>(resolve => { arrived = resolve; setTimeout(resolve, 1000); });
  addEventListener('message', event => {
    if (event.source !== parent || event.origin !== location.origin) return;
    const patch = fromHub(event.data), type = (event.data as { type?: string } | null)?.type;
    if (!Object.keys(patch).length) return;
    if (type === voice + '-changed') {
      const { voiceName, voiceIndex } = (event.data as { settings: Values }).settings;
      chosen = { name: typeof voiceName === 'string' ? voiceName : null, index: Number.isInteger(voiceIndex) ? voiceIndex as number : 0 };
    }
    settings = { ...settings, ...patch };
    listener(patch, chosen);
    heard.add(type!);
    if (heard.size === 3) arrived();
  });
  for (const type of [scan, voice, display]) post({ type: type + '-request' });
  const speech = () => {
    try { const s = (parent as unknown as { SwitchHubSpeech?: HubSpeech }).SwitchHubSpeech; return s?.version === 1 ? s : undefined; }
    catch { return undefined; }
  };
  return {
    /** Settles once the player's settings have arrived, or after a second without them. */
    ready,
    listen(to: typeof listener) { listener = to; if (heard.size) to(settings, chosen); },
    changed(key: string, value: unknown) { const message = toHub(key, value); if (message) post(message); },
    voiceChanged(to: HubVoice) { chosen = to; post({ type: voice + '-changed', settings: { voiceName: to.name, voiceIndex: to.index } }); },
    /** Reads text in the hub's enhanced voice. False means that voice is off and the game should speak. */
    speak(text: string, done: (reason: string) => void) { try { return speech()?.speak(window, text, done) ?? false; } catch { return false; } },
    hush() { try { speech()?.cancel(window); } catch { /* The game's own speech is cancelled separately. */ } },
    exit() { post({ action: 'closeApp' }); },
    /** Tells the hub what this player's own game has earned, each once a visit. */
    achieve(game: Game) {
      if (!prefix) return;
      for (const message of achieved(game)) {
        const key = JSON.stringify(message);
        if (!told.has(key)) { told.add(key); post(message); }
      }
    },
  };
}

export const hub: Hub | undefined = typeof window !== 'undefined' && insideHub() ? connect() : undefined;
export const prefix = typeof window === 'undefined' ? undefined : savePrefix(location.search, !!hub);
