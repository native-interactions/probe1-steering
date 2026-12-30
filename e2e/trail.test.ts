import { answer, ask, at, canvas, expect, field, home, test, type Page } from './stubs';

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
  await ask(page, 'Gladiator');
  await ask(page, 'Ridley Scott');
  await page.goBack();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await page.goBack();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  expect(await at(page)).toBe('0.000,0.000');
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

test('Home opens in the middle, whichever way leads there', async ({ page }) => {
  const button = (name: string) => page.locator('.panel').getByRole('button', { name, exact: true });
  const middle = '0.000,0.000';
  const ways: Record<string, () => Promise<unknown>> = {
    'the Home button': () => button('Home').first().click(),
    'the trail': () => map(page, 'Home').click(),
    'the ×': () => button('Close this view and go back').click(),
    'Back': () => page.goBack(),
    'Undo': () => button('Undo').click(),
    'New chat': () => button('New chat').click(),
  };
  for (const [name, go] of Object.entries(ways)) {
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowUp');
    expect(await at(page), name).not.toBe(middle);
    await ask(page, 'Gladiator');
    await expect(canvas(page), name).toHaveAttribute('data-anchor', 'gladiator-2000');
    await go();
    await expect(page.locator('.here'), name).toHaveText('Home');
    expect(await at(page), name).toBe(middle);
    await page.locator('#canvas button.tile:not([inert])').first().focus();
  }
  // Before the first exchange a reload opens it in the middle too. After it the view stays where it was.
  await page.keyboard.press('ArrowRight');
  await page.reload();
  await expect(canvas(page)).toHaveAttribute('data-x', '0.000');
  await ask(page, 'funnier');
  await expect.poll(() => at(page)).toBe('2.000,0.000');
  await page.reload();
  await expect(canvas(page)).toHaveAttribute('data-x', '2.000');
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

test('a direction asked again takes the place of the step before, and Undo goes back one step', async ({ page }) => {
  const lines = () => page.locator('.answer p').allTextContents();
  const films = () => page.locator('button.tile:not([inert])').evaluateAll((all) => all.map((t) => (t as HTMLElement).dataset.film).sort().join());
  await ask(page, 'Notting Hill');
  await ask(page, 'darker');
  await page.keyboard.press('ArrowRight');
  const once = { at: await at(page), films: await films(), lines: await lines() };
  await ask(page, 'darker');
  await expect(maps(page)).toHaveCount(3);
  expect(await films()).not.toBe(once.films);
  expect(await lines()).toEqual(once.lines);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(maps(page)).toHaveCount(3);
  expect(await films()).toBe(once.films);
  expect(await at(page)).toBe(once.at);
  expect(await lines()).toEqual([...once.lines, 'Movies like “Notting Hill”, but darker. Undone.']);
  await expect(page.locator('.done[aria-current]')).toHaveText('Movies like “Notting Hill”, but darker.');
  // The browser's Back leads to the view before, not to the same name again.
  await ask(page, 'darker');
  await page.reload();
  await expect(maps(page)).toHaveCount(3);
  await page.goBack();
  await expect(map(page, 'Notting Hill')).toHaveAttribute('aria-current', 'true');
});

test('the same move again leaves one line, and so does looking again after it', async ({ page }) => {
  await ask(page, 'Bill Murray');
  for (let i = 0; i < 12; i++) {
    await ask(page, 'funnier');
    // Only lines that lead somewhere are steps.
    const all = await page.locator('.done').allTextContents();
    expect(new Set(all).size, all.join(' | ')).toBe(all.length);
    const names = await maps(page).evaluateAll((views) => views.map((v) => v.getAttribute('aria-label')));
    expect(new Set(names).size).toBe(names.length);
  }
  await expect(maps(page).and(page.getByRole('button', { name: /^Bill Murray, funnier, \d+ movies$/ }))).toHaveAttribute('aria-current', 'true');
});

test('a visit that does not fit the films any more is left behind', async ({ page }) => {
  await ask(page, 'Gladiator');
  await page.addInitScript(() => sessionStorage.setItem('probe1-visit', '{"places":[{"spec":{"anchor":{"kind":"film","id":"gone"},"nudges":[]},"pan":{"x":0,"y":0},"from":-1}],"at":0,"turns":[]}'));
  await page.reload();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
});

test('taking a direction away adds a view, and from Home it leads back there', async ({ page }) => {
  await ask(page, 'darker');
  await page.getByRole('button', { name: 'Remove darker' }).click();
  await expect(page.locator('.here')).toHaveText('Home');
  await expect(map(page, 'Home')).toHaveCount(1);
  await ask(page, 'Gladiator');
  await ask(page, 'darker');
  await page.getByRole('button', { name: 'Remove darker' }).click();
  await expect(maps(page)).toHaveCount(5);
  await expect(page.locator('.tile:not([inert]) > .sign')).toHaveText('Movies like this');
});

test('at Home nothing is marked, a direction there is named by itself, and Baby Driver asked for is a view of its own', async ({ page }) => {
  const live = (what: string) => page.locator(`.tile:not([inert])${what}`);
  const unmarked = async () => {
    await expect(live('.anchor')).toHaveCount(0);
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.pointer')).toBeHidden();
    await page.locator('.here').click();
  };
  await unmarked();
  await expect(page.locator('.sign')).toHaveCount(0);

  await ask(page, 'darker');
  await expect(page.locator('.here')).toHaveText('Darker');
  await expect(answer(page)).toContainText('Movies like those at Home, but darker.');
  await expect(live(' > .sign')).toHaveText('Darker ×');
  await expect(map(page, 'Home').locator('svg')).toHaveCount(1);
  await expect(map(page, 'Darker').locator('.thumb')).toHaveText('Darker');
  await expect(trail(page).locator('img')).toHaveCount(0);
  // No name of someone from a film that nobody asked for.
  for (const text of await page.locator('.suggest button').allTextContents()) expect(text).toMatch(/^(Surprise me|funnier|darker|warmer|more romantic)$/);
  await page.locator('#canvas').press('ArrowUp');
  await page.locator('.here').click();
  await unmarked();
  await ask(page, 'more tense');
  await expect(live(' > .sign')).toHaveText('Darker ×more tense ×');
  await ask(page, 'go back');
  await ask(page, 'go back');

  // From its card, by typing and by chance.
  const real = async (views: number) => {
    await expect(page.locator('.here')).toHaveText('Baby Driver');
    await expect(live('.anchor')).toHaveAttribute('data-film', 'baby-driver-2017');
    await expect(live(' > .sign')).toHaveText('Movies like this');
    await expect(maps(page)).toHaveCount(views);
    await expect(maps(page).last()).toHaveAttribute('aria-label', 'Baby Driver');
  };
  const house = page.locator('.panel').getByRole('button', { name: 'Home', exact: true });
  await page.getByRole('log').getByRole('button', { name: 'New chat' }).click();
  await page.locator('.tile[data-film="baby-driver-2017"]:not([inert])').click();
  await page.getByRole('dialog').getByRole('button', { name: 'See more like this' }).click();
  await real(2);
  await house.click();
  await ask(page, 'Baby Driver');
  await real(3);
  await house.click();
  await page.evaluate(async () => {
    const films = await (await fetch('data/films.json')).json();
    const i = films.findIndex((f: { id: string }) => f.id === 'baby-driver-2017');
    Math.random = () => (i + 0.5) / films.length;
  });
  await page.getByRole('button', { name: 'Surprise me', exact: true }).click();
  await real(4);
  // A quality on its card at Home is about the film too.
  await house.click();
  await page.locator('.tile[data-film="baby-driver-2017"]:not([inert])').click();
  await page.getByRole('dialog').locator('button.tag').first().click();
  await expect(page.locator('.here')).toHaveText(/^Baby Driver, /);
  await expect(live('.anchor')).toHaveAttribute('data-film', 'baby-driver-2017');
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

test('New chat empties everything and opens Home, Back does not lead into it, and the last chat can be brought back', async ({ page }) => {
  await expect(page.getByRole('log').getByRole('button', { name: 'New chat' })).toBeHidden();
  await ask(page, 'Gladiator');
  await ask(page, 'darker');
  await page.keyboard.press('ArrowRight');
  const left = await at(page);
  await page.getByRole('log').getByRole('button', { name: 'New chat' }).click();
  const bring = page.getByRole('button', { name: 'Bring the last chat back' });
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  await expect(page.locator('.turn')).toHaveCount(0);
  await expect(trail(page)).toBeHidden();
  await expect(page.locator('.size')).toBeHidden();
  await expect(field(page)).toBeFocused();
  await expect(page.locator('.suggest button')).toHaveText(['Surprise me', 'Gladiator', 'a tired evening']);
  await expect.poll(() => page.evaluate(() => history.state.entry)).toBe(0);
  // Forward still knows the old steps, and does not lead there either.
  await page.goForward();
  await expect.poll(() => page.evaluate(() => history.state.entry)).toBe(0);
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');

  await bring.click();
  await expect(page.locator('.here')).toHaveText('Gladiator, darker');
  expect(await at(page)).toBe(left);
  await expect(page.locator('.said')).toHaveText(['Gladiator', 'darker']);
  await expect(maps(page)).toHaveCount(3);
  await expect(bring).toBeHidden();
  await expect.poll(() => page.evaluate(() => history.state.entry)).toBe(2);
  await page.goBack();
  await expect(page.locator('.here')).toHaveText('Gladiator');

  await page.getByRole('log').getByRole('button', { name: 'New chat' }).click();
  await expect.poll(() => page.evaluate(() => history.state.entry)).toBe(0);
  await ask(page, 'Jaws');
  await expect(bring).toBeHidden();
  await expect(maps(page)).toHaveCount(2);
  await expect(page.locator('.said')).toHaveText(['Jaws']);
  await page.reload();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'jaws-1975');
  await page.goBack();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  expect(await page.evaluate(() => history.state.entry)).toBe(0);
});

test('the bin before Home does the same as New chat, and the last chat can be brought back', async ({ page }) => {
  const bin = page.getByRole('navigation', { name: 'History' }).getByRole('button', { name: 'New chat' });
  await expect(bin).toBeHidden();
  await ask(page, 'Gladiator');
  await ask(page, 'darker');
  // Also while the chat is hidden, where "New chat" is not to be seen.
  await page.getByRole('button', { name: 'Hide chat' }).click();
  await page.locator('#canvas').press('ArrowRight');
  const left = await at(page);
  await expect(trail(page).getByRole('button').first()).toHaveAccessibleName('New chat');
  await bin.click();
  await expect(trail(page)).toBeHidden();
  await expect(page.locator('.here')).toHaveText('Home');
  expect(await at(page)).toBe('0.000,0.000');
  await expect(page.locator('.turn')).toHaveCount(0);
  await expect(field(page)).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('probe1-pictures'))).toBe('on');
  await expect.poll(() => page.evaluate(() => history.state.entry)).toBe(0);
  await page.getByRole('button', { name: 'Bring the last chat back' }).click();
  await expect(page.locator('.here')).toHaveText('Gladiator, darker');
  expect(await at(page)).toBe(left);
  await expect(page.locator('.said')).toHaveText(['Gladiator', 'darker']);
  await expect(maps(page)).toHaveCount(3);
  // By keyboard too.
  await bin.focus();
  await page.keyboard.press('Enter');
  await expect(trail(page)).toBeHidden();
  await expect(field(page)).toBeFocused();
});

for (const width of [1440, 1239, 1000, 900])
  test(`the bin stays in place when the views unfold and scroll, and they fit beside it at ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 755 });
    for (const title of ['Gladiator', 'Jaws', 'Alien', 'Heat', 'Up', 'Shrek', 'Troy', 'Fargo']) await ask(page, title);
    const bin = page.getByRole('navigation', { name: 'History' }).getByRole('button', { name: 'New chat' });
    const list = page.locator('.maps');
    const place = (await bin.boundingBox())!;
    expect(place).toMatchObject({ width: 32, height: 32 });
    expect(await list.evaluate((n) => n.scrollWidth - n.clientWidth)).toBe(0);
    await trail(page).getByRole('button', { name: /earlier/ }).click();
    for (const end of [0, 9999]) {
      await list.evaluate((n, x) => n.scrollTo(x, 0), end);
      expect(await bin.boundingBox()).toEqual(place);
    }
    expect(await list.evaluate((n) => n.scrollLeft)).toBeGreaterThan(0);
    // Clear of the label below, also when that is fully grown.
    const label = (await page.locator('.edge.bottom').boundingBox())!;
    const history = (await trail(page).boundingBox())!;
    expect(history.x + history.width).toBeLessThan(label.x + label.width / 2 - (label.width / 2) * (24 / 13));
    const line = (await page.locator('.bar .line').boundingBox())!;
    expect(line.x).toBeGreaterThan(place.x + place.width);
    expect((await list.boundingBox())!.x).toBeGreaterThanOrEqual(line.x + line.width);
    // The tooltip stands above the history, inside the window.
    await bin.hover();
    const tip = await bin.evaluate((n) => {
      const s = getComputedStyle(n, '::after');
      return { text: s.content, bottom: parseFloat(s.bottom), height: parseFloat(s.height) };
    });
    const bar = (await trail(page).boundingBox())!;
    expect(tip.text).toBe('"New chat"');
    expect(tip.bottom).toBeGreaterThanOrEqual(bar.height - 2);
    expect(bar.y - tip.height - 20).toBeGreaterThan(0);
  });

test('the history and its bin stay as long as there is something to clear', async ({ page }) => {
  const bin = page.getByRole('navigation', { name: 'History' }).getByRole('button', { name: 'New chat' });
  const undo = page.getByRole('button', { name: 'Undo' });
  const onlyHome = async () => {
    await expect(bin).toBeVisible();
    await expect(page.locator('.bar .line')).toBeVisible();
    await expect(maps(page)).toHaveCount(1);
    await expect(map(page, 'Home')).toBeVisible();
  };
  await expect(trail(page)).toBeHidden();
  await ask(page, 'help');
  await onlyHome();
  await bin.click();
  await expect(trail(page)).toBeHidden();

  await ask(page, 'Gladiator');
  await undo.click();
  await onlyHome();
  await page.reload();
  await onlyHome();
  await ask(page, 'Jaws');
  await undo.click();
  await onlyHome();

  await bin.click();
  await expect(trail(page)).toBeHidden();
  await expect(page.locator('.turn')).toHaveCount(0);
  await page.getByRole('button', { name: 'Bring the last chat back' }).click();
  await expect(page.locator('.said')).toHaveText(['Gladiator', 'Jaws']);
  await onlyHome();
  await page.getByRole('log').getByRole('button', { name: 'New chat' }).click();
  await expect(trail(page)).toBeHidden();

  await ask(page, 'Gladiator');
  await page.getByRole('button', { name: 'Close this view and go back' }).click();
  await expect(page.locator('.here')).toHaveText('Home');
  await expect(bin).toBeVisible();
  await page.goBack();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await expect(bin).toBeVisible();
  await page.goForward();
  await expect(page.locator('.here')).toHaveText('Home');
  await expect(bin).toBeVisible();
});
