import { expect, test, type Page } from './stubs';

const canvas = (page: Page) => page.locator('#canvas');
const at = async (page: Page) => `${await canvas(page).getAttribute('data-x')},${await canvas(page).getAttribute('data-y')}`;
const field = (page: Page) => page.getByRole('textbox', { name: 'I am looking for' });
const reading = (page: Page) => page.locator('.reading');
const ask = async (page: Page, text: string) => {
  await field(page).fill(text);
  await field(page).press('Enter');
};

/** The relay, answering with one reading or a status. Returns the bodies it got. */
async function relay(page: Page, answer: object | number) {
  const asked: unknown[] = [];
  await page.route('http://relay.test/read', (route) => {
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    asked.push(route.request().postDataJSON());
    return route.fulfill(typeof answer === 'number' ? { status: answer, headers } : { json: answer, headers });
  });
  return asked;
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
});

test('an exact title needs no relay, nothing moves before Go, and Enter carries it out', async ({ page }) => {
  const asked = await relay(page, 503);
  await ask(page, 'Gladiator');
  await expect(reading(page)).toContainText('You mean “Gladiator”.');
  await expect(page.getByRole('button', { name: 'Go', exact: true })).toBeFocused();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  expect(await at(page)).toBe('0.000,0.000');
  const before = await at(page);
  const there = (await reading(page).textContent())!.includes('It is on this map');
  await page.keyboard.press('Enter');
  await expect(reading(page)).toHaveCount(0);
  await expect(field(page)).toHaveValue('');
  if (there) await expect.poll(() => at(page)).not.toBe(before);
  else await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  expect(asked).toEqual([]);
});

test('a guess from the relay: the other choice acts, and a new map shows the runner-ups', async ({ page }) => {
  const asked = await relay(page, {
    kind: 'film',
    sure: false,
    label: 'The Devil Wears Prada',
    films: ['the-devil-wears-prada-2006', 'gladiator-2000'],
    nudges: [],
  });
  await ask(page, 'assistant to a terrifying fashion boss');
  await expect(reading(page)).toContainText('This sounds like “The Devil Wears Prada”. It is a guess.');
  expect(asked).toEqual([{ prompt: 'assistant to a terrifying fashion boss', anchor: 'Baby Driver', middle: 'Baby Driver' }]);
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  // Whichever of the two choices builds a map.
  const stays = await reading(page).getByRole('button', { name: 'Stay on this map' }).count();
  await reading(page).getByRole('button', { name: stays ? 'Go' : 'Build a new map', exact: true }).click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'the-devil-wears-prada-2006');
  await expect(page.locator('.tile .guess', { hasText: 'Or this?' })).toBeVisible();
});

test('the other choice keeps the current map, and Escape dismisses', async ({ page }) => {
  await relay(page, { kind: 'person', sure: true, label: 'Ridley Scott', films: ['gladiator-2000'], nudges: [] });
  await ask(page, 'something by that director');
  await expect(reading(page)).toContainText('A new map is built around Ridley Scott. The films with or by them are marked.');
  await reading(page).getByRole('button', { name: 'Stay on this map' }).click();
  await expect(reading(page)).toHaveCount(0);
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  await ask(page, 'something by that director');
  await expect(reading(page)).toContainText('Ridley Scott');
  await page.keyboard.press('Escape');
  await expect(reading(page)).toHaveCount(0);
});

