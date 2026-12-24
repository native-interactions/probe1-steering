/**
 * Sends the 30 test prompts to the relay on this Mac and counts the readings a person would expect.
 * Start the relay first: npm run relay
 */
import { readFileSync } from 'node:fs';
import type { Reading } from '../src/core/types.ts';

interface Case { prompt: string; kind: string; or?: string; film?: string; nudge?: string; label?: string }
const read = (path: string) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const cases: Case[] = read('worker/prompts.json');
const films: { id: string; title: string }[] = read('public/data/films.json');

let right = 0;
for (const c of cases) {
  const start = Date.now();
  const r = await fetch('http://localhost:8787/read', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
    body: JSON.stringify({ prompt: c.prompt, anchor: 'Baby Driver', middle: 'Baby Driver' }),
  });
  const reading = (await r.json()) as Reading;
  const titles = (reading.films ?? []).map((id) => films.find((f) => f.id === id)?.title);
  const nudges = (reading.nudges ?? []).map((n) => n.scale + (n.dir === 1 ? '+' : '-'));
  const ok =
    r.ok &&
    [c.kind, c.or].includes(reading.kind) &&
    (!c.film || titles[0] === c.film) &&
    (!c.nudge || nudges.includes(c.nudge)) &&
    (!c.label || reading.label === c.label);
  if (ok) right++;
  console.log(`${ok ? 'ok  ' : 'MISS'} ${((Date.now() - start) / 1000).toFixed(1)}s  ${c.prompt}\n        ${r.status} ${reading.kind} | ${reading.label} | ${titles.join(', ')} ${nudges.join(' ')}`);
  // The relay lets one visitor ask 10 times a minute.
  if (!process.argv.includes('--fast')) await new Promise((done) => setTimeout(done, 6200));
}
console.log(`\n${right} of ${cases.length} as expected (24 or more: stay on this model)`);
