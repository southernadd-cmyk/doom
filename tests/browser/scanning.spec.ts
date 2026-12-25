import { test, expect, type Page } from '@playwright/test';
import { gameOn, seed } from './helpers';

const selected = (page: Page) => page.locator('.scanned');
/** Opens a saved game on the action bar with the clock under test control. */
async function start(page: Page, settings: Record<string, unknown>) {
  await seed(page, settings, gameOn('intake'));
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('#choices')).toHaveClass(/actions/);
}
const turn = (page: Page, n: number) => expect(page.locator('#viewport')).toHaveAttribute('aria-label', new RegExp(`Turn ${n}\\.`));

test('scanning starts neutral, brakes, and never spends a turn', async ({ page }) => {
  await start(page, {});
  await page.keyboard.press('Enter');
  await turn(page, 0);
  await page.clock.runFor(2000);
  await expect(selected(page)).toHaveText('Wait');
  await page.keyboard.press('Space');
  await page.clock.runFor(60000);
  await expect(selected(page)).toHaveText('Wait');
  await turn(page, 0);
  await page.keyboard.press('Space');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await turn(page, 1);
  await page.clock.runFor(2000);
  await expect(selected(page)).toHaveText('Forward');
});

test('one switch alone can start a new game and reach the action bar', async ({ page }) => {
  await seed(page, { interval: 1 });
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  await page.clock.runFor(1000);
  await expect(selected(page)).toHaveText('New game');
  await page.keyboard.press('Enter');
  await page.clock.runFor(2000);
  await expect(selected(page)).toHaveText('Standard');
  await page.keyboard.press('Enter');
  await expect(page.locator('#hint')).toContainText('Harrow Deep');
  await page.clock.runFor(100);
  await page.keyboard.press('Enter');
  await expect(page.locator('#choices')).toHaveClass(/actions/);
});

test('two switch scanning needs a second switch to confirm', async ({ page }) => {
  await start(page, {});
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Two switch scan' }).click();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Two switch scan' })).toBeVisible();
  await page.getByRole('button', { name: 'Two switch scan' }).click();
  await page.keyboard.press('Space');
  await expect(selected(page)).toHaveText('Automatic scan');
  await page.clock.runFor(20000);
  await expect(selected(page)).toHaveText('Automatic scan');
  await page.keyboard.press('Space');
  await expect(selected(page)).toHaveText('Scan timing');
});

test('auto parking counts loops, survives blur and consumes the resume press', async ({ page }) => {
  await start(page, { interval: 1, parking: 'Auto', loops: 2 });
  await page.clock.runFor(18000);
  await expect(page.locator('#hint')).toContainText('parked');
  await page.evaluate(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')); });
  await page.clock.runFor(5000);
  await page.keyboard.press('Enter');
  await turn(page, 0);
  await page.clock.runFor(1000);
  await expect(selected(page)).toHaveText('Wait');
});

test('parking after a choice and the key filter ignore bounces', async ({ page }) => {
  await start(page, { filter: 300, parking: 'Chosen' });
  // Opening the game with a click counts as a choice, so the scan begins parked.
  await page.keyboard.press('Enter');
  await page.clock.runFor(2000);
  await page.keyboard.down('Enter');
  await page.clock.runFor(1000);
  await page.keyboard.up('Enter');
  await page.clock.runFor(200);
  await page.keyboard.press('Enter');
  await expect(page.locator('#hint')).toContainText('parked');
  await turn(page, 1);
  await page.clock.runFor(400);
  await page.keyboard.press('Enter');
  await expect(selected(page)).toHaveText('Wait');
  await turn(page, 1);
});

test('native keyboard navigation keeps focus on the chosen action', async ({ page }) => {
  await seed(page, {}, gameOn('intake'));
  await page.goto('/');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Turn right' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Turn right' })).toBeFocused();
  await page.getByRole('button', { name: 'Menu' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Resume' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Menu' })).toBeFocused();
});

test('speech finishing, failing or going silent all let the scan continue', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { constructor(public text: string) {} } });
    Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(m: SpeechSynthesisUtterance) {
      document.addEventListener('finish', () => m.onend?.call(m, {} as SpeechSynthesisEvent), { once: true });
      document.addEventListener('fail', () => m.onerror?.call(m, {} as SpeechSynthesisErrorEvent), { once: true });
    } } });
  });
  await start(page, { speech: true, wait: true, interval: 1 });
  await page.evaluate(() => document.dispatchEvent(new Event('finish')));
  await page.clock.runFor(1000);
  await expect(selected(page)).toHaveText('Wait');
  await page.clock.runFor(1500);
  await expect(selected(page)).toHaveText('Wait');
  await page.evaluate(() => document.dispatchEvent(new Event('fail')));
  await page.clock.runFor(1000);
  await expect(selected(page)).toHaveText('Forward');
  await page.clock.runFor(25000);
  await expect(selected(page)).not.toHaveText('Forward');
});

test('settings survive a reload and invalid values fall back on their own', async ({ page }) => {
  await seed(page, { interval: -1, filter: 200, brake: 'false', parking: 'invalid' });
  await page.goto('/');
  const open = async () => { for (const name of ['Settings', 'Scan timing']) await page.getByRole('button', { name }).click(); };
  await open();
  await page.getByRole('button', { name: 'Interval 2 s' }).click();
  await page.getByRole('button', { name: 'Scan pause (optional second switch) on' }).click();
  await page.reload();
  await open();
  for (const name of ['Interval 3 s', 'Filter 200 ms', 'Scan pause (optional second switch) off', 'Parking Off']) await expect(page.getByRole('button', { name })).toBeVisible();
});

test('a saved voice survives the list changing', async ({ page }) => {
  await page.addInitScript(() => {
    const voices = ['Edith', 'Frank'].map(name => ({ name, lang: 'en-GB', voiceURI: 'local-' + name }));
    let list = voices;
    const synth = new EventTarget();
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {} });
    Object.defineProperty(window, 'speechSynthesis', { value: Object.assign(synth, { getVoices: () => list, cancel() {},
      speak(m: SpeechSynthesisUtterance) { document.body.dataset.spoken = [m.voice?.name ?? 'default', m.rate, m.pitch, m.volume].join('/'); } }) });
    document.addEventListener('missing', () => { list = [voices[1]]; synth.dispatchEvent(new Event('voiceschanged')); });
  });
  await seed(page, { speech: true, automatic: false });
  await page.goto('/');
  const press = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await press('Settings'); await press('Speech'); await press('Next voice');
  await expect(page.locator('#hint')).toContainText('Edith');
  await press('Speed 1×'); await press('Volume 100%'); await press('Test voice');
  await expect(page.locator('body')).toHaveAttribute('data-spoken', 'Edith/1.25/1/0.25');
  await page.evaluate(() => document.dispatchEvent(new Event('missing')));
  await press('Test voice');
  await expect(page.locator('body')).toHaveAttribute('data-spoken', 'default/1.25/1/0.25');
});
