import { ask, expect, test, type Page } from './stubs';

const canvas = (page: Page) => page.locator('#canvas');
const pan = async (page: Page) => [
  Number(await canvas(page).getAttribute('data-x')),
  Number(await canvas(page).getAttribute('data-y')),
];

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
});

test('drag, wheel and arrow keys pan and never move the anchor', async ({ page }) => {
  await page.mouse.move(800, 400);
  await page.mouse.down();
  await page.mouse.move(600, 500, { steps: 5 });
  await page.waitForTimeout(100); // hold still, so that no glide follows
  await page.mouse.up();
  await expect.poll(async () => (await pan(page))[0]).toBeGreaterThan(0.4); // drag left: view goes right
  expect((await pan(page))[1]).toBeGreaterThan(0.3); // drag down: view goes up

  const [x] = await pan(page);
  await page.mouse.wheel(-300, 0);
  await expect.poll(async () => (await pan(page))[0]).toBeLessThan(x - 0.3);

  const [, y] = await pan(page);
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await pan(page))[1]).toBeLessThan(y - 0.2);
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
});

test('the middle tile is the widest, about 30% of the window', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const widths = await page.locator('button.tile').evaluateAll((tiles) => tiles.map((t) => t.getBoundingClientRect().width));
  const middle = (await page.locator('[data-film="baby-driver-2017"]').boundingBox())!.width;
  expect(middle).toBe(Math.max(...widths));
  expect(middle / 1280).toBeCloseTo(0.3, 2);
});

test('with reduced motion an arrow key jumps at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.keyboard.press('ArrowRight');
  expect((await pan(page))[0]).toBe(1);
});

test('past the last film of a row stand outlines, and the one in the middle speaks and leads on', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const end = page.locator('.tile.end');
  await expect(end).toBeHidden();
  expect(await page.locator('.rim').count()).toBeGreaterThan(5);
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
  await expect(end).toContainText(/^Nothing in this row is funnier than /);
  await expect(page.getByRole('status').filter({ hasText: 'is funnier than' })).toHaveCount(1);
  await expect(page.locator('.edge.right')).toHaveClass(/over/);
  await expect(page.locator('.edge.left')).not.toHaveClass(/over/);
  const go = end.getByRole('button');
  const title = (await go.textContent())!.replace('More like ', '');
  await expect(end).toContainText(`than ${title}`);
  await go.click();
  await expect(page.locator('.here')).toHaveText(title);
});

test('above and below, the end says which row this is, and its button names the film beside it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const end = page.locator('.tile.end');
  for (const [key, text] of [['ArrowUp', 'most'], ['ArrowDown', 'least']]) {
    for (let i = 0; i < 14; i++) await page.keyboard.press(key);
    await expect(end).toContainText(`This is the row with the ${text} action here.`);
    await expect(end.getByRole('button')).toHaveText(/^More like /);
  }
});

test('an end under the panel stays silent until the panel makes room', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ask(page, 'Gladiator');
  const end = page.locator('.tile.end');
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('ArrowLeft');
    if (await end.isVisible()) break;
  }
  await expect(end).toContainText('is more serious than');
  // Half a tile back: the end is still the nearest one to speak, but the panel covers a part of it.
  await page.mouse.move(900, 600);
  await page.mouse.down();
  await page.mouse.move(700, 600, { steps: 3 });
  await page.mouse.up();
  await expect(end).toBeHidden();
  await page.getByRole('button', { name: 'Hide chat' }).click();
  await expect(end).toBeVisible();
});

/** The size of the words on each edge, in px: top, bottom, right, left. */
const sizes = (page: Page) => page.locator('.edge').evaluateAll((all) => all.map((l) => Math.round(13 * Number((l as HTMLElement).style.scale || 1))));
/** Scrolls by these steps, in tiles, one per frame, and returns the sizes in each frame, to a thousandth. */
const wheel = (page: Page, steps: [number, number][]) =>
  page.evaluate(async (steps) => {
    const seen = [];
    for (const [x, y] of steps) {
      document.querySelector('#canvas')!.dispatchEvent(new WheelEvent('wheel', { deltaX: x * 370, deltaY: -y * 225, bubbles: true, cancelable: true }));
      await new Promise(requestAnimationFrame);
      seen.push([...document.querySelectorAll<HTMLElement>('.edge')].map((l) => Math.round(13000 * Number(l.style.scale || 1)) / 1000));
    }
    return seen;
  }, steps);
