import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('the scene and status bar fill the screen without scrolling', async ({page}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', {name: 'Hell Descent'})).toBeAttached();
  await expect(page.getByRole('img', {name: /Turn 0.*Open passages/})).toBeVisible();
  await expect(page.locator('#viewport canvas')).toBeVisible();
  const hud = page.locator('#hud');
  await expect(hud).toBeVisible();
  await expect(hud.locator('.face')).toHaveCount(3);
  await expect(hud.locator('.stfst00')).toHaveCSS('animation-name', 'centre');
  await expect(page.getByRole('region', {name: 'Player status'}).locator('.hud-value'))
    .toHaveText(['Health 100%', 'Armour 0%', 'Ammo 24', 'Weapon Pistol']);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);

  await page.emulateMedia({reducedMotion: 'reduce'});
  await expect(hud.locator('.stfst00')).toHaveCSS('animation-name', 'none');
  for (const [width, height] of [[1366, 768], [360, 640], [844, 390]]) {
    await page.setViewportSize({width, height});
    await expect.poll(() => page.evaluate(() => [
      document.documentElement.scrollWidth, document.documentElement.scrollHeight,
      Math.round(document.querySelector('#hud')!.getBoundingClientRect().bottom),
    ])).toEqual([width, height, height]);
    if (width === 360) await expect(page.locator('#values')).toHaveCSS('position', 'static');
  }
});

test('text values remain available without the status bar image', async ({page}) => {
  await page.route('**/stbar.png', route => route.abort());
  await page.goto('/');
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.locator('#values .hud-value')).toHaveText(['Health 100%', 'Armour 0%', 'Ammo 24', 'Weapon Pistol']);
  await expect(page.locator('#values')).toHaveCSS('position', 'static');
});

test('inspection expands reading space without resizing the scene', async ({page}) => {
  await page.setViewportSize({width: 844, height: 390});
  await page.goto('/');
  const viewport = page.locator('#viewport');
  const hint = page.locator('#hint');
  const sceneBefore = await viewport.boundingBox();
  const hintBefore = await hint.boundingBox();
  await page.getByRole('button', {name: 'Inspect', exact: true}).click();
  await expect(page.locator('#choices')).toHaveClass('detail');
  await expect(hint).toContainText('Open passages');
  expect(await viewport.boundingBox()).toEqual(sceneBefore);
  expect((await hint.boundingBox())!.height).toBeGreaterThan(hintBefore!.height);
  await page.getByRole('button', {name: 'Back', exact: true}).click();
  await expect(page.locator('#choices')).toHaveClass('actions');
  expect(await viewport.boundingBox()).toEqual(sceneBefore);
});

test('keyboard focus remains visible without covering action labels', async ({page}) => {
  await page.setViewportSize({width: 844, height: 390});
  await page.goto('/');
  const button = page.getByRole('button', {name: 'Turn right', exact: true});
  const before = await button.boundingBox();
  await page.keyboard.press('Tab');
  await button.focus();
  await expect(button).toHaveCSS('text-decoration-line', 'underline');
  await expect(button).toHaveCSS('outline-style', 'solid');
  expect(await button.evaluate(el => getComputedStyle(el, '::before').display)).toBe('none');
  expect(await button.boundingBox()).toEqual(before);
});