test('the second button says where it leads, and the breadcrumb returns to the middle', async ({ page }) => {
  await ask(page, 'Ridley Scott');
  await expect(reading(page)).toContainText(/Or stay on this map, at “.+”\./);
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-film="gladiator-2000"] .own')).toHaveText('Ridley Scott');
  await relay(page, { kind: 'nudge', sure: true, label: '', films: [], nudges: [{ scale: 'comedy', dir: 1 }] });
  await ask(page, 'funnier');
  await expect(page.getByRole('button', { name: 'Go', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => at(page)).toBe('2.000,0.000');
  await page.locator('.trail .here').click();
  await expect.poll(() => at(page)).toBe('0.000,0.000');
  await page.keyboard.press('ArrowRight');
  await page.locator('.trail .here').click();
  expect(await at(page)).toBe('0.000,0.000');
});

test('the page says so when a nudge cannot go further, and names what was not found', async ({ page }) => {
  await relay(page, { kind: 'nudge', sure: true, label: '', films: [], nudges: [{ scale: 'comedy', dir: 1 }] });
  for (let i = 0; i < 6; i++) {
    await ask(page, 'funnier');
    await expect(reading(page)).toContainText('From here: funnier.');
    if (!(await page.getByRole('button', { name: 'Go', exact: true }).count())) break;
    await page.keyboard.press('Enter');
  }
  await expect(reading(page)).toContainText('The map ends here in that direction.');
  await relay(page, { kind: 'none', sure: false, label: 'Greta Garbo', films: [], nudges: [] });
  await ask(page, 'films with Greta Garbo');
  await expect(reading(page)).toContainText('Nothing here was found for “Greta Garbo”.');
});

test('a quality chip on another film builds the map around that film', async ({ page }) => {
  await page.locator('[data-film="lethal-weapon-2-1989"]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'More of this: more tense' }).click();
  await expect(page.locator('.trail .here')).toHaveText('Lethal Weapon 2 · more tense');
});

test('with the relay down a title is still found and the page says so', async ({ page }) => {
  await relay(page, 429);
  await ask(page, 'devil wears');
  await expect(reading(page)).toContainText('This sounds like “The Devil Wears Prada”.');
  await expect(reading(page)).toContainText('The model that reads longer prompts is not available right now.');
  await ask(page, 'qqqq zzzz');
  await expect(reading(page)).toHaveText('The model that reads longer prompts is not available right now. Titles and names still work, and so does the map.');
});

test('card chips make maps, and the trail and the breadcrumb return to the earlier place', async ({ page }) => {
  await page.keyboard.press('ArrowRight');
  const before = await at(page);
  await page.locator('[data-film="baby-driver-2017"]').click();
  const card = page.getByRole('dialog');
  await expect(card.getByRole('heading', { name: 'Baby Driver' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'See more like this' })).toHaveCount(0);
  await card.getByRole('button', { name: 'Films with or by Edgar Wright' }).click();
  await expect(card).toBeHidden();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'Edgar Wright');
  await page.getByRole('navigation', { name: 'History' }).getByRole('button', { name: 'Home', exact: true }).click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  expect(await at(page)).toBe(before);

  await page.locator('[data-film="baby-driver-2017"]').click();
  await card.getByRole('button', { name: 'More of this: more tense' }).click();
  await expect(page.locator('.chips')).toContainText('more tense');
  await expect(page.locator('.trail .here')).toHaveText('Baby Driver · more tense');
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('button', { name: 'Home', exact: true }).click();
  await expect(page.locator('.chips')).toHaveCount(0);
  expect(await at(page)).toBe(before);
});

test('the × after the name goes back to Home and is not there on Home', async ({ page }) => {
  const clear = page.getByRole('button', { name: 'Clear and go back to Home' });
  await expect(clear).toBeHidden();
  await ask(page, 'Ridley Scott');
  await page.keyboard.press('Enter');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'Ridley Scott');
  await clear.click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  await expect(clear).toBeHidden();
  await expect(page.locator('.maps button')).toHaveCount(2);
});

test('a runner-up on the map is tagged before Go and keeps the tag after a pan', async ({ page }) => {
  const [best, second] = await page
    .locator('button.tile:not([data-film="baby-driver-2017"])')
    .evaluateAll((tiles) => tiles.map((t) => (t as HTMLElement).dataset.film!));
  await relay(page, { kind: 'film', sure: true, label: 'x', films: [best, second], nudges: [] });
  const tag = page.locator(`[data-film="${second}"] .guess`);
  await ask(page, 'something on this map');
  await expect(tag).toHaveText('Or this?');
  expect(await at(page)).toBe('0.000,0.000');
  await expect(page.locator('.reading .others')).toHaveCount(0);
  await page.getByRole('button', { name: 'Go', exact: true }).click();
  await expect.poll(() => at(page)).not.toBe('0.000,0.000');
  await expect(tag).toHaveCount(1);
  await ask(page, 'something on this map');
  await expect(tag).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(tag).toHaveCount(0);
});

