import { answer, ask, at, canvas, expect, field, home, relay, suggestion, test } from './stubs';

test.beforeEach(({ page }) => home(page));
const undo = 'Undo';

test('an exact title needs no relay, acts at once, and Undo goes back to where the visitor was', async ({ page }) => {
  const asked = await relay(page, { status: 503, error: '' });
  await ask(page, 'Gladiator');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await expect(answer(page)).toContainText('Movies like “Gladiator”.');
  await expect(field(page)).toHaveValue('');
  await expect(page.locator('[data-film="gladiator-2000"]')).toBeFocused();
  // Dragging does not change where Undo leads.
  await page.keyboard.press('ArrowLeft');
  await page.getByRole('button', { name: undo }).click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  // The chat still has its message, so the history and its bin stay.
  await expect(page.getByRole('navigation', { name: 'History' }).getByRole('button', { name: 'New chat' })).toBeVisible();
  await expect(page.getByRole('button', { name: undo })).toHaveCount(0);
  // From any view but Home it is the exact place.
  await ask(page, 'Gladiator');
  await page.keyboard.press('ArrowLeft');
  const before = await at(page);
  await ask(page, 'Jaws');
  await page.getByRole('button', { name: undo }).click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  expect(await at(page)).toBe(before);
  // And at Home too, when a direction only moved the films there.
  await page.locator('.panel').getByRole('button', { name: 'Home', exact: true }).click();
  await page.locator('#canvas button.tile:not([inert])').first().focus();
  await page.keyboard.press('ArrowLeft');
  const left = await at(page);
  await ask(page, 'funnier');
  await expect(answer(page)).toContainText('Moved toward funnier movies.');
  await page.getByRole('button', { name: undo }).click();
  await expect.poll(() => at(page)).toBe(left);
  expect(asked).toEqual([]);
});

test('a film that is in view becomes the new middle too', async ({ page }) => {
  await ask(page, 'Point Break');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'point-break-1991');
});

test('an unsure guess waits, a button confirms it, and the other film is one click away', async ({ page }) => {
  const asked = await relay(page, { kind: 'film', sure: false, label: 'Before Sunrise', films: ['before-sunrise-1995', 'lost-in-translation-2003', 'jaws-1975'], nudges: [] });
  await ask(page, 'two people talk all night in a city');
  await expect(answer(page)).toContainText('This could be “Before Sunrise”. It is a guess.');
  expect(asked).toEqual([{ prompt: 'two people talk all night in a city', anchor: 'Baby Driver', middle: 'Baby Driver', last: '' }]);
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  await expect(page.getByRole('button', { name: 'Yes, that one' })).toBeFocused();
  await expect(answer(page).getByRole('button')).toHaveText(['Yes, that one', 'Or “Lost in Translation”']);
  await page.keyboard.press('Enter');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'before-sunrise-1995');
  await expect(answer(page)).toContainText('Movies like “Before Sunrise”.');

  await ask(page, 'two people talk all night in a city');
  await page.getByRole('button', { name: 'Or “Lost in Translation”' }).click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'lost-in-translation-2003');
});

test('a guess can be confirmed or refused by typing, and a correction is sent with the last reading', async ({ page }) => {
  const asked = await relay(page, { kind: 'film', sure: false, label: 'Before Sunrise', films: ['before-sunrise-1995'], nudges: [] });
  await ask(page, 'two people talk all night');
  await expect(answer(page)).toContainText('It is a guess.');
  await ask(page, 'no');
  await expect(answer(page)).toContainText('Then tell me what you meant.');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  await ask(page, 'no, the one in Tokyo');
  await expect(answer(page)).toContainText('It is a guess.');
  expect(asked[1].last).toBe('"two people talk all night" was read as a guess: film Before Sunrise');
  await ask(page, 'yes');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'before-sunrise-1995');
  expect(asked).toHaveLength(2);
});

test('a sure plot acts at once and says what it was taken for', async ({ page }) => {
  await relay(page, { kind: 'film', sure: true, label: 'Groundhog Day', films: ['groundhog-day-1993'], nudges: [] });
  await ask(page, 'a man relives the same day');
  await expect(answer(page)).toContainText('This sounds like “Groundhog Day”.');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'groundhog-day-1993');
});

test('a person: the name tile has the focus, lists the films and leads to each, and the others are dimmed', async ({ page }) => {
  await ask(page, 'only Bill Murray');
  await expect(answer(page)).toContainText('Bill Murray: 5 movies, highlighted.');
  const name = page.getByRole('group', { name: 'Bill Murray: 5 movies, highlighted' });
  await expect(name).toBeFocused();
  await expect(name.locator('.title')).toHaveCSS('opacity', '1');
  // Every film of the person says so, and every other one is dimmed.
  await expect(page.locator('button.tile:not(.dim, :has(.own))')).toHaveCount(0);
  await expect(page.locator('button.tile.dim:has(.own)')).toHaveCount(0);
  expect(await page.locator('button.tile.dim').count()).toBeGreaterThan(10);
  await expect(name.getByRole('button')).toHaveCount(5);
  await name.getByRole('button', { name: 'Isle of Dogs' }).click();
  await expect(page.locator('[data-film="isle-of-dogs-2018"]')).toBeFocused();
  await expect.poll(async () => Math.round((await page.locator('[data-film="isle-of-dogs-2018"]').boundingBox())!.width)).toBe(380);
});

