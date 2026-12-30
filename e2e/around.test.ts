import { existsSync, readFileSync } from 'node:fs';
import { test as bare, type Page } from '@playwright/test';
import { answer, ask, at, canvas, expect, home, relay, test } from './stubs';

test('What is this? opens as a layer over the probe, and closing it leaves everything as it was', async ({ page }) => {
  await home(page);
  await ask(page, 'Gladiator');
  await page.getByRole('link', { name: 'What is this?' }).click();
  const layer = page.getByRole('dialog', { name: 'What is this?' });
  await expect(layer.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(layer).toContainText('This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.');
  await expect(layer.getByRole('link', { name: 'TMDB' }).first()).toHaveAttribute('href', /^https:\/\/www\.themoviedb\.org\/?$/);
  expect(await layer.getByRole('img', { name: 'TMDB' }).evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(0);
  // Other sites open in a new tab, the probe's own privacy page in this one.
  for (const link of await layer.getByRole('link').all()) if (/^http/.test((await link.getAttribute('href'))!) && (await link.textContent()) !== 'Privacy') await expect(link).toHaveAttribute('target', '_blank');
  await expect(layer.getByRole('link', { name: 'Privacy', exact: true })).not.toHaveAttribute('target');
  await expect(layer.getByRole('link', { name: 'Back to the movies' })).toHaveCount(0);
  const privacy = layer.getByRole('link', { name: 'Privacy', exact: true });
  expect(new URL(await privacy.evaluate((a: HTMLAnchorElement) => a.href)).pathname).toBe('/privacy/');
  await expect(layer).toContainText('That record is not sent anywhere.');
  await expect(layer.getByRole('link', { name: 'Imprint', exact: true })).toHaveAttribute('href', 'https://native-interactions.github.io/imprint/');
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await expect(page).toHaveURL(/\/$/);
});

test('the window behind What is this? starts with what to expect, and focus comes back', async ({ page }) => {
  await home(page);
  const label = page.locator('.titlebar').getByRole('link', { name: 'What is this?' });
  await label.press('Enter');
  const layer = page.getByRole('dialog', { name: 'What is this?' });
  await expect(layer.getByRole('heading', { level: 2 }).first()).toHaveText('What you can expect');
  await expect(layer.getByRole('link', { name: 'Feedback' })).toHaveAttribute('href', (await page.locator('.titlebar').getByRole('link', { name: 'Feedback' }).getAttribute('href'))!);
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();
  await expect(label).toBeFocused();
});

test('the letters are there, and a click and a drag on them reach the movies', async ({ page }) => {
  await home(page);
  const stamp = page.locator('p.stamp');
  await expect(stamp).toHaveText('Proof of concept');
  // A point on the letters that has a movie behind it.
  const spot = () => stamp.evaluate((p) => {
    const r = p.getBoundingClientRect();
    for (let y = r.top + 5; y < r.bottom; y += 10) for (let x = r.left + 5; x < r.right; x += 10) {
      const tile = document.elementFromPoint(x, y)?.closest<HTMLElement>('button[data-film]');
      if (tile) return { x, y, film: tile.dataset.film! };
    }
    return null;
  });
  const { x, y, film } = (await spot())!;
  await page.mouse.click(x, y);
  const card = page.locator('dialog.card');
  await expect(card).toBeVisible();
  const title = await page.locator(`[data-film="${film}"]`).getAttribute('aria-label');
  expect(title).toContain(await card.locator('#card-title').textContent());
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  const before = await at(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 200, y + 100, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => at(page)).not.toBe(before);
});

test('the day is used up, and a title and a name still work', async ({ page }) => {
  await home(page);
  await relay(page, { status: 429, error: 'day is used up' });
  await ask(page, 'something with a fish');
  await expect(answer(page)).toContainText('The language model has reached its limit for today.');
  await ask(page, 'Gladiator');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await ask(page, 'Bill Murray');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'Bill Murray');
});

test('the same text has its own page with the title bar', async ({ page }) => {
  await page.goto('/about/');
  await expect(page).toHaveTitle('What is this? · Probe 1: Steering · Native Interactions');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What is this?');
  await page.locator('.titlebar').getByRole('link', { name: 'Probe 1: Steering' }).click();
  await expect(canvas(page)).toBeVisible();
});

test('privacy has its own page with the title bar', async ({ page }) => {
  await page.goto('/about/');
  await expect(page.getByRole('link', { name: 'Privacy' })).toHaveCount(1);
  await page.goto('/privacy/');
  await expect(page).toHaveTitle('Privacy · Probe 1: Steering · Native Interactions');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy');
  await expect(page.locator('body')).not.toContainText(/Gap:|Draft/);
  await expect(page.locator('.about')).toContainText(/Last updated: \w+ \d{1,2}, \d{4}\./);
  await expect(page.getByRole('link', { name: 'imprint', exact: true })).toHaveAttribute('href', 'https://native-interactions.github.io/imprint/');
  await page.locator('.titlebar').getByRole('link', { name: 'What is this?' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What is this?');
});

test('the layer starts below the title bar and ends above the lower edge of the window', async ({ page }) => {
  await home(page);
  await page.locator('#what').click();
  for (const height of [900, 755, 600]) {
    await page.setViewportSize({ width: 1440, height });
    const bar = (await page.locator('.titlebar').boundingBox())!;
    const box = (await page.locator('.layer').boundingBox())!;
    expect([box.y - bar.y - bar.height, height - box.y - box.height]).toEqual([24, 24]);
  }
});

test('What is this? ends with the version of package.json and a date, in the layer and on the page', async ({ page }) => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  const line = new RegExp(`Version ${version.replaceAll('.', '\\.')}, \\w+ \\d{1,2}, \\d{4}\\.`);
  await home(page);
  await page.getByRole('link', { name: 'What is this?' }).click();
  await expect(page.getByRole('dialog', { name: 'What is this?' })).toContainText(line);
  await page.goto('/about/');
  await expect(page.locator('.about')).toContainText(line);
});

const back = (page: Page) => page.getByRole('link', { name: 'Back to the movies' });

test('from the privacy page a button leads back to the same view, chat and trail', async ({ page, context }) => {
  await home(page);
  await ask(page, 'Gladiator');
  await ask(page, 'Jaws');
  await page.keyboard.press('ArrowRight');
  const state = () => page.evaluate(() => [document.querySelector<HTMLElement>('#canvas')!.dataset.x, document.querySelector('.here')!.textContent, document.querySelectorAll('.view').length, document.querySelector('.talk')!.textContent!.replace('Undo', ''), document.querySelector('.panel')!.className].join());
  const before = await state();
  expect(before).toContain('active');
  for (const which of [0, 1]) {
    await page.getByRole('link', { name: 'What is this?' }).click();
    await page.getByRole('dialog').getByRole('link', { name: 'Privacy', exact: true }).click();
    await expect(page).toHaveURL(/\/privacy\/$/);
    expect(context.pages()).toHaveLength(1);
    await expect(back(page)).toHaveCount(2);
    await back(page).nth(which).click();
    await expect(canvas(page)).toHaveAttribute('data-anchor', 'jaws-1975');
    expect(await state()).toBe(before);
  }
  // By way of the other page it is a link, and the visit is still there. The browser's Back is not needed.
  await page.goto('/privacy/');
  await page.locator('.titlebar').getByRole('link', { name: 'What is this?' }).click();
  await expect(back(page)).toHaveCount(2);
  await back(page).first().click();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'jaws-1975');
  expect(await state()).toBe(before);
});

test('opened directly, the button on the privacy page leads Home', async ({ page }) => {
  await page.goto('/privacy/');
  await back(page).last().click();
  await expect(page.locator('.here')).toHaveText('Home');
});

bare('from the first note it leads back to the note, and a choice made on the privacy page closes the note', async ({ page }) => {
  await tmdb(page);
  await page.goto('/');
  const note = page.getByRole('dialog', { name: 'Welcome to Probe 1' });
  await note.getByRole('link', { name: 'Privacy' }).click();
  await back(page).first().click();
  await expect(note).toBeVisible();
  // A browser may hold the probe as it was and show it again without loading it.
  await page.evaluate(() => {
    localStorage.setItem('probe1-pictures', 'on');
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await expect(note).toHaveCount(0);
  await expect(pictures(page)).toBeChecked();
  await expect(page.locator('main .art img')).not.toHaveCount(0);
});

test('the title bar', async ({ page }) => {
  await home(page);
  await expect(page).toHaveTitle('Probe 1: Steering · Native Interactions');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Probe 1: Steering');
  const bar = page.locator('.titlebar');
  await expect(bar).not.toContainText(/proof of concept/i);
  await expect(bar.getByRole('link', { name: 'Native Interactions' })).toHaveAttribute('target', '_blank');
  await expect(bar.getByRole('link', { name: 'Feedback' })).toHaveAttribute('href', /^mailto:/);
  await expect(bar.getByRole('link', { name: 'The Lab' })).toHaveAttribute('href', 'https://native-interactions.github.io/#lab');
  // Nothing in the bar covers anything else, at the narrowest width that shows the probe.
  for (const width of [900, 1000, 1280]) {
    await page.setViewportSize({ width, height: 755 });
    const boxes = (await Promise.all((await bar.locator('.chip-bar:visible').all()).map((c) => c.boundingBox()))).map((b) => b!).sort((a, b) => a.x - b.x);
    boxes.slice(1).forEach((b, i) => expect(b.x, `${width}`).toBeGreaterThanOrEqual(boxes[i].x + boxes[i].width));
  }
  const ink = 'rgb(18, 32, 27)';
  const mint = 'rgb(240, 245, 239)';
  for (const path of ['/', '/about/', '/privacy/']) {
    await page.goto(path);
    await expect(bar).toHaveCSS('color', ink);
    await expect(bar).toHaveCSS('border-bottom-color', ink);
    await expect(bar).toHaveCSS('background-color', mint);
    await expect(bar).toHaveCSS('background-image', `repeating-linear-gradient(${ink} 0px, ${ink} 2px, ${mint} 2px, ${mint} 6px), none`);
    await expect(bar).toHaveCSS('background-size', '100% 38px, auto');
    await expect(bar).toHaveCSS('background-position', '0px 1px, 0% 0%');
    const styles = await bar.evaluate((el) => [el, ...el.querySelectorAll('*')].map((e) => {
      const s = getComputedStyle(e);
      return [s.color, s.backgroundColor, s.backgroundImage, s.borderTopColor, s.borderBottomColor].join(' ');
    }).join(' '));
    expect(styles, path).not.toMatch(/rgb\((17, 17, 17|0, 0, 0|255, 255, 255)\)/);
    for (const width of [1440, 1000, 800, 560, 390]) {
      await page.setViewportSize({ width, height: 755 });
      const sideways = await bar.evaluate((el) => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...el.querySelectorAll('.chip-bar')].map((c) => c.getBoundingClientRect().right - innerWidth)));
      expect(sideways, `${path} ${width}`).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 1280, height: 755 });
    const what = bar.getByRole('link', { name: 'What is this?' });
    await what.hover();
    await expect(what).toHaveCSS('background-color', path === '/about/' ? ink : mint);
    await expect(what).toHaveCSS('color', path === '/about/' ? mint : ink);
    await expect(what.locator('.label')).toHaveCSS('text-decoration-line', path === '/about/' ? 'none' : 'underline');
  }
  expect(readFileSync('public/mark.svg', 'utf8')).toContain('fill="#12201B"');
  const lab = bar.getByRole('link', { name: 'The Lab' });
  await lab.hover();
  await expect(lab).toHaveCSS('text-decoration-line', 'none');
  await expect(lab.locator('.arrow')).toHaveCSS('text-decoration-line', 'none');
  await expect(lab.locator('.label')).toHaveCSS('text-decoration-thickness', '3px');
});

