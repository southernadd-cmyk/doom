import { Voices } from './voices';
import { options, preferences, save, SwitchFilter } from "./scanner";
const art = import.meta.env.BASE_URL + 'assets/freedoom/graphics/';

import type { Action } from './core/turn';

const choicesForPlay = [
  ['Forward', { type: 'step', direction: 'forward' }],
  ['Back', { type: 'step', direction: 'back' }],
  ['Turn left', { type: 'rotate', direction: 'left' }],
  ['Turn right', { type: 'rotate', direction: 'right' }],
  ['Inspect', { type: 'inspect' }],
  ['Wait', { type: 'wait' }],
  ['Fire pistol', { type: 'fire' }],
] as const satisfies readonly (readonly [string, Action])[];

async function decorateHeading(heading: HTMLElement) {
  const glyphs = Array.from(heading.innerText.toUpperCase(), char => {
    if (char === ' ') return document.createTextNode(' ');
    const glyph = new Image();
    glyph.alt = char;
    glyph.src = art + 'text/fontchars/font' + String(char.charCodeAt(0)).padStart(3, '0') + '.png';
    return glyph;
  });
  await Promise.all(glyphs.map(g => g instanceof Image ? g.decode() : undefined));
  heading.setAttribute('aria-label', heading.innerText);
  heading.replaceChildren(...glyphs);
}

