import { ask, canvas, expect, home, test, type Page } from './stubs';

/** A hand on what does something when clicked, the text cursor in the field, an arrow everywhere else. Returns where that is not so. */
const wrong = (page: Page, talked = false) =>
  page.evaluate((talked) => {
    const out = new Set<string>();
    const met = { pointer: 0, text: 0, default: 0 };
    for (let x = 4; x < innerWidth; x += 12)
      for (let y = 4; y < innerHeight; y += 12) {
        const at = document.elementFromPoint(x, y)!;
        // The free part of the head row makes the open panel small, that of the small panel opens a conversation.
        const free = at.matches('.active .head') || (talked && at.closest('.panel:not(.active)'));
        const want = at.closest('a[href], button, .leads .said') ? 'pointer' : at.matches('textarea') ? 'text' : free ? 'pointer' : 'default';
        met[want]++;
        const is = getComputedStyle(at).cursor;
        if (is !== want) out.add(`${at.tagName}.${at.className} ${is}, not ${want}`);
      }
    return { wrong: [...out], met: Object.values(met).map((n) => n > 0) };
  }, talked);

test('one rule for the cursor, wherever it is: Home, a movie, a person, the card', async ({ page }) => {
  await home(page);
  expect(await wrong(page)).toEqual({ wrong: [], met: [true, true, true] });
  for (const [text, anchor] of [['Gladiator', 'gladiator-2000'], ['Tom Hanks', 'Tom Hanks']]) {
    await ask(page, text);
    await expect(canvas(page)).toHaveAttribute('data-anchor', anchor);
    await expect(canvas(page)).not.toHaveClass(/moving/);
    expect(await wrong(page), text).toEqual({ wrong: [], met: [true, true, true] });
  }
  await page.locator('button.tile.marked:not([inert])').first().press('Enter');
  await expect(page.locator('.card')).toBeVisible();
  expect(await wrong(page), 'card').toEqual({ wrong: [], met: [true, false, true] });
});

test('the free area of the small panel has a hand only when there is a conversation to open', async ({ page }) => {
  await home(page);
  const free = page.locator('#try');
  await expect(free).toHaveCSS('cursor', 'default');
  await ask(page, 'Gladiator');
  await expect(canvas(page)).not.toHaveClass(/moving/);
  const hide = page.getByRole('button', { name: 'Hide chat' });
  if (await hide.isVisible()) await hide.click();
  await expect(free).toHaveCSS('cursor', 'pointer');
  expect(await wrong(page, true)).toEqual({ wrong: [], met: [true, true, true] });
  await free.click();
  await expect(hide).toBeVisible();
  await expect(free).toHaveCSS('cursor', 'default');
});

for (const path of ['/about/', '/privacy/'])
  test(`the same rule on ${path}`, async ({ page }) => {
    await page.goto(path);
    for (const y of [0, 700, 1400, 9999]) {
      await page.evaluate((y) => scrollTo(0, y), y);
      expect((await wrong(page)).wrong).toEqual([]);
    }
  });

test('while the view moves the cursor stays an arrow over the movies, and gets its hand back soon after', async ({ page }) => {
  await home(page);
  const tile = page.locator('[data-film="baby-driver-2017"]');
  await expect(tile).toHaveCSS('cursor', 'pointer');
  const seen = await page.evaluate(async () => {
    const root = document.querySelector('#canvas')!;
    const tile = root.querySelector('[data-film="baby-driver-2017"]')!;
    const cursors = [];
    for (let i = 0; i < 20; i++) {
      root.dispatchEvent(new WheelEvent('wheel', { deltaX: 8, bubbles: true, cancelable: true }));
      await new Promise(requestAnimationFrame);
      cursors.push(getComputedStyle(tile).cursor);
    }
    return cursors;
  });
  expect(new Set(seen)).toEqual(new Set(['default']));
  await expect(tile).toHaveCSS('cursor', 'pointer');
  // Also with the button held down and the view still.
  await page.mouse.move(700, 400);
  await page.mouse.down();
  await page.mouse.move(740, 400, { steps: 4 });
  await page.waitForTimeout(250);
  await expect(tile).toHaveCSS('cursor', 'default');
  await page.mouse.up();
  await expect(tile).toHaveCSS('cursor', 'pointer');
});
