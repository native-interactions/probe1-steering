import { test as base, expect, type Page } from '@playwright/test';

const PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"><rect width="16" height="9" fill="#345"/></svg>';

/** No test reaches the outside: pictures and the trailer come from local stubs. */
export const test = base.extend<{ outside: void }>({
  outside: [
    async ({ page }, use) => {
      await page.route('https://image.tmdb.org/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
      await page.route(/youtube/, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stub</title>' }));
      // The note of the first visit and the choice in it have their own tests.
      await page.addInitScript(() => localStorage.getItem('probe1-pictures') ?? localStorage.setItem('probe1-pictures', 'on'));
      await use();
    },
    { auto: true },
  ],
});
export { expect, type Page };

export const canvas = (page: Page) => page.locator('#canvas');
export const at = async (page: Page) => `${await canvas(page).getAttribute('data-x')},${await canvas(page).getAttribute('data-y')}`;
export const field = (page: Page) => page.getByRole('textbox', { name: 'I am looking for' });
export const talk = (page: Page) => page.getByRole('log', { name: 'Conversation' });
/** The latest answer in the conversation. */
export const answer = (page: Page) => page.locator('.turn').last().locator('.answer');
export const suggestion = (page: Page, name: string) => page.locator('.suggest').getByRole('button', { name, exact: true });
export const ask = async (page: Page, text: string) => {
  await field(page).fill(text);
  await field(page).press('Enter');
};
export const home = async (page: Page) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
};

/** The relay, answering with one reading or a failure. Returns the bodies it got. */
export async function relay(page: Page, reply: object | { status: number; error: string }, delay = 0) {
  const asked: Record<string, string>[] = [];
  await page.unroute('http://relay.test/read');
  await page.route('http://relay.test/read', async (route) => {
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    asked.push(route.request().postDataJSON());
    if (delay) await new Promise((done) => setTimeout(done, delay));
    const failure = 'error' in reply ? (reply as { status: number }) : null;
    return route.fulfill({ status: failure?.status ?? 200, json: reply, headers }).catch(() => {});
  });
  return asked;
}
