import { test as base, expect, type Page } from '@playwright/test';

const PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"><rect width="16" height="9" fill="#345"/></svg>';

/** No test reaches the outside: pictures and the trailer come from local stubs. */
export const test = base.extend<{ outside: void }>({
  outside: [
    async ({ page }, use) => {
      await page.route('https://image.tmdb.org/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
      await page.route(/youtube/, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stub</title>' }));
      await use();
    },
    { auto: true },
  ],
});
export { expect, type Page };
