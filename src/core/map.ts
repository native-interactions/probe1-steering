import { SCALES, type Film, type FilmMap, type MapSpec, type Pos, type Tile } from './types';

const MAP_SIZE = 90;
/** How far one nudge shifts the anchor on a hidden scale. */
export const NUDGE_STEP = 40;

const clamp = (v: number) => Math.min(99, Math.max(0, v));

/** What a film is about, against the seven moods: tuned on ten well-known films. */
const GENRES = 100;
const KEYWORDS = 200;
/** A mood the visitor has asked for more or less of counts this much more, or the genres would hold the films where they are. */
const ASKED = 2;

interface About { rarity: Map<string, number>; weight: Map<string, number> }
/** How much a keyword says, a rare one more than a common one, and the sum of it for each film. Counted once for a catalogue. */
const counted = new WeakMap<Film[], About>();
function about(films: Film[]): About {
  let known = counted.get(films);
  if (!known) {
    const uses = new Map<string, number>();
    for (const f of films) for (const k of f.keywords) uses.set(k, (uses.get(k) ?? 0) + 1);
    const rarity = new Map([...uses].map(([k, n]) => [k, Math.log(films.length / n)]));
    known = { rarity, weight: new Map(films.map((f) => [f.id, f.keywords.reduce((sum, k) => sum + rarity.get(k)!, 0)])) };
    counted.set(films, known);
  }
  return known;
}

/** How far a film is from what a map is built around: in the seven moods, in genres and in keywords. */
export function unlike(spec: MapSpec, films: Film[]): (film: Film) => number {
  const origin = anchorScores(spec, films);
  const asked = new Set(spec.nudges.map((n) => SCALES.indexOf(n.scale)));
  // Comedy and action are for the places. They choose films only when the visitor has asked for more or less of them.
  const measured = SCALES.map((_, i) => i).filter((i) => i > 1 || asked.has(i));
  const { rarity, weight } = about(films);
  const members = anchorFilms(spec.anchor, films);
  const said = new Map<string, number>();
  for (const m of members) for (const k of m.keywords) said.set(k, (said.get(k) ?? 0) + rarity.get(k)! / Math.sqrt(weight.get(m.id)!));
  return (f) => {
    const mood = Math.hypot(...measured.map((i) => (f.scores[i] - origin[i]) * (asked.has(i) ? ASKED : 1)));
    let genres = 0;
    for (const m of members) {
      const same = f.genres.filter((g) => m.genres.includes(g)).length;
      genres += same / (m.genres.length + f.genres.length - same || 1);
    }
    const words = f.keywords.reduce((sum, k) => sum + (said.get(k) ?? 0), 0) / (Math.sqrt(weight.get(f.id)!) || 1);
    return mood - (GENRES * genres + KEYWORDS * words) / members.length;
  };
}

const anchorFilms = (anchor: MapSpec['anchor'], films: Film[]) =>
  films.filter((f) => (anchor.kind === 'film' ? f.id === anchor.id : anchor.ids.includes(f.id)));

/** The nine values the map is measured from: the anchor's, shifted by its nudges. */
export function anchorScores(spec: MapSpec, films: Film[]): number[] {
  const members = anchorFilms(spec.anchor, films);
  if (!members.length) throw new Error('Anchor has no films in the catalogue');
  const scores = SCALES.map((_, i) => members.reduce((sum, f) => sum + f.scores[i], 0) / members.length);
  for (const n of spec.nudges) {
    const i = SCALES.indexOf(n.scale);
    scores[i] = clamp(scores[i] + n.dir * NUDGE_STEP);
  }
  return scores;
}

/** Cuts a sorted list into rows of about the same length, as many as fit the size best. */
function cut<T>(list: T[], size: number): T[][] {
  const n = Math.max(1, Math.round(list.length / size));
  return Array.from({ length: n }, (_, i) => list.slice(Math.round((i * list.length) / n), Math.round(((i + 1) * list.length) / n))).filter((r) => r.length);
}

/**
 * The films closest to the anchor in mood, genre and keywords. All of them are placed, and rows have no holes.
 * Rows are strictly ordered by action. Inside a row films are strictly ordered by comedy and lined up on the anchor:
 * the funnier ones right of the middle, the others left. Between two rows "funnier" holds only roughly.
 */
