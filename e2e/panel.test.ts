import type { Locator } from '@playwright/test';
import { answer, ask, canvas, expect, field, home, relay, suggestion, talk, test, at } from './stubs';

const panel = '.panel';

test.beforeEach(({ page }) => home(page));

test('it opens small with the examples, and the first prompt makes it large', async ({ page }) => {
  await expect(page.locator(panel)).not.toHaveClass(/active/);
  await expect(page.locator('.try')).toBeVisible();
  await expect(page.locator('.suggest button')).toHaveText(['Surprise me', 'Gladiator', 'a tired evening']);
  const small = (await page.locator(panel).boundingBox())!;
  await suggestion(page, 'Gladiator').click();
  await expect(page.locator(panel)).toHaveClass(/active/);
  await expect(answer(page)).toContainText('Movies like “Gladiator”.');
  await expect(page.locator('.said')).toHaveText(['Gladiator']);
  const large = (await page.locator(panel).boundingBox())!;
  // It only grows in height.
  expect(large.width).toBe(small.width);
  expect(large.height).toBeGreaterThan(small.height * 1.5);
});

test('the example that needs the model costs no reading', async ({ page }) => {
  const asked = await relay(page, { status: 503, error: 'model not available' });
  await suggestion(page, 'a tired evening').click();
  await expect(answer(page)).toContainText('For “a tired evening”: 8 movies here.');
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
  await expect(answer(page)).toContainText('Movies like “Gladiator”.');
  // Opened again, it stays through a short drag and closes only after another whole screen.
  await drag(-300);
  await expect(page.locator(panel)).toHaveClass(/active/);
  for (const dx of [300, -300, 300, -300]) await drag(dx);
  await expect(page.locator(panel)).not.toHaveClass(/active/);
});

test('a pending guess keeps it open', async ({ page }) => {
  await relay(page, { kind: 'film', sure: false, label: 'Jaws', films: ['jaws-1975'], nudges: [] });
  await ask(page, 'something with a fish');
  await expect(answer(page)).toContainText('It is a guess.');
  await page.mouse.move(900, 740);
  for (const dx of [900, -900, 900]) await page.mouse.wheel(dx, 0);
  await expect(page.locator(panel)).toHaveClass(/active/);
});

test('Surprise me is the first suggestion in both states, and an exchange that can be undone', async ({ page }) => {
  await page.evaluate(() => (Math.random = () => 0));
  const die = page.getByRole('button', { name: 'Surprise me' });
  await expect(page.locator('.suggest button').first()).toHaveText('Surprise me');
  await die.click();
  await expect(die).toHaveClass(/rolled/);
  await expect(page.locator('.suggest button').first()).toHaveText('Surprise me');
  await expect(canvas(page)).not.toHaveAttribute('data-anchor', 'baby-driver-2017');
  await expect(page.locator('.said')).toHaveText(['Surprise me']);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
});

test('the arrow stands inside the field, and the words in the field fit', async ({ page }) => {
  for (const width of [1440, 1280, 900]) {
    await page.setViewportSize({ width, height: 773 });
    await ask(page, 'Gladiator');
    const f = (await field(page).boundingBox())!;
    const s = (await page.getByRole('button', { name: 'Send' }).boundingBox())!;
    expect(s.x).toBeGreaterThan(f.x);
    expect(s.x + s.width).toBeLessThan(f.x + f.width);
    // The placeholder is one line: it does not make the field scroll.
    expect(await field(page).evaluate((t: HTMLTextAreaElement) => t.scrollWidth <= t.clientWidth && t.scrollHeight <= t.clientHeight + 1), `${width}`).toBe(true);
  }
});

