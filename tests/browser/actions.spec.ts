import { test, expect } from '@playwright/test';

test('automatic scan, brake and blocked movement do not spend ammunition', async ({page}) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  const selected = page.locator('.scanned');
  await page.keyboard.press('Enter');
  await expect(selected).toHaveCount(0);
  await page.clock.runFor(2000);
  await expect(selected).toHaveText('North');
  await page.keyboard.press('Space');
  await page.clock.runFor(4000);
  await expect(selected).toHaveText('North');
  await page.keyboard.press('Space');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(page.locator('#hint')).toContainText('Movement blocked. Turn 0');
  await page.clock.runFor(6000);
  await expect(selected).toHaveText('Back');
  await page.keyboard.press('Enter');
  await expect(selected).toHaveText('North');
  await page.clock.runFor(2000);
  await expect(selected).toHaveText('East');
  await expect(page.locator('#values')).toContainText('Ammo 24');
});

test('switches alone reach manual mode, wrap through neutral and return', async ({page}) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  const selected = page.locator('.scanned');
  await page.clock.runFor(14000);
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
  await expect(selected).toHaveText('North');
  await page.clock.runFor(6000);
  await expect(selected).toHaveText('North');
  await page.keyboard.press('Enter');
  await page.clock.runFor(100);
  await page.keyboard.press('Enter');
  await expect(selected).toHaveText('North');
});

test('native keyboard navigation restores the invoking button', async ({page}) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', {name:'Back'})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', {name:'North'})).toBeFocused();
});

test('movement spends one turn while inspection and blocked movement are free', async ({page}) => {
  await page.goto('/');
  const click = (name: string) => page.getByRole('button', {name, exact:true}).click();
  await click('East');
  await expect(page.locator('#hint')).toContainText('Moved east. Turn 1');
  await click('Back');
  await click('Inspect');
  await expect(page.locator('#hint')).toContainText('Turn 1');
  await click('Back');
  await click('South');
  await expect(page.locator('#hint')).toContainText('Movement blocked. Turn 1');
  await click('Back');
  await click('Wait');
  await expect(page.locator('#hint')).toContainText('Waited. Turn 2');
});
