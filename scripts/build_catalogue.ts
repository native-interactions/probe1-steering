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

/** Two lines at most, cut at a sentence or a word. */
function short(text: string, max = 170) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = cut.lastIndexOf('. ');
  return stop > 60 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

interface Image { file_path: string; iso_639_1: string | null; aspect_ratio: number; vote_average: number }
interface Video { site: string; type: string; official: boolean; key: string; iso_639_1: string }

async function fromTmdb(title: string, year: number) {
  const found = await tmdb('/search/movie', { query: title, primary_release_year: String(year) });
  const hits: { id: number; title: string; original_title: string }[] = found.results;
  const hit = hits.find((h) => slug(h.title) === slug(title) || slug(h.original_title) === slug(title)) ?? hits[0];
  if (!hit) return null;
  if (slug(hit.title) !== slug(title)) notes.push(`${title} (${year}): TMDB calls it "${hit.title}", please check`);
  const m = await tmdb(`/movie/${hit.id}`, { append_to_response: 'credits,videos,images', include_image_language: 'en,null' });
  const wide = (m.images.backdrops as Image[]).filter((i) => Math.abs(i.aspect_ratio - 16 / 9) < 0.05).sort((a, b) => b.vote_average - a.vote_average);
  const withTitle = wide.find((i) => i.iso_639_1 === 'en');
  const videos = (m.videos.results as Video[]).filter((v) => v.site === 'YouTube' && v.type === 'Trailer');
  const trailer = videos.find((v) => v.official && v.iso_639_1 === 'en') ?? videos.find((v) => v.official) ?? videos[0];
  return {
    runtime: (m.runtime as number) || null,
    director: (m.credits.crew as { job: string; name: string }[]).filter((c) => c.job === 'Director').map((c) => c.name).join(', '),
    cast: (m.credits.cast as { name: string }[]).slice(0, 5).map((c) => c.name),
    overview: short(m.overview ?? ''),
    picture: withTitle?.file_path ?? wide[0]?.file_path ?? (m.backdrop_path as string | null),
    titled: Boolean(withTitle),
    trailer: trailer?.key ?? null,
  };
}

const films: Film[] = [];
for (const name of names) {
  const parts = /^(.+) \((\d{4})\)$/.exec(name.trim());
  if (!parts) {
    problems.push(`"${name}" is not written as Title (Year)`);
    continue;
  }
  const [, title, y] = parts;
  const values = scores.get(name.trim())?.map(Number) ?? [];
  if (values.length !== SCALES.length || values.some((v) => !Number.isInteger(v) || v < 0 || v > 99)) {
    problems.push(`${name}: needs nine whole numbers from 0 to 99 in data/scores.tsv`);
    continue;
  }
  const base = { id: slug(name), title, year: Number(y), scores: values };
  if (standIn) {
    const [director = '', cast = ''] = people.get(name) ?? [];
    films.push({ ...base, runtime: null, director, cast: cast.split(', ').filter(Boolean), overview: '', picture: null, titled: false, trailer: null });
    continue;
  }
  const data = await fromTmdb(title, Number(y));
  if (!data) {
    problems.push(`${name}: not found on TMDB`);
    continue;
  }
  if (!data.picture) notes.push(`${name}: no picture, the colour tile is shown`);
  if (!data.trailer) notes.push(`${name}: no trailer`);
  films.push({ ...base, ...data });
}

if (notes.length) console.log(notes.join('\n'));
if (problems.length) {
  console.error(`\nNothing written. Fix these first:\n${problems.join('\n')}`);
  process.exit(1);
}
writeFileSync(new URL('../public/data/films.json', import.meta.url), `[\n${films.map((f) => JSON.stringify(f)).join(',\n')}\n]\n`);
console.log(`${films.length} films written${standIn ? ' (stand-in, without TMDB)' : ''}.`);
