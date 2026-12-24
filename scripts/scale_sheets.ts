/** Writes docs/scale-sheets.md: how the scoring runs agreed, the films whose scores do not fit TMDB's genres, and for each scale the ten lowest and highest films. */
import { readFileSync, writeFileSync } from 'node:fs';
import { SCALES, type Film } from '../src/core/types.ts';
import { APART, listed, run } from './merge_scores.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const films: Film[] = JSON.parse(read('public/data/films.json'));

// The two runs side by side.
const [a, b, c] = ['run-a', 'run-b', 'run-c'].map(run);
const names = listed().filter((n) => a.has(n) && b.has(n));
const apart = SCALES.map((_, i) => names.filter((n) => Math.abs(a.get(n)![i] - b.get(n)![i]) > APART).length);
const mean = SCALES.map((_, i) => names.reduce((sum, n) => sum + Math.abs(a.get(n)![i] - b.get(n)![i]), 0) / names.length);
const runs = `## How the two scoring runs agreed

${names.length} films, nine scales each, scored twice by Claude Fable 5.2 in runs that did not see each other. Where they were more than ${APART} points apart, a third run decided.

- Scores more than ${APART} apart: ${apart.reduce((p, q) => p + q, 0)} of ${names.length * SCALES.length}.
- Films with at least one such score, scored a third time: ${c.size}.

| Scale | More than ${APART} apart | Apart on average |
|---|---|---|
${SCALES.map((s, i) => `| ${s} | ${apart[i]} | ${mean[i].toFixed(1)} |`).join('\n')}
`;

// A comedy that is not funny, an action film without action, and the reverse.
const genres = new Map(read('data/tmdb-genres.tsv').trim().split('\n').map((l) => [l.split('\t')[0], l.split('\t')[1] ?? ''] as const));
const doubts = (['Comedy', 'Action'] as const).flatMap((genre, i) =>
  films.flatMap((f) => {
    const has = (genres.get(f.id) ?? '').split(', ').includes(genre);
    const score = f.scores[i];
    if (has && score < 30) return [`| ${f.title} (${f.year}) | ${SCALES[i]} ${score} | TMDB calls it ${genre} |`];
    if (!has && score > 70) return [`| ${f.title} (${f.year}) | ${SCALES[i]} ${score} | TMDB does not call it ${genre} |`];
    return [];
  }),
);
const check = `## Scores that do not fit TMDB's genres

${doubts.length} films. Either the score is wrong, or TMDB's genre is wide.

| Film | Score | TMDB |
|---|---|---|
${doubts.join('\n')}
`;

const sheets = SCALES.map((scale, i) => {
  const sorted = [...films].sort((x, y) => y.scores[i] - x.scores[i]);
  const list = (some: Film[]) => some.map((f) => `${f.title} ${f.scores[i]}`).join(' · ');
  return `## ${scale}\n\n**Highest:** ${list(sorted.slice(0, 10))}\n\n**Lowest:** ${list(sorted.slice(-10).reverse())}\n`;
});
writeFileSync(
  new URL('../docs/scale-sheets.md', import.meta.url),
  `# The scores: what to look at\n\nThe scores are a model's estimates. Say what is plainly wrong.\n\n${runs}\n${check}\n${sheets.join('\n')}`,
);
