/**
 * Fills data/film-list.txt up to 750 films from TMDB: the most voted films of every decade and genre.
 * The films already in the list stay. Run again and nothing changes.
 *
 *   node --env-file-if-exists=.env scripts/draw_film_list.ts
 */
import { appendFileSync, readFileSync } from 'node:fs';

const TOTAL = 750;
/** Fewer votes than this is not "well known". */
const FLOOR = 800;
const SKIP = ['Documentary', 'TV Movie'];

const key = process.env.TMDB_API_KEY;
if (!key) {
  console.error('TMDB_API_KEY is missing. Put it into .env.');
  process.exit(1);
}
async function tmdb(path: string, query: Record<string, string> = {}) {
  const url = new URL(`https://api.themoviedb.org/3${path}`);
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

const slug = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const file = new URL('../data/film-list.txt', import.meta.url);
const have = readFileSync(file, 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
// The list's own names and TMDB's names for them, so that no film comes twice.
const known: { title: string; year: number }[] = [
  ...have.map((l) => /^(.+) \((\d{4})\)/.exec(l)!).map((m) => ({ title: slug(m[1]), year: Number(m[2]) })),
  ...(JSON.parse(readFileSync(new URL('../public/data/films.json', import.meta.url), 'utf8')) as { title: string; year: number }[]).map((f) => ({
    title: slug(f.title),
    year: f.year,
  })),
];
const isKnown = (title: string, year: number) => known.some((k) => k.title === slug(title) && Math.abs(k.year - year) <= 1);

interface Hit { id: number; title: string; release_date?: string; vote_count: number }
const genres = ((await tmdb('/genre/movie/list')).genres as { id: number; name: string }[]).filter((g) => !SKIP.includes(g.name));
const cells: Hit[][] = [];
for (let decade = 1930; decade <= 2020; decade += 10) {
  const found = await Promise.all(
    genres.map((g) =>
      tmdb('/discover/movie', {
        with_genres: String(g.id),
        'primary_release_date.gte': `${decade}-01-01`,
        'primary_release_date.lte': `${decade + 9}-12-31`,
        sort_by: 'vote_count.desc',
        include_adult: 'false',
        'with_runtime.gte': '60',
        'vote_count.gte': String(FLOOR),
      }),
    ),
  );
  cells.push(...found.map((f) => f.results as Hit[]));
}

// The most voted of every decade and genre first, then the second of each, and so on.
const lines: string[] = [];
const taken = new Set<number>();
for (let rank = 0; rank < 20 && have.length + lines.length < TOTAL; rank++) {
  const round = cells.flatMap((c) => (c[rank] ? [c[rank]] : [])).sort((a, b) => b.vote_count - a.vote_count);
  for (const hit of round) {
    const year = Number(hit.release_date?.slice(0, 4));
    if (have.length + lines.length >= TOTAL || taken.has(hit.id) || !year || isKnown(hit.title, year)) continue;
    taken.add(hit.id);
    known.push({ title: slug(hit.title), year });
    lines.push(`${hit.title} (${year}) #${hit.id}`);
  }
}
if (lines.length) appendFileSync(file, `# Drawn from TMDB: the most voted films per decade and genre.\n${lines.join('\n')}\n`);
console.log(`${lines.length} films added, ${have.length + lines.length} in the list.`);