test('a button makes it small, a click on it makes it large again at the latest line, also after a reload', async ({ page }) => {
  for (const title of ['Gladiator', 'Jaws', 'Alien', 'Heat', 'Up', 'Shrek']) await ask(page, title);
  const atEnd = () => talk(page).evaluate((t) => t.scrollHeight - t.clientHeight - t.scrollTop < 2 && t.scrollHeight > t.clientHeight);
  await talk(page).evaluate((t) => (t.scrollTop = 0));
  await page.getByRole('button', { name: 'Hide chat' }).click();
  await expect(page.locator(panel)).not.toHaveClass(/active/);
  await expect(page.getByRole('button', { name: 'Hide chat' })).toBeHidden();
  await page.getByRole('button', { name: 'Show chat' }).click();
  await expect(page.locator(panel)).toHaveClass(/active/);
  await page.getByRole('button', { name: 'Hide chat' }).click();
  await field(page).click();
  await expect(page.locator(panel)).toHaveClass(/active/);
  expect(await atEnd()).toBe(true);
  await page.reload();
  await expect(page.locator(panel)).not.toHaveClass(/active/);
  await field(page).click();
  expect(await atEnd()).toBe(true);
});

test('a button at the right end of the head hides and shows the chat and shows which, a long name keeps clear of it, and the free part of the head does the same', async ({ page }) => {
  await expect(page.locator('.size')).toBeHidden();
  await ask(page, 'help');
  // Also at Home.
  await expect(page.locator('.here')).toHaveText('Home');
  const chat = page.locator('.size');
  const box = async (l: Locator) => (await l.boundingBox())!;
  /** Whether the arrow in the upper right points at the corner. Its head is at the outer end then. */
  const outward = () => chat.locator('path').evaluate((p) => p.getAttribute('d')!.startsWith('M14 4h6v6'));
  await expect(chat).toHaveAccessibleName('Hide chat');
  expect(await outward()).toBe(false);
  await expect(chat).toHaveAttribute('aria-expanded', 'true');
  await expect(chat).toHaveAttribute('data-tip', 'Hide chat');
  await chat.click();
  await expect(chat).toHaveAccessibleName('Show chat');
  expect(await outward()).toBe(true);
  await expect(chat).toHaveAttribute('aria-expanded', 'false');
  await expect(chat).toHaveAttribute('data-tip', 'Show chat');
  await expect(field(page)).toHaveAttribute('placeholder', 'Say more, or something new…');
  await chat.click();
  await expect(page.locator(panel)).toHaveClass(/active/);
  expect(await outward()).toBe(false);
  await ask(page, 'The Lord of the Rings: The Fellowship of the Ring');
  await ask(page, 'darker');
  const name = page.locator('.here');
  expect(await name.evaluate((n) => n.scrollWidth > n.clientWidth)).toBe(true);
  const exit = await box(page.getByRole('button', { name: 'Close this view and go back' }));
  const toggle = await box(chat);
  expect(exit).toMatchObject({ width: 32, height: 32 });
  expect(toggle).toMatchObject({ width: 32, height: 32, y: exit.y });
  expect(toggle.x).toBeGreaterThanOrEqual(exit.x + exit.width + 8);
  const row = await box(page.locator('.head'));
  expect(toggle.x + toggle.width).toBeCloseTo(row.x + row.width, 1);
  await ask(page, 'Gladiator');
  const head = (await page.locator('.head').boundingBox())!;
  const free = [toggle.x - 8, head.y + head.height / 2] as const;
  await page.mouse.click(...free);
  await expect(page.locator(panel)).not.toHaveClass(/active/);
  // On the small panel the same place opens it, as any other does.
  await page.mouse.click(...free);
  await expect(page.locator(panel)).toHaveClass(/active/);
});

