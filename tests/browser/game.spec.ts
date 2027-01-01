import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { startBreakers, throwBreaker, vaultLocker } from '../../src/core/puzzles';
import { withPlayer } from '../../src/core/state';
import { click, gameOn, seed } from './helpers';

const manual = { automatic: false };
const hint = '#hint';

test('the title screen is accessible and offers a new game', async ({ page }) => {
  await seed(page, manual);
  await page.goto('/');
  await expect(page.locator('#viewport canvas')).toBeVisible();
  await expect(page.locator('#choices button')).toHaveText(['New game', 'How to play', 'Settings', 'Credits']);
  await expect(page.locator('#choices .lettered .normal:visible')).toHaveCount(4);
  await expect(page.locator('#logo image')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await click(page, 'New game');
  await click(page, 'Story');
  await expect(page.locator('#logo')).toBeHidden();
  await click(page, 'Continue');
  await expect(page.locator('#hud canvas')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('the title never flashes up in another font', async ({ page }) => {
  await seed(page, manual);
  await page.addInitScript(() => {
    const seen = { frames: 0, plain: 0 };
    Object.assign(window, { seen });
    const look = () => {
      const buttons = document.querySelectorAll('#choices button').length;
      if (buttons) {
        seen.frames++;
        if (document.querySelectorAll('#choices .lettered').length < buttons || !document.querySelector('#logo image')) seen.plain++;
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto('/');
  await click(page, 'New game');
  await click(page, 'Back');
  await expect(page.getByRole('button', { name: 'Credits' })).toBeVisible();
  const seen = await page.evaluate(() => (window as unknown as { seen: { frames: number; plain: number } }).seen);
  expect(seen.frames).toBeGreaterThan(0);
  expect(seen.plain).toBe(0);
});

test('high contrast shows the title choices as plain text', async ({ page }) => {
  await seed(page, { ...manual, highContrast: true });
  await page.goto('/');
  await expect(page.locator('#choices .lettered')).toHaveCount(4);
  await expect(page.locator('#choices canvas:visible')).toHaveCount(0);
  expect((await page.getByText('How to play').boundingBox())!.width).toBeGreaterThan(50);
});

// Everything is known here: a door that names its pass, and two doors into one room that each say where they open from.
for (const [level, x, y, opened, longest] of [['pumps', 9, 2, [2 * 23 + 4, 2 * 23 + 14], /strongroom, needs the/], ['foundry', 14, 2, [2 * 25 + 4, 2 * 25 + 12], /crew room, west, from/]] as const) {
  for (const largeText of [false, true]) test(`the longest place names in ${level} fit with ${largeText ? 'large' : 'normal'} text`, async ({ page }) => {
    const at = gameOn(level, { x, y }), seen = Array.from({ length: 25 * 16 }, (_, i) => i);
    await seed(page, { ...manual, largeText }, { ...at, worlds: { ...at.worlds, [level]: { ...at.worlds[level]!, seen, opened, enemies: [] } } });
    await page.goto('/');
    await click(page, 'Continue');
    await click(page, 'Go to…');
    const more = page.getByRole('button', { name: 'More', exact: true });
    let found = '';
    for (const [width, height] of [[1366, 768], [1024, 768], [844, 390], [360, 640]]) {
      await page.setViewportSize({ width, height });
      for (let sheet = 0; sheet < 3; sheet++) {
        const cut = await page.locator('#choices button').evaluateAll(all => all.filter(b => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 || b.getBoundingClientRect().bottom > innerHeight).map(b => b.textContent));
        expect(cut, `${width}x${height} page ${sheet}`).toEqual([]);
        found += (await page.locator('#choices').textContent())!;
        if (await more.count()) await more.click();
      }
    }
    expect(found).toMatch(longest);
  });
}

test('the skull never covers the words of a settings choice on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, manual);
  await page.goto('/');
  await click(page, 'Settings');
  const room = await page.locator('#choices button').evaluateAll(all => all.map(b => {
    const words = document.createRange(); words.selectNodeContents(b);
    const size = parseFloat(getComputedStyle(b).fontSize), text = words.getBoundingClientRect(), box = b.getBoundingClientRect();
    return text.left - box.left >= 1.5 * size && text.top >= box.top - 1 && text.bottom <= box.bottom + 1;
  }));
  expect(room.length).toBeGreaterThan(1);
  expect(room).not.toContain(false);
});

test('no screen scrolls the page at supported sizes', async ({ page }) => {
  const at = gameOn('archive', { x: 9, y: 7, facing: 'east' });
  await seed(page, manual, { ...at, worlds: { ...at.worlds, archive: { ...at.worlds.archive!, enemies: [] } } });
  await page.goto('/');
  const sizes = [[1366, 768], [1024, 768], [844, 390], [360, 640]];
  const fits = async (label: string) => {
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const found = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight,
        cut: Array.from(document.querySelectorAll('#choices button')).filter(b => {
          const r = b.getBoundingClientRect();
          return r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.top < 0 || b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1;
        }).map(b => b.textContent) }));
      expect(found, `${label} at ${width}x${height}`).toEqual({ w: width, h: height, cut: [] });
    }
  };
  await fits('title');
  await click(page, 'Settings');
  await click(page, 'Scan timing');
  await fits('title settings');
  await click(page, 'Back'); await click(page, 'Back'); await click(page, 'Continue');
  await fits('actions');
  await click(page, 'Kit');
  await fits('kit');
  await click(page, 'Map');
  await expect(page.locator('#map')).toBeVisible();
  await expect(page.locator(hint)).toContainText('You are in the card stacks, facing east.');
  await fits('map');
  await click(page, 'Back'); await click(page, 'Back'); await click(page, 'Go to…');
  await fits('go to');
});

test('breakers restore power and the game resumes after a reload', async ({ page }) => {
  const at = gameOn('intake', { x: 13, y: 10, facing: 'south' });
  await seed(page, manual, { ...at, worlds: { intake: { ...at.worlds.intake!, enemies: [] } } });
  await page.goto('/');
  await click(page, 'Continue');
  await click(page, 'Use breaker panel');
  let state = startBreakers(5);
  // Search every combination of presses for the one that works.
  const answer = Array.from({ length: 16 }, (_, n) => [0, 1, 2, 3].filter(i => n >> i & 1))
    .find(presses => presses.reduce((s, i) => throwBreaker(s, i), startBreakers(5)).every(Boolean))!;
  for (const i of answer) {
    await page.locator('#choices button').nth(i).click();
    state = throwBreaker(state, i);
  }
  expect(state).toEqual([1, 1, 1, 1]);
  await expect(page.locator(hint)).toContainText('Power returns');
  await page.reload();
  await click(page, 'Continue');
  await expect(page.locator('#goal')).toHaveText('Take the lift to the Landing.');
});

test('the records puzzle can be worked out from the query terminal', async ({ page }) => {
  const at = gameOn('archive', { x: 9, y: 7, facing: 'east' }, ['intake-power']);
  await seed(page, manual, { ...at, worlds: { ...at.worlds, archive: { ...at.worlds.archive!, enemies: [] } } });
  await page.goto('/');
  await click(page, 'Continue');
  await click(page, 'Use query terminal');
  for (const name of ['doorlog', 'WHERE door', 'VAULT']) await click(page, name);
  await expect(page.locator(hint)).toContainText("SELECT * FROM doorlog WHERE door = 'VAULT'");
  const log = (await page.locator(hint).textContent())!;
  const id = [...log.matchAll(/time (\S+), door VAULT, staff id (\d)/g)].map(m => [m[1], m[2]]).sort().at(-1)![1];
  await click(page, 'New query');
  for (const name of ['staff', 'WHERE id', id]) await click(page, name);
  await expect(page.locator(hint)).toContainText('locker ' + vaultLocker(5));
});

test('combat, death and retry', async ({ page }) => {
  const at = gameOn('landing', { x: 8, y: 7, facing: 'south', health: 1 });
  const husk = { id: 'husk-test', kind: 'husk' as const, x: 8, y: 8, health: 14, lastSeen: { x: 8, y: 7 } };
  await seed(page, manual, { ...at, worlds: { ...at.worlds, landing: { ...at.worlds.landing!, enemies: [husk] } } });
  await page.goto('/');
  await click(page, 'Continue');
  await click(page, 'Attack Husk');
  await expect(page.locator('.weapon')).toHaveAttribute('data-frame', 'idle');
  await expect(page.locator(hint)).toContainText('You have died');
  await click(page, 'Try this level again');
  await expect(page.locator('#choices')).toHaveClass(/actions/);
  await expect(page.locator('#values')).toContainText('Health 1/');
});

test('levelling up offers a choice before play continues', async ({ page }) => {
  await seed(page, manual, { ...withPlayer(gameOn('landing'), { maxHealth: 45 }), perksDue: 1 });
  await page.goto('/');
  await click(page, 'Continue');
  await expect(page.locator(hint)).toContainText('Choose an improvement');
  await click(page, /Tougher/);
  await expect(page.locator('#values')).toContainText('/57');
});

test('missing graphics, storage and 3D leave the game playable', async ({ page }) => {
  await page.route('**/stbar.png', route => route.abort());
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply: (f, self, args) => String(args[0]).startsWith('webgl') ? null : Reflect.apply(f, self, args) });
    Storage.prototype.setItem = () => { throw new Error('blocked'); };
  });
  await page.goto('/');
  await expect(page.locator('#status')).toBeVisible();
  // Nothing may share the row with the title or the controls.
  for (const id of ['nav', '#logo']) {
    const box = (await page.locator(id).boundingBox())!, { width } = page.viewportSize()!;
    expect(box.x, id).toBeGreaterThanOrEqual(0);
    expect(Math.abs(box.x + box.width / 2 - width / 2), id).toBeLessThan(2);
  }
  await click(page, 'New game'); await click(page, 'Story'); await click(page, 'Continue');
  await expect(page.locator('#map')).toBeVisible();
  expect((await page.locator('nav').boundingBox())!.width).toBe(page.viewportSize()!.width);
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.locator('#values')).toContainText('Health 40/40');
  await click(page, 'Turn right');
  await expect(page.getByRole('button', { name: 'Forward' })).toBeVisible();
});

