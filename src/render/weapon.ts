const base = import.meta.env.BASE_URL + 'assets/freedoom/sprites/';
export function mountWeapon(weapon: HTMLImageElement) {
  const frames = ['pisga0','pisgb0','pisgc0','pisgd0'];
  const preloaded = frames.map(name => { const image = new Image(); image.src = base + name + '.png'; return image; });
  let timers: number[] = [];
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => media.matches || document.documentElement.classList.contains('reduced');
  function reset() {
    timers.forEach(clearTimeout);
    timers = [];
    weapon.src = preloaded[0].src;
    weapon.dataset.frame = 'idle';
  }
  media.addEventListener('change', reset);
  new MutationObserver(() => { if (reduced()) reset(); }).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  function fire() {
    reset();
    if (reduced()) return;
    function show(index: number) {
      if (reduced()) { reset(); return; }
      weapon.src = preloaded[index].src;
      weapon.dataset.frame = String(index);
    }
    show(1);
    timers.push(window.setTimeout(() => show(2),70),window.setTimeout(() => show(3),140),window.setTimeout(reset,230));
  }
  return {fire};
}
