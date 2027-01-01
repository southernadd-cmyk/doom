import { Voices } from '../voices';
import { hub } from '../hub';
import { offlinePlay } from '../offline';
import { letter } from './lettering';
import { options, preferences, save, SwitchFilter } from '../scanner';

export interface Item { readonly label: string; readonly spoken?: string; readonly run: () => void;
  /** Shown, so the choice and its reason stay visible, and left out of the scan. */
  readonly blocked?: boolean }
export interface Panel {
  /** Used as a CSS class and to keep the scan position when a panel redraws itself. */
  readonly id: string;
  readonly title: string;
  /** Reading text. Shown above the choices and spoken when the panel opens. */
  readonly text?: string;
  readonly items: readonly Item[];
  /** Where to put the highlight. Defaults to neutral, so a press during a change does nothing. */
  readonly at?: number;
  /** Extra words spoken before the highlighted label. */
  readonly say?: string;
  /** Hold the scan until this has been spoken. */
  readonly important?: boolean;
  /** Draw the choices in the Freedoom menu font. */
  readonly lettered?: boolean;
}
export type Settings = ReturnType<typeof preferences>;

/** One- and two-switch scanning, speech and settings. Knows nothing about the game itself. */
export function mountMenu(hooks: { settings: (s: Settings) => void; speaking: (on: boolean) => void; input: () => void }) {
  const choices = document.querySelector<HTMLElement>('#choices')!;
  const hint = document.querySelector<HTMLElement>('#hint')!;
  const announcement = document.querySelector<HTMLElement>('#announcement')!;
  const main = document.querySelector<HTMLElement>('main')!;
  const settings = preferences(), filter = new SwitchFilter(), voices = new Voices();
  const canSpeak = !!window.speechSynthesis && !!window.SpeechSynthesisUtterance;
  let brake = false, parked = false, native = false, blurred = false, waiting = false;
  let loops = 0, active = -1, generation = 0;
  let timer: number | undefined, recovery: number | undefined, startup: number | undefined;
  let offlineSpeechFailed = false;
  let panel: Panel = { id: 'empty', title: '', items: [] };
  let buttons: HTMLButtonElement[] = [];

  function applyDisplay() {
    const root = document.documentElement;
    root.classList.toggle('large', settings.largeText);
    root.classList.toggle('contrast', settings.highContrast);
    root.classList.toggle('reduced', settings.reducedMotion);
    root.style.setProperty('--highlight', settings.highlight);
    hooks.settings(settings);
  }
  const live = () => panel.items.flatMap((item, i) => item.blocked ? [] : [i]);
  const single = () => live().length === 1;
  function schedule() {
    clearTimeout(timer);
    if (single() || panel.id === 'confirm' || !settings.automatic || brake || parked || native || document.hidden || blurred || waiting) return;
    timer = window.setTimeout(next, settings.interval * 1000);
  }
  function announce(text: string, important = false, test = false) {
    const token = ++generation;
    clearTimeout(recovery);
    clearTimeout(startup);
    waiting = false;
    hooks.speaking(false);
    const offline = offlinePlay(), voice = offline ? voices.local : voices.current;
    const speak = canSpeak && (!offline || !!voice) && (test || (settings.speech && !native));
    announcement.textContent = speak ? '' : text;
    if (canSpeak) speechSynthesis.cancel();
    hub?.hush();
    if (offline) instructions();
    if (!speak || !text) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = settings.rate;
    utterance.pitch = settings.pitch;
    utterance.volume = settings.volume / 100;
    utterance.lang = voice?.lang ?? 'en';
    if (voice) utterance.voice = voice;
    const hold = (settings.wait || important) && !single();
    waiting = hold;
    const finish = () => {
      if (token !== generation) return;
      clearTimeout(recovery);
      clearTimeout(startup);
      hooks.speaking(false);
      if (!waiting) return;
      waiting = false;
      schedule();
    };
    const failed = () => {
      if (token !== generation) return;
      announcement.textContent = text;
      if (offline) { offlineSpeechFailed = true; instructions(); }
      finish();
    };
    utterance.onstart = () => {
      if (token !== generation) return;
      clearTimeout(startup);
      if (offline && offlineSpeechFailed) { offlineSpeechFailed = false; instructions(); }
      hooks.speaking(true);
    };
    utterance.onend = finish;
    utterance.onerror = failed;
    // Some browsers never report the end of speech, so scanning always recovers.
    if (hold) recovery = window.setTimeout(offline ? () => { if (token === generation) { failed(); speechSynthesis.cancel(); } } : finish,
      Math.min(20000, 3000 + text.length * 80 / settings.rate));
    const inHub = !offline && hub?.speak(text, reason => {
      if (token !== generation) return;
      if (reason !== 'ended') announcement.textContent = text;
      finish();
    });
    if (inHub) { if (token === generation) hooks.speaking(true); return; }
    if (offline) {
      // Some installed voices never start. A failed start still exposes the
      // label and releases Wait for speech; never try an online/default voice.
      startup = window.setTimeout(() => { if (token === generation) { failed(); speechSynthesis.cancel(); } }, 1000);
    }
    try { speechSynthesis.speak(utterance); }
    catch { failed(); }
  }
  const keys = () => native ? 'Tab to move · Enter to select' : parked ? 'Scan parked · Press your switch to resume'
    : !settings.automatic ? 'Next switch: move · Select switch: choose' : brake ? 'Scan paused · Optional pause switch: resume · Select switch: choose'
    : 'Wait for the highlight · Press your switch to choose';
  function instructions() {
    const playing = panel.id === 'actions';
    const note = parked ? 'Scan parked · Press your switch to resume' : brake && playing ? 'Scan paused · Press your optional pause switch to resume' : '';
    const unavailable = offlinePlay() && settings.speech && !native && (!canSpeak || !voices.local || offlineSpeechFailed);
    const words = panel.text ? panel.text + (note ? '\n' + note : '') : playing ? note : panel.title + ' · ' + keys();
    hint.textContent = [words, unavailable ? 'Offline speech unavailable. Read the highlighted choice.' : ''].filter(Boolean).join('\n');
    hint.hidden = !hint.textContent;
  }
  function highlight(index: number, spoken?: string, important = false) {
    active = index;
    buttons.forEach((button, i) => button.classList.toggle('scanned', i === active && !parked && !native));
    instructions();
    const label = panel.items[active]?.spoken ?? panel.items[active]?.label ?? '';
    announce(parked ? 'Scan parked. Press your switch to resume.' : spoken ?? label, important);
    schedule();
  }
  function next() {
    const following = live().find(i => i > active);
    if (following !== undefined) return highlight(following);
    if (settings.automatic && settings.parking === 'Auto' && ++loops >= settings.loops) parked = true;
    highlight(-1);
  }
  function show(to: Panel) {
    const label = (button: HTMLButtonElement, text: string) => { if (to.lettered) void letter(button, text); else button.textContent = text; };
    const same = to.id === panel.id && to.items.length === panel.items.length;
    panel = to;
    loops = 0;
    main.dataset.panel = to.id;
    choices.className = to.id + (to.text ? ' reading' : '');
    if (same) {
      // Keep the same buttons, so native focus and the layout both hold still.
      buttons.forEach((button, i) => { label(button, to.items[i].label); button.disabled = !!to.items[i].blocked; });
    } else {
      buttons = to.items.map((item, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.disabled = !!item.blocked;
        label(button, item.label);
        button.onclick = () => { hooks.input(); choose(i); };
        return button;
      });
      choices.replaceChildren(...buttons);
    }
    hint.scrollTop = 0;
    let at = single() ? live()[0] : to.at ?? -1;
    if (at >= 0 && to.items[at]?.blocked) at = live().find(i => i > at) ?? live()[0] ?? -1;
    const words = [to.say, to.text, at >= 0 ? to.items[at]?.spoken ?? to.items[at]?.label : to.text || to.say ? '' : to.title].filter(Boolean).join(' ');
    if (native) buttons[at >= 0 ? at : live()[0] ?? 0]?.focus();
    highlight(at, words, !!(to.important || to.text));
  }
  function choose(index: number) {
    if (index < 0 || !panel.items[index] || panel.items[index].blocked) return;
    brake = false;
    parked = !native && settings.automatic && settings.parking === 'Chosen';
    panel.items[index].run();
  }

  // ---- Settings, shared by the title screen and the in-game menu ----
  function cycle(key: keyof Settings) {
    const values = options[key] as unknown[];
    (settings as Record<string, unknown>)[key] = values[(values.indexOf(settings[key]) + 1) % values.length];
    save(settings);
    hub?.changed(key, settings[key]);
    applyDisplay();
  }
  const shown = (key: keyof Settings, unit = '') => { const v = settings[key]; return typeof v === 'boolean' ? (v ? 'on' : 'off') : v + unit; };
  type Row = readonly [keyof Settings, string, string?];
  function group(id: string, title: string, rows: readonly Row[], back: () => void, extra: Item[] = [], at?: number, say?: string) {
    const redraw = (index: number, words?: string) => group(id, title, rows, back, extra, index, words);
    show({ id, title, at, say, items: [{ label: 'Back', run: back },
      ...rows.map(([key, label, unit], i) => ({ label: `${label} ${shown(key, unit)}`, run: () => { cycle(key); redraw(i + 1); } })), ...extra] });
  }
  function openSettings(back: () => void, at?: number) {
    const again = (index: number) => () => openSettings(back, index);
    show({ id: 'settings', title: 'Settings', at, items: [
      { label: 'Back', run: back },
      { label: settings.automatic ? 'Two switch scan' : 'Automatic scan', run: () => {
        if (!settings.automatic || native) { cycle('automatic'); openSettings(back, 1); return; }
        // Asking for Space first proves a second switch exists before relying on it.
        show({ id: 'confirm', title: 'Two switch scan', text: 'Only continue if you have two switches: press your Next switch to confirm. Press your Select switch to cancel.', items: [{ label: 'Cancel', run: again(1) }] });
        confirmed = again(1);
      } },
      { label: 'Scan timing', run: () => group('group', 'Scan timing', [['interval', 'Interval', ' s'], ['filter', 'Filter', ' ms'], ['brake', 'Scan pause'],
        ['parking', 'Parking'], ['loops', 'Auto loops'], ['wait', 'Wait for speech']], again(2)) },
      { label: 'Speech', run: () => openSpeech(again(3)) },
      // The hub sets the display for every game, and does not accept changes to it from one.
      ...(hub ? [] : [{ label: 'Display', run: () => group('group', 'Display', [['highContrast', 'High contrast'], ['largeText', 'Large text'], ['reducedMotion', 'Reduced motion'], ['highlight', 'Highlight']], again(4)) }]),
      { label: 'Sound and music', run: () => group('group', 'Sound', [['sound', 'Effects', '%'], ['music', 'Music', '%']], again(hub ? 4 : 5)) },
    ] });
  }
  let confirmed = () => {};
  function openSpeech(back: () => void, at?: number, say?: string) {
    if (!canSpeak) { show({ id: 'group', title: 'Speech unavailable', items: [{ label: 'Back', run: back }] }); return; }
    const set = (key: keyof Settings, index: number) => () => { cycle(key); openSpeech(back, index); };
    show({ id: 'group', title: voices.label, at, say, items: [
      { label: 'Back', run: back }, { label: settings.speech ? 'Mute speech' : 'Enable speech', run: set('speech', 1) },
      { label: 'Previous voice', run: () => { voices.step(-1); openSpeech(back, 2, voices.label + '.'); } },
      { label: 'Next voice', run: () => { voices.step(1); openSpeech(back, 3, voices.label + '.'); } },
      { label: `Speed ${settings.rate}×`, run: set('rate', 4) }, { label: `Pitch ${settings.pitch}`, run: set('pitch', 5) },
      { label: `Volume ${settings.volume}%`, run: set('volume', 6) },
      { label: 'Test voice', run: () => announce('A Husk is two tiles ahead.', false, true) },
    ] });
  }

  if (canSpeak) {
    voices.refresh();
    speechSynthesis.addEventListener?.('voiceschanged', () => { voices.refresh(); if (offlinePlay()) instructions(); });
  }
  window.addEventListener('keyup', e => filter.release(e.key));
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || document.hidden || blurred) return;
    if (e.key === 'Tab') {
      if (!native) { native = true; parked = brake = false; highlight(-1); }
      return;
    }
    if (e.key !== ' ' && e.key !== 'Enter') return;
    hooks.input();
    if (native && choices.contains(document.activeElement)) {
      if (e.repeat) e.preventDefault();
      return;
    }
    e.preventDefault();
    if (e.repeat || !filter.press(e.key, settings.filter)) return;
    if (native) { native = false; instructions(); schedule(); }
    if (parked) {
      if (e.key === 'Enter') { parked = false; loops = 0; highlight(active); }
      return;
    }
    if (panel.id === 'confirm' && e.key === ' ') { cycle('automatic'); confirmed(); }
    else if (single()) choose(live()[0]);
    else if (e.key === 'Enter') choose(active);
    else if (!settings.automatic) next();
    else if (settings.brake) { brake = !brake; instructions(); schedule(); }
  });
  function syncFocus() {
    if (document.hidden || blurred) { filter.blur(); announce(''); }
    schedule();
  }
  window.addEventListener('blur', () => { blurred = true; syncFocus(); });
  window.addEventListener('focus', () => { blurred = false; syncFocus(); });
  document.addEventListener('visibilitychange', syncFocus);
  hub?.listen((patch, voice) => {
    if (voice) voices.follow(voice);
    const current = settings as Record<string, unknown>, changes = Object.entries(patch).filter(([key, value]) => current[key] !== value);
    // The hub repeats itself when the page finishes loading. That must not restart the scan.
    if (!changes.length) return;
    Object.assign(settings, Object.fromEntries(changes));
    applyDisplay();
    instructions();
    schedule();
  });
  // Leaving the hub's frame must not leave a voice talking over the hub.
  window.addEventListener('pagehide', () => { if (canSpeak) speechSynthesis.cancel(); hub?.hush(); });
  applyDisplay();
  return { show, openSettings, get active() { return active; } };
}