test('a kind says how many examples it has, and a mood goes without a label', async ({ page }) => {
  await relay(page, { kind: 'category', sure: false, label: 'heist movies', films: ['snatch-2000', 'heat-1995', 'baby-driver-2017'], nudges: [] });
  await ask(page, 'heist films');
  await expect(answer(page)).toContainText('Heist movies: 3 examples here, plus movies with a similar feel.');
  await expect(page.locator('.tile.group')).toContainText('3 movies, highlighted');
  await expect(page.locator('button.tile:not(.dim)')).not.toHaveCount(0);
  await expect(page.locator('button.tile:not(.dim, :has(.own))')).toHaveCount(0);
});

for (const width of [1440, 1280])
  test(`a mood opens on one of its films, with others clear of the panel and the trail, at ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 773 });
    await ask(page, 'a tired evening');
    await expect(canvas(page)).toHaveAttribute('data-anchor', 'a tired evening');
    await expect(page.locator('.pointer')).toHaveText('Back to “a tired evening”');
    const { middle, free } = await page.evaluate(() => {
      const glass = [...document.querySelectorAll('.glass')].map((n) => n.getBoundingClientRect());
      const own = [...document.querySelectorAll('button.tile:not(.dim, [inert])')].map((n) => n.getBoundingClientRect());
      return {
        middle: own.some((r) => Math.abs(r.x + r.width / 2 - innerWidth / 2) < 2 && r.width > innerWidth * 0.29),
        free: own.filter((r) => r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && !glass.some((g) => r.left < g.right && r.right > g.left && r.top < g.bottom && r.bottom > g.top)).length,
      };
    });
    expect(middle).toBe(true);
    expect(free).toBeGreaterThanOrEqual(2);
  });

test('a direction moves the view without the model, Undo brings it back, and the cursor stays', async ({ page }) => {
  const asked = await relay(page, { status: 503, error: '' });
  await ask(page, 'funnier');
  await expect(answer(page)).toContainText('Moved toward funnier movies.');
  await expect.poll(() => at(page)).toBe('2.000,0.000');
  await expect(field(page)).toBeFocused();
  await page.getByRole('button', { name: undo }).click();
  await expect.poll(() => at(page)).toBe('0.000,0.000');
  expect(asked).toEqual([]);
});

test('when nothing is left that way the page looks again at once and says so', async ({ page }) => {
  for (let i = 0; i < 8; i++) {
    await ask(page, 'funnier');
    if ((await answer(page).textContent())!.includes('That’s as far as')) break;
  }
  await expect(answer(page)).toContainText('That’s as far as “funnier” goes here, so I looked again: movies like those at Home, but funnier.');
  await expect(page.locator('.here')).toHaveText('Funnier');
  // The view opens on a funnier film. The tag is in the middle.
  await page.locator('.here').click();
  await expect(page.locator('.tile:not([inert]) > .sign')).toHaveText('Funnier ×');
});

test('an unknown film and an unreadable prompt get different answers', async ({ page }) => {
  await relay(page, { kind: 'none', sure: false, label: 'Sharknado', films: ['jaws-1975'], nudges: [] });
  await ask(page, 'Sharknado');
  await expect(answer(page)).toHaveText('I don’t know “Sharknado”. It isn’t among the 744 movies here.');
  await expect(suggestion(page, 'Jaws')).toBeVisible();
  await relay(page, { kind: 'none', sure: false, label: '', films: [], nudges: [] });
  await ask(page, 'qqqq zzzz');
  await expect(answer(page)).toHaveText('I couldn’t make sense of that. Try a title, a person, a mood, or a direction like “darker”.');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
});

test('a description that led to no film is not called a missing title', async ({ page }) => {
  await relay(page, { kind: 'none', sure: false, label: 'rob three casinos', films: ['ocean-s-eleven-2001'], nudges: [] });
  await ask(page, 'the movie where they plan to rob three casinos at once');
  await expect(answer(page)).toHaveText('I couldn’t work out which movie you mean. Tell me one more thing about it.');
  await expect(suggestion(page, 'Ocean\'s Eleven')).toBeVisible();
});

test('four failures, four texts, and a name that was found is still offered', async ({ page }) => {
  const day = new Date(new Date().setUTCHours(24, 0, 0, 0)).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  for (const [status, error, text] of [
    [429, 'too many', 'That was quick. Try again in a minute.'],
    [429, 'day is used up', `The language model has reached its limit for today. Titles, names and words like “darker” still work. Moods and plots are back at ${day}.`],
    [502, 'no reading', 'I couldn’t work out which movie you mean. Tell me one more thing about it.'],
    [503, 'model not available', 'I couldn’t read that just now. Try again, or type a title or a name.'],
  ] as const) {
    await relay(page, { status, error });
    await ask(page, 'qqqq zzzz');
    await expect(answer(page)).toContainText(text);
    await expect(field(page)).toHaveAttribute('placeholder', error === 'day is used up' ? 'Try a title or a name…' : 'Say more, or something new…');
  }
  await ask(page, 'devil wears');
  await expect(answer(page)).toContainText('This could be “The Devil Wears Prada”. It is a guess.');
  await expect(answer(page)).toContainText('Or tell me what you meant.');
  await expect(answer(page)).not.toContainText('I couldn’t read that just now.');
});

test('titles that go on after the typed words, and films with the same title, are suggested', async ({ page }) => {
  await ask(page, 'Beauty and the Beast');
  await expect(answer(page)).toContainText(/Movies like “Beauty and the Beast \((1991|2017)\)”\./);
  await expect(page.locator('.suggest button').nth(1)).toHaveText(/^Beauty and the Beast \(/);
  await page.locator('.suggest button').nth(1).click();
  await expect(page.locator('.turn')).toHaveCount(2);
  await ask(page, 'Toy Story');
  await suggestion(page, 'Toy Story 2').click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'toy-story-2-1999');
});

test('a name inside a plot goes to the model, and its films stay the answer when the model finds nothing', async ({ page }) => {
  const asked = await relay(page, { kind: 'film', sure: true, label: 'The Terminal', films: ['the-terminal-2004'], nudges: [] });
  await ask(page, 'the film where Tom Hanks is stuck in an airport');
  await expect(answer(page)).toContainText('This sounds like “The Terminal”.');
  expect(asked).toHaveLength(1);
  await relay(page, { kind: 'none', sure: false, label: 'Tom Hanks and Meg Ryan', films: [], nudges: [] });
  await ask(page, 'Tom Hanks and Meg Ryan');
  await expect(answer(page)).toContainText('This could be “Tom Hanks”. It is a guess.');
});

test('every quality on a card builds a view around that film, also around the one in the middle', async ({ page }) => {
  await page.locator('[data-film="point-break-1991"]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Action-packed +: show movies like this, but with more action' }).click();
  await expect(page.locator('.here')).toHaveText('Point Break, more action');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'point-break-1991');
  await page.locator('[data-film="point-break-1991"]').click();
  await page.getByRole('dialog').getByRole('button', { name: /^Tense \+/ }).click();
  await expect(page.locator('.here')).toHaveText('Point Break, more action, more tense');
});

test('a direction asked twice is named once and taken away at once', async ({ page }) => {
  await ask(page, 'Notting Hill');
  await ask(page, 'darker');
  await ask(page, 'darker');
  await expect(page.locator('.here')).toHaveText('Notting Hill, darker');
  await expect(page.locator('.sign button')).toHaveText(['darker ×']);
  await expect(page.locator('.view[aria-current] .word')).toHaveText('darker');
  await page.getByRole('button', { name: 'Remove darker' }).click();
  await expect(page.locator('.here')).toHaveText('Notting Hill');
});

test('after a typed prompt the focus is in the middle but shows only once the keyboard moves', async ({ page }) => {
  await ask(page, 'Gladiator');
  const tile = page.locator('[data-film="gladiator-2000"]');
  await expect(tile).toBeFocused();
  await expect(tile).toHaveCSS('outline-style', 'none');
  await expect(tile.locator('.caption')).toHaveCSS('opacity', '0');
  const ring = () => tile.evaluate((t) => getComputedStyle(t, '::after').borderTopColor);
  expect(await ring()).toBe('rgb(127, 174, 143)');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await expect(tile).toBeFocused();
  await expect(tile).toHaveCSS('outline-style', 'solid');
  await expect(tile.locator('.caption')).toHaveCSS('opacity', '1');
  expect(await ring()).toBe('rgb(127, 174, 143)');
});

test('YouTube is asked only after the click, and no bookmark is to be seen', async ({ page }) => {
  const youtube: string[] = [];
  page.on('request', (r) => /youtube|ytimg/.test(r.url()) && youtube.push(r.url()));
  await page.locator('[data-film="baby-driver-2017"]').click();
  const card = page.getByRole('dialog');
  await expect(card.getByRole('button', { name: /bookmark|save/i })).toHaveCount(0);
  await expect(card).toContainText('Plays from YouTube, which then gets your IP address.');
  await expect(card.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', 'privacy/');
  expect(youtube).toEqual([]);
  await card.getByRole('button', { name: 'Play trailer' }).click();
  await expect.poll(() => youtube[0]).toBe('https://www.youtube-nocookie.com/embed/jGGptGEAo2U?autoplay=1');
  await page.keyboard.press('Escape');
  await expect(page.locator('iframe')).toHaveCount(0);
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
  await relay(page, { kind: 'film', sure: true, label: 'Jaws', films: ['jaws-1975'], nudges: [] });
  await ask(page, 'shark scares a beach town');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'jaws-1975');
});
