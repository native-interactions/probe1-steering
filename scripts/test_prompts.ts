/**
 * Sends the test prompts, the page's own presets among them, to the relay on this Mac and counts the readings a person would expect.
 * Start the relay first: npm run relay
 * Only the vague ones: npm run prompts vague. 80 half-remembered plots: npm run prompts plots.
 * 15 of the plots and 10 of the others: npm run prompts sample. Another address: RELAY=http://localhost:8788
 */
import { readFileSync } from 'node:fs';
import type { Reading } from '../src/core/types.ts';

interface Case { prompt: string; last?: string; kind: string; or?: string; film?: string; nudge?: string; label?: string; vague?: boolean }
const read = (path: string) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const mode = process.argv[2];
const all = read('worker/prompts.json') as Case[];
const plots = (read('worker/plot-prompts.json') as Case[]).map((c) => ({ ...c, kind: 'film' }));
const cases =
  mode === 'plots' ? plots
  : mode === 'sample' ? [...plots.slice(0, 3), ...plots.filter((_, i) => i > 2 && i % 6 === 0).slice(0, 12), ...all.filter((_, i) => i % 4 === 0).slice(0, 10)]
  : all.filter((c) => mode !== 'vague' || c.vague);
const films: { id: string; title: string; year: number }[] = read('public/data/films.json');

let right = 0;
async function ask(c: Case, i: number) {
  const start = Date.now();
  const r = await fetch(`${process.env.RELAY ?? 'http://localhost:8787'}/read`, {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    // Each prompt comes from its own made-up visitor, or the limit per visitor would stop the test. Online, Cloudflare sets this header itself.
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', 'CF-Connecting-IP': `10.0.0.${i}` },
    body: JSON.stringify({ prompt: c.prompt, anchor: 'Baby Driver', middle: 'Baby Driver', last: c.last ?? '' }),
  });
  const reading = (await r.json()) as Reading;
  const found = (reading.films ?? []).map((id) => films.find((f) => f.id === id));
  const titles = found.map((f) => f?.title);
  const nudges = (reading.nudges ?? []).map((n) => n.scale + (n.dir === 1 ? '+' : '-'));
  const ok =
    r.ok &&
    [c.kind, c.or].includes(reading.kind) &&
    (!c.film || [titles[0], `${titles[0]} (${found[0]?.year})`].includes(c.film)) &&
    (!c.nudge || nudges.includes(c.nudge)) &&
    (!c.label || reading.label === c.label);
  if (ok) right++;
  console.log(`${ok ? 'ok  ' : 'MISS'} ${((Date.now() - start) / 1000).toFixed(1)}s  ${c.prompt}\n        ${r.status} ${reading.kind} ${reading.sure ? 'sure' : 'guess'} | ${reading.label} | ${titles.join(', ')} ${nudges.join(' ')}`);
}

// Five at a time. With ten the free service starts to refuse.
const queue = cases.map((c, i) => [c, i] as const);
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) await ask(...job).catch((e) => console.log(`MISS ${job![0].prompt}: ${e.name}`));
}));
console.log(`\n${right} of ${cases.length} as expected (about three in four or more: stay on this model)`);
