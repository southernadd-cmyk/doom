import * as T from 'three';
import { cameraPose, TILE_SIZE } from '../core/sector';
import type { Grid } from '../core/grid';
import { isAlive, type Enemy } from '../core/enemies';
import type { RunState } from '../core/run-state';

export function mountSector(host: HTMLElement, grid: Grid, initial: RunState, enemies: readonly Enemy[] = []) {
  const renderer = new T.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  const scene = new T.Scene();
  scene.background = new T.Color(0x171719);
  scene.fog = new T.Fog(0x171719, 12, 32);
  const camera = new T.PerspectiveCamera(70, 1, 0.1, 45);
  const draw = () => renderer.render(scene, camera);
  const loader = new T.TextureLoader();
  function material(file: string, tint: number) {
    const map = loader.load(import.meta.env.BASE_URL + 'assets/freedoom/' + file, draw);
    map.colorSpace = T.SRGBColorSpace;
    map.magFilter = T.NearestFilter;
    map.minFilter = T.NearestMipmapNearestFilter;
    return new T.MeshStandardMaterial({ map, color: tint, roughness: 0.92 });
  }
  const wall = material('patches/aqconc01.png', 0xffffff);
  const floor = material('flats/floor4_8.png', 0xb9b9b9);
  const ceiling = material('flats/ceil3_5.png', 0x999999);
  const block = new T.BoxGeometry(TILE_SIZE, 3.7, TILE_SIZE);
  const slab = new T.BoxGeometry(TILE_SIZE, 0.2, TILE_SIZE);
  function mesh(geometry: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
    const object = new T.Mesh(geometry, mat);
    object.position.set(x * TILE_SIZE, y, z * TILE_SIZE);
    scene.add(object);
  }
  grid.forEach((row, y) => row.forEach((tile, x) => {
    if (tile === 'wall') mesh(block, wall, x, 1.85, y);
    else {
      mesh(slab, floor, x, -0.1, y);
      mesh(slab, ceiling, x, 3.8, y);
      if ((x + y) % 3 === 0) {
        const light = new T.PointLight(0xffc68a, 22, 7, 2);
        light.position.set(x * TILE_SIZE, 3.25, y * TILE_SIZE);
        scene.add(light);
      }
    }
  }));
  scene.add(new T.HemisphereLight(0xc5d9df, 0x483b32, 1.5));
  const enemySprites = new Map<string, T.Sprite>();
  for (const enemy of enemies) {
    const file = enemy.kind === 'guard' ? 'possa1.png' : 'trooa1.png';
    const map = loader.load(import.meta.env.BASE_URL + 'assets/freedoom/sprites/' + file, texture => {
      const image = texture.image as HTMLImageElement;
      sprite.scale.set(2.1 * image.width / image.height, 2.1, 1);
      draw();
    });
    map.colorSpace = T.SRGBColorSpace;
    map.magFilter = T.NearestFilter;
    map.minFilter = T.NearestFilter;
    const sprite = new T.Sprite(new T.SpriteMaterial({map, alphaTest: 0.5, depthTest: true, depthWrite: true}));
    sprite.center.set(0.5, 0);
    sprite.scale.set(1.4, 2.1, 1);
    sprite.position.set(enemy.x * TILE_SIZE, 0.02, enemy.y * TILE_SIZE);
    sprite.visible = isAlive(enemy);
    scene.add(sprite);
    enemySprites.set(enemy.id, sprite);
  }
  let frame = 0;
  let initialized = false;
  function update(state: RunState, roster: readonly Enemy[] = enemies) {
    for (const enemy of roster) {
      const sprite = enemySprites.get(enemy.id);
      if (sprite) {
        sprite.visible = isAlive(enemy);
        sprite.position.set(enemy.x * TILE_SIZE, 0.02, enemy.y * TILE_SIZE);
      }
    }
    cancelAnimationFrame(frame);
    const pose = cameraPose(state.player);
    const end = new T.Vector3(pose.x, 1.65, pose.z);
    const start = camera.position.clone();
    const from = camera.quaternion.clone();
    camera.position.copy(end);
    camera.lookAt(pose.targetX, 1.65, pose.targetZ);
    const to = camera.quaternion.clone();
    const reduced = () => document.documentElement.classList.contains('reduced')
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const moving = start.distanceToSquared(end) > 0.000001;
    const turning = from.angleTo(to) > 0.0001;
    if (!initialized || reduced() || (!moving && !turning)) {
      initialized = true;
      draw();
      return;
    }
    camera.position.copy(start);
    camera.quaternion.copy(from);
    const began = performance.now();
    const duration = moving ? 260 : 190;
    function animate(now: number) {
      const t = reduced() ? 1 : Math.min(1, Math.max(0, (now - began) / duration));
      const eased = t * t * (3 - 2 * t);
      camera.position.lerpVectors(start, end, eased);
      camera.quaternion.slerpQuaternions(from, to, eased);
      draw();
      if (t < 1) frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
  }
  host.append(renderer.domElement);
  const resize = () => {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw();
  };
  new ResizeObserver(resize).observe(host);
  update(initial);
  resize();
  return { update };
}
