import { expect, test, type Page } from './stubs';

const card = (page: Page) => page.getByRole('dialog');
const tile = (page: Page) => page.locator('[data-film="baby-driver-2017"]');
const widths = async (page: Page) => [(await tile(page).boundingBox())!, (await card(page).boundingBox())!];

/** Clicks the tile and holds the card at its first frame. */
async function open(page: Page) {
  await tile(page).evaluate((node: HTMLElement) => {
    node.click();
    for (const a of document.querySelector('.card')!.getAnimations({ subtree: true })) a.pause();
  });
}
const play = (page: Page) => card(page).evaluate((el) => el.getAnimations({ subtree: true }).forEach((a) => a.play()));

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1000); // the first map is built
});

test('the card grows out of its tile, and every way of closing leads back to it', async ({ page }) => {
  for (const close of [
    () => card(page).getByRole('button', { name: 'Close' }).click(),
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(40, 400),
  ]) {
    await open(page);
    const [from, first] = await widths(page);
    for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(first[k] - from[k])).toBeLessThan(2);
    await expect(tile(page)).toBeHidden();
    await play(page);
    await expect.poll(async () => (await card(page).boundingBox())!.width).toBe(520);
    await close();
    await expect(card(page)).toBeHidden();
    await expect(tile(page)).toBeVisible();
    await expect(tile(page)).toBeFocused();
  }
});

test('closing while it opens, twice, and opening again right after, leave nothing behind', async ({ page }) => {
  await tile(page).click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expect(tile(page)).toBeFocused();
  await tile(page).evaluate((node: HTMLElement) => {
    node.click();
    // A chip closes at once; the next card must not be emptied by what the last one left to do.
    document.querySelector<HTMLElement>('.card .tags button')!.click();
    document.querySelector<HTMLElement>('button.tile[data-film]')!.click();
  });
  await expect(card(page).getByRole('heading', { level: 2 })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expect(page.locator('button.tile[style*="hidden"]')).toHaveCount(0);
});

test('with reduced motion the card only fades', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  expect((await widths(page))[1].width).toBe(520);
  await play(page);
  await page.keyboard.press('Escape');
  await expect(tile(page)).toBeFocused();
});

test('the keyboard goes from the top through trailer, chips and more like this to Close, and what cannot act is no button', async ({ page }) => {
  await tile(page).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(card(page).getByRole('heading', { level: 2 })).toBeFocused();
  const order: string[] = [];
  for (let i = 0; i < 20 && order.at(-1) !== 'Close'; i++) {
    await page.keyboard.press('Tab');
    order.push(await page.evaluate(() => document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.textContent!));
  }
  expect(order[0]).toBe('Play trailer');
  expect(order.slice(-2)).toEqual(['See more like this', 'Close']);
  // What is spoken starts with what is shown.
  for (const button of await card(page).locator('.tag').all()) expect(await button.getAttribute('aria-label')).toMatch(new RegExp(`^${(await button.textContent())!.replace(/[+.]/g, '\\$&')}`));
  await expect(card(page).locator('.names p')).toHaveText(/^\d{4} · \d h( \d+ min)?$/);
});