export function buildMap(spec: MapSpec, films: Film[]): FilmMap {
  const { anchor } = spec;
  // Places are measured from the anchor as it is, also when funnier films were asked for.
  const [comedy, action] = anchorScores({ ...spec, nudges: [] }, films);
  // A person's or a mood's own films are always among the films of the map.
  const first = (f: Film) => anchor.kind === 'group' && anchor.ids.includes(f.id);
  const far = unlike(spec, films);
  const near = films
    .filter((f) => anchor.kind !== 'film' || f.id !== anchor.id)
    .map((film) => ({ film, d: far(film) - (first(film) ? 10000 : 0) }))
    .sort((a, b) => a.d - b.d || (a.film.id < b.film.id ? -1 : 1))
    .slice(0, anchor.kind === 'film' ? MAP_SIZE - 1 : MAP_SIZE)
    .map((n) => n.film);

  const by = (i: number) => (a: Film, b: Film) => a.scores[i] - b.scores[i] || (a.id < b.id ? -1 : 1);
  const more = near.filter((f) => f.scores[1] > action).sort(by(1));
  const less = near.filter((f) => f.scores[1] <= action).sort(by(1)).reverse();
  // The anchor's own row takes the films closest to it in action, from both sides.
  const size = Math.round(Math.sqrt(MAP_SIZE));
  const middle: Film[] = [];
  const gap = (f: Film | undefined) => (f ? Math.abs(f.scores[1] - action) : Infinity);
  // What is left on a side must be enough for a row of its own, or it joins the middle row.
  const scrap = (side: Film[]) => side.length > 0 && side.length < size / 2;
  while (more.length + less.length && (middle.length < size - 1 || scrap(more) || scrap(less))) {
    const up = middle.length < size - 1 ? gap(more[0]) < gap(less[0]) : scrap(more);
    middle.push((up ? more : less).shift()!);
  }

  const tiles: Tile[] = [];
  const row = (list: Film[], y: number) => {
    const right = list.filter((f) => f.scores[0] > comedy).sort(by(0));
    const left = list.filter((f) => f.scores[0] <= comedy).sort(by(0)).reverse();
    let start = 0.5;
    if (y % 2 === 0) {
      start = 1;
      if (y !== 0) {
        // The middle column goes to the film closest to the anchor in comedy.
        const off = (f: Film | undefined) => (f ? Math.abs(f.scores[0] - comedy) : Infinity);
        const film = (off(right[0]) < off(left[0]) ? right : left).shift()!;
        tiles.push({ film, x: 0, y });
      }
    }
    right.forEach((film, i) => tiles.push({ film, x: start + i, y }));
    left.forEach((film, i) => tiles.push({ film, x: -start - i, y }));
  };
  if (anchor.kind === 'film') tiles.push({ film: films.find((f) => f.id === anchor.id)!, x: 0, y: 0 });
  row(middle, 0);
  cut(more, size).forEach((list, i) => row(list, i + 1));
  cut(less, size).forEach((list, i) => row(list, -i - 1));
  return { spec, tiles };
}

/** How far apart two places on the grid are, in tiles. */
export const radius = (p: Pos) => Math.hypot(p.x, p.y * 0.866);

/** The films a view is about: a person's, a kind's or a mood's own. None around a film. */
export const marked = ({ spec: { anchor }, tiles }: FilmMap) => (anchor.kind === 'group' ? tiles.filter((t) => anchor.ids.includes(t.film.id)) : []);

/**
 * Where the view may go: anywhere between the outermost places, across free ones too, and one tile beyond.
 * Returns the function that keeps a position inside.
 */
export function limits(places: Pos[]): (p: Pos) => Pos {
  // Rows are nearer to each other than columns, see radius().
  const flat = (p: Pos) => ({ x: p.x, y: p.y * 0.866 });
  const side = (a: Pos, b: Pos, c: Pos) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const sorted = places.map(flat).sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (points: Pos[]) => {
    const line: Pos[] = [];
    for (const p of points) {
      while (line.length > 1 && side(line.at(-2)!, line.at(-1)!, p) <= 0) line.pop();
      line.push(p);
    }
    return line.slice(0, -1);
  };
  const rim = [...half(sorted), ...half([...sorted].reverse())];
  if (!rim.length) rim.push(sorted[0]);
  return (at) => {
    const p = flat(at);
    if (rim.length > 2 && rim.every((a, i) => side(a, rim[(i + 1) % rim.length], p) >= 0)) return at;
    const near = rim
      .map((a, i) => {
        const b = rim[(i + 1) % rim.length];
        const long = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
        const t = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / long));
        return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
      })
      .reduce((a, b) => (Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a));
    const d = Math.hypot(p.x - near.x, p.y - near.y);
    return d <= 1 ? at : { x: near.x + (p.x - near.x) / d, y: (near.y + (p.y - near.y) / d) / 0.866 };
  };
}