export function mountActions(play: (action: Action) => { spoken: string; feedback: string }, summary: () => string) {
  const header = document.querySelector('header')!;
  const nav = document.querySelector('nav')!;
  const choices = document.querySelector<HTMLElement>('#choices')!;
  const hint = document.querySelector<HTMLElement>('#hint')!;
  const announcement = document.querySelector<HTMLElement>('#announcement')!;
  header.hidden = nav.hidden = false;
  decorateHeading(header.querySelector('h2')!).catch(() => { /* Keep the text heading. */ });

  const settings = preferences();
  const filter = new SwitchFilter();
  const canSpeak = !!window.speechSynthesis && !!window.SpeechSynthesisUtterance;
  const voices = new Voices();
  function applyDisplay() {
    const root = document.documentElement;
    root.classList.toggle('large', settings.largeText);
    root.classList.toggle('contrast', settings.highContrast);
    root.classList.toggle('reduced', settings.reducedMotion);
    root.style.setProperty('--highlight', settings.highlight);
  }
  applyDisplay();
  let brake = false;
  let parked = false;
  let loops = 0;
  let native = false;
  let blurred = false;
  let active = -1;
  let timer: number | undefined;
  let recovery: number | undefined;
  let generation = 0;
  let waiting = false;
  let panel: 'actions' | 'pause' | 'detail' | 'confirm' | 'settings' | 'speech' | 'display' = 'actions';
  let detail = '';
  let feedback = '';
  let returnTo: 'actions' | 'pause' | 'speech' = 'actions';
  let returnIndex = 0;
  let previous = -1;
  let buttons: HTMLButtonElement[] = [];

  function schedule() {
    clearTimeout(timer);
    if (panel === 'detail' || panel === 'confirm' || !settings.automatic ||
        brake || parked || native || document.hidden || blurred || waiting) return;
    timer = window.setTimeout(next, settings.interval * 1000);
  }

  function announce(text: string, test = false, outcome = false) {
    const token = ++generation;
    clearTimeout(recovery);
    waiting = false;
    const speak = canSpeak && (test || (settings.speech && !native));
    announcement.textContent = speak ? '' : text;
    if (canSpeak) speechSynthesis.cancel();
    if (!speak || !text) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = settings.rate;
    utterance.pitch = settings.pitch;
    utterance.volume = settings.volume / 100;
    const voice = voices.current;
    utterance.lang = voice?.lang ?? 'en';
    if (voice) utterance.voice = voice;
    utterance.onerror = () => {
      if (token === generation) announcement.textContent = text;
    };
    if ((settings.wait || outcome) && panel !== 'detail') {
      waiting = true;
      const finish = () => {
        if (generation !== token || !waiting) return;
        clearTimeout(recovery);
        waiting = false;
        schedule();
      };
      utterance.onend = finish;
      utterance.onerror = () => {
        if (token === generation) announcement.textContent = text;
        finish();
      };
      recovery = window.setTimeout(finish, 8000);
    }
    try {
      speechSynthesis.speak(utterance);
    } catch {
      clearTimeout(recovery);
      waiting = false;
      announcement.textContent = text;
    }
  }

  function instructions() {
    if (panel === 'actions') {
      hint.textContent = parked ? 'Scan parked · Enter to resume' + (feedback ? ' · ' + feedback : '') : feedback;
      hint.hidden = !hint.textContent;
      return;
    }
    hint.hidden = false;
    if (panel === 'confirm') {
      hint.textContent = 'Press Space to start two-switch scanning. Enter cancels.';
      return;
    }
    const keys = native ? 'Tab to move · Enter to select'
      : parked ? 'Scan parked · Enter to resume'
      : !settings.automatic ? 'Space next · Enter select'
      : brake ? 'Scan stopped · Space resume · Enter select'
      : settings.brake ? 'Enter select · Space stop scan' : 'Enter select';
    const title = panel === 'speech' ? (canSpeak ? voices.label : 'Speech unavailable')
      : panel === 'display' ? 'Display' : panel === 'pause' ? 'Paused' : panel === 'settings' ? 'Scan settings' : 'Explore';
    hint.textContent = panel === 'detail' ? detail : title + ' · ' + keys;
  }

  function highlight(index: number, spoken?: string) {
    active = index;
    buttons.forEach((button, i) => button.classList.toggle('scanned', i === active && !parked));
    instructions();
    announce(parked ? 'Scan parked. Enter to resume.' : spoken ?? buttons[active]?.innerText ?? '');
    schedule();
  }

  function next() {
    if (active + 1 < buttons.length) return highlight(active + 1);
    if (settings.automatic && settings.parking === 'Auto' && ++loops >= settings.loops) {
      parked = true;
    }
    highlight(-1);
  }

  const controls = [
    ['interval', 'Interval', ' s'], ['filter', 'Filter', ' ms'],
    ['brake', 'Space brake', ''], ['parking', 'Parking', ''],
    ['loops', 'Auto loops', ''], ['wait', 'Wait for speech', ''],
  ] as const;

  const display = ['highContrast', 'largeText', 'reducedMotion', 'highlight'] as const;
  function labels() {
    if (panel === 'display') return ['Back', ...display.map((key, i) => {
      const label = ['High contrast', 'Large text', 'Reduced motion', 'Highlight'][i];
      const value = settings[key];
      return label + ' ' + (typeof value === 'boolean' ? (value ? 'on' : 'off') : value);
    })];
    if (panel === 'speech') return canSpeak ? [
      'Back', settings.speech ? 'Mute speech' : 'Enable speech', 'Previous voice', 'Next voice',
      'Speed ' + settings.rate + '×', 'Pitch ' + settings.pitch, 'Volume ' + settings.volume + '%', 'Test voice',
    ] : ['Back'];
    if (panel === 'actions') return [...choicesForPlay.map(([name]) => name), 'Pause'];
    if (panel === 'confirm') return ['Cancel'];
    if (panel === 'detail') return ['Back'];
    if (panel === 'settings') return ['Back', ...controls.map(([key, label, unit]) => {
      const value = settings[key];
      return label + ' ' + (typeof value === 'boolean' ? (value ? 'on' : 'off') : value + unit);
    })];
    return ['Resume', settings.automatic ? 'Manual scan' : 'Auto scan', 'Scan settings',
      'Speech', 'Display', 'Room summary'];
  }

  function render(restore = -1, spoken?: string) {
    loops = 0;
    buttons = labels().map((name, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name;
      button.onclick = () => choose(i);
      return button;
    });
    choices.replaceChildren(...buttons);
    choices.className = panel;
    instructions();
    if (native) {
      active = -1;
      buttons[Math.max(0, restore)].focus();
      schedule();
    } else {
      highlight(restore, spoken);
    }
  }

  function cycle<K extends keyof typeof settings>(key: K) {
    const values = options[key];
    settings[key] = values[(values.indexOf(settings[key]) + 1) % values.length];
    save(settings);
  }

  function describe(text: string, from: typeof returnTo, index: number, test = false) {
    parked = false;
    returnTo = from;
    returnIndex = index;
    panel = 'detail';
    detail = text;
    render();
    buttons[0].classList.toggle('scanned', !native);
    announce(detail + ' Back.', test);
  }

  function choose(index: number) {
    if (index < 0) return;
    brake = false;
    parked = !native && settings.automatic && settings.parking === 'Chosen';
    if (panel === 'confirm') {
      panel = 'pause';
      render(1);
    } else if (panel === 'actions') {
      previous = index;
      if (index === choicesForPlay.length) {
        feedback = '';
        panel = 'pause';
        render();
      } else {
        const action = choicesForPlay[index][1];
        const result = play(action);
        if (action.type === 'inspect') {
          feedback = '';
          describe(result.spoken, 'actions', index);
        } else {
          feedback = result.feedback;
          active = index;
          buttons.forEach((button, i) => button.classList.toggle('scanned', !native && !parked && i === active));
          instructions();
          announce(result.spoken + (parked ? ' Scan parked. Enter to resume.' : ''), false, true);
          schedule();
        }
      }
    } else if (panel === 'detail') {
      panel = returnTo;
      render(returnIndex);
    } else if (panel === 'display') {
      if (!index) {
        panel = 'pause';
        render(4);
      } else {
        cycle(display[index - 1]);
        applyDisplay();
        render(index);
      }
    } else if (panel === 'speech') {
      if (!index) {
        panel = 'pause';
        render(3);
      } else if (index === 7) {
        describe('Industrial sector. Explore the corridors.', 'speech', index, true);
      } else {
        if (index === 1) cycle('speech');
        else if (index === 2 || index === 3) voices.step(index === 2 ? -1 : 1);
        else cycle((['rate', 'pitch', 'volume'] as const)[index - 4]);
        render(index, index === 2 || index === 3 ? voices.label : undefined);
      }
    } else if (panel === 'settings') {
      if (index === 0) {
        panel = 'pause';
        render(2);
      } else {
        cycle(controls[index - 1][0]);
        parked = !native && settings.automatic && settings.parking === 'Chosen';
        render(index);
      }
    } else if (panel === 'pause' && index !== 0) {
      if (index === 5) {
        describe(summary(), 'pause', index);
        return;
      }
      if (index >= 2) {
        panel = index === 2 ? 'settings' : index === 3 ? 'speech' : 'display';
        render();
        return;
      }
      if (index === 1) {
        if (settings.automatic && !native) {
          parked = false;
          panel = 'confirm';
          render(0, 'Press Space to start two-switch scanning. Enter cancels.');
          return;
        }
        cycle('automatic');
        parked = false;
      }
      render(0);
    } else {
      panel = 'actions';
      render(previous);
    }
  }

  if (canSpeak) {
    voices.refresh();
    speechSynthesis.addEventListener?.('voiceschanged', () => {
      voices.refresh();
      if (panel === 'speech') instructions();
    });
  }

  window.addEventListener('keyup', e => filter.release(e.key));
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || document.hidden || blurred) return;
    if (e.key === 'Tab') {
      native = true;
      parked = brake = false;
      highlight(-1);
      return;
    }
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (native && choices.contains(document.activeElement)) {
      if (e.repeat) e.preventDefault();
      return;
    }
    e.preventDefault();
    if (e.repeat || !filter.press(e.key, settings.filter)) return;
    if (native) {
      native = false;
      instructions();
      schedule();
    }
    if (parked) {
      if (e.key === 'Enter') {
        parked = false;
        loops = 0;
        highlight(active);
      }
      return;
    }
    if (panel === 'confirm' && e.key === ' ') {
      cycle('automatic');
      panel = 'pause';
      render(0);
    } else if (panel === 'detail') choose(0);
    else if (e.key === 'Enter') choose(active);
    else if (!settings.automatic) next();
    else if (settings.brake) {
      brake = !brake;
      instructions();
      schedule();
    }
  });

  function syncFocus() {
    if (document.hidden || blurred) {
      filter.blur();
      announce('');
    }
    schedule();
  }
  window.addEventListener('blur', () => { blurred = true; syncFocus(); });
  window.addEventListener('focus', () => { blurred = false; syncFocus(); });
  document.addEventListener('visibilitychange', syncFocus);
  render();
}
