import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { AxeResults } from 'axe-core';
import { ask, canvas, expect, home, relay, test, type Page } from './stubs';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/** What axe calls serious or critical on the page as it stands. */
async function wrong(page: Page) {
  // Nothing half faded in.
  await page.waitForTimeout(700);
  await page.evaluate(axe);
  const { violations } = (await page.evaluate('axe.run()')) as AxeResults;
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.failureSummary?.split('\n')[1] ?? ''}`));
}

test('axe finds nothing serious at Home, with the chat open and on a waiting guess', async ({ page }) => {
  await home(page);
  expect(await wrong(page)).toEqual([]);
  await ask(page, 'Tom Hanks');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'Tom Hanks');
  expect(await wrong(page)).toEqual([]);
  await ask(page, 'darker');
  await expect(page.locator('.done')).toHaveCount(2);
  expect(await wrong(page)).toEqual([]);
  await relay(page, { kind: 'film', sure: false, label: 'Jaws', films: ['jaws-1975', 'up-2009'], nudges: [] });
  await ask(page, 'something with a fish');
  await expect(page.getByRole('button', { name: 'Yes, that one' })).toBeVisible();
  expect(await wrong(page)).toEqual([]);
});

test('axe finds nothing serious on the film card and in "What is this?" as a layer', async ({ page }) => {
  await home(page);
  await page.locator('[data-film="baby-driver-2017"]').click();
  await expect(page.locator('dialog.card')).toBeVisible();
  expect(await wrong(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await page.locator('#what').click();
  await expect(page.locator('.layer h1')).toBeVisible();
  expect(await wrong(page)).toEqual([]);
});

test('axe finds nothing serious on the first note', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('probe1-pictures'));
  await page.goto('/');
  await expect(page.locator('dialog.first')).toBeVisible();
  expect(await wrong(page)).toEqual([]);
});

for (const path of ['/about/', '/privacy/'])
  test(`axe finds nothing serious on ${path}, and the Tab key reaches every link in order`, async ({ page }) => {
    await page.goto(path);
    expect(await wrong(page)).toEqual([]);
    const all = await page.locator('a, button').evaluateAll((nodes) => nodes.filter((n) => n.checkVisibility()).map((n) => n.textContent));
    const reached: (string | null)[] = [];
    while (reached.length < all.length) {
      await page.keyboard.press('Tab');
      reached.push(await page.evaluate(() => document.activeElement!.textContent));
    }
    expect(reached).toEqual(all);
  });

test('on a phone nothing is cut off and nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/', '/about/', '/privacy/']) {
    await page.goto(path);
    await expect(page.locator(path === '/' ? '.note' : '.about')).toBeVisible();
    const out = await page.evaluate(() => [
      ...(document.documentElement.scrollWidth > innerWidth ? [`scrolls to ${document.documentElement.scrollWidth}`] : []),
      ...[...document.querySelectorAll('body *')].filter((n) => {
        const r = n.getBoundingClientRect();
        return n.checkVisibility() && r.width > 1 && (r.right > innerWidth + 0.5 || r.left < -0.5 || (getComputedStyle(n).overflowX === 'hidden' && n.scrollWidth > n.clientWidth + 1));
      }).map((n) => n.outerHTML.slice(0, 120)),
    ]);
    expect(out, path).toEqual([]);
  }
});