test('the three built pages name the share picture, and it is in the build', () => {
  const site = 'https://native-interactions.github.io/probe1-steering/';
  const dist = 'node_modules/.e2e-dist/';
  for (const path of ['', 'about/', 'privacy/']) {
    const html = readFileSync(`${dist}${path}index.html`, 'utf8');
    expect(html).toContain(`<meta property="og:url" content="${site}${path}" />`);
    expect(html).toContain(`<meta property="og:image" content="${site}share-1200x630.png" />`);
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
  }
  expect(existsSync(`${dist}share-1200x630.png`)).toBe(true);
});

test('a small screen says what this is and shows no film pictures', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await expect(page.locator('.note')).toContainText('Probe 1 is a screen full of movies that you steer by dragging and typing. It needs a wide screen.');
  await expect(page.locator('.note svg')).toBeVisible();
  await expect(page.locator('#canvas, .panel')).toHaveCount(2);
  for (const hidden of ['#canvas', '.panel']) await expect(page.locator(hidden)).toBeHidden();
  await page.getByRole('link', { name: 'read what it is about' }).click();
  await expect(page).toHaveURL(/\/about\/$/);
});

const pictures = (page: Page) => page.getByRole('switch', { name: 'Movie images', exact: true });

/** What is asked of TMDB, answered by a stand-in. */
async function tmdb(page: Page) {
  const asked: string[] = [];
  await page.route('https://image.tmdb.org/**', (route) => {
    asked.push(route.request().url());
    return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"/>' });
  });
  return asked;
}
/** Everything that would show a picture: scrolling, new views, the trail, the way back, a card. */
async function useAll(page: Page) {
  await ask(page, 'Gladiator');
  await ask(page, 'Bill Murray');
  await page.mouse.move(900, 400);
  for (const [x, y] of [[900, 0], [0, 600], [-1500, 0]]) {
    await page.mouse.wheel(x, y);
    await page.waitForTimeout(100);
  }
  await page.locator('.view').nth(1).click();
  await page.waitForTimeout(1200);
  await page.locator('[data-film="gladiator-2000"]').click();
  await expect(page.locator('.card')).toBeVisible();
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await expect(page.locator('.card')).toBeHidden();
}