test('reduced motion, contrast and large text persist', async ({ page }) => {
  await seed(page, manual, gameOn('landing'));
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  await click(page, 'Settings'); await click(page, 'Display');
  for (const name of ['High contrast off', 'Large text off', 'Reduced motion off', 'Highlight yellow']) await click(page, name);
  await page.reload();
  await click(page, 'Continue');
  await expect(page.locator('html')).toHaveClass(/reduced/);
  await expect(page.locator(hint)).toHaveCSS('font-size', '20px');
  await expect(page.locator('nav')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([360, 640]);
});

test('field notebook keeps only the notes actually read, survives reload and returns without taking a turn', async ({ page }) => {
  const at = gameOn('intake', { x: 2, y: 2, facing: 'south' });
  const game = { ...at, worlds: { intake: { ...at.worlds.intake!, enemies: [] } } };
  await seed(page, { ...manual, largeText: true, filter: 50 }, game);
  await page.goto('/');
  await click(page, 'Continue');
  await click(page, 'Menu'); await click(page, 'Field notebook');
  await expect(page.getByRole('button', {name:'Read notes (0)'})).toBeVisible();
  await click(page, 'Back'); await click(page, 'Resume'); await click(page, 'Read shift handover');
  await expect(page.locator(hint)).toContainText('Every breaker you throw');
  await click(page, 'Back');
  await page.reload(); await click(page, 'Continue');
  // Use actual emulated two-switch operations to open the notebook, then page through.
  const choose = async (label: string) => {
    for (let i=0;i<20;i++) {
      if (await page.locator('.scanned').textContent({timeout:100}).catch(()=>null) === label) {
        await page.keyboard.press('Enter'); await page.waitForTimeout(65); return;
      }
      await page.keyboard.press('Space'); await page.waitForTimeout(65);
    }
    throw new Error('Could not reach '+label);
  };
  await choose('Menu'); await choose('Field notebook'); await choose('Read notes (1)');
  await expect(page.locator(hint)).toContainText('Shift handover');
  await expect(page.locator(hint)).not.toContainText('Scorched note');
  for (const [width,height] of [[1366,768],[844,390],[360,640]]) {
    await page.setViewportSize({width,height});
    const fit = await page.evaluate(() => {
      const h=document.querySelector<HTMLElement>('#hint')!;
      return document.documentElement.scrollHeight<=innerHeight+1 && h.scrollHeight<=h.clientHeight+1 &&
        Array.from(document.querySelectorAll<HTMLElement>('#choices button')).every(b=>b.getBoundingClientRect().bottom<=innerHeight+1);
    });
    expect(fit, width+'x'+height).toBe(true);
  }
  await choose('Next page'); await choose('Previous page'); await choose('Back'); await choose('Back'); await choose('Resume');
  await expect(page.locator('#viewport')).toHaveAttribute('aria-label', /Turn 0\./);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hell-descent:save:v1')!).turn)).toBe(0);
});

test('field notebook also works with a single automatic scanning switch', async ({page}) => {
  const at = gameOn('intake');
  const game = { ...at, worlds: { intake: { ...at.worlds.intake!, readNotes: [3 * 21 + 2], enemies: [] } } };
  await seed(page,{ automatic:true, interval:1, filter:50 },game);
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+1000));
  await page.goto('/');
  const choose = async (label: string) => {
    for(let i=0;i<18;i++){
      if (await page.locator('.scanned').textContent({timeout:100}).catch(()=>null)===label) {
        await page.keyboard.press('Enter'); await page.clock.runFor(100); return;
      }
      await page.clock.runFor(1000);
    }
    throw new Error('Could not scan to '+label);
  };
  await choose('Continue'); await choose('Menu'); await choose('Field notebook'); await choose('Read notes (1)');
  await expect(page.locator(hint)).toContainText('Shift handover');
  await choose('Next page'); await choose('Back'); await choose('Back'); await choose('Resume');
  await expect(page.locator('#viewport')).toHaveAttribute('aria-label',/Turn 0\./);
});