test('the conversation is the history: a line and what was typed bring the film back to the middle, and nothing is added or removed', async ({ page }) => {
  const line = (text: string) => talk(page).getByRole('button', { name: text, exact: true });
  await ask(page, 'Gladiator');
  await ask(page, 'funnier');
  await expect(answer(page)).toContainText('Moved toward funnier movies.');
  const moved = await at(page);
  await page.mouse.wheel(0, -200);
  await expect.poll(() => at(page)).not.toBe(moved);
  const left = await at(page);
  await ask(page, 'Jaws');
  await expect(line('Movies like “Jaws”.')).toHaveAttribute('aria-current', 'true');
  // The browser's Back still leads to where a view was left.
  await page.goBack();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  expect(await at(page)).toBe(left);
  await page.goForward();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'jaws-1975');
  await line('Movies like “Gladiator”.').click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  expect(await at(page)).toBe('0.000,0.000');
  await line('Movies like “Jaws”.').click();
  const said = (text: string) => page.locator('.said').getByText(text, { exact: true });
  await said('Gladiator').click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  expect(await at(page)).toBe('0.000,0.000');
  await expect(said('Gladiator')).toHaveCSS('cursor', 'pointer');
  const middle = await at(page);
  // The arrow keys go on moving the view.
  await page.keyboard.press('ArrowDown');
  expect(await at(page)).not.toBe(middle);
  await expect(line('Movies like “Gladiator”.')).toHaveAttribute('aria-current', 'true');
  await expect(talk(page).locator('[aria-current]')).toHaveCount(1);
  // Only that line is white, the latest one is not.
  const white = () => page.locator('.answer p').evaluateAll((all) => all.filter((p) => getComputedStyle(p).color === 'rgb(255, 255, 255)').map((p) => p.textContent));
  expect(await white()).toEqual(['Movies like “Gladiator”.']);
  await expect(page.locator('.view[aria-current]')).toHaveAttribute('aria-label', 'Gladiator');
  await line('Movies like “Jaws”.').click();
  await line('Moved toward funnier movies.').click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  expect(await at(page)).toBe(moved);
  await expect(page.locator('.turn')).toHaveCount(3);
  // The trail and the conversation always show the same view, also after a reload.
  await page.getByRole('navigation', { name: 'History' }).getByRole('button', { name: 'Jaws' }).click();
  await expect(line('Movies like “Jaws”.')).toHaveAttribute('aria-current', 'true');
  await page.reload();
  await page.locator('.try').click();
  await expect(line('Movies like “Jaws”.')).toHaveAttribute('aria-current', 'true');
  await line('Movies like “Gladiator”.').click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
});

test('a mood comes back where it first opened, a person on the name, and a message that opened no view is plain text', async ({ page }) => {
  const said = (text: string) => page.locator('.said').getByText(text, { exact: true });
  await ask(page, 'a tired evening');
  const first = await at(page);
  expect(first).not.toBe('0.000,0.000');
  await page.keyboard.press('ArrowRight');
  await ask(page, 'Bill Murray');
  await page.keyboard.press('ArrowRight');
  await said('a tired evening').click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'a tired evening');
  expect(await at(page)).toBe(first);
  // The picture in the trail leads to the same place, from another view and from this one.
  const inTrail = page.getByRole('navigation', { name: 'History' }).getByRole('button', { name: 'a tired evening' });
  await page.keyboard.press('ArrowRight');
  await inTrail.click();
  expect(await at(page)).toBe(first);
  await said('Bill Murray').click();
  await inTrail.click();
  expect(await at(page)).toBe(first);
  await said('Bill Murray').click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'Bill Murray');
  expect(await at(page)).toBe('0.000,0.000');
  await ask(page, 'help');
  await said('help').click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'Bill Murray');
  await expect(said('help')).not.toHaveCSS('cursor', 'pointer');
  // One stop for the keyboard in each exchange.
  await expect(page.locator('.turn').first().getByRole('button')).toHaveCount(1);
  // Undone, it leads nowhere any more.
  await ask(page, 'funnier');
  await expect(said('funnier')).toHaveCSS('cursor', 'pointer');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(said('funnier')).not.toHaveCSS('cursor', 'pointer');
});

