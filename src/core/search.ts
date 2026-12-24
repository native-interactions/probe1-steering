import type { Film, Reading } from './types';

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const plainTitle = (s: string) => plain(s).replace(/^(the|a|an) /, '');

/** Films with this person as director or in the listed cast. */
export function filmsWith(name: string, films: Film[]): Film[] {
  const n = plain(name);
  return films.filter((f) => [...f.director.split(','), ...f.cast].some((p) => plain(p) === n));
}

/**
 * Finds titles and names without a model. Returns null when nothing matches.
 * The match is sure only when the whole title or name was typed.
 */
export function plainSearch(prompt: string, films: Film[]): Reading | null {
  const q = plainTitle(prompt);
  if (q.length < 2) return null;

  const same = films.filter((f) => plainTitle(f.title) === q || plainTitle(`${f.title} ${f.year}`) === q);
  if (same.length) return { kind: 'film', sure: true, label: same[0].title, films: same.map((f) => f.id), nudges: [] };

  const people = new Map<string, string>();
  for (const f of films) for (const p of [...f.director.split(','), ...f.cast]) people.set(plain(p), p.trim());
  const name = plain(prompt);
  // A full name may stand inside a longer prompt ("only Heath Ledger movies"). A single word must be the whole prompt.
  const full = [...people.keys()].filter((p) => p.includes(' ') && ` ${name} `.includes(` ${p} `));
  const last = full.length ? full : [...people.keys()].filter((p) => p.split(' ').at(-1) === name);
  if (last.length) {
    const label = people.get(last[0])!;
    return { kind: 'person', sure: full.length > 0 || last.length === 1, label, films: filmsWith(label, films).map((f) => f.id), nudges: [] };
  }

  const starts = films.filter((f) => ` ${plainTitle(f.title)} `.startsWith(` ${q} `));
  const within = films.filter((f) => !starts.includes(f) && ` ${plain(f.title)} `.includes(` ${q} `));
  // TMDB's long names: "Anchorman" is all of "Anchorman: The Legend of Ron Burgundy" that people type.
  const short = starts.length === 1 && plainTitle(starts[0].title.split(/ or:? |:/)[0]) === q;
  const found = [...starts, ...within].slice(0, short ? 1 : 4);
  if (found.length) return { kind: 'film', sure: short, label: found[0].title, films: found.map((f) => f.id), nudges: [] };
  return null;
}
