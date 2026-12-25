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

/** Two films can share a name ("Batman" and "The Batman", "Beauty and the Beast" twice). Then the year tells them apart. */
export const sameTitle = (film: Film, films: Film[]) => films.some((f) => f !== film && plainTitle(f.title) === plainTitle(film.title));

// Words that ask for a person's films and say nothing about a story.
const ASKS = new Set('a all any anything by directed everything film films from just me more movie movies of only please s show some something starring the with'.split(' '));

// Words that stay small inside a title.
const SMALL = new Set('a an and as at but by de for from in into la le of on or over the to up upon vs with'.split(' '));

/**
 * Whether a title or a name was typed, which can then be named as missing. For a description the model gives
 * some of its words, in lower case ("rob three casinos"), or a title that the visitor never typed ("Cast Away").
 */
export function isNamed(label: string, prompt: string): boolean {
  const words = label.split(/\s+/).filter(Boolean);
  if (!words.length || (words.length > 2 && words.some((w) => /^\p{Ll}/u.test(w) && !SMALL.has(w)))) return false;
  // Misspelled or in another language it is not in the prompt as it is, but then hardly anything else is.
  return ` ${plain(prompt)} `.includes(` ${plain(label)} `) || plain(prompt).split(' ').filter((w) => !ASKS.has(w)).length <= words.length;
}

/**
 * Finds titles and names without a model. Returns null when nothing matches.
 * The match is sure only when the whole title or name was typed.
 */
export function plainSearch(prompt: string, films: Film[]): Reading | null {
  const q = plainTitle(prompt);
  const name = plain(prompt);

  // Where two films share the name, the one whose article fits too comes first. The other stays a choice.
  const same = films
    .filter((f) => plainTitle(f.title) === q || plainTitle(`${f.title} ${f.year}`) === q)
    .sort((a, b) => Number(plain(b.title) === name) - Number(plain(a.title) === name));
  // Titles that go on after the typed words ("Toy Story 2") stay a choice too.
  const longer = q ? films.filter((f) => plainTitle(f.title).startsWith(`${q} `) && !same.includes(f)) : [];
  if (same.length) return { kind: 'film', sure: true, label: same[0].title, films: [...same, ...longer].slice(0, 4).map((f) => f.id), nudges: [] };
  if (q.length < 2) return null;

  const people = new Map<string, string>();
  for (const f of films) for (const p of [...f.director.split(','), ...f.cast]) people.set(plain(p), p.trim());
  // A full name may stand inside a longer prompt ("only Heath Ledger movies"). A single word must be the whole prompt.
  const full = [...people.keys()].filter((p) => p.includes(' ') && ` ${name} `.includes(` ${p} `)).sort((a, b) => name.indexOf(a) - name.indexOf(b));
  const last = full.length ? full : [...people.keys()].filter((p) => p.split(' ').at(-1) === name);
  if (last.length) {
    const label = people.get(last[0])!;
    // With more around the name it may be a plot ("the film where Tom Hanks is stuck in an airport"): a guess, so the model reads it.
    const only = full.length === 1 && name.replace(full[0], ' ').split(' ').every((w) => !w || ASKS.has(w));
    return { kind: 'person', sure: full.length ? only : last.length === 1, label, films: filmsWith(label, films).map((f) => f.id), nudges: [] };
  }

  const starts = films.filter((f) => ` ${plainTitle(f.title)} `.startsWith(` ${q} `));
  const within = films.filter((f) => !starts.includes(f) && ` ${plain(f.title)} `.includes(` ${q} `));
  // TMDB's long names: "Anchorman" is all of "Anchorman: The Legend of Ron Burgundy" that people type.
  const short = starts.length === 1 && plainTitle(starts[0].title.split(/ or:? |:/)[0]) === q;
  const found = [...starts, ...within].slice(0, short ? 1 : 4);
  if (found.length) return { kind: 'film', sure: short, label: found[0].title, films: found.map((f) => f.id), nudges: [] };
  return null;
}