test('a view opened from a card gets a line without a bubble, keeps the panel as it is, and can be undone', async ({ page }) => {
  await page.locator('[data-film="point-break-1991"]').click();
  await page.getByRole('dialog').getByRole('button', { name: /^Action-packed \+/ }).click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'point-break-1991');
  await expect(page.locator(panel)).not.toHaveClass(/active/);
  await page.locator('.try').click();
  await expect(answer(page)).toContainText('Movies like “Point Break”, but with more action.');
  await expect(page.locator('.said')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
  await expect(answer(page).getByRole('button')).toHaveCount(0);
  await expect(answer(page)).toContainText('Undone.');
});

test('a person is suggested only around a film', async ({ page }) => {
  await ask(page, 'Gladiator');
  await expect(page.locator('.suggest button').last()).toHaveText('Russell Crowe');
  await ask(page, 'a tired evening');
  await expect(answer(page)).toContainText('For “a tired evening”');
  for (const text of await page.locator('.suggest button').allTextContents()) expect(text).toMatch(/^(Surprise me|funnier|darker|warmer|more romantic)$/);
});

test('the suggestions stand on one line at every width: first the die loses its words, then the last one goes', async ({ page }) => {
  const die = page.getByRole('button', { name: 'Surprise me', exact: true });
  const shown = () => page.locator('.suggest button:visible').allTextContents();
  /** Everything that is shown is whole and on one line. */
  const whole = () =>
    page.locator('.suggest').evaluate((row) => {
      const all = [...row.querySelectorAll('button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width);
      const { right } = row.getBoundingClientRect();
      return all.every((r) => r.top === all[0].top && r.right <= right + 0.5 && r.height === 32);
    });
  await expect.poll(shown).toEqual(['Surprise me', 'Gladiator', 'a tired evening']);
  await page.setViewportSize({ width: 1700, height: 797 });
  await expect(die).not.toHaveClass(/short/);
  await ask(page, 'Gladiator');
  await expect.poll(shown).toEqual(['Surprise me', 'funnier', 'darker', 'Russell Crowe']);
  await expect(die).toHaveClass(/short/);
  expect((await die.boundingBox())!.width).toBe(32);
  await page.setViewportSize({ width: 1280, height: 755 });
  await expect.poll(shown).toEqual(['Surprise me', 'funnier', 'darker']);
  for (const text of ['Bill Murray', 'Toy Story', 'help', 'Beauty and the Beast', 'Notting Hill', 'warmer'])
    for (const width of [900, 1280, 1700]) {
      if (width === 900) await ask(page, text);
      await page.setViewportSize({ width, height: 755 });
      await expect.poll(whole, `${text} ${width}`).toBe(true);
      expect((await shown()).length, `${text} ${width}`).toBeGreaterThan(1);
    }
});

test('one line is white, also after Undo', async ({ page }) => {
  const white = () => page.locator('.answer p').evaluateAll((all) => all.filter((p) => getComputedStyle(p).color === 'rgb(255, 255, 255)').map((p) => p.textContent));
  await ask(page, 'Gladiator');
  for (const text of ['Jaws', 'darker', 'funnier']) {
    await ask(page, text);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(answer(page)).toContainText('Undone.');
    await expect.poll(white, text).toEqual(['Movies like “Gladiator”.']);
  }
});

test('an exchange is white while it is read and while its guess waits, and grey once that is over', async ({ page }) => {
  const turn = (said: string) => page.locator('.turn').filter({ has: page.locator('.said').getByText(said, { exact: true }) });
  const white = 'rgb(255, 255, 255)';
  const grey = 'rgb(196, 196, 196)';
  await ask(page, 'Gladiator');
  const jaws = { kind: 'film', sure: false, label: 'Jaws', films: ['jaws-1975'], nudges: [] };
  await relay(page, jaws, 800);
  await ask(page, 'something with a fish');
  await expect(answer(page)).toHaveText('Working it out…');
  await expect(turn('something with a fish')).toHaveCSS('color', white);
  await expect(answer(page)).toContainText('It is a guess.');
  await expect(turn('something with a fish')).toHaveCSS('color', white);
  await expect(page.locator('.said').last()).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.16)');
  // The view that is shown has not changed.
  await expect(turn('Gladiator')).toHaveCSS('color', white);
  await ask(page, 'help');
  for (const said of ['something with a fish', 'help']) {
    await expect(turn(said)).toHaveCSS('color', grey);
    await expect(turn(said).locator('.said')).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.1)');
  }
  // Left with Escape, a reading that failed, and a yes.
  await relay(page, jaws);
  await ask(page, 'a big fish');
  await expect(turn('a big fish')).toHaveCSS('color', white);
  await expect(answer(page)).toContainText('It is a guess.');
  await page.keyboard.press('Escape');
  await expect(turn('a big fish')).toHaveCSS('color', grey);
  await relay(page, { status: 503, error: 'model not available' });
  await ask(page, 'a fish that eats people');
  await expect(turn('a fish that eats people')).toHaveCSS('color', grey);
  await relay(page, jaws);
  await ask(page, 'the fish again');
  await page.getByRole('button', { name: 'Yes, that one' }).click();
  await expect(turn('the fish again')).toHaveCSS('color', white);
  await expect(page.locator('.turn.open')).toHaveCount(0);
  await expect(turn('Gladiator')).toHaveCSS('color', grey);
});

