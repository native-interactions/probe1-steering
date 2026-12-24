import { SCALES, type Film, type FilmMap, type MapSpec, type Pos, type Tile } from './types';

const MAP_SIZE = 60;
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

/** Cuts a sorted list into rows of about the same length, as many as fit the size best. */
function cut<T>(list: T[], size: number): T[][] {
  const n = Math.max(1, Math.round(list.length / size));
  return Array.from({ length: n }, (_, i) => list.slice(Math.round((i * list.length) / n), Math.round(((i + 1) * list.length) / n))).filter((r) => r.length);
}

/**
 * The films closest to the anchor on the hidden scales. All of them are placed, and rows have no holes.
 * Rows are strictly ordered by action. Inside a row films are strictly ordered by comedy and lined up on the anchor:
 * the funnier ones right of the middle, the others left. Between two rows "funnier" holds only roughly.
 */
export function buildMap(spec: MapSpec, films: Film[]): FilmMap {
  const { anchor } = spec;
  const origin = anchorScores(spec, films);
  const [comedy, action] = origin;
  // Runner-ups and a person's or a wish's own films are always among the films of the map.
  const first = (f: Film) => spec.guesses.includes(f.id) || (anchor.kind === 'group' && anchor.ids.includes(f.id));
  const near = films
    .filter((f) => anchor.kind !== 'film' || f.id !== anchor.id)
    .map((film) => ({ film, d: distance(film.scores, origin) - (first(film) ? 1000 : 0) }))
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
        tiles.push({ film, x: 0, y, guess: false });
      }
    }
    right.forEach((film, i) => tiles.push({ film, x: start + i, y, guess: false }));
    left.forEach((film, i) => tiles.push({ film, x: -start - i, y, guess: false }));
  };
  if (anchor.kind === 'film') tiles.push({ film: films.find((f) => f.id === anchor.id)!, x: 0, y: 0, guess: false });
  row(middle, 0);
  cut(more, size).forEach((list, i) => row(list, i + 1));
  cut(less, size).forEach((list, i) => row(list, -i - 1));
  for (const t of tiles) t.guess = spec.guesses.includes(t.film.id) && !(t.x === 0 && t.y === 0);
  return { spec, tiles };
}

/** The film in the middle of the window: prompts are read from here, not from the anchor. */
export function tileAt(map: FilmMap, pan: Pos): Tile | undefined {
  const d = (t: Pos) => Math.hypot(t.x - pan.x, (t.y - pan.y) * 0.866);
  return map.tiles.reduce<Tile | undefined>((best, t) => (!best || d(t) < d(best) ? t : best), undefined);
}