bare('nothing is asked of TMDB before the choice, after "Continue without images" and after hiding', async ({ page }) => {
  const asked = await tmdb(page);
  // Someone who closed the note before it asked about pictures.
  await page.addInitScript(() => sessionStorage.getItem('old') ?? (sessionStorage.setItem('old', '1'), localStorage.setItem('probe1-note-seen', '1')));
  await page.goto('/');
  const note = page.getByRole('dialog', { name: 'Welcome to Probe 1' });
  await expect(note).toContainText('If you show them, TMDB gets your IP address, and your data may be less protected there than in the EU.');
  await expect(note.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', 'privacy/');
  await page.waitForTimeout(500);
  expect(asked).toEqual([]);
  await note.getByRole('button', { name: 'Continue without images' }).click();
  await useAll(page);
  await page.reload();
  await expect(note).toHaveCount(0);
  await expect(page.locator('.art.plain').first()).toBeVisible();
  expect(asked).toEqual([]);

  // Showing says first what happens, and changes only the tiles.
  const state = () => page.evaluate(() => [document.querySelector<HTMLElement>('#canvas')!.dataset.x, document.querySelector('.here')!.textContent, document.querySelectorAll('.view').length, document.querySelectorAll('.turn').length].join());
  const before = await state();
  await expect(pictures(page)).not.toBeChecked();
  for (const away of [() => page.keyboard.press('Escape'), () => page.mouse.click(700, 60)]) {
    await pictures(page).click();
    await expect(page.locator('.bubble')).toContainText('If you show them, TMDB gets your IP address');
    await expect(pictures(page)).not.toBeChecked();
    await away();
    await expect(page.locator('.bubble')).toBeHidden();
    await expect(pictures(page)).not.toBeChecked();
  }
  expect(asked).toEqual([]);
  await pictures(page).click();
  await page.getByRole('button', { name: 'Show movie images' }).click();
  await expect(pictures(page)).toBeChecked();
  await expect.poll(() => asked.length).toBeGreaterThan(5);
  await expect(page.locator('.view img')).not.toHaveCount(0);
  expect(await state()).toBe(before);
  await page.waitForTimeout(500);

  await pictures(page).click();
  await expect(page.locator('main img, .bar img')).toHaveCount(0);
  expect(await state()).toBe(before);
  await page.waitForTimeout(200);
  asked.length = 0;
  await useAll(page);
  expect(asked).toEqual([]);
});

bare('the privacy page has the same switch, and what is chosen there holds in an open probe at once', async ({ page, context }) => {
  const asked = await tmdb(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Show movie images' }).click();
  await expect.poll(() => asked.length).toBeGreaterThan(5);
  const privacy = await context.newPage();
  await privacy.goto('/privacy/');
  await pictures(privacy).click();
  await expect(page.locator('main img')).toHaveCount(0);
  await expect(pictures(page)).not.toBeChecked();
  await pictures(privacy).click();
  await privacy.getByRole('button', { name: 'Show movie images' }).click();
  await expect(pictures(privacy)).toBeChecked();
  await expect(pictures(privacy)).toBeFocused();
  await expect(page.locator('main img')).not.toHaveCount(0);
});

test('the pictures stay on through everything but the switch', async ({ page }) => {
  await home(page);
  const on = async (after: string) => {
    await expect(pictures(page), after).toBeChecked();
    await expect(page.locator('main .art img'), after).not.toHaveCount(0);
    await expect(page.locator('main .art.plain'), after).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('probe1-pictures')), after).toBe('on');
  };
  await on('first');
  await ask(page, 'Gladiator');
  await on('typing');
  await page.locator('.suggest').getByRole('button', { name: 'darker', exact: true }).click();
  await on('a suggestion');
  for (const name of ['Undo', 'New chat', 'Bring the last chat back', 'Hide chat', 'Show chat']) {
    // The bin in the history has the name "New chat" too. This is the button in the chat.
    const within = name === 'New chat' ? page.getByRole('log') : page;
    await within.getByRole('button', { name, exact: true }).click();
    await on(name);
  }
  await page.reload();
  await on('reload');
});

