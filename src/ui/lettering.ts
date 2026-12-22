import metrics from '../content/menu-metrics.json';

// Built into the script, so the menu never waits for its font to download.
const files = import.meta.glob<string>('../assets/menu-font/*.png', { query: '?inline', import: 'default', eager: true });
const kerning = Object.entries(metrics.kerning).map(([pair, by]) => [new RegExp(`^${pair}$`), by] as const);
const glyphs = new Map<string, Promise<HTMLImageElement>>();

function glyph(letter: string) {
  let image = glyphs.get(letter);
  if (!image) {
    image = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = files[`../assets/menu-font/font${String(letter.charCodeAt(0)).padStart(3, '0')}.png`];
    });
    glyphs.set(letter, image);
  }
  return image;
}

/** Decodes every letter, so labels drawn afterwards appear in the font from their first frame. */
export const loadLetters = () => Promise.allSettled([...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'].map(glyph));

/** Left edge of each letter, following Freedoom's own menu text rules. */
export function layout(text: string, widthOf: (letter: string) => number) {
  let x = 0, width = 0;
  const at = [...text].map((letter, i) => {
    if (i) x += kerning.find(([pair]) => pair.test(text[i - 1] + letter))?.[1] ?? 0;
    const left = x, size = letter === ' ' ? metrics.spaceWidth : widthOf(letter);
    width = Math.max(width, left + size);
    x += size - (letter === ' ' ? 0 : metrics.overlap);
    return left;
  });
  return { at, width };
}

/**
 * Draws a button's label in the Freedoom menu font. The real text stays in the button for speech,
 * screen readers and high contrast, and is what shows if the font cannot draw or load the label.
 */
export async function letter(button: HTMLButtonElement, text: string) {
  const plain = document.createElement('span');
  plain.textContent = text;
  button.replaceChildren(plain);
  button.classList.remove('lettered');
  if (!/^[A-Za-z0-9 ]+$/.test(text)) return;
  let images: Map<string, HTMLImageElement>;
  try { images = new Map(await Promise.all([...new Set(text.replaceAll(' ', ''))].map(async l => [l, await glyph(l)] as const))); }
  catch { return; }
  // The button may have been given another label while the glyphs loaded.
  if (plain.parentElement !== button) return;
  const { at, width } = layout(text, l => images.get(l)!.width);
  const draw = (tint: string) => {
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
    canvas.width = width;
    canvas.height = metrics.height;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.setProperty('--w', String(width));
    const put = () => [...text].forEach((l, i) => { if (l !== ' ') c.drawImage(images.get(l)!, at[i], 0); });
    put();
    if (tint) {
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = tint;
      c.fillRect(0, 0, width, metrics.height);
      c.globalCompositeOperation = 'destination-in';
      // Glyphs overlap, so mask with the finished word rather than one letter at a time.
      c.drawImage(normal, 0, 0);
    } else canvas.className = 'normal';
    return canvas;
  };
  const normal = draw('');
  const lit = draw(getComputedStyle(document.documentElement).getPropertyValue('--highlight').trim() || '#ffdb55');
  lit.className = 'lit';
  button.append(normal, lit);
  button.classList.add('lettered');
}

/** The title logo. The words fall down a shaft: each letter of the second line sits lower than the last. */
export async function drawLogo(svg: SVGSVGElement) {
  const pixel = 5, { width, height } = svg.viewBox.baseVal;
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  canvas.width = width / pixel;
  canvas.height = height / pixel;
  const word = async (text: string, x: number, y: number, drop: number) => {
    const images = await Promise.all([...text].map(glyph));
    const { at } = layout(text, l => images[text.indexOf(l)].width);
    images.forEach((image, i) => {
      const hot = document.createElement('canvas'), h = hot.getContext('2d')!;
      hot.width = image.width;
      hot.height = image.height;
      h.drawImage(image, 0, 0);
      const heat = h.createLinearGradient(0, 0, 0, image.height);
      heat.addColorStop(0, '#fff0d0');
      heat.addColorStop(.45, '#ffb347');
      heat.addColorStop(1, '#e0481c');
      h.globalCompositeOperation = 'multiply';
      h.fillStyle = heat;
      h.fillRect(0, 0, hot.width, hot.height);
      h.globalCompositeOperation = 'destination-in';
      h.drawImage(image, 0, 0);
      c.drawImage(hot, x + at[i], y + i * drop);
    });
  };
  try {
    await word('HELL', 4, 1, 0);
    await word('DESCENT', 20, 18, 2);
    const art = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    art.setAttribute('width', String(width));
    art.setAttribute('height', String(height));
    art.setAttribute('href', canvas.toDataURL());
    svg.append(art);
  } catch { svg.querySelector('#logo-text')?.removeAttribute('visibility'); }
}