const rest = (frames: number): [number, number][] => Array(frames).fill([0, 0]);

test('the label of the direction only grows on the way, without a jump, up to 24, and shrinks back at rest', async ({ page }) => {
  // Three and a half tiles in a second and a half, and then a moment of rest.
  const seen = await wheel(page, [...Array(90).fill([0.04, 0]), ...rest(50)]);
  for (const [i, [top, bottom, right, left]] of seen.entries()) {
    expect([top, bottom, left]).toEqual([13, 13, 13]);
    const before = i ? seen[i - 1][2] : 13;
    expect(right, `frame ${i}`).toBeGreaterThanOrEqual(before);
    expect(right - before, `frame ${i}`).toBeLessThanOrEqual(2);
  }
  expect(seen.at(-1)![2]).toBeGreaterThan(23.9);
  expect(seen.at(-1)![2]).toBeLessThanOrEqual(24);
  await expect.poll(() => wheel(page, rest(1))).toEqual([[13, 13, 13, 13]]);
});

test('a wobble is no turn, a turn starts small on the other side, and on a diagonal the stronger way counts', async ({ page }) => {
  const [, , grown] = (await wheel(page, [...Array(30).fill([0.05, 0]), ...rest(20)])).at(-1)!;
  expect(grown).toBeGreaterThan(18);
  // Back by less than a quarter is a wobble.
  let last = (await wheel(page, [[-0.2, 0], ...rest(15)])).at(-1)!;
  expect(last[2]).toBeGreaterThanOrEqual(grown);
  expect(last[3]).toBe(13);
  // More is a turn.
  last = (await wheel(page, [[-0.1, 0], ...rest(15)])).at(-1)!;
  expect(last[3]).toBeGreaterThan(13);
  expect(last[3]).toBeLessThan(15);
  expect(last[2]).toBeLessThan(grown - 2);
  last = (await wheel(page, [[0.1, 0.5], ...rest(15)])).at(-1)!;
  expect(last[0]).toBeGreaterThan(13.5);
  // It keeps its size for a moment.
  await page.waitForTimeout(300);
  expect((await wheel(page, rest(1)))[0][0]).toBeGreaterThanOrEqual(last[0]);
  await expect.poll(() => wheel(page, rest(1))).toEqual([[13, 13, 13, 13]]);
  // A steady climb with a drift to the side turns too.
  const climb = await wheel(page, [...Array(6).fill([0.1, 0]), ...Array(8).fill([0.02, 0.1]), ...rest(25)]);
  expect(climb.at(-1)![0]).toBeGreaterThan(climb.at(-1)![2]);
  expect(climb.at(-1)![2]).toBeLessThan(Math.max(...climb.map((s) => s[2])));
});

test('the label grows from the edge of the window inward, round at every size, without a change of colour or layout', async ({ page }) => {
  const label = page.locator('.edge.right');
  const look = () => label.evaluate((l) => [getComputedStyle(l).color, getComputedStyle(l).backgroundColor, getComputedStyle(l).fontWeight, (l as HTMLElement).offsetWidth]);
  const before = (await label.boundingBox())!;
  const calm = await look();
  await wheel(page, [[3.6, 0]]);
  await expect.poll(async () => Math.round((await label.boundingBox())!.width / before.width * 10)).toBe(18);
  const after = (await label.boundingBox())!;
  expect(after.x + after.width).toBeCloseTo(before.x + before.width, 0);
  expect(await look()).toEqual(calm);
  expect(await label.evaluate((l) => parseFloat(getComputedStyle(l).borderTopLeftRadius) >= (l as HTMLElement).offsetHeight / 2)).toBe(true);
});

