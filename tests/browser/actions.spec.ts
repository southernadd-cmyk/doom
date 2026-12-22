import { test, expect } from '@playwright/test';

test('automatic scan, brake and forward movement do not spend ammunition', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('hell-descent:scanner:v1', JSON.stringify({speech:false})));
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  const selected = page.locator('.scanned');
  await page.keyboard.press('Enter');
  await expect(selected).toHaveCount(0);
  await page.clock.runFor(2000);
  await expect(selected).toHaveText('Forward');
  await page.keyboard.press('Space');
  await page.clock.runFor(4000);
  await expect(selected).toHaveText('Forward');
  await page.keyboard.press('Space');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(page.locator('#viewport')).toHaveAttribute('aria-label', /Turn 1\./);
  await expect(page.locator('#choices')).toHaveClass('actions');
  await expect(selected).toHaveText('Forward');
  await page.clock.runFor(2000);
  await expect(selected).toHaveText('Back');
  await expect(page.locator('#values')).toContainText('Ammo 24');
});

test('switches alone reach manual mode, wrap through neutral and return', async ({page}) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  const selected = page.locator('.scanned');
  await page.clock.runFor(16000);
  await expect(selected).toHaveText('Pause');
  await page.keyboard.press('Enter');
  await page.clock.runFor(4000);
  await expect(selected).toHaveText('Manual scan');
  await page.keyboard.press('Enter');
  await expect(selected).toHaveText('Cancel');
  await page.clock.runFor(100);
  await page.keyboard.press('Enter');
  await expect(selected).toHaveText('Manual scan');
  await page.clock.runFor(100);
  await page.keyboard.press('Enter');
  await page.clock.runFor(6000);
  await expect(selected).toHaveText('Cancel');
  await page.keyboard.press('Space');
  await expect(selected).toHaveText('Resume');
  await page.clock.runFor(100);
  await page.keyboard.press('Enter');
  await expect(selected).toHaveText('Pause');
  await page.keyboard.press('Space');
  await expect(selected).toHaveCount(0);
  await page.clock.runFor(100);
  await page.keyboard.press('Space');
  await expect(selected).toHaveText('Forward');
  await page.clock.runFor(6000);
  await expect(selected).toHaveText('Forward');
  await page.keyboard.press('Enter');
  await page.clock.runFor(100);
  await page.keyboard.press('Enter');
  await expect(selected).toHaveText('Forward');
});

test('native keyboard navigation restores the invoking button', async ({page}) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', {name:'Forward'})).toBeFocused();
  await page.getByRole('button', {name:'Inspect'}).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', {name:'Back'})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', {name:'Inspect'})).toBeFocused();
});

test('relative movement, rotation and inspection respect turn costs', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('hell-descent:scanner:v1', JSON.stringify({automatic:false,speech:false})));
  await page.goto('/');
  const click = (name: string) => page.getByRole('button', {name, exact:true}).click();
  const room = page.locator('#viewport');
  await click('Forward');
  await expect(room).toHaveAttribute('aria-label', /Turn 1\./);
  await click('Turn right');
  await expect(room).toHaveAttribute('aria-label', /Turn 1\./);
  await click('Forward');
  await expect(page.locator('#hint')).toContainText('Movement blocked.');
  await expect(room).toHaveAttribute('aria-label', /Turn 1\./);
  await click('Turn left');
  await expect(room).toHaveAttribute('aria-label', /Turn 1\./);
  await click('Back');
  await expect(room).toHaveAttribute('aria-label', /Turn 2\./);
  await click('Inspect');
  await expect(page.locator('#hint')).toContainText('Turn 2');
  await click('Back');
  await click('Wait');
  await expect(room).toHaveAttribute('aria-label', /Turn 3\./);
});

 test('switch scan fires at the guard and spends exactly one bullet', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('hell-descent:scanner:v1',JSON.stringify({speech:false,interval:1})));
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+1000));
  await page.goto('/');
  await page.clock.runFor(7000);
  await expect(page.locator('.scanned')).toHaveText('Fire pistol');
  await page.keyboard.press('Enter');
  await expect(page.locator('#hint')).toContainText('Guard hit for');
  await expect(page.locator('#viewport')).toHaveAttribute('aria-label', /Turn 1\./);
  await expect(page.locator('#viewport')).toHaveAttribute('aria-label', /bullets 23/);
  await expect(page.locator('#values')).toContainText('Ammo 23');
  await expect(page.locator('#hud img[src$="sttnum3.png"]')).toHaveCount(1);
});

 test('combat defeats guard and rejects shots facing a wall', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('hell-descent:scanner:v1',JSON.stringify({automatic:false,speech:false})));
  await page.goto('/');
  const click = (name:string) => page.getByRole('button',{name,exact:true}).click();
  const hint = page.locator('#hint');
  await click('Inspect');
  await expect(hint).toContainText('Guard, 4 tiles away, health 20 of 20');
  await click('Back');
  let shots = 0;
  let defeated = false;
  for (; shots < 4;) {
    await click('Fire pistol');
    shots++;
    await expect(page.locator('#values')).toContainText('Ammo ' + (24-shots));
    defeated = (await hint.textContent())?.includes('Guard defeated.') ?? false;
    if (defeated) break;
  }
  expect(defeated).toBe(true);
  await click('Turn left');
  await click('Fire pistol');
  await expect(hint).toContainText('No enemy ahead.');
  await expect(page.locator('#viewport')).toHaveAttribute('aria-label', new RegExp('Turn ' + shots + '\\.'));
  await expect(page.locator('#values')).toContainText('Ammo ' + (24-shots));
  await click('Turn right');
  await click('Forward');
  await expect(page.locator('#viewport')).toHaveAttribute('aria-label', new RegExp('Turn ' + (shots+1) + '\\.'));
});

 test('pistol animation runs only for successful shots and respects reduced motion', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('hell-descent:scanner:v1',JSON.stringify({automatic:false,speech:false})));
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+1000));
  await page.goto('/');
  const click = (name:string) => page.getByRole('button',{name,exact:true}).click();
  await click('Fire pistol');
  await expect(page.locator('.weapon')).toHaveAttribute('data-frame','1');
  await page.clock.runFor(250);
  await expect(page.locator('.weapon')).toHaveAttribute('data-frame','idle');
  await page.emulateMedia({reducedMotion:'reduce'});
  await click('Fire pistol');
  await expect(page.locator('.weapon')).toHaveAttribute('data-frame','idle');
  await expect(page.locator('#values')).toContainText('Ammo 22');
});
