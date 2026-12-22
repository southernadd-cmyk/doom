import { options, preferences, save, SwitchFilter } from "./scanner";
const art = import.meta.env.BASE_URL + 'assets/freedoom/graphics/';

// The showcase describes choices without committing turns or changing HUD values.
const previews = [
  ['Attack', 'The guard is in sight. A pistol shot would use one bullet.'],
  ['Move', 'Advance towards the door or move left towards the ammunition.'],
  ['Use', 'The sealed door is out of reach. Move closer first.'],
  ['Gear', 'Pistol equipped. 50 bullets, no armour and no keys.'],
  ['Inspect', 'Guard ahead. Barrel on the left. Medical kit on the right.'],
  ['Wait', 'Stay in place and give the guard a turn.'],
] as const;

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

export function mountActions() {
  const header = document.querySelector('header')!;
  const nav = document.querySelector('nav')!;
  const choices = document.querySelector<HTMLElement>('#choices')!;
  const hint = document.querySelector<HTMLElement>('#hint')!;
  const announcement = document.querySelector<HTMLElement>('#announcement')!;
  header.hidden = nav.hidden = false;
  decorateHeading(header.querySelector('h2')!).catch(() => { /* Keep the text heading. */ });

  const settings = preferences();
  const filter = new SwitchFilter();
  const canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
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
  let panel: 'actions' | 'pause' | 'detail' | 'confirm' | 'settings' = 'actions';
  let detail = '';
  let previous = -1;
  let buttons: HTMLButtonElement[] = [];

  function schedule() {
    clearTimeout(timer);
    if (panel === 'detail' || panel === 'confirm' || !settings.automatic ||
        brake || parked || native || document.hidden || blurred || waiting) return;
    timer = window.setTimeout(next, settings.interval * 1000);
  }

  function announce(text: string) {
    const token = ++generation;
    clearTimeout(recovery);
    waiting = false;
    const speak = settings.speech && canSpeak && !native;
    announcement.textContent = speak ? '' : text;
    if (canSpeak) speechSynthesis.cancel();
    if (!speak || !text) return;
    const utterance = new SpeechSynthesisUtterance(text);
    if (settings.wait && panel !== 'detail') {
      waiting = true;
      const finish = () => {
        if (generation !== token || !waiting) return;
        clearTimeout(recovery);
        waiting = false;
        schedule();
      };
      utterance.onend = utterance.onerror = finish;
      recovery = window.setTimeout(finish, 8000);
    }
    speechSynthesis.speak(utterance);
  }

  function instructions() {
    if (panel === 'confirm') {
      hint.textContent = 'Press Space to start two-switch scanning. Enter cancels.';
      return;
    }
    const keys = native ? 'Tab to move · Enter to select'
      : parked ? 'Scan parked · Enter to resume'
      : !settings.automatic ? 'Space next · Enter select'
      : brake ? 'Scan stopped · Space resume · Enter select'
      : settings.brake ? 'Enter select · Space stop scan' : 'Enter select';
    const title = panel === 'pause' ? 'Paused' : panel === 'settings' ? 'Scan settings' : 'Preview';
    hint.textContent = panel === 'detail' ? detail : title + ' · ' + keys;
  }

  function highlight(index: number) {
    active = index;
    buttons.forEach((button, i) => button.classList.toggle('scanned', i === active && !parked));
    instructions();
    announce(parked ? 'Scan parked. Enter to resume.' : buttons[active]?.innerText ?? '');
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

  function labels() {
    if (panel === 'actions') return [...previews.map(([name]) => name), 'Pause'];
    if (panel === 'confirm') return ['Cancel'];
    if (panel === 'detail') return ['Back'];
    if (panel === 'settings') return ['Back', ...controls.map(([key, label, unit]) => {
      const value = settings[key];
      return label + ' ' + (typeof value === 'boolean' ? (value ? 'on' : 'off') : value + unit);
    })];
    return ['Resume', settings.automatic ? 'Manual scan' : 'Auto scan', 'Scan settings',
      ...(canSpeak ? [settings.speech ? 'Mute speech' : 'Enable speech'] : [])];
  }

  function render(restore = -1) {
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
      highlight(restore);
    }
  }

  function cycle<K extends keyof typeof settings>(key: K) {
    const values = options[key];
    settings[key] = values[(values.indexOf(settings[key]) + 1) % values.length];
    save(settings);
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
      if (index === previews.length) {
        panel = 'pause';
        render();
      } else {
        parked = false;
        panel = 'detail';
        detail = previews[index][1];
        render();
        buttons[0].classList.toggle('scanned', !native);
        announce(detail + ' Back.');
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
      if (index === 2) {
        panel = 'settings';
        render();
        return;
      }
      if (index === 1) {
        if (settings.automatic && !native) {
          parked = false;
          panel = 'confirm';
          render(0);
          announce(hint.textContent!);
          return;
        }
        cycle('automatic');
        parked = false;
      } else {
        cycle('speech');
      }
      render(0);
    } else {
      panel = 'actions';
      render(previous);
    }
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