test('with reduced motion a label has its size at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await wheel(page, [[3.6, 0]])).toEqual([[13, 13, 24, 13]]);
  await expect.poll(() => wheel(page, rest(1))).toEqual([[13, 13, 13, 13]]);
});

test('a typed direction makes its label grow, a new view does not, and beside the open conversation the left one stays in sight', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const left = page.locator('.edge.left');
  expect((await left.boundingBox())!.x).toBe(8);
  await ask(page, 'more serious');
  await expect.poll(async () => (await sizes(page))[3]).toBe(22);
  const panel = (await page.locator('.panel').boundingBox())!;
  await expect.poll(async () => (await left.boundingBox())!.x).toBe(panel.x + panel.width + 8);
  await ask(page, 'Gladiator');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await page.waitForTimeout(100);
  expect(await sizes(page)).toEqual([13, 13, 13, 13]);
  await page.getByRole('button', { name: 'Hide chat' }).click();
  await expect.poll(async () => (await left.boundingBox())!.x).toBe(8);
});

test('the film a view is about has a ring, and a pointer leads back when it is out of view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ask(page, 'Baby Driver');
  await expect(page.locator('.tile.anchor')).toHaveAttribute('data-film', 'baby-driver-2017');
  await page.getByRole('button', { name: 'Hide chat' }).click();
  const pointer = page.getByRole('button', { name: 'Back to Baby Driver' });
  await expect(pointer).toBeHidden();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(pointer).toBeVisible();
  await expect(pointer.locator('.thumb')).toBeVisible();
  const box = (await pointer.boundingBox())!;
  expect(box.x).toBeLessThan(640);
  await pointer.click();
  await expect.poll(async () => pan(page)).toEqual([0, 0]);
  await expect(pointer).toBeHidden();
  // Wherever the middle lies, the button is whole and covers nothing that is in its way.
  let shown = 0;
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) {
    await page.keyboard.press(key);
    const hit = await page.evaluate(() => {
      const p = document.querySelector('.pointer')!.getBoundingClientRect();
      if (!p.width) return '';
      if (p.left < 0 || p.right > innerWidth || p.top < 43 || p.bottom > innerHeight) return 'window';
      return [...document.querySelectorAll('.glass, .edge, .switch')].filter((n) => {
        const r = n.getBoundingClientRect();
        return r.width && p.left < r.right && p.right > r.left && p.top < r.bottom && p.bottom > r.top;
      }).map((n) => n.className).join();
    });
    expect(hit, key).toBe('');
    if (await pointer.isVisible()) shown++;
  }
  expect(shown).toBeGreaterThanOrEqual(3);
});

test('title and year show under the pointer', async ({ page }) => {
  const tile = page.locator('[data-film="baby-driver-2017"]');
  await expect(tile.locator('.caption')).toHaveCSS('opacity', '0');
  await tile.hover();
  await expect(tile.locator('.caption')).toHaveCSS('opacity', '1');
  await expect(tile.locator('.caption')).toHaveText('Baby Driver, 2017');
});

/** "See more like this" on a neighbour of the middle, and where its tile is drawn shortly after and at rest. */
async function rebuild(page: Page) {
  const tile = page.locator('button.tile[data-film]').nth(1);
  const id = await tile.getAttribute('data-film');
  const middle = () => page.locator(`[data-film="${id}"]`).boundingBox().then((b) => b!.x + b!.width / 2);
  await page.waitForTimeout(1200);
  const from = await middle();
  await tile.click();
  const early = await page.evaluate(
    (id) =>
      new Promise<number>((done) => {
        document.querySelector<HTMLElement>('.card .more')!.click();
        setTimeout(() => {
          const box = document.querySelector(`[data-film="${id}"]`)!.getBoundingClientRect();
          done(box.x + box.width / 2);
        }, 100);
      }),
    id,
  );
  await expect(canvas(page)).toHaveAttribute('data-anchor', id!);
  return { from, early, middle };
}

