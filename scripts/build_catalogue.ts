/**
 * Builds public/data/films.json from data/film-list.txt, data/scores.tsv and TMDB.
 *
 *   npm run catalogue                 with TMDB_API_KEY in .env
 *   npm run catalogue -- --stand-in   without TMDB: no pictures, trailers or running times
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { SCALES, type Film } from '../src/core/types.ts';

const standIn = process.argv.includes('--stand-in');
const key = process.env.TMDB_API_KEY;
if (!standIn && !key) {
  console.error('TMDB_API_KEY is missing. Put it into .env, or run with --stand-in.');
  process.exit(1);
}

const read = (path: string) => readFileSync(new URL(`../data/${path}`, import.meta.url), 'utf8').trim().split('\n');
const rows = (path: string) => new Map(read(path).slice(1).map((l) => [l.split('\t')[0], l.split('\t').slice(1)] as const));

const scores = rows('scores.tsv');
const people = rows('stand-in-people.tsv');
const names = read('film-list.txt').filter((l) => l.trim() && !l.startsWith('#'));
const problems: string[] = [];
const notes: string[] = [];
const genreOf = new Map<string, string[]>();

const slug = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function tmdb(path: string, query: Record<string, string> = {}) {
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  // A v4 token is long and goes into the header, a v3 key is short and goes into the address.
  const bearer = key!.length > 40;
  if (!bearer) query = { ...query, api_key: key! };
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(url, { headers: bearer ? { Authorization: `Bearer ${key}` } : {} });
    if (r.ok) return r.json();
    if (r.status === 429 && attempt < 5) await new Promise((done) => setTimeout(done, attempt * 2000));
    else throw new Error(`TMDB answered ${r.status} for ${path}`);
  }
}

// A full stop after these ends no sentence.
const NO_END = /\b(?:Dr|Mr|Mrs|Ms|St|Jr|Sr|Lt|Sgt|Capt|Col|Gen|Prof|vs|No|[A-Z])\.$/;

/** Whole sentences only: as many as fit two lines, and at least the first. Without long dashes. */
function short(text: string, max = 170) {
  const plain = text
    .replace(/(?<=\d)\s*[–—]\s*(?=\d)|(?<=\p{L})–(?=\p{L})/gu, '-')
    .replace(/\s*(?:[–—]|--)\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  const sentences: string[] = [];
  for (const part of plain.split(/(?<=[.!?…]["'”’)]*) (?=["'“‘(]*[\p{Lu}\d])/u))
    if (sentences.length && NO_END.test(sentences.at(-1)!)) sentences.push(`${sentences.pop()} ${part}`);
    else sentences.push(part);
  let out = sentences[0] ?? '';
  for (const next of sentences.slice(1)) {
    if (`${out} ${next}`.length > max) break;
    out += ` ${next}`;
  }
  return out;
}

interface Hit { id: number; title: string; original_title: string; release_date?: string }
interface Image { file_path: string; iso_639_1: string | null; aspect_ratio: number; vote_average: number }
interface Video { site: string; type: string; official: boolean; key: string; iso_639_1: string }

async function findOnTmdb(title: string, year: number): Promise<number | null> {
  const found = await tmdb('/search/movie', { query: title });
  // Release years differ by one between countries, so a year apart is still the same film.
  const hits = (found.results as Hit[]).filter((h) => Math.abs(Number(h.release_date?.slice(0, 4)) - year) <= 1);
  const same = (h: Hit) => slug(h.title) === slug(title) || slug(h.original_title) === slug(title);
  const hit = hits.find(same) ?? hits.find((h) => slug(h.title).includes(slug(title))) ?? hits[0];
  if (!hit) return null;
  if (!same(hit)) notes.push(`${title} (${year}): TMDB calls it "${hit.title}", please check`);
  return hit.id;
}

async function fromTmdb(id: number) {
  const m = await tmdb(`/movie/${id}`, { append_to_response: 'credits,videos,images,keywords', include_image_language: 'en,null' });
  const wide = (m.images.backdrops as Image[]).filter((i) => Math.abs(i.aspect_ratio - 16 / 9) < 0.05).sort((a, b) => b.vote_average - a.vote_average);
  const withTitle = wide.find((i) => i.iso_639_1 === 'en');
  const videos = (m.videos.results as Video[]).filter((v) => v.site === 'YouTube' && v.type === 'Trailer');
  const trailer = videos.find((v) => v.official && v.iso_639_1 === 'en') ?? videos.find((v) => v.official) ?? videos[0];
  return {
    title: m.title as string,
    runtime: (m.runtime as number) || null,
    director: (m.credits.crew as { job: string; name: string }[]).filter((c) => c.job === 'Director').map((c) => c.name).join(', '),
    cast: (m.credits.cast as { name: string }[]).slice(0, 5).map((c) => c.name),
    overview: short(m.overview ?? ''),
    picture: withTitle?.file_path ?? wide[0]?.file_path ?? (m.backdrop_path as string | null),
    titled: Boolean(withTitle),
    trailer: trailer?.key ?? null,
    genres: (m.genres as { name: string }[]).map((g) => g.name),
    keywords: (m.keywords.keywords as { name: string }[]).map((k) => k.name),
  };
}

async function build(line: string): Promise<Film | undefined> {
  const parts = /^(.+) \((\d{4})\)(?: #(\d+))?$/.exec(line.trim());
  if (!parts) {
    problems.push(`"${line}" is not written as Title (Year)`);
    return;
  }
  const [, title, y, given] = parts;
  const name = `${title} (${y})`;
  const values = scores.get(name)?.map(Number) ?? [];
  if (values.length !== SCALES.length || values.some((v) => !Number.isInteger(v) || v < 0 || v > 99)) {
    problems.push(`${name}: needs nine whole numbers from 0 to 99 in data/scores.tsv`);
    return;
  }
  // The id keeps the list's name, the title shown is TMDB's.
  const base = { id: slug(name), title, year: Number(y), scores: values };
  const [director = '', cast = ''] = people.get(name) ?? [];
  if (standIn) {
    return { ...base, runtime: null, director, cast: cast.split(', ').filter(Boolean), overview: '', picture: null, titled: false, trailer: null, genres: [], keywords: [] };
  }
  const id = given ? Number(given) : await findOnTmdb(title, Number(y));
  const data = id && (await fromTmdb(id));
  if (!data) {
    problems.push(`${name}: not found on TMDB`);
    return;
  }
  // A different director is the surest sign of a wrong film with the same title.
  const family = slug(director).split('-').at(-1)!;
  if (!slug(data.director).includes(family) && !slug(data.director).includes(slug(director).split('-')[0]))
    notes.push(`${name}: directed by ${data.director} on TMDB, expected ${director}. Wrong film? Add its TMDB number to the list`);
  if (!data.picture) notes.push(`${name}: no picture, the colour tile is shown`);
  if (!data.trailer) notes.push(`${name}: no trailer`);
  // Kept beside the catalogue as well, to check the scores against them.
  genreOf.set(base.id, data.genres);
  return { ...base, ...data };
}

// Eight at a time, in the order of the list.
const built: (Film | undefined)[] = [];
let next = 0;
await Promise.all(
  Array.from({ length: 8 }, async () => {
    while (next < names.length) {
      const i = next++;
      built[i] = await build(names[i]);
    }
  }),
);
const films = built.filter((f) => f !== undefined);

const ids = films.map((f) => f.id);
for (const id of new Set(ids.filter((v, i) => ids.indexOf(v) !== i))) problems.push(`${id}: twice in the list`);

// A keyword that only one film has makes no two films alike.
const uses = new Map<string, number>();
for (const f of films) for (const k of f.keywords) uses.set(k, (uses.get(k) ?? 0) + 1);
for (const f of films) f.keywords = f.keywords.filter((k) => uses.get(k)! > 1);

if (notes.length) console.log(notes.join('\n'));
if (problems.length) {
  console.error(`\nNothing written. Fix these first:\n${problems.join('\n')}`);
  process.exit(1);
}
writeFileSync(new URL('../public/data/films.json', import.meta.url), `[\n${films.map((f) => JSON.stringify(f)).join(',\n')}\n]\n`);
if (!standIn) {
  writeFileSync(new URL('../data/tmdb-genres.tsv', import.meta.url), [...genreOf].map(([id, g]) => `${id}\t${g.join(', ')}`).sort().join('\n') + '\n');
  // TMDB's data may be kept for 6 months. A test reads this date.
  writeFileSync(new URL('../data/tmdb-fetched.txt', import.meta.url), `${new Date().toISOString().slice(0, 10)}\n`);
}
console.log(`${films.length} films written${standIn ? ' (stand-in, without TMDB)' : ''}.`);
