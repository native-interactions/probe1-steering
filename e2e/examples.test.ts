import { expect, test, type Page } from './stubs';

const field = (page: Page) => page.getByRole('textbox', { name: 'I am looking for' });
const examples = (page: Page) => page.locator('.examples');
const row = (page: Page, name: string) => examples(page).getByRole('button', { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#canvas')).toHaveAttribute('data-anchor', 'baby-driver-2017');
  await expect(examples(page)).toBeHidden();
});

test('the examples open with the empty field and close on text, on leaving and on Escape', async ({ page }) => {
  await field(page).click();
  await expect(examples(page).getByRole('button')).toHaveText([
    'Gladiator',
    'assistant to a terrifying fashion boss',
    'a tired evening',
    'Surprise me',
  ]);
  await field(page).fill('g');
  await expect(examples(page)).toBeHidden();
  await field(page).fill('');
  await expect(examples(page)).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(examples(page)).toBeHidden();
  await expect(field(page)).toBeFocused();
  await field(page).click();

  // A click on the panel itself is no leaving; a click on the map is.
  await page.locator('.mark').click();
  await expect(examples(page)).toBeVisible();
  await page.mouse.click(900, 700);
  await expect(examples(page)).toBeHidden();
});

test('Tab reaches the rows, Escape on a row returns to the field, and tabbing out closes', async ({ page }) => {
  await field(page).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(row(page, 'Gladiator')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(examples(page)).toBeHidden();
  await expect(field(page)).toBeFocused();
  await field(page).click();
  for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
  await expect(examples(page)).toBeHidden();
});

test('an example is submitted like a typed prompt and they never come back', async ({ page }) => {
  await field(page).click();
  await row(page, 'Gladiator').click();
  await expect(field(page)).toHaveValue('Gladiator');
  await expect(page.locator('.reading')).toContainText('You mean “Gladiator”.');
  await expect(examples(page)).toBeHidden();
  await page.keyboard.press('Escape');
  await field(page).fill('');
  await field(page).click();
  await expect(examples(page)).toBeHidden();
});

test('a row still acts when the press does not give it focus, as in Safari', async ({ page }) => {
  await field(page).click();
  await row(page, 'Gladiator').evaluate((button) => button.addEventListener('mousedown', (e) => e.preventDefault()));
  await field(page).blur();
  await row(page, 'Gladiator').click();
  await expect(page.locator('.reading')).toContainText('Gladiator');
});

test('a typed prompt ends them too', async ({ page }) => {
  await field(page).fill('Gladiator');
  await field(page).press('Enter');
  await page.keyboard.press('Escape');
  await field(page).fill('');
  await expect(examples(page)).toBeHidden();
});

test('Surprise me builds another map, and Home does not bring them back', async ({ page }) => {
  await page.evaluate(() => (Math.random = () => 0));
  await field(page).click();
  await row(page, 'Surprise me').click();
  await expect(page.locator('#canvas')).not.toHaveAttribute('data-anchor', 'baby-driver-2017');
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await field(page).click();
  await expect(examples(page)).toBeHidden();
});

test('they are not there away from Home', async ({ page }) => {
  await page.locator('[data-film="baby-driver-2017"]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Films with or by Edgar Wright' }).click();
  await field(page).click();
  await expect(examples(page)).toBeHidden();
});

test('reduced motion opens them without an ease', async ({ page }) => {
  await field(page).click();
  await expect(examples(page)).toHaveCSS('animation-duration', '0.15s');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(examples(page)).toHaveCSS('animation-name', 'none');
});
