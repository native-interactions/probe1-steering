/** Writes docs/scale-sheets.md: for each scale the ten lowest and the ten highest films. */
import { readFileSync, writeFileSync } from 'node:fs';
import { SCALES, type Film } from '../src/core/types.ts';

const films: Film[] = JSON.parse(readFileSync(new URL('../public/data/films.json', import.meta.url), 'utf8'));
const sheets = SCALES.map((scale, i) => {
  const sorted = [...films].sort((a, b) => b.scores[i] - a.scores[i]);
  const list = (some: Film[]) => some.map((f) => `${f.title} ${f.scores[i]}`).join(' · ');
  return `## ${scale}\n\n**Highest:** ${list(sorted.slice(0, 10))}\n\n**Lowest:** ${list(sorted.slice(-10).reverse())}\n`;
});
writeFileSync(
  new URL('../docs/scale-sheets.md', import.meta.url),
  `# The nine scales, highest and lowest\n\nThe scores are a model's estimates. Say what is plainly wrong.\n\n${sheets.join('\n')}`,
);
