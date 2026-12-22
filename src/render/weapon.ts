const base = import.meta.env.BASE_URL + 'assets/freedoom/sprites/';
export function mountWeapon(weapon: HTMLImageElement) {
  const frames = ['pisga0','pisgb0','pisgc0','pisgd0'];
  const preloaded = frames.map(name => { const image = new Image(); image.src = base + name + '.png'; return image; });
  const flash = new Image();
  flash.src = base + 'pisfa0.png';
  flash.alt = '';
  flash.className = 'weapon-flash';
  flash.hidden = true;
  weapon.after(flash);
  let motion: Animation | undefined;
  let timers: number[] = [];
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => media.matches || document.documentElement.classList.contains('reduced');
  function reset() {
    motion?.cancel();
    flash.hidden = true;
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
    flash.hidden = false;
    timers.push(window.setTimeout(() => {flash.hidden = true;},60));
    motion = weapon.animate([{translate:'0 0'},{translate:'0 8px'},{translate:'0 0'}],{duration:230});
    timers.push(window.setTimeout(() => show(2),70),window.setTimeout(() => show(3),140),window.setTimeout(reset,230));
  }
  function step() {
    reset();
    if (reduced()) return;
    motion = weapon.animate([{translate:'0 0'},{translate:'-5px 5px'},{translate:'5px 3px'},{translate:'0 0'}],{duration:260,easing:'ease-in-out'});
  }
  return {fire,step};
}