test('the switch stays clear of the trail and the label at every width, also at Home', async ({ page }) => {
  await home(page);
  for (const width of [1512, 1280, 900]) {
    await page.setViewportSize({ width, height: 740 });
    const box = (await pictures(page).boundingBox())!;
    expect([width - box.x - box.width, 740 - box.y - box.height, box.height]).toEqual([16, 16, 40]);
    // The label at its largest.
    const label = (await page.locator('.edge.bottom').boundingBox())!;
    expect(label.x + label.width * 1.5).toBeLessThan(box.x);
  }
});

bare('the first note comes once', async ({ page }) => {
  await tmdb(page);
  await page.goto('/');
  const note = page.getByRole('dialog', { name: 'Welcome to Probe 1' });
  await expect(note).toContainText('A screen full of movies that you steer by dragging and typing.');
  // Only its two buttons close it.
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
  await page.mouse.click(1200, 700);
  await page.mouse.click(60, 160);
  await expect(note).toBeVisible();
  const { x, width, y, height } = (await note.boundingBox())!;
  expect([Math.round(x + width / 2), Math.round((y + height / 2) / 10)]).toEqual([640, 38]);
  await note.getByRole('link', { name: 'What is this?' }).click();
  const layer = page.getByRole('dialog', { name: 'What is this?' });
  await expect(layer.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();
  await expect(note).toBeVisible();
  // A small window shows its own text, and the note is there again when it grows.
  await page.setViewportSize({ width: 700, height: 755 });
  await expect(note).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 755 });
  await note.getByRole('button', { name: 'Show movie images' }).click();
  await expect(note).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#canvas')).toBeVisible();
  await expect(note).toHaveCount(0);
});
