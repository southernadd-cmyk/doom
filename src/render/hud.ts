import { passNames } from '../content/levels';
import { ammoKinds, weaponInfo, weaponOrder, type AmmoKind } from '../content/weapons';
import { ammoCap, xpNeeded, type Player } from '../core/state';

const base = import.meta.env.BASE_URL + 'assets/freedoom/graphics/';
const percent = (p: Player) => Math.ceil(p.health / p.maxHealth * 100);

export function updateStatusText(values: HTMLElement, player: Player) {
  const { ammo, name } = weaponInfo(player.weapon);
  const rows = [['Health', `${player.health}/${player.maxHealth}`], ['Armour', String(player.armour)],
    [ammo ? ammoKinds[ammo].name : 'Ammo', ammo ? String(player.ammo[ammo]) : '–'], ['Weapon', name], ['Level', String(player.level)], ['Credits', String(player.credits)]];
  values.replaceChildren(...rows.map(([label, value]) => {
    const item = document.createElement('span'), key = document.createElement('span'), number = document.createElement('strong');
    item.className = 'hud-value';
    key.className = 'hud-label';
    key.textContent = label + ' ';
    number.textContent = value;
    item.append(key, number);
    return item;
  }));
  const rest = document.createElement('span');
  rest.className = 'sr-only';
  rest.textContent = inventory(player);
  values.append(rest);
}
export function inventory(player: Player): string {
  const ammo = (Object.keys(ammoKinds) as AmmoKind[]).map(k => `${player.ammo[k]} ${ammoKinds[k].name}`).join(', ');
  const passes = player.passes.map(p => passNames[p]).join(', ') || 'none';
  return ` Carrying ${ammo}. Medkits ${player.medkits}. Passes: ${passes}. Experience ${player.xp} of ${xpNeeded(player.level)}.`;
}

/** Draws the status bar on one 320 by 32 canvas from Freedoom's own pieces. */
export function mountHud(bar: HTMLElement) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!;
  canvas.width = 320; canvas.height = 32;
  const images = new Map<string, Promise<HTMLImageElement>>();
  const load = (name: string) => {
    let image = images.get(name);
    if (!image) { const i = new Image(); i.src = base + name + '.png'; images.set(name, image = i.decode().then(() => i)); }
    return image;
  };
  let offsets: Record<string, [number, number]> = {}, token = 0, last: Player | undefined, hurtUntil = 0;
  async function draw(player: Player) {
    const mine = ++token, pieces: [string, number, number][] = [['stbar', 0, 0], ['starms', 104, 0]];
    const digits = (value: number, right: number, y: number, small = false) => {
      for (const digit of String(value).split('').reverse()) pieces.push([(small ? 'stysnum' : 'sttnum') + digit, right -= small ? 4 : 13, y]);
    };
    const { ammo } = weaponInfo(player.weapon);
    if (ammo) digits(player.ammo[ammo], 44, 3);
    digits(percent(player), 90, 3); pieces.push(['sttprcnt', 90, 3]);
    digits(player.armour, 221, 3); pieces.push(['sttprcnt', 221, 3]);
    for (let i = 0; i < 6; i++) pieces.push([(player.weapons.includes(weaponOrder[i]) ? 'stysnum' : 'stgnum') + (i + 1), 111 + i % 3 * 12, i < 3 ? 4 : 14]);
    (Object.keys(ammoKinds) as AmmoKind[]).forEach((kind, i) => {
      digits(player.ammo[kind], 288, 5 + i * 6, true);
      digits(ammoCap(player, kind), 314, 5 + i * 6, true);
    });
    (['blue', 'amber', 'red'] as const).forEach((pass, i) => { if (player.passes.includes(pass)) pieces.push(['stkeys' + i, 239, 3 + i * 10]); });
    const band = Math.min(4, Math.floor((100 - percent(player)) / 20));
    const face = player.health <= 0 ? 'stfdead0' : performance.now() < hurtUntil ? 'stfouch' + band : `stfst${band}1`;
    const [left, top] = offsets[face + '.png'] ?? [0, 0];
    pieces.push([face, 143 - left, -top]);
    const loaded = await Promise.all(pieces.map(([name]) => load(name)));
    if (mine !== token) return;
    pen.clearRect(0, 0, 320, 32);
    pieces.forEach(([, x, y], i) => pen.drawImage(loaded[i], x, y));
    bar.hidden = false;
  }
  bar.append(canvas);
  const ready = fetch(base + 'face-offsets.json').then(r => { if (!r.ok) throw new Error('Missing portrait offsets'); return r.json(); }).then(o => { offsets = o; });
  return async (player: Player) => {
    if (last && player.health < last.health) {
      hurtUntil = performance.now() + 500;
      setTimeout(() => { if (last) void draw(last).catch(() => {}); }, 520);
    }
    last = player;
    await ready;
    await draw(player);
  };
}
