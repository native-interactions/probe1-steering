/**
 * Writes data/scores.tsv from the scoring runs in data/runs/ (run-a.tsv, run-b.tsv, and run-c.tsv for the films in doubt).
 * Where the two runs are within 15 points, the score is their middle. Where they are further apart, the third run decides: the middle of the three.
 * It overwrites scores.tsv, hand-made corrections included.
 *
 *   node scripts/merge_scores.ts
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { SCALES } from '../src/core/types.ts';

export const APART = 15;
const at = (path: string) => new URL(`../data/${path}`, import.meta.url);
export const run = (name: string) =>
  new Map(
    (existsSync(at(`runs/${name}.tsv`)) ? readFileSync(at(`runs/${name}.tsv`), 'utf8').trim().split('\n') : []).map(
      (l) => [l.split('\t')[0], l.split('\t').slice(1).map(Number)] as const,
    ),
  );
export const listed = () =>
  readFileSync(at('film-list.txt'), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.trim().replace(/ #\d+$/, ''));

if (import.meta.main) {
  const [a, b, c] = ['run-a', 'run-b', 'run-c'].map(run);
  const missing: string[] = [];
  const rows = listed().map((name) => {
    const [x, y, z] = [a.get(name), b.get(name), c.get(name)];
    if (!x || !y) throw new Error(`${name}: not in both runs`);
    const scores = SCALES.map((_, i) => {
      if (Math.abs(x[i] - y[i]) <= APART) return Math.round((x[i] + y[i]) / 2);
      if (!z) return NaN;
      return [x[i], y[i], z[i]].sort((p, q) => p - q)[1];
    });
    if (scores.some(Number.isNaN)) missing.push(name);
    return `${name}\t${scores.join('\t')}`;
  });
  if (missing.length) {
    console.error(`${missing.length} films need a third run (data/runs/run-c.tsv):\n${missing.join('\n')}`);
    process.exit(1);
  }
  writeFileSync(at('scores.tsv'), `film\t${SCALES.join('\t')}\n${rows.join('\n')}\n`);
  console.log(`${rows.length} films written to data/scores.tsv.`);
}
