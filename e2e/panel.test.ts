import { answer, ask, canvas, expect, field, home, relay, suggestion, talk, test, at } from './stubs';

const panel = '.panel';

test.beforeEach(({ page }) => home(page));

test('it opens small with the examples, and the first prompt makes it large', async ({ page }) => {
  await expect(page.locator(panel)).not.toHaveClass(/active/);
  await expect(page.locator('.try')).toBeVisible();
  await expect(page.locator('.suggest button')).toHaveText(['Gladiator', 'assistant to a terrifying fashion boss', 'a tired evening']);
  const small = (await page.locator(panel).boundingBox())!;
  await suggestion(page, 'Gladiator').click();
  await expect(page.locator(panel)).toHaveClass(/active/);
  await expect(answer(page)).toContainText('Films like ‘Gladiator’.');
  await expect(page.locator('.said')).toHaveText(['Gladiator']);
  const large = (await page.locator(panel).boundingBox())!;
  expect(large.width / small.width).toBeGreaterThan(1.35);
  // It ends where the middle tile begins.
  expect(Math.abs(large.x + large.width - (1280 - 380) / 2)).toBeLessThan(6);
});

test('the examples that need the model cost no reading', async ({ page }) => {
  const asked = await relay(page, { status: 503, error: 'model not available' });
  await suggestion(page, 'assistant to a terrifying fashion boss').click();
  await expect(answer(page)).toContainText('This sounds like ‘The Devil Wears Prada’.');
  await ask(page, 'a tired evening');
  await expect(answer(page)).toContainText('For ‘a tired evening’: 8 films here.');
  expect(asked).toEqual([]);
});

test('dragging leaves it open, a screen of dragging with nothing pending makes it small, and one click brings it back', async ({ page }) => {
  await ask(page, 'Gladiator');
  const drag = async (dx: number) => {
    await page.mouse.move(900, 740);
    await page.mouse.down();
    await page.mouse.move(900 + dx, 740, { steps: 4 });
    await page.mouse.up();
  };
  await drag(-300);
  await expect(page.locator(panel)).toHaveClass(/active/);
  for (const dx of [300, -300, 300, -300]) await drag(dx);
  await expect(page.locator(panel)).not.toHaveClass(/active/);
  await expect(talk(page)).toBeHidden();
  await page.locator('.try').click();
  await expect(talk(page)).toBeVisible();
  await expect(answer(page)).toContainText('Films like ‘Gladiator’.');
});

test('a pending guess keeps it open', async ({ page }) => {
  await relay(page, { kind: 'film', sure: false, label: 'Jaws', films: ['jaws-1975'], nudges: [] });
  await ask(page, 'something with a fish');
  await expect(answer(page)).toContainText('It is a guess.');
  await page.mouse.move(900, 740);
  for (const dx of [900, -900, 900]) await page.mouse.wheel(dx, 0);
  await expect(page.locator(panel)).toHaveClass(/active/);
});

test('Surprise me is a round button that says its name, and an exchange that can be undone', async ({ page }) => {
  await page.evaluate(() => (Math.random = () => 0));
  const die = page.getByRole('button', { name: 'Surprise me' });
  await expect(die.locator('.tip')).toBeHidden();
  await die.hover();
  await expect(die.locator('.tip')).toBeVisible();
  await die.click();
  await expect(canvas(page)).not.toHaveAttribute('data-anchor', 'baby-driver-2017');
  await expect(page.locator('.said')).toHaveText(['Surprise me']);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
});

test('Undo is on the latest done line only, and older lines are dimmed', async ({ page }) => {
  await ask(page, 'Gladiator');
  await ask(page, 'darker');
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(1);
  await expect(answer(page)).toContainText('Films like ‘Gladiator’, but darker.');
  const colour = (n: number) => page.locator('.answer p').nth(n).evaluate((p) => getComputedStyle(p).color);
  expect(await colour(0)).not.toBe(await colour(1));
});

test('a long text grows the field up to a limit, and sending makes it small again', async ({ page }) => {
  const height = async () => (await field(page).boundingBox())!.height;
  const one = await height();
  await field(page).fill('the one where a guy lives the same day again and again and nobody believes him '.repeat(2));
  expect(await height()).toBeGreaterThan(one + 15);
  expect(await height()).toBeLessThanOrEqual(132);
  await field(page).fill('Gladiator');
  await field(page).press('Enter');
  await expect.poll(height).toBe(one);
  await expect(field(page)).toHaveValue('');
});

test('an empty send puts the cursor in the field, help shows what to try, go back steps back', async ({ page }) => {
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(field(page)).toBeFocused();
  await expect(page.locator('.turn')).toHaveCount(0);
  await ask(page, 'what can I do here?');
  await expect(answer(page)).toContainText('Drag to look around');
  await expect(suggestion(page, 'darker')).toBeVisible();
  await ask(page, 'go back');
  await expect(answer(page)).toContainText('This is where you started.');
  await ask(page, 'Gladiator');
  await page.locator('.suggest button').first().waitFor();
  await ask(page, 'go back');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
});

test('while a reading runs it says so, and after five seconds that it is still at it', async ({ page }) => {
  await page.clock.install();
  await relay(page, { kind: 'none', sure: false, label: '', films: [], nudges: [] }, 1_000_000);
  await ask(page, 'something very odd');
  await expect(answer(page)).toHaveText('Reading…');
  await expect(answer(page).locator('.dots i')).toHaveCount(3);
  await page.clock.runFor(5100);
  await expect(answer(page)).toHaveText('Still reading…');
  await page.keyboard.press('Escape');
  await expect(page.locator('.turn')).toHaveCount(0);
});

test('the house leads Home, and the × returns to the view before', async ({ page }) => {
  const exit = page.getByRole('button', { name: 'Close and go back' });
  await expect(exit).toBeHidden();
  await expect(page.locator('.here')).toHaveText('Home');
  await ask(page, 'Gladiator');
  await ask(page, 'darker');
  await expect(page.locator('.here')).toHaveText('Gladiator, darker');
  await exit.click();
  await expect(page.locator('.here')).toHaveText('Gladiator');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => at(page)).not.toBe('0.000,0.000');
  await page.locator('.here').click();
  await expect.poll(() => at(page)).toBe('0.000,0.000');
  await page.getByRole('button', { name: 'Home', exact: true }).first().click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  await expect(exit).toBeHidden();
});
