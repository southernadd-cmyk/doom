import { expect, test, type Page } from '@playwright/test';
import { createGame } from '../../src/core/state';
import { gameOn } from './helpers';

const player = 'a1'.repeat(16), other = 'b2'.repeat(16);
const saveKey = (id: string, record: string) => `switch-hub-save-v1:${id}:hell-descent:${record}`;
const settings = {
  'narbe-scan-settings': { autoScan: false, scanInterval: 4000, inputSensitivity: 50, spaceBrake: true, waitForSpeech: false, parking: 'off', loopsBeforeParking: 2 },
  'narbe-voice-settings': { ttsEnabled: false, voiceIndex: 0, voiceName: null, rate: 1, pitch: 1, volume: 1 },
  'switch-hub-display-settings': { highContrast: false, largeText: true, reducedMotion: true, highlight: 'cyan' },
};
type Heard = { type?: string; action?: string; settings?: Record<string, unknown> };
type Host = Window & { heard: Heard[]; spoken: string[]; finish: (() => void)[]; SwitchHubSpeech?: unknown };

/** A stand-in for the hub page that answers requests the way docs/PROTOCOL.md describes. */
async function host(page: Page, { query = 'hubProfile=' + player, path = '/switch/', changes = {}, voice = false } = {}) {
  const all = Object.fromEntries(Object.entries(settings).map(([type, values]) => [type, { ...values, ...(changes as Record<string, object>)[type] }]));
  await page.route('**' + path, route => route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="en"><title>Hub</title>
    <style>body{margin:0}iframe{display:block;border:0;width:100vw;height:100vh}</style><iframe id="game" title="Game" src="/?${query}"></iframe><script>
    const all = ${JSON.stringify(all)}, game = document.querySelector('#game');
    window.heard = []; window.spoken = []; window.finish = [];
    if (${voice}) window.SwitchHubSpeech = { version: 1, cancel() {}, speak(caller, text, done) { spoken.push(text); finish.push(() => done('ended')); return true; } };
    addEventListener('message', e => {
      heard.push(e.data);
      const type = String(e.data.type).replace(/-request$/, '');
      if (type !== e.data.type && all[type]) game.contentWindow.postMessage({ type: type + '-changed', settings: all[type] }, location.origin);
    });
    game.onload = () => { for (const type in all) game.contentWindow.postMessage({ type: type + '-changed', settings: all[type] }, location.origin); };
    </script></html>` }));
  await page.goto(path);
  const game = page.frameLocator('#game');
  await expect(game.getByRole('button', { name: 'New game' })).toBeVisible();
  return game;
}
const heard = (page: Page) => page.evaluate(() => (window as unknown as Host).heard);
const stored = (page: Page) => page.evaluate(() => Object.keys(localStorage).sort());

test('the hub sets scanning and display, and hears about changes', async ({ page }) => {
  const game = await host(page);
  await expect(game.locator('html')).toHaveClass(/large.*reduced|reduced.*large/);
  await expect(game.locator('#hint')).toContainText('Next switch: move');
  await game.getByRole('button', { name: 'Settings' }).click();
  await expect(game.getByRole('button', { name: 'Display' })).toHaveCount(0);
  await game.getByRole('button', { name: 'Scan timing' }).click();
  await game.getByRole('button', { name: 'Interval 4 s' }).click();
  await expect(game.getByRole('button', { name: 'Interval 5 s' })).toBeVisible();
  // The message crosses an iframe boundary asynchronously; the redrawn button can appear first.
  await expect.poll(() => heard(page)).toContainEqual({ type: 'narbe-scan-settings-changed', settings: { scanInterval: 5000 } });
  await game.getByRole('button', { name: 'Back' }).click();
  await game.getByRole('button', { name: 'Sound and music' }).click();
  await game.getByRole('button', { name: /^Music/ }).click();
  expect(await stored(page)).toEqual([saveKey(player, 'settings')]);
});

test('each player has their own game and the standalone save is left alone', async ({ page }) => {
  const mine = JSON.stringify(gameOn('landing')), alone = JSON.stringify(gameOn('foundry'));
  await page.addInitScript(([key, a, b]) => { localStorage.setItem(key, a); localStorage.setItem('hell-descent:save:v1', b); }, [saveKey(other, 'save'), mine, alone] as const);
  const game = await host(page);
  await expect(game.getByRole('button', { name: 'Continue' })).toHaveCount(0);
  for (const name of ['New game', 'Story', 'Continue', 'Turn right']) await game.getByRole('button', { name, exact: true }).click();
  expect(await stored(page)).toEqual(expect.arrayContaining([saveKey(player, 'save'), saveKey(player, 'checkpoint')]));
  expect(await page.evaluate(k => [localStorage.getItem(k), localStorage.getItem('hell-descent:save:v1')], saveKey(other, 'save'))).toEqual([mine, alone]);
  await host(page);
  await expect(page.frameLocator('#game').getByRole('button', { name: 'Continue' })).toBeVisible();
});

test('two switches alone can leave for the hub from the title and from a game', async ({ page }) => {
  await page.addInitScript(([key, save]) => localStorage.setItem(key, save), [saveKey(player, 'save'), JSON.stringify(gameOn('intake'))] as const);
  const game = await host(page);
  const left = async () => (await heard(page)).filter(m => m.action === 'closeApp').length;
  const pick = async (name: RegExp) => {
    for (let i = 0; i < 12 && !name.test(await game.locator('.scanned').textContent({ timeout: 300 }).catch(() => '') ?? ''); i++) { await page.keyboard.press('Space'); await page.waitForTimeout(80); }
    await expect(game.locator('.scanned')).toHaveText(name);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
  };
  await game.locator('body').evaluate(() => window.focus());
  await pick(/^Exit to hub$/);
  await expect.poll(left).toBe(1);
  await pick(/^Continue$/); await pick(/^Menu$/); await pick(/^Exit to hub$/);
  await expect.poll(left).toBe(2);
});

test('enhanced hub speech is used and the scan waits for it', async ({ page }) => {
  await host(page, { voice: true, changes: { 'narbe-scan-settings': { autoScan: true, scanInterval: 1000, waitForSpeech: true }, 'narbe-voice-settings': { ttsEnabled: true } } });
  const spoken = () => page.evaluate(() => (window as unknown as Host).spoken);
  await expect.poll(spoken).toEqual(['Hell Descent']);
  await page.waitForTimeout(1500);
  expect(await spoken()).toEqual(['Hell Descent']);
  await page.evaluate(() => (window as unknown as Host).finish[0]());
  await expect.poll(spoken).toEqual(['Hell Descent', 'New game']);
});

test('a malformed launch or another host never touches saves', async ({ page }) => {
  const alone = JSON.stringify(gameOn('foundry'));
  await page.addInitScript(save => localStorage.setItem('hell-descent:save:v1', save), alone);
  for (const options of [{ query: 'hubProfile=nope' }, { path: '/elsewhere/' }]) {
    const game = await host(page, options);
    await expect(game.getByRole('button', { name: 'Continue' })).toHaveCount(0);
    for (const name of ['New game', 'Story', 'Continue', 'Turn right']) await game.getByRole('button', { name, exact: true }).click();
    expect(await page.evaluate(() => localStorage.getItem('hell-descent:save:v1'))).toBe(alone);
    expect((await stored(page)).filter(k => k.startsWith('switch-hub-save'))).toEqual([]);
  }
});

test('hub menus fit at supported sizes', async ({ page }) => {
  await page.addInitScript(([key, save]) => localStorage.setItem(key, save), [saveKey(player, 'save'), JSON.stringify(gameOn('intake'))] as const);
  const game = await host(page);
  const fits = async (label: string) => {
    for (const [width, height] of [[1366, 768], [1024, 768], [844, 390], [360, 640]]) {
      await page.setViewportSize({ width, height });
      const cut = await game.locator('#choices button').evaluateAll(all => all.filter(b => {
        const r = b.getBoundingClientRect();
        return r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.top < 0 || b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1;
      }).map(b => b.textContent));
      expect(cut, `${label} at ${width}x${height}`).toEqual([]);
    }
  };
  await fits('title');
  for (const name of ['Continue', 'Menu']) await game.getByRole('button', { name, exact: true }).click();
  await fits('pause');
});

test('achievements go to the hub for a hub player\'s own game only', async ({ page }) => {
  const awards = async () => (await heard(page)).filter(m => m.type?.startsWith('hub-achievement'));
  const game = createGame(1), saved = JSON.stringify({ ...game, flags: ['rescued-medic'], stats: { ...game.stats, secrets: 1 } });
  await page.addInitScript(([keys, text]) => { for (const key of keys) localStorage.setItem(key, text as string); }, [[saveKey(player, 'save'), 'hell-descent:save:v1'], saved] as [string[], string]);
  for (const [query, expected] of [['hubProfile=' + player, ['person-rescued', 'loose-panel']], ['', []]] as [string, string[]][]) {
    const frame = await host(page, { query });
    await frame.getByRole('button', { name: /^Continue/ }).click();
    await frame.getByRole('button', { name: /^Turn/ }).first().click();
    await page.waitForTimeout(300);
    expect((await awards()).map(m => { const a = m as { achievementId?: string; eventId?: string }; return a.achievementId ?? a.eventId; })).toEqual(expected);
  }
});