test('a runner-up off the map is a chip that swaps the reading and moves nothing', async ({ page }) => {
  const here = await page.locator('button.tile').evaluateAll((tiles) => tiles.map((t) => (t as HTMLElement).dataset.film));
  const films: { id: string; title: string }[] = await (await page.request.get('/data/films.json')).json();
  const [a, b] = films.filter((f) => !here.includes(f.id));
  await relay(page, { kind: 'film', sure: false, label: 'x', films: [a.id, b.id], nudges: [] });
  await ask(page, 'something far away');
  await reading(page).locator('.others').getByRole('button', { name: b.title, exact: true }).click();
  await expect(reading(page)).toContainText(`You mean “${b.title}”.`);
  await expect(reading(page).locator('.others').getByRole('button', { name: a.title, exact: true })).toBeVisible();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  expect(await at(page)).toBe('0.000,0.000');
});

test('the title bar leads to About', async ({ page }) => {
  await page.locator('.titlebar').getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveURL(/\/about\/$/);
});

test('YouTube is asked only after the click, and a saved film is listed', async ({ page }) => {
  const youtube: string[] = [];
  page.on('request', (r) => /youtube|ytimg/.test(r.url()) && youtube.push(r.url()));
  await page.locator('[data-film="baby-driver-2017"]').click();
  const card = page.getByRole('dialog');
  await card.getByRole('button', { name: 'Bookmark' }).click();
  await expect(card.getByRole('button', { name: 'Bookmark' })).toHaveAttribute('aria-pressed', 'true');
  expect(youtube).toEqual([]);
  await card.getByRole('button', { name: 'Play trailer' }).click();
  await expect.poll(() => youtube[0]).toBe('https://www.youtube-nocookie.com/embed/jGGptGEAo2U?autoplay=1');
  await page.keyboard.press('Escape');
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.getByRole('button', { name: 'Saved (1)' }).click();
  await page.getByRole('button', { name: 'Baby Driver', exact: true }).click();
  await expect(card.getByRole('heading', { name: 'Baby Driver' })).toBeVisible();
});

test('two films with one name are told apart by the year, and the other one is offered', async ({ page }) => {
  await ask(page, 'Beauty and the Beast');
  await expect(reading(page)).toContainText(/You mean “Beauty and the Beast \((1991|2017)\)”\./);
  await expect(page.locator('.reading .others .chip, .tile .guess')).toHaveCount(1);
});

test('a name inside a plot goes to the model, and its films stay the answer when the model finds nothing', async ({ page }) => {
  const asked = await relay(page, { kind: 'film', sure: true, label: 'The Terminal', films: ['the-terminal-2004'], nudges: [] });
  await ask(page, 'the film where Tom Hanks is stuck in an airport');
  await expect(reading(page)).toContainText('You mean “The Terminal”.');
  expect(asked).toHaveLength(1);
  await page.unroute('http://relay.test/read');
  await relay(page, { kind: 'none', sure: false, label: 'Tom Hanks and Meg Ryan', films: [], nudges: [] });
  await ask(page, 'Tom Hanks and Meg Ryan');
  await expect(reading(page)).toContainText('Films with or by Tom Hanks.');
});

test('a browser without the newest functions, like Safari before 17.4, still pans and still reads a prompt', async ({ page }) => {
  await page.addInitScript(() => {
    delete (Element.prototype as { checkVisibility?: unknown }).checkVisibility;
    delete (AbortSignal as { any?: unknown }).any;
  });
  await page.reload();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  const before = await at(page);
  await page.mouse.move(640, 400);
  await page.mouse.wheel(200, 0);
  await expect.poll(() => at(page)).not.toBe(before);
  const wheeled = await at(page);
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => at(page)).not.toBe(wheeled);
  await relay(page, { kind: 'film', sure: true, label: 'Jaws', films: ['jaws-1975'], nudges: [] });
  await ask(page, 'shark scares a beach town');
  await expect(reading(page)).toContainText('You mean “Jaws”.');
});
