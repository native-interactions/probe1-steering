import { expect, test, type Page } from '@playwright/test';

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
