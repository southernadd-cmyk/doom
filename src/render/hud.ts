const base = import.meta.env.BASE_URL + 'assets/freedoom/graphics/';

export async function mountHud(bar: HTMLElement, values: HTMLElement, player: { bullets: number; health: number; armour: number }) {
  const { bullets: ammo, health, armour } = player;
  values.textContent = `Ammo ${ammo} · Health ${health}% · Armour ${armour}%`;
  const response = await fetch(base + 'face-offsets.json');
  if (!response.ok) throw new Error('Missing portrait offsets');
  const offsets: Record<string, [number, number]> = await response.json();
  const images: Promise<void>[] = [];

  // Use the status bar's 320 × 32 coordinate system for every overlay.
  function sprite(name: string, x: number, y: number) {
    const img = new Image();
    img.alt = '';
    img.src = base + name + '.png';
    img.style.left = x / 320 * 100 + '%';
    img.style.top = y / 32 * 100 + '%';
    images.push(img.decode().then(() => {
      img.style.width = img.naturalWidth / 320 * 100 + '%';
      img.style.height = img.naturalHeight / 32 * 100 + '%';
    }));
    bar.append(img);
    return img;
  }

  function number(value: number, right: number, y: number, small = false) {
    const width = small ? 4 : 13;
    for (const digit of String(value).split('').reverse()) {
      right -= width;
      sprite((small ? 'stysnum' : 'sttnum') + digit, right, y);
    }
  }

  sprite('stbar', 0, 0);
  sprite('starms', 104, 0);
  number(ammo, 44, 3);
  number(health, 90, 3);
  number(armour, 221, 3);
  for (const x of [90, 221]) sprite('sttprcnt', x, 3);
  for (let i = 0; i < 6; i++) {
    sprite((i === 0 ? 'stysnum' : 'stgnum') + (i + 2), 111 + i % 3 * 12, i < 3 ? 4 : 14);
  }
  [200, 50, 50, 300].forEach((limit, i) => {
    number(i === 0 ? ammo : 0, 288, 5 + i * 6, true);
    number(limit, 314, 5 + i * 6, true);
  });

  for (const frame of ['stfst00', 'stfst01', 'stfst02']) {
    const [left, top] = offsets[frame + '.png'];
    sprite(frame, 143 - left, -top).className = 'face ' + frame;
  }
  await Promise.all(images);
  values.classList.add('summary');
  const inventory = document.createElement('span');
  inventory.className = 'sr-only';
  inventory.textContent = ` · Pistol equipped. Bullets ${ammo} of 200. Shells 0 of 50. Rockets 0 of 50. Cells 0 of 300. No keys.`;
  values.append(inventory);
  bar.hidden = false;
}