test('Intake: two switches can inspect a drum, back out and fire without losing a turn', async ({ page }) => {
  await seed(page, { ...manual, filter: 50 }, gameOn('intake', { x: 3, y: 2, facing: 'east' }));
  await page.goto('/');
  await click(page, 'Continue');
  const choose = async (label: RegExp) => {
    for (let i = 0; i < 12; i++) {
      if (label.test(await page.locator('.scanned').textContent({ timeout: 100 }).catch(() => '') ?? '')) {
        await page.keyboard.press('Enter');
        await page.waitForTimeout(90);
        return;
      }
      await page.keyboard.press('Space');
      await page.waitForTimeout(90);
    }
    throw new Error('Could not scan to ' + label);
  };
  await choose(/^Open door/);
  await choose(/^Attack/);
  const drum = page.getByRole('button', { name: /Fuel drum.*Blast hits Husk/ });
  await expect(drum).toBeVisible();
  for (const [width, height] of [[844, 390], [360, 640]]) {
    await page.setViewportSize({ width, height });
    expect(await drum.evaluate(b => b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1)).toBe(true);
  }
  await choose(/^Back$/);
  await expect(page.locator('#viewport')).toHaveAttribute('aria-label', /Turn 1\./);
  await choose(/^Attack/);
  await choose(/^Fuel drum/);
  await expect(page.locator('#viewport')).toHaveAttribute('aria-label', /Turn 2\./);
  await expect(page.locator(hint)).toContainText('Husk defeated');
});