test('Undo is on the latest done line only, and older lines are dimmed', async ({ page }) => {
  await ask(page, 'Gladiator');
  await ask(page, 'darker');
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(1);
  await expect(answer(page)).toContainText('Movies like “Gladiator”, but darker.');
  const colour = (n: number) => page.locator('.answer p').nth(n).evaluate((p) => getComputedStyle(p).color);
  expect(await colour(0)).not.toBe(await colour(1));
});

test('New chat stands right of Undo in the same style, alone when there is no Undo, under the buttons of a guess, and not while the chat is hidden', async ({ page }) => {
  const fresh = page.getByRole('log').getByRole('button', { name: 'New chat' });
  const box = async (l: Locator) => (await l.boundingBox())!;
  await expect(fresh).toBeHidden();
  await ask(page, 'Gladiator');
  const undo = page.getByRole('button', { name: 'Undo' });
  const [u, n, line] = [await box(undo), await box(fresh), await box(answer(page))];
  expect([n.y, n.height]).toEqual([u.y, u.height]);
  expect(n.x).toBeGreaterThan(u.x + u.width);
  expect(u.y).toBeGreaterThanOrEqual(line.y + line.height);
  const look = (l: Locator) => l.evaluate((b) => [getComputedStyle(b).font, getComputedStyle(b).border, getComputedStyle(b).color, getComputedStyle(b).backgroundColor]);
  expect(await look(fresh)).toEqual(await look(undo));
  await undo.click();
  await expect(undo).toHaveCount(0);
  expect((await box(fresh)).x).toBe(n.x);
  await relay(page, { kind: 'film', sure: false, label: 'Jaws', films: ['jaws-1975'], nudges: [] });
  await ask(page, 'something with a fish');
  await expect(answer(page)).toContainText('It is a guess.');
  const guess = await box(page.locator('.guess-block'));
  expect((await box(fresh)).y).toBeGreaterThanOrEqual(guess.y + guess.height);
  expect((await box(fresh)).x).toBe(n.x);
  await page.getByRole('button', { name: 'Hide chat' }).click();
  await expect(fresh).toBeHidden();
  // Also there again after a reload, where no line has an Undo.
  await page.reload();
  await page.getByRole('button', { name: 'Show chat' }).click();
  await expect(fresh).toBeVisible();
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
  await expect(suggestion(page, 'Bill Murray')).toBeVisible();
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
  await expect(answer(page)).toHaveText('Working it out…');
  await expect(answer(page).locator('.dots i')).toHaveCount(3);
  await page.clock.runFor(5100);
  await expect(answer(page)).toHaveText('Still working it out…');
  await page.keyboard.press('Escape');
  await expect(page.locator('.turn')).toHaveCount(0);
});

