import written from '../data/plots.json';
import { readDirections } from '../src/core/plan';
import { plainSearch } from '../src/core/search';
import type { Film } from '../src/core/types';

/** One or two sentences for each film, "Title (Year)" to plot, written by a language model. Nothing in them comes from TMDB. */
const plots: Record<string, string> = written.plots;

/** Words that say nothing about a story: small words, words for films as such, moods, occasions and directions. */
const COMMON =
  'a about after again all also always am an and another any anything are as at away back be because been before being but by can come could did do does doing done down each else ever every for from get go got had has have he her here him his how i if in into is it its just keep kind like lot make many maybe me more most much my never no not of off on once one or other our out over own put really same she so some someone something somewhere start such take than that the their them then there these they thing this those through to together too try turn until up very want was way we were what when where which while who whole whose will with without would you your ' +
  'actor actress bit black cinema classic color colour end film look movie new old part people person picture real remember saw scene see set story think time title watch white character guy fella kid lad ' +
  'cheesy cry evening feel feelgood happy hope hopeful holiday light little mood night nothing please sad tired today tonight weekend ' +
  'action calm dark fast funny less quiet romantic scary serious slow strange tense warm weird';

/** Simple word stems: "robbed", "robber" and "robs" are all "rob". */
function stem(word: string): string {
  let w = word;
  for (const end of ['iest', 'ing', 'est', 'ies', 'ied', 'ers', 'ed', 'es', 'er', 'ly', 's']) {
    if (!w.endsWith(end) || w.length - end.length < 3) continue;
    w = w.slice(0, -end.length) + (end.startsWith('ie') ? 'y' : '');
    break;
  }
  return w.replace(/([^aeiouls])\1$/, '$1').replace(/(?<=..)[ey]$/, '');
}

const common = new Set(COMMON.split(' ').flatMap((w) => [w, stem(w)]));
const stems = (text: string) => {
  const words = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !common.has(w))
    .map(stem);
  return new Set(words.filter((w) => !common.has(w)));
};

const told = Object.entries(plots).map(([name, plot]) => ({ name, words: stems(`${name.replace(/ \(\d{4}\)$/, '')} ${plot}`) }));
const uses = new Map<string, number>();
for (const { words } of told) for (const w of words) uses.set(w, (uses.get(w) ?? 0) + 1);
/** A rare word says more than a common one. A word that no plot has says nothing. */
const rarity = (w: string) => (uses.has(w) ? Math.log(told.length / uses.get(w)!) : 0);

const isCorrection = (prompt: string) => /^(no|not)\b/i.test(prompt);
/** The last prompt and the film it was read as. */
const lastFilm = (last: string) => /^"(.*)" was read as(?: a guess)?: film (.+)$/.exec(last) ?? [];

/** The films whose plots share words with a prompt, best first. Of a correction the film that was just refused is left out. */
function matches(prompt: string, last: string) {
  const weight = new Map([...stems(prompt)].map((w) => [w, rarity(w)]));
  const [, before = '', refused = ''] = lastFilm(last);
  const correction = isCorrection(prompt);
  const own = weight.size;
  // "No, the one in Tokyo" leaves out what was said before it. That counts half.
  if (correction) for (const w of stems(before)) if (!weight.has(w)) weight.set(w, rarity(w) / 2);
  const found = told
    .filter(({ name }) => !correction || !refused || !name.startsWith(refused))
    .map(({ name, words }) => {
      const both = [...weight].filter(([w]) => words.has(w));
      return { name, shared: both.length, score: both.reduce((sum, [, r]) => sum + r, 0) / Math.sqrt(8 + words.size) };
    })
    .sort((a, b) => b.score - a.score);
  return { found, own };
}

/** Up to five films whose plots share words with a description. None for a title, a name, a direction, a kind or a mood, or when nothing matches well. */
function best(prompt: string, last: string, films: Film[]) {
  // "The ones where the plan fails", "films by …": a kind or a person, not one film.
  if (plainSearch(prompt, films)?.sure || readDirections(prompt) || /\b(ones|films|movies)\b/i.test(prompt)) return [];
  const { found, own } = matches(prompt, last);
  // One word is enough only where hardly more was said about one certain film: "the one with the island".
  const few = own > 0 && own <= 2 && /\bone\b/i.test(prompt);
  return found
    .filter((m) => (m.shared > 1 && m.score > 1) || (few && m.shared === 1 && m.score > 0.6))
    .slice(0, 5);
}

/** The titles that the model is given with the question. */
export const hints = (prompt: string, last: string, films: Film[]) => best(prompt, last, films).map((m) => m.name);

/** How far the first hint must be ahead of the second to count without the model. */
const CLEAR = 1.5;

/** A hint that stands out, for when the model misses it. */
export interface ClearHint {
  prompt: string;
  film: Film;
  /** The film a correction just refused. */
  refused?: string;
}

/** The first hint, when it is the only one or far ahead of the next. */
export function clearHint(prompt: string, last: string, films: Film[]): ClearHint | undefined {
  const [first, second] = best(prompt, last, films);
  const film = first && (!second || first.score >= CLEAR * second.score) && films.find((f) => `${f.title} (${f.year})` === first.name);
  return film ? { prompt, film, refused: isCorrection(prompt) ? lastFilm(last)[2] : undefined } : undefined;
}
