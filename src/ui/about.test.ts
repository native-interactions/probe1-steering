import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('the numbers on "What is this?" are those of the data and of the relay', () => {
  const page = read('about/index.html');
  expect(page).toContain(`There are ${JSON.parse(read('public/data/films.json')).length} films here.`);
  expect(page).toContain(`about ${/"DAILY_LIMIT": "(\d+)"/.exec(read('worker/wrangler.jsonc'))![1]} prompts a day`);
});