test('the house leads Home, and the × returns to the view before', async ({ page }) => {
  const exit = page.getByRole('button', { name: 'Close this view and go back' });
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

test('a tooltip comes soon under the pointer and on the keyboard, and goes with Escape', async ({ page }) => {
  await ask(page, 'Gladiator');
  const tip = (button: Locator) => button.evaluate((b) => {
    const { visibility, content, fontSize } = getComputedStyle(b, '::after');
    return visibility === 'visible' ? `${content} ${fontSize}` : '';
  });
  for (const [name, text] of [['Surprise me', 'Surprise me with a random movie'], ['Home', 'Home'], ['Close this view and go back', 'Close this view and go back']]) {
    const button = page.locator('.panel').getByRole('button', { name, exact: true });
    await button.hover();
    await expect.poll(() => tip(button), { timeout: 600 }).toBe(`"${text}" 13px`);
    // No second one from the browser.
    await expect(button).not.toHaveAttribute('title');
    await page.keyboard.press('Escape');
    expect(await tip(button)).toBe('');
  }
  await page.mouse.move(900, 500);
  await field(page).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect.poll(() => tip(page.getByRole('button', { name: 'Surprise me', exact: true }))).toBe('"Surprise me with a random movie" 13px');
});

test('in a small window the chat makes room once a view has opened, and stays for a guess or while something is typed', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 755 });
  const panel = page.locator('.panel');
  const open = /active/;
  expect((await panel.boundingBox())!.width).toBeLessThanOrEqual(300);
  await suggestion(page, 'Gladiator').click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await expect(panel).not.toHaveClass(open);
  await page.getByRole('button', { name: 'Show chat' }).click();
  await expect(panel).toHaveClass(open);
  await expect(answer(page).getByRole('button', { name: 'Undo' }).or(page.locator('.foot .undo'))).toBeVisible();

  await relay(page, { kind: 'film', sure: false, label: 'Jaws', films: ['jaws-1975'], nudges: [] });
  await ask(page, 'something with a fish');
  await expect(page.getByRole('button', { name: 'Yes, that one' })).toBeVisible();
  await page.waitForTimeout(100);
  await expect(panel).toHaveClass(open);
  await page.getByRole('button', { name: 'Yes, that one' }).click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'jaws-1975');
  await expect(panel).not.toHaveClass(open);

  // The next prompt is being typed while the model still reads.
  await relay(page, { kind: 'mood', sure: true, label: 'a rainy day', films: ['up-2009', 'coco-2017', 'chef-2014'], nudges: [] }, 300);
  await ask(page, 'for a rainy day');
  await field(page).fill('and then');
  await expect(page.locator('.done').last()).toBeVisible();
  await page.waitForTimeout(100);
  await expect(panel).toHaveClass(open);

  // An earlier message leads back and makes room too, and the keyboard is not left in the hidden chat.
  await field(page).fill('');
  await page.locator('.done', { hasText: 'Gladiator' }).click();
  await expect(panel).not.toHaveClass(open);
  await expect(page.locator('#canvas :focus')).toHaveCount(1);
});

test('in a small window a mood opens with at most a quarter of what can be seen empty', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 740 });
  await ask(page, 'a tired evening');
  await expect(page.locator('.panel')).not.toHaveClass(/active/);
  await page.waitForTimeout(700);
  const inside = (what: string) => page.locator(what).evaluateAll((nodes) => nodes.filter((n) => {
    const r = n.getBoundingClientRect();
    const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
    return n.checkVisibility() && x > 0 && x < innerWidth && y > 43 && y < innerHeight;
  }).length);
  const [films, empty] = [await inside('.tile[data-film]:not([inert])'), await inside('.empty')];
  expect(films).toBeGreaterThan(10);
  expect(empty / (films + empty)).toBeLessThanOrEqual(0.25);
});

test('from 1,100 on the chat stays open when a view opens', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 755 });
  await ask(page, 'Gladiator');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await page.waitForTimeout(100);
  await expect(page.locator('.panel')).toHaveClass(/active/);
});
