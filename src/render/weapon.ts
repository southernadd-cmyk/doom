import type { WeaponId } from '../content/weapons';

const base = import.meta.env.BASE_URL + 'assets/freedoom/sprites/';
const art: Record<WeaponId, { frames: string[]; flash?: string; tall: number; flashAt?: number; flashWide?: number }> = {
  fists: { frames: ['punga0', 'pungb0', 'pungc0', 'pungd0'], tall: 32 },
  pistol: { frames: ['pisga0', 'pisgb0', 'pisgc0', 'pisgd0'], flash: 'pisfa0', tall: 40, flashAt: 35, flashWide: 12 },
  scattergun: { frames: ['shtga0', 'shtgb0', 'shtgc0', 'shtgd0', 'shtgc0'], flash: 'shtfa0', tall: 36, flashAt: 31, flashWide: 13 },
  repeater: { frames: ['chgga0', 'chggb0', 'chgga0', 'chggb0'], flash: 'chgfa0', tall: 30, flashAt: 24, flashWide: 18 },
  launcher: { frames: ['misga0', 'misgb0', 'misgb0'], flash: 'misfa0', tall: 36, flashAt: 28, flashWide: 20 },
  lance: { frames: ['plsga0', 'plsgb0', 'plsgb0'], flash: 'plsfa0', tall: 36, flashAt: 0, flashWide: 0 },
};
export function mountWeapon(weapon: HTMLImageElement) {
  const images = new Map<string, HTMLImageElement>();
  const load = (name: string) => {
    let image = images.get(name);
    if (!image) { image = new Image(); image.src = base + name + '.png'; images.set(name, image); }
    return image;
  };
  const flash = new Image();
  flash.alt = '';
  flash.className = 'weapon-flash';
  flash.hidden = true;
  weapon.after(flash);
  let held: WeaponId = 'pistol', motion: Animation | undefined, timers: number[] = [];
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('reduced');
  function show(index: number) {
    const { frames, tall } = art[held], image = load(frames[index]);
    weapon.src = image.src;
    // Later frames are drawn on taller canvases, so scale by the resting frame.
    const rest = load(frames[0]);
    const scale = rest.naturalHeight && image.naturalHeight ? image.naturalHeight / rest.naturalHeight : 1;
    weapon.style.height = Math.min(75, tall * scale) + '%';
    weapon.dataset.frame = index ? String(index) : 'idle';
  }
  function reset() {
    motion?.cancel();
    timers.forEach(clearTimeout);
    timers = [];
    flash.hidden = true;
    show(0);
  }
  function hold(id: WeaponId) {
    if (id !== held || !weapon.dataset.held) {
      held = id;
      for (const name of [...art[id].frames, art[id].flash]) if (name) load(name);
      load(art[id].frames[0]).decode().then(() => { if (held === id && weapon.dataset.frame === 'idle') show(0); }).catch(() => {});
      reset();
    }
    weapon.dataset.held = id;
  }
  return {
    hold,
    fire() {
      reset();
      if (reduced()) return;
      const { frames, flash: burst, flashAt, flashWide } = art[held];
      show(1);
      if (burst && flashWide) {
        flash.src = load(burst).src;
        flash.style.bottom = flashAt + '%';
        flash.style.width = flashWide + '%';
        flash.hidden = false;
        timers.push(window.setTimeout(() => { flash.hidden = true; }, 70));
      }
      motion = weapon.animate([{ translate: '0 0' }, { translate: '0 10px' }, { translate: '0 0' }], { duration: 240 });
      frames.slice(2).forEach((_, i) => timers.push(window.setTimeout(() => show(i + 2), 90 * (i + 1))));
      timers.push(window.setTimeout(reset, 90 * frames.length));
    },
    step() {
      reset();
      if (!reduced()) motion = weapon.animate([{ translate: '0 0' }, { translate: '-6px 6px' }, { translate: '6px 4px' }, { translate: '0 0' }], { duration: 300, easing: 'ease-in-out' });
    },
  };
}