test('on a new map a shared film travels to its place, panning works, and no tile is left over', async ({ page }) => {
  const { from, early, middle } = await rebuild(page);
  expect(Math.abs(early - from)).toBeGreaterThan(5);
  expect(Math.abs(early - 640)).toBeGreaterThan(5);
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await pan(page))[0]).toBe(1);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(1300);
  expect(await middle()).toBeCloseTo(640, 0);
  const ids = await page.locator('[data-film]').evaluateAll((tiles) => tiles.map((t) => t.getAttribute('data-film')));
  expect(ids.length).toBeGreaterThan(20);
  expect(new Set(ids).size).toBe(ids.length);
  await expect(page.locator('#canvas [inert]')).toHaveCount(0);
});

test('only tiles in or near the window are in the page, those coming in have their picture, and the arrow keys still reach all', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const tiles = page.locator('.tile');
  await expect.poll(() => tiles.count()).toBeLessThan(60);
  const first = await page.locator('button.tile').evaluateAll((all) => all.map((t) => (t as HTMLElement).dataset.film!));
  await page.locator('[data-film="baby-driver-2017"]').focus();
  const met = new Set<string>();
  for (const key of [...Array(5).fill('ArrowDown'), ...Array(5).fill('ArrowRight')]) {
    await page.keyboard.press(key);
    expect(await tiles.count()).toBeLessThan(60);
    // The keyboard is on a tile that is in the page and in the window.
    const id = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.film);
    if (id) met.add(id);
    await expect(page.locator('.tile .art.loading')).toHaveCount(0);
  }
  expect([...met].filter((id) => !first.includes(id)).length).toBeGreaterThan(2);
  // A tile with the focus stays, however far the wheel goes.
  const held = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.film);
  await page.mouse.move(900, 600);
  for (let i = 0; i < 8; i++) await page.mouse.wheel(-400, -300);
  await expect.poll(async () => {
    const box = (await page.locator(`[data-film="${held}"]`).boundingBox())!;
    return box.x > 1280 || box.y > 755;
  }).toBe(true);
  expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.film)).toBe(held);
  expect(await tiles.count()).toBeLessThan(60);
});

test('with reduced motion nothing travels on a new map', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { early } = await rebuild(page);
  expect(early).toBeCloseTo(640, 0);
});

test('the list of a person’s movies fades while there is more below, not at its end, not when it is short, and the Tab key stays clear of it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ask(page, 'Tom Hanks');
  const list = page.locator('.to-films');
  const mask = () => list.evaluate((l) => getComputedStyle(l).maskImage);
  await expect.poll(mask).toContain('linear-gradient');
  // Each button the keyboard reaches is whole above the fade, or the list is at its end.
  const all = await list.getByRole('button').count();
  await list.getByRole('button').first().focus();
  for (let i = 0; i < all; i++) {
    await expect
      .poll(() =>
        list.evaluate((l: HTMLElement) => {
          const b = l.getBoundingClientRect();
          const scale = b.height / l.offsetHeight;
          const fade = l.classList.contains('fades') ? 2.2 * parseFloat(getComputedStyle(l).fontSize) * scale : 0;
          return l.contains(document.activeElement) && document.activeElement!.getBoundingClientRect().bottom <= b.bottom - fade + 1;
        }),
      )
      .toBe(true);
    if (i < all - 1) await page.keyboard.press('Tab');
  }
  await list.evaluate((l) => l.scrollTo(0, l.scrollHeight));
  await expect.poll(mask).toBe('none');
  await list.evaluate((l) => l.scrollTo(0, 0));
  await expect.poll(mask).toContain('linear-gradient');
  await ask(page, 'Russell Crowe');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'Russell Crowe');
  await expect(list).toHaveCount(1);
  expect(await list.evaluate((l) => l.scrollHeight <= l.clientHeight + 1)).toBe(true);
  await expect.poll(mask).toBe('none');
});
