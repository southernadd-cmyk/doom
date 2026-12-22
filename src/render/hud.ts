const base = import.meta.env.BASE_URL + 'assets/freedoom/graphics/';

export function updateStatusText(values: HTMLElement, player: { bullets: number; health: number; armour: number }) {
  values.replaceChildren(...[['Health', `${player.health}%`], ['Armour', `${player.armour}%`], ['Ammo', String(player.bullets)], ['Weapon', 'Pistol']].map(([label, value]) => {
    const item = document.createElement('span');
    item.className = 'hud-value';
    const name = document.createElement('span');
    name.className = 'hud-label';
    name.textContent = label + ' ';
    const number = document.createElement('strong');
    number.textContent = value;
    item.append(name, number);
    return item;
  }));
}

export async function mountHud(bar: HTMLElement, values: HTMLElement, player: { bullets: number; health: number; armour: number }) {
  const { bullets: ammo, health, armour } = player;
  updateStatusText(values, player);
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

  const fields: {right:number; y:number; small:boolean; nodes:HTMLImageElement[]}[] = [];
  function number(value: number, right: number, y: number, small = false) {
    const field = {right,y,small,nodes:[] as HTMLImageElement[]};
    fields.push(field);
    const width = small ? 4 : 13;
    for (const digit of String(value).split('').reverse()) {
      right -= width;
      field.nodes.push(sprite((small ? 'stysnum' : 'sttnum') + digit, right, y));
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
  return (next: typeof player) => {
    updateStatusText(values,next);
    inventory.textContent = ` · Pistol equipped. Bullets ${next.bullets} of 200. Shells 0 of 50. Rockets 0 of 50. Cells 0 of 300. No keys.`;
    values.append(inventory);
    for (const [index,value] of [[0,next.bullets],[1,next.health],[2,next.armour],[3,next.bullets]]) {
      const field = fields[index];
      for (const node of field.nodes) node.remove();
      field.nodes = [];
      let right = field.right;
      for (const digit of String(value).split('').reverse()) {
        right -= field.small ? 4 : 13;
        field.nodes.push(sprite((field.small ? 'stysnum' : 'sttnum') + digit,right,field.y));
      }
    }
    void Promise.all(images.splice(0)).catch(() => {bar.hidden=true;values.classList.remove('summary');});
  };
}
