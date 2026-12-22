import * as T from 'three';
import { gap, headings, offsets, type Facing, type Point } from '../core/grid';
import { cellIndex, cells, hasFlag, worldOf, type Enemy, type Game } from '../core/state';
import { fixtureAt, isAlive, pickupAt, tileAt } from '../core/rules';
import { enemyInfo } from '../content/enemies';
import { levels, type Fixture, type Level, type Pickup } from '../content/levels';
import { people } from '../content/people';

const base = import.meta.env.BASE_URL + 'assets/freedoom/';
const size = 3.5, height = 3.6, eye = 1.65;
const themes: Record<Level['theme'], { wall: string; panel: string; floor: string; ceiling: string; tint: number; fog: number }> = {
  intake: { wall: 'patches/aqconc01', panel: 'patches/aqpanl01', floor: 'flats/floor4_8', ceiling: 'flats/ceil3_5', tint: 0xfff0dc, fog: 0x15130f },
  landing: { wall: 'patches/aqpanl01', panel: 'patches/w13_1', floor: 'flats/floor5_1', ceiling: 'flats/ceil3_5', tint: 0xffe2b4, fog: 0x17120b },
  pumps: { wall: 'patches/aqconc10', panel: 'patches/aqrust05', floor: 'flats/floor5_4', ceiling: 'flats/ceil5_1', tint: 0xc4e4e6, fog: 0x0b1416 },
  archive: { wall: 'patches/aqpipe01', panel: 'patches/aqcomp01', floor: 'flats/floor0_3', ceiling: 'flats/ceil1_1', tint: 0xffe6c8, fog: 0x130f0b },
  foundry: { wall: 'patches/aqbrik02', panel: 'patches/aqrust05', floor: 'flats/floor5_1', ceiling: 'flats/ceil5_1', tint: 0xffb98c, fog: 0x1a0b05 },
  core: { wall: 'patches/aqrust05', panel: 'patches/aqtile01', floor: 'flats/floor6_2', ceiling: 'flats/ceil5_1', tint: 0xff9d8c, fog: 0x190506 },
};
const passArt = { blue: 'bkeya0', amber: 'ykeya0', red: 'rkeya0' };
const passColour = { blue: 0x4a7dff, amber: 0xffc23c, red: 0xff4438 };
const pickupArt = (p: Pickup): [string, number] => {
  switch (p.what) {
    case 'ammo': return ({ bullets: ['clipa0', 0.45], shells: ['shela0', 0.4], rockets: ['rocka0', 0.9], cells: ['cella0', 0.5] } as const)[p.kind] as [string, number];
    case 'medkit': return ['media0', 0.6];
    case 'vest': return ['arm1a0', 0.7];
    case 'credits': return ['bon2a0', 0.6];
    case 'weapon': return [({ fists: 'punga0', pistol: 'pisga0', scattergun: 'shota0', repeater: 'mguna0', launcher: 'launa0', lance: 'plasa0' })[p.id], 0.55];
    case 'pass': return [passArt[p.id], 0.8];
  }
};
const reduced = () => document.documentElement.classList.contains('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mountSector(host: HTMLElement) {
  const renderer = new T.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  const camera = new T.PerspectiveCamera(70, 1, 0.1, 60);
  let scene = new T.Scene(), queued = 0;
  // Texture loads and state changes share one redraw per frame.
  const draw = () => { queued ||= requestAnimationFrame(() => { queued = 0; renderer.render(scene, camera); }); };
  const loader = new T.TextureLoader(), textures = new Map<string, T.Texture>();
  function texture(name: string, ready?: () => void): T.Texture {
    let map = textures.get(name);
    if (!map) {
      map = loader.load(base + name + '.png', () => { for (const s of sprites) align(s); draw(); });
      map.colorSpace = T.SRGBColorSpace;
      map.magFilter = map.minFilter = T.NearestFilter;
      map.wrapS = map.wrapT = T.RepeatWrapping;
      map.generateMipmaps = false;
      textures.set(name, map);
    }
    ready?.();
    return map;
  }
  const sprites = new Set<T.Sprite>();
  function align(sprite: T.Sprite) {
    const image = sprite.material.map?.image as HTMLImageElement | undefined;
    sprite.scale.x = image?.height ? sprite.scale.y * image.width / image.height : sprite.scale.y * 0.67;
  }
  function makeSprite(map: T.Texture, tall: number, at: Point, lift = 0.02, parent: T.Object3D = scene) {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map, alphaTest: 0.4, fog: true }));
    sprite.center.set(0.5, 0);
    sprite.scale.set(1, tall, 1);
    sprite.position.set(at.x * size, lift, at.y * size);
    align(sprite);
    sprites.add(sprite);
    parent.add(sprite);
    return sprite;
  }
  /** Recolours the coat of the shared figure so each survivor is recognisable. */
  const outfits = new Map<string, T.Texture>();
  function outfit(tint: string): T.Texture {
    const known = outfits.get(tint);
    if (known) return known;
    const canvas = document.createElement('canvas'), map = new T.CanvasTexture(canvas), image = new Image();
    map.colorSpace = T.SRGBColorSpace;
    map.magFilter = map.minFilter = T.NearestFilter;
    map.generateMipmaps = false;
    outfits.set(tint, map);
    image.onload = () => {
      canvas.width = image.width; canvas.height = image.height;
      const pen = canvas.getContext('2d')!;
      pen.drawImage(image, 0, 0);
      const pixels = pen.getImageData(0, 0, canvas.width, canvas.height), colour = new T.Color(tint).convertLinearToSRGB();
      for (let i = 0; i < pixels.data.length; i += 4) {
        const [r, g, b] = pixels.data.slice(i, i + 3);
        if (b > r + 20 && b > g) [colour.r, colour.g, colour.b].forEach((c, n) => { pixels.data[i + n] = Math.min(255, c * b * 1.05); });
      }
      pen.putImageData(pixels, 0, 0);
      map.dispose();
      map.needsUpdate = true;
      for (const s of sprites) align(s);
      draw();
    };
    image.src = base + 'sprites/sswva1.png';
    return map;
  }

  let level: Game['level'] | undefined, sight = new T.Group(), statics = '';
  const doors = new Map<number, T.Object3D>();
  const roster = new Map<string, { sprite: T.Sprite; health: number; timer?: number; x: number; y: number }>();

  function build(game: Game) {
    scene.traverse(o => { if (o instanceof T.Mesh) o.geometry.dispose(); });
    for (const { timer } of roster.values()) clearTimeout(timer);
    scene = new T.Scene();
    sprites.clear(); roster.clear(); doors.clear();
    statics = '';
    const { theme: name, map } = levels[game.level], theme = themes[name];
    scene.background = new T.Color(theme.fog);
    scene.fog = new T.Fog(theme.fog, 9, 34);
    sight = new T.Group();
    scene.add(sight);
    const lamps: Point[] = [];
    for (const { x, y, symbol } of cells(game.level)) if (symbol !== '#' && (x * 3 + y * 5) % 11 === 0) lamps.push({ x, y });
    const light = (x: number, y: number) => {
      let best = 0.42;
      for (const lamp of lamps) best = Math.max(best, 1.08 - 0.2 * Math.hypot(lamp.x - x, lamp.y - y));
      return Math.min(1, best);
    };
    const buckets = new Map<string, { position: number[]; uv: number[]; colour: number[] }>();
    const tint = new T.Color(theme.tint);
    /** Corners run anticlockwise from bottom left, as seen from inside the room. */
    function quad(file: string, corners: number[][], shade: number) {
      let bucket = buckets.get(file);
      if (!bucket) buckets.set(file, bucket = { position: [], uv: [], colour: [] });
      const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (const i of [0, 1, 2, 0, 2, 3]) {
        bucket.position.push(...corners[i]);
        bucket.uv.push(...uv[i]);
        bucket.colour.push(tint.r * shade, tint.g * shade, tint.b * shade);
      }
    }
    for (const { x, y, symbol, thing } of cells(game.level)) {
      if (symbol === '#') continue;
      const X = x * size, Z = y * size, h = size / 2, l = light(x, y), lamp = lamps.some(p => p.x === x && p.y === y);
      if (thing?.type !== 'flood') quad(theme.floor, [[X - h, 0, Z + h], [X + h, 0, Z + h], [X + h, 0, Z - h], [X - h, 0, Z - h]], l * 0.85);
      quad(theme.ceiling, [[X - h, height, Z - h], [X + h, height, Z - h], [X + h, height, Z + h], [X - h, height, Z + h]], l * 0.6);
      if (lamp) quad('flats/floor0_3', [[X - 0.7, height - 0.02, Z - 0.35], [X + 0.7, height - 0.02, Z - 0.35], [X + 0.7, height - 0.02, Z + 0.35], [X - 0.7, height - 0.02, Z + 0.35]], 2.2);
      for (const heading of headings) {
        const [dx, dz] = offsets[heading];
        if (map[y + dz][x + dx] !== '#') continue;
        // East and west faces sit darker, which keeps corners readable without real lights.
        const shade = l * (dx ? 0.72 : 0.95), cx = X + dx * h, cz = Z + dz * h, rx = -dz * h, rz = dx * h;
        const file = (x * 7 + y * 13 + dx * 3 + dz) % 9 === 0 ? theme.panel : theme.wall;
        quad(file, [[cx - rx, 0, cz - rz], [cx + rx, 0, cz + rz], [cx + rx, height, cz + rz], [cx - rx, height, cz - rz]], shade);
      }
    }
    for (const [file, { position, uv, colour }] of buckets) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
      geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geometry.setAttribute('color', new T.Float32BufferAttribute(colour, 3));
      scene.add(new T.Mesh(geometry, new T.MeshBasicMaterial({ map: texture(file), vertexColors: true, side: T.DoubleSide })));
    }
    for (const { x, y, index, thing } of cells(game.level)) {
      if ((thing?.type !== 'door' && thing?.type !== 'secret') || tileAt(game, x, y) !== 'wall') continue;
      const across = map[y][x - 1] === '#', group = new T.Group();
      const secret = thing.type === 'secret', l = light(x, y);
      const face = new T.Mesh(new T.BoxGeometry(across ? size : secret ? size : 0.35, height, across ? (secret ? size : 0.35) : size),
        new T.MeshBasicMaterial({ map: texture(secret ? theme.wall : 'patches/aqdoor0' + (thing.type === 'door' && (thing.pass || thing.flag) ? '2' : '1')),
          color: new T.Color(theme.tint).multiplyScalar(l * (secret ? 0.62 : 0.95)) }));
      group.add(face);
      group.position.set(x * size, height / 2, y * size);
      if (thing.type === 'door' && thing.pass) {
        for (const side of [-1, 1]) {
          const plate = new T.Mesh(new T.PlaneGeometry(0.62, 0.9), new T.MeshBasicMaterial({ map: texture('sprites/' + passArt[thing.pass]), alphaTest: 0.4, side: T.DoubleSide }));
          if (across) plate.position.set(1.1, -0.1, side * 0.2); else { plate.position.set(side * 0.2, -0.1, 1.1); plate.rotation.y = Math.PI / 2; }
          group.add(plate);
        }
        const strip = new T.Mesh(new T.BoxGeometry(across ? size : 0.42, 0.16, across ? 0.42 : size), new T.MeshBasicMaterial({ color: passColour[thing.pass] }));
        strip.position.y = 1.1;
        group.add(strip);
      }
      scene.add(group);
      doors.set(index, group);
    }
  }

  function placeFixture(fixture: Fixture, at: Point, game: Game) {
    const block = (w: number, h: number, file: string, colour = 0xffffff) => {
      const mesh = new T.Mesh(new T.BoxGeometry(w, h, w), new T.MeshBasicMaterial({ map: texture(file), color: colour }));
      mesh.position.set(at.x * size, h / 2, at.y * size);
      sight.add(mesh);
      return mesh;
    };
    switch (fixture.what) {
      case 'person': makeSprite(outfit(people[fixture.id].tint), 2.1, at, 0.02, sight); break;
      case 'lift': block(size * 0.94, height, 'patches/aqdoor01', 0xffd98a); break;
      case 'note': block(0.9, 1, 'patches/w13_1', 0xb8a88c); makeSprite(texture('sprites/pmapa0'), 0.5, at, 1, sight); break;
      case 'cabinet': block(1.3, 1.5, 'patches/w13_1', 0xe8e8e8); makeSprite(texture('sprites/media0'), 0.55, at, 1.5, sight); break;
      case 'puzzle': block(1.7, 2.1, 'patches/aqcomp01', 0xffffff); block(1.72, 0.12, 'patches/sw1s0', 0x7cffb0).position.y = 2.15; break;
      case 'seal': block(size * 0.9, height, hasFlag(game, 'breach-sealed') ? 'patches/aqdoor02' : 'flats/lava1', hasFlag(game, 'breach-sealed') ? 0xffffff : 0xff8866); break;
      case 'anchor': block(1.3, height, 'patches/aqmetl01', hasFlag(game, fixture.id) ? 0x555555 : 0xffffff);
        if (!hasFlag(game, fixture.id)) block(1.6, 0.5, 'flats/lava1').position.y = 1.9; break;
      case 'bore': block(2.6, 0.7, 'patches/aqmetl01'); block(1.9, 0.8, game.finished ? 'patches/aqdoor02' : 'flats/lava1'); break;
    }
  }
  function refreshStatics(game: Game) {
    const world = worldOf(game), signature = JSON.stringify([world.taken, game.flags, game.finished]);
    if (signature === statics) return;
    statics = signature;
    for (const child of [...sight.children]) {
      if (child instanceof T.Sprite) { sprites.delete(child); child.material.dispose(); }
      if (child instanceof T.Mesh) { child.geometry.dispose(); (child.material as T.Material).dispose(); }
      sight.remove(child);
    }
    for (const { x, y, thing } of cells(game.level)) {
      const fixture = fixtureAt(game, x, y), pickup = pickupAt(game, x, y);
      if (fixture) placeFixture(fixture, { x, y }, game);
      if (pickup) { const [art, tall] = pickupArt(pickup); makeSprite(texture('sprites/' + art), tall, { x, y }, 0.05, sight); }
      if (thing?.type === 'flood') {
        const drained = hasFlag(game, thing.flag);
        const water = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map: texture(drained ? 'flats/floor5_4' : 'flats/fwater1'), color: drained ? 0x778888 : 0xaaddff }));
        water.rotation.x = -Math.PI / 2;
        water.position.set(x * size, drained ? 0 : 0.35, y * size);
        sight.add(water);
      }
    }
  }
  const frameOf = (enemy: Enemy, frame?: string) => { const { art } = enemyInfo(enemy.kind); return texture(`sprites/${art.sprite}${frame ?? art.idle}`); };
  function refreshEnemies(game: Game) {
    const present = new Set<string>();
    for (const enemy of worldOf(game).enemies) {
      const info = enemyInfo(enemy.kind), { art } = info, alive = isAlive(enemy);
      present.add(enemy.id);
      let shown = roster.get(enemy.id);
      if (!shown) {
        if (!alive && !art.corpse) continue;
        for (const frame of [art.walk, art.attack, art.pain, art.corpse]) if (frame) frameOf(enemy, frame);
        shown = { sprite: makeSprite(frameOf(enemy), art.height, enemy), health: enemy.health, x: enemy.x, y: enemy.y };
        if (info.stealth) Object.assign(shown.sprite.material, { transparent: true, opacity: 0.35, alphaTest: 0.1 });
        if (enemy.kind === 'smelter') shown.sprite.material.color.set(0xffb09a);
        roster.set(enemy.id, shown);
      }
      const { sprite } = shown, moved = shown.x !== enemy.x || shown.y !== enemy.y, hurt = enemy.health < shown.health;
      Object.assign(shown, { health: enemy.health, x: enemy.x, y: enemy.y });
      clearTimeout(shown.timer);
      const pose = (frame: string | undefined, tall: number, lift: number) => {
        sprite.material.map = frameOf(enemy, frame);
        sprite.scale.y = tall;
        sprite.position.set(enemy.x * size, lift, enemy.y * size);
        align(sprite);
        draw();
      };
      const settle = () => {
        sprite.visible = alive || !!art.corpse;
        // Hidden shades stay hidden in the picture too, matching the spoken report.
        if (alive && info.stealth && gap(enemy, game.player) > info.stealth) sprite.visible = false;
        if (alive) pose(enemy.aiming ? art.attack : art.idle, art.height, art.float ?? 0.02);
        else pose(art.corpse, 0.6, 0.02);
        if (alive && enemy.aiming) sprite.material.color.set(0xffffff);
      };
      settle();
      if (!reduced() && (hurt || moved) && (alive ? art.pain || art.walk : art.pain)) {
        sprite.visible = true;
        pose(hurt ? art.pain : art.walk, art.height, art.float ?? 0.02);
        shown.timer = window.setTimeout(settle, hurt ? 170 : 220);
      }
    }
    for (const [id, { sprite, timer }] of roster) {
      if (present.has(id)) continue;
      clearTimeout(timer);
      scene.remove(sprite); sprites.delete(sprite); roster.delete(id);
    }
  }
  function refreshDoors(game: Game) {
    const { opened } = worldOf(game);
    for (const [index, door] of doors) {
      if (!opened.includes(index)) continue;
      doors.delete(index);
      if (reduced()) { scene.remove(door); continue; }
      const began = performance.now(), from = door.position.y;
      const slide = (now: number) => {
        const t = Math.min(1, (now - began) / 320);
        door.position.y = from + height * t;
        draw();
        if (t < 1) requestAnimationFrame(slide); else scene.remove(door);
      };
      requestAnimationFrame(slide);
    }
  }

  const angleOf: Record<Facing, number> = { north: 0, west: Math.PI / 2, south: Math.PI, east: -Math.PI / 2 };
  let frame = 0;
  function place(x: number, y: number, angle: number) {
    // Standing slightly back from the tile centre keeps things beside you in view.
    camera.position.set(x * size + Math.sin(angle) * 1.1, eye, y * size + Math.cos(angle) * 1.1);
    camera.rotation.set(0, angle, 0);
    draw();
  }
  let view = { x: 0, y: 0, angle: 0 };
  function moveCamera(game: Game, path: readonly Point[], jump: boolean) {
    cancelAnimationFrame(frame);
    const { player } = game, target = angleOf[player.facing];
    if (jump || reduced()) { view = { x: player.x, y: player.y, angle: target }; place(view.x, view.y, view.angle); return; }
    const near = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
    const stops = [{ ...view }];
    for (const p of path) {
      const last = stops[stops.length - 1], dx = p.x - last.x, dy = p.y - last.y;
      // Backing away keeps the heading; everything else looks where it walks.
      const heading = path.length === 1 ? target : Math.atan2(-dx, -dy);
      stops.push({ x: p.x, y: p.y, angle: near(last.angle, dx || dy ? heading : last.angle) });
    }
    const last = stops[stops.length - 1];
    if (!path.length || Math.abs(near(last.angle, target) - last.angle) > 0.01) stops.push({ x: player.x, y: player.y, angle: near(last.angle, target) });
    const legs = stops.length - 1, total = Math.min(1500, legs * 230), began = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - began) / total)) * legs, i = Math.min(legs - 1, Math.floor(t)), part = t - i;
      const eased = legs === 1 ? part * part * (3 - 2 * part) : part, a = stops[i], b = stops[i + 1];
      view = { x: a.x + (b.x - a.x) * eased, y: a.y + (b.y - a.y) * eased, angle: a.angle + (b.angle - a.angle) * eased };
      place(view.x, view.y, view.angle);
      if (t < legs) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  host.prepend(renderer.domElement);
  const resize = () => {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
  new ResizeObserver(resize).observe(host);
  let shownGame: number | undefined;
  return {
    show(game: Game, path: readonly Point[] = []) {
      // A restart can rewind the same level, so anything that un-opens a door needs a rebuild.
      const fresh = level !== game.level || shownGame !== game.seed || [...worldOf(game).enemies].some(e => (roster.get(e.id)?.health ?? 0) === 0 && isAlive(e) && roster.has(e.id) && !e.called)
        || [...cells(game.level)].some(c => (c.thing?.type === 'door' || c.thing?.type === 'secret') && !doors.has(cellIndex(game.level, c.x, c.y)) && !worldOf(game).opened.includes(c.index));
      if (fresh) { build(game); level = game.level; shownGame = game.seed; }
      refreshDoors(game);
      refreshStatics(game);
      refreshEnemies(game);
      moveCamera(game, path, fresh);
      draw();
    },
    redraw: draw,
  };
}
