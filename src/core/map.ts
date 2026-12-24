import { SCALES, type Film, type FilmMap, type MapSpec, type Pos, type Tile } from './types';

const MAP_SIZE = 60;
const POOL = 200;
const COLS = 5;
const ROWS = 4;
/** How far one nudge shifts the anchor on a hidden scale. */
export const NUDGE_STEP = 40;

const HIDDEN = SCALES.map((_, i) => i).slice(2);
const clamp = (v: number) => Math.min(99, Math.max(0, v));

const distance = (a: number[], b: number[]) => Math.hypot(...HIDDEN.map((i) => a[i] - b[i]));

/** The nine values the map is measured from: the anchor's, shifted by its nudges. */
export function anchorScores(spec: MapSpec, films: Film[]): number[] {
  const { anchor } = spec;
  const members = films.filter((f) => (anchor.kind === 'film' ? f.id === anchor.id : anchor.ids.includes(f.id)));
  if (!members.length) throw new Error('Anchor has no films in the catalogue');
  const scores = SCALES.map((_, i) => members.reduce((sum, f) => sum + f.scores[i], 0) / members.length);
  for (const n of spec.nudges) {
    const i = SCALES.indexOf(n.scale);
    scores[i] = clamp(scores[i] + n.dir * NUDGE_STEP);
  }
  return scores;
}

/** Where a value falls between the anchor (0) and the end of the scale (steps), by order and not by amount. */
function ranker(values: number[], origin: number, steps: number) {
  const above = values.filter((v) => v > origin);
  const below = values.filter((v) => v < origin);
  return (v: number) => {
    if (v === origin) return 0;
    const sign = v > origin ? 1 : -1;
    const side = v > origin ? above : below;
    const nearer = side.filter((o) => sign * (v - o) > 0).length + side.filter((o) => o === v).length / 2;
    return sign * (nearer / Math.max(1, side.length / (steps + 0.5)));
  };
}

/** Grid places from the middle outward. Odd rows are shifted by half a tile. */
const PLACES: Pos[] = (() => {
  const places: Pos[] = [];
  for (let y = -ROWS; y <= ROWS; y++) {
    const shift = Math.abs(y) % 2 ? 0.5 : 0;
    for (let x = -COLS - shift; x <= COLS + shift; x++) if (x || y) places.push({ x, y });
  }
  const r = (p: Pos) => Math.hypot(p.x, p.y * 0.866);
  return places.sort((a, b) => r(a) - r(b) || b.y - a.y || a.x - b.x);
})();

/**
 * Direction is truthful: a film one tile or more further right is never less funny,
 * a film in a higher row never has less action. Beside the anchor this holds from half a tile.
 */
function fits(film: Film, p: Pos, placed: Tile[], origin: number[]): boolean {
  const [c, a] = film.scores;
  if ((p.x > 0 && c < origin[0]) || (p.x < 0 && c > origin[0])) return false;
  if ((p.y > 0 && a < origin[1]) || (p.y < 0 && a > origin[1])) return false;
  return placed.every((t) => {
    const [tc, ta] = t.film.scores;
    if (p.x - t.x >= 1 && c < tc) return false;
    if (t.x - p.x >= 1 && c > tc) return false;
    if (p.y > t.y && a < ta) return false;
    if (p.y < t.y && a > ta) return false;
    return true;
  });
}

/** The films closest to the anchor on the hidden scales, laid out by comedy and action. */
export function buildMap(spec: MapSpec, films: Film[]): FilmMap {
  const { anchor } = spec;
  const origin = anchorScores(spec, films);
  const tiles: Tile[] = [];
  if (anchor.kind === 'film') {
    tiles.push({ film: films.find((f) => f.id === anchor.id)!, x: 0, y: 0, guess: false });
  }
  const isMember = (f: Film) => anchor.kind === 'group' && anchor.ids.includes(f.id);
  const pool = films
    .filter((f) => anchor.kind !== 'film' || f.id !== anchor.id)
    .map((film) => ({ film, d: distance(film.scores, origin) - (isMember(film) ? 1000 : 0) }))
    .sort((a, b) => a.d - b.d || (a.film.id < b.film.id ? -1 : 1))
    .slice(0, POOL);

  const rankX = ranker(pool.map((p) => p.film.scores[0]), origin[0], COLS);
  const rankY = ranker(pool.map((p) => p.film.scores[1]), origin[1], ROWS);
  const candidates = pool.map(({ film }) => ({ film, x: rankX(film.scores[0]), y: rankY(film.scores[1]) }));

  const taken = new Set<string>();
  const put = (film: Film, p: Pos, guess: boolean) => {
    tiles.push({ film, x: p.x, y: p.y, guess });
    taken.add(film.id);
  };
  const free = (p: Pos) => !tiles.some((t) => t.x === p.x && t.y === p.y);

  for (const id of spec.guesses) {
    const film = films.find((f) => f.id === id);
    if (!film || taken.has(id) || (anchor.kind === 'film' && id === anchor.id)) continue;
    const place = PLACES.find((p) => free(p) && fits(film, p, tiles, origin));
    if (place) put(film, place, true);
  }
  // A person's or a mood's own films always get a place, as close to the middle as is truthful.
  const reach = (c: Pos) => Math.hypot(c.x, c.y);
  for (const c of candidates.filter((c) => isMember(c.film) && !taken.has(c.film.id)).sort((a, b) => reach(a) - reach(b))) {
    const place = PLACES.find((p) => free(p) && fits(c.film, p, tiles, origin));
    if (place) put(c.film, place, false);
  }
  // First the films that belong at a place by their rank, then any that is truthful there, so that no gaps stay near the middle.
  for (const reachable of [1, Infinity]) {
    for (const p of PLACES) {
      if (tiles.length >= MAP_SIZE) break;
      if (!free(p)) continue;
      const next = candidates.find(
        (c) =>
          !taken.has(c.film.id) &&
          Math.abs(c.x - p.x) <= reachable &&
          Math.abs(c.y - p.y) <= reachable &&
          fits(c.film, p, tiles, origin),
      );
      if (next) put(next.film, p, false);
    }
  }
  return { spec, tiles };
}

/** The film in the middle of the window: prompts are read from here, not from the anchor. */
export function tileAt(map: FilmMap, pan: Pos): Tile | undefined {
  const d = (t: Pos) => Math.hypot(t.x - pan.x, (t.y - pan.y) * 0.866);
  return map.tiles.reduce<Tile | undefined>((best, t) => (!best || d(t) < d(best) ? t : best), undefined);
}
