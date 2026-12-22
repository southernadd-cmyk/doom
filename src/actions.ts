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

  let automatic = true;
  let brake = false;
  let speech = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  let native = false;
  let active = -1;
  let timer: number | undefined;
  let panel: 'actions' | 'pause' | 'detail' | 'confirm' = 'actions';
  let detail = '';
  let buttons: HTMLButtonElement[] = [];

  function announce(text: string) {
    announcement.textContent = speech ? '' : text;
    if (speech) {
      speechSynthesis.cancel();
      if (text) speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    }
  }

  function schedule() {
    clearTimeout(timer);
    if (panel !== 'detail' && panel !== 'confirm' && automatic && !brake && !native && !document.hidden) {
      timer = window.setTimeout(next, 2000);
    }
  }

  function highlight(index: number) {
    active = index;
    buttons.forEach((button, i) => button.classList.toggle('scanned', i === active));
    announce(buttons[active]?.innerText ?? '');
    schedule();
  }

  function next() {
    highlight(active + 1 === buttons.length ? -1 : active + 1);
  }

  function instructions() {
    if (panel === 'confirm') {
      hint.textContent = 'Press Space to start two-switch scanning. Enter cancels.';
      return;
    }
    const keys = native ? 'Tab to move · Enter to select'
      : !automatic ? 'Space next · Enter select'
      : brake ? 'Scan stopped · Space resume · Enter select'
      : 'Enter select · Space stop scan';
    const title = panel === 'pause' ? 'Paused' : 'Preview';
    hint.textContent = panel === 'detail' ? detail : title + ' · ' + keys;
  }

  function render(restore = -1) {
    const labels = panel === 'actions' ? [...previews.map(([name]) => name), 'Pause']
      : panel === 'confirm' ? ['Cancel'] : panel === 'detail' ? ['Back']
      : ['Resume', automatic ? 'Manual scan' : 'Auto scan',
        ...('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
          ? [speech ? 'Mute speech' : 'Enable speech'] : [])];
    buttons = labels.map((name, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name;
      button.onclick = () => choose(i);
      return button;
    });
    choices.replaceChildren(...buttons);
    choices.classList.toggle('actions', panel === 'actions');
    instructions();
    if (native) {
      active = -1;
      buttons[Math.max(0, restore)].focus();
      schedule();
    } else {
      highlight(restore);
    }
  }

  let previous = -1;
  function choose(index: number) {
    if (index < 0) return;
    if (panel === 'confirm') {
      panel = 'pause';
      render(1);
    } else if (panel === 'actions') {
      previous = index;
      if (index === previews.length) {
        panel = 'pause';
        render();
      } else {
        panel = 'detail';
        detail = previews[index][1];
        render();
        // Hold the description until a deliberate dismissal, even in auto mode.
        buttons[0].classList.toggle('scanned', !native);
        announce(detail + ' Back.');
      }
    } else if (panel === 'pause' && index !== 0) {
      if (index === 1) {
        if (automatic && !native) {
          panel = 'confirm';
          render(0);
          announce(hint.textContent!);
          return;
        }
        automatic = !automatic;
        brake = false;
      } else {
        if (speech) speechSynthesis.cancel();
        speech = !speech;
      }
      render(0);
    } else {
      panel = 'actions';
      render(previous);
    }
  }

  const released = new Map<string, number>();
  window.addEventListener('keyup', e => {
    if (e.key === 'Enter' || e.key === ' ') released.set(e.key, performance.now());
  });
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || document.hidden) return;
    if (e.key === 'Tab') {
      native = true;
      highlight(-1);
      instructions();
      return;
    }
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (native && choices.contains(document.activeElement)) {
      if (e.repeat) e.preventDefault();
      return;
    }
    e.preventDefault();
    if (e.repeat || performance.now() - (released.get(e.key) ?? -Infinity) < 50) return;
    if (native) {
      native = false;
      instructions();
      schedule();
    }
    if (panel === 'confirm' && e.key === ' ') {
      automatic = false;
      brake = false;
      panel = 'pause';
      render(0);
    } else if (panel === 'detail') choose(0);
    else if (e.key === 'Enter') choose(active);
    else if (!automatic) next();
    else {
      brake = !brake;
      instructions();
      schedule();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) announce('');
    schedule();
  });
  render();
}
