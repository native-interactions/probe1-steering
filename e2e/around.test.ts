import { test as bare } from '@playwright/test';
import { ask, canvas, expect, home, test } from './stubs';

test('What is this? opens as a layer over the probe, and closing it leaves everything as it was', async ({ page }) => {
  await home(page);
  await ask(page, 'Gladiator');
  await page.getByRole('link', { name: 'What is this?' }).click();
  const layer = page.getByRole('dialog', { name: 'What is this?' });
  await expect(layer.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(layer).toContainText('This product uses the TMDB API but is not endorsed or certified by TMDB.');
  expect(await layer.getByRole('img', { name: 'TMDB' }).evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(0);
  for (const link of await layer.getByRole('link').all()) await expect(link).toHaveAttribute('target', '_blank');
  const privacy = layer.getByRole('link', { name: 'Privacy', exact: true });
  expect(new URL(await privacy.evaluate((a: HTMLAnchorElement) => a.href)).pathname).toBe('/privacy/');
  await expect(layer).toContainText('That record is not sent anywhere.');
  await expect(layer.getByRole('link', { name: 'Imprint', exact: true })).toHaveAttribute('href', 'https://native-interactions.github.io/imprint/');
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'gladiator-2000');
  await expect(page).toHaveURL(/\/$/);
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
  await expect(page.locator('body')).not.toContainText('Gap:');
  await expect(page.getByRole('link', { name: 'imprint', exact: true })).toHaveAttribute('href', 'https://native-interactions.github.io/imprint/');
  await page.locator('.titlebar').getByRole('link', { name: 'What is this?' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What is this?');
});

test('the title bar', async ({ page }) => {
  await home(page);
  await expect(page).toHaveTitle('Probe 1: Steering · Native Interactions');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Probe 1: Steering');
  const bar = page.locator('.titlebar');
  await expect(bar).toContainText('Exploratory proof of concept');
  await expect(bar.getByRole('link', { name: 'Native Interactions' })).toHaveAttribute('target', '_blank');
  await expect(bar.getByRole('link', { name: 'Feedback' })).toHaveAttribute('href', /^mailto:/);
  await expect(bar.getByRole('link', { name: 'The Lab' })).toHaveAttribute('href', 'https://native-interactions.github.io/#lab');
  // Nothing in the bar covers anything else, at the narrowest width that shows the probe.
  for (const width of [900, 1000, 1280]) {
    await page.setViewportSize({ width, height: 755 });
    const boxes = (await Promise.all((await bar.locator('.chip-bar:visible').all()).map((c) => c.boundingBox()))).map((b) => b!).sort((a, b) => a.x - b.x);
    boxes.slice(1).forEach((b, i) => expect(b.x, `${width}`).toBeGreaterThanOrEqual(boxes[i].x + boxes[i].width));
  }
});

test('a small screen says what this is and shows no film pictures', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await expect(page.locator('.note')).toContainText('Probe 1 is a screen full of films that you steer by dragging and by typing. It needs a wide screen.');
  await expect(page.locator('.note svg')).toBeVisible();
  await expect(page.locator('#canvas, .panel')).toHaveCount(2);
  for (const hidden of ['#canvas', '.panel']) await expect(page.locator(hidden)).toBeHidden();
  await page.getByRole('link', { name: 'read what it is about' }).click();
  await expect(page).toHaveURL(/\/about\/$/);
});

bare('the first note comes once', async ({ page }) => {
  await page.route('https://image.tmdb.org/**', (route) => route.abort());
  await page.goto('/');
  const note = page.getByRole('dialog', { name: 'This is a probe, not a product.' });
  await expect(note).toContainText('It holds 744 films');
  // Only its first button closes it.
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
  await page.mouse.click(1200, 700);
  await page.mouse.click(60, 160);
  await expect(note).toBeVisible();
  const { x, width, y, height } = (await note.boundingBox())!;
  expect([Math.round(x + width / 2), Math.round((y + height / 2) / 10)]).toEqual([640, 38]);
  await note.getByRole('button', { name: 'What is this?' }).click();
  const layer = page.getByRole('dialog', { name: 'What is this?' });
  await expect(layer.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(layer).toBeHidden();
  await expect(note).toBeVisible();
  // A small window shows its own text, and the note is there again when it grows.
  await page.setViewportSize({ width: 700, height: 755 });
  await expect(note).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 755 });
  await note.getByRole('button', { name: 'Okay, I understand' }).click();
  await expect(note).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#canvas')).toBeVisible();
  await expect(note).toHaveCount(0);
});