/** The free places of the grid within three rings of a film, with the ring of the nearest film. */
export function freePlaces(map: FilmMap): (Pos & { ring: number })[] {
  const xs = map.tiles.map((t) => t.x);
  const ys = map.tiles.map((t) => t.y);
  // The text tile of a person or a wish is not in the tiles, but its place is taken.
  const text = map.spec.anchor.kind === 'group';
  const places = [];
  for (let y = Math.min(...ys) - 3; y <= Math.max(...ys) + 3; y++)
    for (let x = Math.floor(Math.min(...xs)) - 3 + (y % 2 ? 0.5 : 0); x <= Math.max(...xs) + 3; x++) {
      const d = Math.min(...map.tiles.map((t) => radius({ x: t.x - x, y: t.y - y })));
      if (d > 0.5 && d <= 3.05 && !(text && !x && !y)) places.push({ x, y, ring: Math.ceil(d - 0.05) });
    }
  return places;
}

/** What a window shows without a panel: five places in the middle row, four above and four below. */
const inView = (at: Pos, pan: Pos) => Math.abs(at.x - pan.x) <= 2 && Math.abs(at.y - pan.y) <= 1;

/** Which part of the places that can be seen holds no film. */
export function freePart(map: FilmMap, pan: Pos, clear: (at: Pos, pan: Pos) => boolean = inView): number {
  const places = [-3, -2, -1, 0, 1, 2, 3]
    .flatMap((y) => [-3, -2.5, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3].map((x) => ({ x: pan.x + x, y: pan.y + y })))
    .filter((p) => Number.isInteger(p.x + p.y / 2) && clear(p, pan));
  // The name holds the middle of a person's, a kind's or a mood's map.
  const taken = (p: Pos) => (!p.x && !p.y) || map.tiles.some((t) => t.x === p.x && t.y === p.y);
  return places.filter((p) => !taken(p)).length / (places.length || 1);
}

/**
 * Where a view opens: on its middle, or on the film beside it when almost all films lie to one side.
 * A kind's or a mood's films lie where their comedy and action put them. So it opens on one of them, with at least two thirds as many
 * of them in the first view as the best place has, and with the fewest free places there. If more than a quarter would still be free, on any film.
 * `clear` says whether a place can be seen, in the window and free of the panel and the trail, when the view stands at `pan`.
 * A person's name tile leads to each film, so there the name is enough.
 */
export function opening(map: FilmMap, clear: (at: Pos, pan: Pos) => boolean = inView): Pos {
  const { tiles, spec: { anchor } } = map;
  if (anchor.kind === 'group' && anchor.of !== 'person') {
    const own = marked(map);
    const count = (p: Pos) => own.filter((t) => Math.abs(t.x - p.x) <= 1.5 && Math.abs(t.y - p.y) <= 1 && clear(t, p)).length;
    // Of two films with as many, the one nearer to the name.
    const most = Math.max(...own.map(count));
    const best = (from: Tile[]) =>
      from
        .map((t) => ({ x: t.x, y: t.y, n: count(t) }))
        .filter((p) => p.n * 3 >= most * 2)
        .map((p) => ({ ...p, free: freePart(map, p, clear) }))
        .sort((a, b) => a.free - b.free || b.n - a.n || radius(a) - radius(b))[0];
    const place = best(own);
    const { x, y } = place.free > 0.25 ? best(tiles) : place;
    return { x, y };
  }
  const seen = (p: Pos) => tiles.filter((t) => Math.abs(t.x - p.x) <= 2 && Math.abs(t.y - p.y) <= 1).length;
  const middle = { x: 0, y: 0 };
  // Twelve films stand around the middle where nothing is missing.
  if (seen(middle) >= 9) return middle;
  const best = tiles.filter((t) => radius(t) > 0 && radius(t) <= 1).reduce<Pos>((a, b) => (seen(b) > seen(a) ? b : a), middle);
  return { x: best.x, y: best.y };
}

/** The film in the middle of the window: prompts are read from here, not from the anchor. */
export function tileAt(map: FilmMap, pan: Pos): Tile | undefined {
  const d = (t: Pos) => radius({ x: t.x - pan.x, y: t.y - pan.y });
  return map.tiles.reduce<Tile | undefined>((best, t) => (!best || d(t) < d(best) ? t : best), undefined);
}
