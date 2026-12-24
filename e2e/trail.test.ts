import { expect, test, type Page } from './stubs';

const canvas = (page: Page) => page.locator('#canvas');
const at = async (page: Page) => `${await canvas(page).getAttribute('data-x')},${await canvas(page).getAttribute('data-y')}`;
const trail = (page: Page) => page.getByRole('navigation', { name: 'History' });
const maps = (page: Page) => trail(page).getByRole('button');
const map = (page: Page, name: string) => trail(page).getByRole('button', { name, exact: true });
const crumbs = (page: Page) => page.locator('.trail button');
const ask = async (page: Page, text: string) => {
  await page.getByRole('textbox', { name: 'I am looking for' }).fill(text);
  await page.getByRole('textbox', { name: 'I am looking for' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Go', exact: true })).toBeFocused();
};
/** A map from the card of a film on this one. */
const fromCard = async (page: Page, film: string, button: string) => {
  await page.locator(`button.tile[data-film="${film}"]`).evaluate((node: HTMLElement) => node.click());
  await page.getByRole('dialog').getByRole('button', { name: button }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
};

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
});

/** Home, Baby Driver made more tense, Edgar Wright. Every card is opened on a tile in view. */
async function three(page: Page) {
  await page.keyboard.press('ArrowRight');
  await fromCard(page, 'baby-driver-2017', 'More of this: more tense');
  await page.keyboard.press('ArrowUp');
  const left = await at(page);
  await fromCard(page, 'baby-driver-2017', 'Films with or by Edgar Wright');
  await expect(maps(page)).toHaveCount(3);
  return left;
}

test('with only Home there is no trail', async ({ page }) => {
  await expect(trail(page)).toBeHidden();
});

test('a picture leads back to its map and position, nothing is dropped, and a new map goes to the end', async ({ page }) => {
  const left = await three(page);
  await expect(maps(page)).toHaveText(['Home', 'more tense', 'Edgar Wright']);
  await expect(crumbs(page)).toHaveText(['Baby Driver · more tense', 'Edgar Wright']);
  await expect(map(page, 'Edgar Wright')).toHaveAttribute('aria-current', 'true');
  await expect(map(page, 'Edgar Wright')).toHaveAttribute('title', 'Edgar Wright');

  // By keyboard, and the focus stays on the picture.
  await map(page, 'more tense').focus();
  await page.keyboard.press('Enter');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  expect(await at(page)).toBe(left);
  await expect(map(page, 'more tense')).toBeFocused();
  await expect(map(page, 'more tense')).toHaveAttribute('aria-current', 'true');
  await expect(maps(page)).toHaveCount(3);
  await expect(crumbs(page)).toHaveText(['Baby Driver · more tense']);

  // The current one goes to the middle.
  await map(page, 'more tense').click();
  await expect.poll(() => at(page)).toBe('0.000,0.000');
  await page.keyboard.press('ArrowLeft');
  const moved = await at(page);

  await map(page, 'Home').click();
  await fromCard(page, 'baby-driver-2017', 'More of this: more tense');
  await expect(maps(page)).toHaveText(['Home', 'more tense', 'Edgar Wright', 'more tense']);
  await expect(maps(page).last()).toHaveAttribute('aria-current', 'true');
  await expect(crumbs(page)).toHaveText(['Baby Driver · more tense']);
  await maps(page).nth(1).click();
  expect(await at(page)).toBe(moved);
});

test('the breadcrumb, Home and × keep the trail and the positions', async ({ page }) => {
  await three(page);
  await page.keyboard.press('ArrowRight');
  const last = await at(page);
  await crumbs(page).first().click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  await page.keyboard.press('ArrowLeft');
  const nudged = await at(page);
  await page.getByRole('button', { name: 'Clear and go back to Home' }).click();
  await expect(maps(page)).toHaveCount(3);
  await expect(map(page, 'Home')).toHaveAttribute('aria-current', 'true');
  await map(page, 'Edgar Wright').click();
  expect(await at(page)).toBe(last);
  await page.locator('.head .home').click();
  await map(page, 'more tense').click();
  expect(await at(page)).toBe(nudged);
});

test('removing a nudge chip adds a map', async ({ page }) => {
  await fromCard(page, 'baby-driver-2017', 'More of this: more tense');
  await page.getByRole('button', { name: 'Remove more tense' }).click();
  await expect(maps(page)).toHaveText(['Home', 'more tense', 'Baby Driver']);
});

for (const width of [1280, 900])
  test(`a long trail scrolls and covers neither the label nor the reading at ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 755 });
    for (let i = 0; i < 6; i++) {
      await fromCard(page, 'baby-driver-2017', 'More of this: more tense');
      await page.getByRole('button', { name: 'Remove more tense' }).click();
    }
    await expect(maps(page)).toHaveCount(13);
    const bar = (await trail(page).boundingBox())!;
    expect(bar.width).toBeLessThanOrEqual(width * 0.45 + 1);
    expect(bar.x + bar.width).toBeLessThan((await page.locator('.edge.bottom').boundingBox())!.x);
    const inside = async (i: number) => {
      const b = (await maps(page).nth(i).boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(bar.x);
      expect(b.x + b.width).toBeLessThanOrEqual(bar.x + bar.width);
    };
    await inside(12);
    await maps(page).nth(1).focus();
    await page.keyboard.press('Enter');
    await inside(1);
    await ask(page, 'Ridley Scott');
    const panel = (await page.locator('.panel').boundingBox())!;
    expect(panel.y + panel.height).toBeLessThan(bar.y);
  });
