import { test, expect, type Page } from '@playwright/test';

async function start(page: Page, settings: Record<string, unknown>) {
  await page.addInitScript(data => {
    localStorage.setItem('hell-descent:scanner:v1', JSON.stringify(data));
  }, settings);
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
}

test('auto parking counts full loops, survives blur and consumes resume', async ({page}) => {
  await start(page, {interval: 1, parking: 'Auto', loops: 2, speech: false});
  await page.clock.runFor(10000);
  await expect(page.locator('.scanned')).toHaveText('Forward');
  await page.clock.runFor(8000);
  await expect(page.locator('#hint')).toContainText('parked');
  await page.evaluate(() => {
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new Event('focus'));
  });
  await page.clock.runFor(5000);
  await page.keyboard.press('Enter');
  await expect(page.locator('.scanned')).toHaveCount(0);
  await page.clock.runFor(1000);
  await expect(page.locator('.scanned')).toHaveText('Forward');
});

test('chosen parking consumes resume and filters repeated input after release', async ({page}) => {
  await start(page, {filter: 300, parking: 'Chosen', speech: false});
  await page.clock.runFor(2000);
  await page.keyboard.down('Enter');
  await page.clock.runFor(1000);
  await page.keyboard.up('Enter');
  await page.clock.runFor(200);
  await page.keyboard.press('Enter');
  await expect(page.locator('.scanned')).toHaveCount(0);
  await expect(page.locator('#hint')).toContainText('parked');
  await expect(page.locator('#viewport')).toHaveAttribute('aria-label', /Turn 1\./);
  await page.clock.runFor(100);
  await page.keyboard.press('Enter');
  await expect(page.locator('.scanned')).toHaveText('Forward');
  await expect(page.locator('#hint')).not.toContainText('parked');
  await expect(page.locator('#viewport')).toHaveAttribute('aria-label', /Turn 1\./);
});

test('settings survive reload and invalid values fall back independently', async ({page}) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('hell-descent:scanner:v1',
    JSON.stringify({interval: -1, filter: 200, brake: 'false', parking: 'invalid'})));
  await page.reload();
  const open = async () => {
    await page.getByRole('button', {name:'Pause'}).click();
    await page.getByRole('button', {name:'Scan settings'}).click();
  };
  await open();
  await page.getByRole('button', {name:'Interval 2 s'}).click();
  await page.getByRole('button', {name:'Space brake on'}).click();
  await page.reload();
  await open();
  for (const name of ['Interval 3 s', 'Filter 200 ms', 'Space brake off', 'Parking Off']) {
    await expect(page.getByRole('button', {name})).toBeVisible();
  }
});

test('speech completion, error and timeout each allow the full next interval', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {value: class {}});
    Object.defineProperty(window, 'speechSynthesis', {value: {
      cancel() {},
      speak(message: SpeechSynthesisUtterance) {
        document.addEventListener('finish', () => message.onend?.call(message, {} as SpeechSynthesisEvent), {once:true});
        document.addEventListener('fail', () => message.onerror?.call(message, {} as SpeechSynthesisErrorEvent), {once:true});
      },
    }});
  });
  await start(page, {wait:true, interval:1});
  await page.clock.runFor(3500);
  const selected = page.locator('.scanned');
  await expect(selected).toHaveText('Forward');
  await page.evaluate(() => document.dispatchEvent(new Event('finish')));
  await page.clock.runFor(999);
  await expect(selected).toHaveText('Forward');
  await page.clock.runFor(1);
  await expect(selected).toHaveText('Back');
  await page.evaluate(() => document.dispatchEvent(new Event('fail')));
  await page.clock.runFor(1000);
  await expect(selected).toHaveText('Turn left');
  await page.clock.runFor(8999);
  await expect(selected).toHaveText('Turn left');
  await page.clock.runFor(1);
  await expect(selected).toHaveText('Turn right');
});
