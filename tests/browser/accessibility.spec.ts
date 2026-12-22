import { test, expect, type Page } from '@playwright/test';

function press(page: Page, name: string) {
  return page.getByRole('button', {name, exact: true}).click();
}

test('saved voice survives reordering, temporary absence and late loading', async ({page}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('hell-descent:scanner:v1')) localStorage.setItem('hell-descent:scanner:v1', JSON.stringify({automatic:false}));
    const voices = ['Edith', 'Frank'].map(name => ({name, lang:'en-GB', voiceURI:'local-' + name}));
    let list = voices;
    const synth = new EventTarget();
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {value:class {}});
    Object.defineProperty(window, 'speechSynthesis', {value:Object.assign(synth, {
      getVoices: () => list,
      cancel() {},
      speak(msg: SpeechSynthesisUtterance) {
        document.body.dataset.calls = String(Number(document.body.dataset.calls ?? 0) + 1);
        document.body.dataset.spoken = [msg.voice?.name ?? 'default', msg.rate, msg.pitch, msg.volume].join('/');
      },
    })});
    document.addEventListener('missing', () => {
      list = [voices[1]];
      synth.dispatchEvent(new Event('voiceschanged'));
    });
    document.addEventListener('loaded', () => {
      list = [...voices].reverse();
      synth.dispatchEvent(new Event('voiceschanged'));
    });
  });
  await page.goto('/');
  await press(page, 'Pause');
  await press(page, 'Speech');
  await page.evaluate(() => { document.body.dataset.calls = '0'; });
  await press(page, 'Next voice');
  await expect(page.locator('body')).toHaveAttribute('data-calls', '1');
  await expect(page.locator('#hint')).toContainText('Edith');
  await press(page, 'Speed 1×');
  await press(page, 'Pitch 1');
  await press(page, 'Volume 100%');
  await press(page, 'Test voice');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-spoken', 'Edith/1.25/1.25/0.25');
  await page.reload();
  await press(page, 'Pause');
  await press(page, 'Speech');
  await page.evaluate(() => document.dispatchEvent(new Event('missing')));
  await expect(page.locator('#hint')).toContainText('Edith (en-GB) unavailable');
  await press(page, 'Test voice');
  await expect(body).toHaveAttribute('data-spoken', 'default/1.25/1.25/0.25');
  await press(page, 'Back');
  await page.evaluate(() => document.dispatchEvent(new Event('loaded')));
  await expect(page.locator('#hint')).not.toContainText('unavailable');
  await press(page, 'Back');
  await press(page, 'Room summary');
  await expect(body).toHaveAttribute('data-spoken', 'Edith/1.25/1.25/0.25');
  await press(page, 'Back');
  await press(page, 'Resume');
  await press(page, 'Forward');
  await expect(body).toHaveAttribute('data-spoken', 'Edith/1.25/1.25/0.25');
});

test('display settings persist and speech is optional', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', {value:undefined}));
  await page.setViewportSize({width:360, height:640});
  await page.goto('/');
  await press(page, 'Pause');
  await press(page, 'Speech');
  await expect(page.locator('#hint')).toContainText('Speech unavailable');
  await press(page, 'Back');
  await press(page, 'Display');
  for (const name of ['High contrast off','Large text off','Reduced motion off','Highlight yellow']) {
    await press(page, name);
  }
  await page.reload();
  await expect(page.locator('.stfst00')).toHaveCSS('animation-name','none');
  await expect(page.locator('#hint')).toHaveCSS('font-size','20px');
  await expect(page.locator('nav')).toHaveCSS('background-color','rgb(0, 0, 0)');
  await press(page, 'Pause');
  await press(page, 'Display');
  await expect(page.getByRole('button', {name:'Highlight cyan'})).toBeVisible();
  expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]))
    .toEqual([360,640]);
});
