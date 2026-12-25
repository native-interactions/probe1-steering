import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('the data from TMDB is not older than 5 months, because it may not be kept longer than 6', () => {
  const fetched = readFileSync(new URL('../../data/tmdb-fetched.txt', import.meta.url), 'utf8').trim();
  expect(fetched).toMatch(/^\d{4}-\d\d-\d\d$/);
  const until = new Date(fetched);
  until.setUTCMonth(until.getUTCMonth() + 5);
  expect(Date.now(), `The film data is from ${fetched}. Run "npm run catalogue" to renew it.`).toBeLessThanOrEqual(until.getTime());
});
