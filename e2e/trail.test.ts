import { answer, ask, at, canvas, expect, home, test, type Page } from './stubs';

const trail = (page: Page) => page.getByRole('navigation', { name: 'History' });
const maps = (page: Page) => trail(page).locator('button.view:not([hidden])');
const map = (page: Page, name: string) => trail(page).getByRole('button', { name, exact: true });

test.beforeEach(({ page }) => home(page));

test('with only Home there is no trail', async ({ page }) => {
  await expect(trail(page)).toBeHidden();
});

test('a picture leads to the middle of its view, nothing is dropped, and a new view goes to the end', async ({ page }) => {
  await ask(page, 'Gladiator');
  await ask(page, 'darker');
  await expect(maps(page)).toHaveCount(3);
  await expect(trail(page)).not.toContainText('›');
  await expect(maps(page).last()).toHaveAttribute('aria-current', 'true');
  await expect(maps(page).last().locator('.word')).toHaveText('darker');
  await page.keyboard.press('ArrowRight');

  await map(page, 'Gladiator').focus();
  await page.keyboard.press('Enter');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await expect(map(page, 'Gladiator')).toBeFocused();
  await expect(map(page, 'Gladiator')).toHaveAttribute('aria-current', 'true');
  await expect(maps(page)).toHaveCount(3);
  await map(page, 'Gladiator, darker').click();
  expect(await at(page)).toBe('0.000,0.000');
  await ask(page, 'Ridley Scott');
  await expect(maps(page)).toHaveCount(4);
  await expect(maps(page).last().locator('.card-name')).toHaveText('Ridley Scott');
});

test('on a name card the direction stands under the name', async ({ page }) => {
  await ask(page, 'Bill Murray');
  await ask(page, 'darker');
  const name = (await maps(page).last().locator('.card-name > span').first().boundingBox())!;
  const word = (await maps(page).last().locator('.word').boundingBox())!;
  const card = (await maps(page).last().locator('.thumb').boundingBox())!;
  expect(word.y).toBeGreaterThanOrEqual(name.y + name.height);
  expect(word.y + word.height).toBeLessThanOrEqual(card.y + card.height);
});

test('Back and Forward walk the views and where each was left, also after a reload', async ({ page }) => {
  await page.keyboard.press('ArrowRight');
  const left = await at(page);
  await ask(page, 'Gladiator');
  await ask(page, 'Ridley Scott');
  await page.goBack();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await page.goBack();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  expect(await at(page)).toBe(left);
  await page.goForward();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await page.keyboard.press('ArrowRight');
  const moved = await at(page);
  await page.reload();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  expect(await at(page)).toBe(moved);
  await expect(maps(page)).toHaveCount(3);
  await page.locator('.panel').click({ position: { x: 5, y: 5 } });
  await expect(page.locator('.said')).toHaveText(['Gladiator', 'Ridley Scott']);
  await page.goForward();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'Ridley Scott');
  expect(new URL(page.url()).search + new URL(page.url()).hash).toBe('');
});

test('what was undone leaves the trail, and Forward brings it back', async ({ page }) => {
  await ask(page, 'Gladiator');
  await ask(page, 'Ridley Scott');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await expect(answer(page)).toContainText('Undone.');
  await expect(maps(page)).toHaveCount(2);
  await page.goForward();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'Ridley Scott');
  await expect(maps(page)).toHaveCount(3);
});

test('a visit that does not fit the films any more is left behind', async ({ page }) => {
  await ask(page, 'Gladiator');
  await page.addInitScript(() => sessionStorage.setItem('probe1-visit', '{"places":[{"spec":{"anchor":{"kind":"film","id":"gone"},"nudges":[]},"pan":{"x":0,"y":0},"from":-1}],"at":0,"turns":[]}'));
  await page.reload();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
});

test('taking a direction away adds a view', async ({ page }) => {
  await ask(page, 'darker');
  await page.getByRole('button', { name: 'Remove darker' }).click();
  await expect(maps(page)).toHaveCount(3);
  await expect(page.locator('.tile:not([inert]) > .sign')).toHaveText('Films like this');
});

for (const width of [1280, 900])
  test(`older steps fold into one button, and the trail stays clear of the label and the panel at ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 755 });
    for (const title of ['Gladiator', 'Jaws', 'Alien', 'Heat', 'Up', 'Shrek', 'Troy']) await ask(page, title);
    const more = trail(page).getByRole('button', { name: /earlier/ });
    const shown = await maps(page).count();
    expect(shown).toBeLessThanOrEqual(5);
    await expect(more).toHaveText(`+${8 - shown}`);
    const bar = (await trail(page).boundingBox())!;
    expect(bar.x + bar.width).toBeLessThan((await page.locator('.edge.bottom').boundingBox())!.x);
    const panel = (await page.locator('.panel').boundingBox())!;
    expect(panel.y + panel.height).toBeLessThan(bar.y);
    await more.click();
    await expect(maps(page)).toHaveCount(8);
    await map(page, 'Jaws').click();
    await expect(canvas(page)).toHaveAttribute('data-anchor', 'jaws-1975');
  });
