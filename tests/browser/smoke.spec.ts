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