test('Intake: the pay office offers plasma while the Steward aims', async ({ page }) => {
  await seed(page, manual, gameOn('intake', { x: 15, y: 7, facing: 'east', health: 15 }));
  await page.goto('/');
  await click(page, 'Continue');
  await click(page, 'Open door');
  await click(page, 'Forward');
  await click(page, /^Attack/);
  await expect(page.getByRole('button', { name: /Steward.*aiming/ })).toBeVisible();
  await click(page, /Plasma tank.*Heal 12/);
  await expect(page.locator(hint)).toContainText('You recover some health');
});

test('creature field guide remembers a seen enemy after defeat and reload without spending a turn', async ({ page }) => {
  const at = gameOn('landing', { x: 5, y: 1, facing: 'east' });
  const game = { ...at, encountered: undefined, worlds: { landing: { ...at.worlds.landing!, enemies: [
    { id: 'visible', kind: 'husk' as const, x: 6, y: 1, health: 1 },
    { id: 'hidden', kind: 'undertow' as const, x: 2, y: 1, health: 180 },
  ] } } };
  await seed(page, { ...manual, filter: 50, largeText: true }, game);
  await page.goto('/');
  await click(page, 'Continue');
  await click(page, 'Kit'); await click(page, 'Creatures');
  await expect(page.locator(hint)).toContainText('Husk · Page 1 of 1');
  await expect(page.locator(hint)).toContainText('In sight now');
  await expect(page.locator(hint)).not.toContainText('Undertow');
  await click(page, 'Back'); await click(page, 'Back');
  await click(page, 'Attack Husk');
  await expect(page.locator(hint)).toContainText('Husk defeated');
  await page.reload(); await click(page, 'Continue');
  const choose = async (label: string) => {
    for (let i = 0; i < 20; i++) {
      if (await page.locator('.scanned').textContent({ timeout: 100 }).catch(() => null) === label) {
        await page.keyboard.press('Enter'); await page.waitForTimeout(65); return;
      }
      await page.keyboard.press('Space'); await page.waitForTimeout(65);
    }
    throw new Error('Could not scan to ' + label);
  };
  await choose('Kit'); await choose('Creatures');
  await expect(page.locator(hint)).toContainText('Husk · Page 1 of 1');
  await expect(page.locator(hint)).toContainText('Seen earlier');
  await expect(page.locator(hint)).not.toContainText('Undertow');
  for (const [width, height] of [[1366, 768], [844, 390], [360, 640]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => {
      const h = document.querySelector<HTMLElement>('#hint')!;
      return document.documentElement.scrollHeight <= innerHeight + 1 && h.scrollHeight <= h.clientHeight + 1 &&
        Array.from(document.querySelectorAll<HTMLElement>('#choices button')).every(b => b.getBoundingClientRect().bottom <= innerHeight + 1);
    })).toBe(true);
  }
  await choose('Back'); await choose('Back');
  await expect(page.locator('#viewport')).toHaveAttribute('aria-label', /Turn 1\./);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('hell-descent:save:v1')!));
  expect(saved.encountered).toEqual(['husk']);
  expect(saved.turn).toBe(1);
});
