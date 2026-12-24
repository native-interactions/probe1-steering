import { anchorScores, buildMap, radius, tileAt } from './map';
import { SCALES, type Anchor, type Film, type FilmMap, type MapSpec, type Move, type Nudge, type Pos, type Reading, type Tile } from './types';

const VISIBLE = ['comedy', 'action'];
/** How far "funnier" or "more action" moves the view. */
const NUDGE_TILES = 2;

/** The scale at work as a word: "darker", "less strange". */
const MORE: Record<string, [string, string]> = {
  comedy: ['funnier', 'more serious'],
  action: ['more action', 'less action'],
  dark: ['darker', 'lighter'],
  romantic: ['more romantic', 'less romantic'],
  tense: ['more tense', 'calmer'],
  strange: ['stranger', 'less strange'],
  warm: ['warmer', 'colder'],
  fast: ['faster', 'slower'],
  grand: ['grander', 'smaller'],
};
export const nudgeWord = (n: Nudge) => MORE[n.scale][n.dir === 1 ? 0 : 1];

export const anchorLabel = (anchor: Anchor, films: Film[]) =>
  anchor.kind === 'film' ? (films.find((f) => f.id === anchor.id)?.title ?? '') : anchor.label;

/** What the end of the map says at a free place beside it, and the film a new map can be built around. */
export function edge(map: FilmMap, at: Pos, films: Film[]): { film: Film; text: string; button: boolean } {
  const { tiles, spec } = map;
  const ys = tiles.map((t) => t.y);
  const row = tiles.filter((t) => t.y === at.y);
  const side =
    at.y > Math.max(...ys) ? 'top' : at.y < Math.min(...ys) ? 'bottom' : at.x > Math.max(...row.map((t) => t.x)) ? 'right' : 'left';
  const [i, dir, words] = (
    {
      right: [0, 1, 'is funnier than'],
      left: [0, -1, 'is more serious than'],
      top: [1, 1, 'has more action than'],
      bottom: [1, -1, 'has less action than'],
    } as const
  )[side];
  const further = (a: Tile, b: Tile) => (i ? dir * (b.film.scores[i] - a.film.scores[i]) : dir * (b.x - a.x));
  const { film } = (i ? tiles : row).reduce((a, b) => (further(a, b) > 0 ? b : a));
  const { anchor } = spec;
  const name = anchorLabel(anchor, films);
  // Only a row's end can be passed elsewhere on the map: rows are ordered by comedy, not the whole map.
  const elsewhere = tiles.some((t) => dir * (t.film.scores[i] - film.scores[i]) > 0);
  const start = elsewhere ? 'With this much action, nothing' : 'Nothing';
  const self = anchor.kind === 'film' && anchor.id === film.id;
  return {
    film,
    text: `${start} around ${self ? 'it' : name} ${words} ${film.title}${/[.!?]$/.test(film.title) ? '' : '.'}`,
    // Without nudges a new map around the anchor is the same map.
    button: !self || spec.nudges.length > 0,
  };
}

const closestTo = (scores: number[], tiles: Tile[]) => {
  const d = (t: Tile) => Math.hypot(...scores.map((v, i) => v - t.film.scores[i]));
  return tiles.reduce((a, b) => (d(b) < d(a) ? b : a));
};
const pan = (t: Tile): Move => ({ do: 'pan', to: { x: t.x, y: t.y }, toward: t.film.title });

/** Where a move ends, so that a nudge never leads into the empty: at most the last film of the map, and of the row it lands in. */
function within(map: FilmMap, from: Pos, to: Pos): Pos {
  const between = (v: number, all: number[]) => Math.min(Math.max(...all), Math.max(Math.min(...all), v));
  const ys = map.tiles.map((t) => t.y);
  const y = between(to.y, [...ys, from.y]);
  const row = between(Math.round(y), ys);
  // The text tile of a person or a wish holds the middle of its row.
  const xs = [...map.tiles.filter((t) => t.y === row).map((t) => t.x), ...(row ? [] : [0])];
  return { x: between(to.x, to.y === from.y ? [...xs, from.x] : xs), y };
}

/**
 * The way to a person's, a kind's or a wish's map. Its films lie where their comedy and action put them. When none of them
 * would be in the first view, the view opens at the one nearest to the middle.
 */
export function toGroup(label: string, ids: string[], films: Film[]): Extract<Move, { do: 'map' }> {
  const spec: MapSpec = { anchor: { kind: 'group', label, ids }, nudges: [], guesses: [] };
  const own = buildMap(spec, films).tiles.filter((t) => ids.includes(t.film.id)).sort((a, b) => radius(a) - radius(b));
  if (!own.length || own.some((t) => Math.abs(t.x) <= 2 && Math.abs(t.y) <= 1)) return { do: 'map', spec };
  return { do: 'map', spec, pan: { x: own[0].x, y: own[0].y } };
}

/** True when a move would change nothing the visitor can see. The page then says so in place of announcing it. */
export const leadsNowhere = (move: Move, map: FilmMap, at: Pos) =>
  move.do === 'pan' ? Math.hypot(move.to.x - at.x, move.to.y - at.y) < 0.25 : JSON.stringify(move.spec) === JSON.stringify(map.spec);

/** The nudges that cannot go further: the map's middle is at the end of that scale, or so near it that the same films would come back. */
export function spent(nudges: Nudge[], map: FilmMap, films: Film[]): Nudge[] {
  const now = anchorScores(map.spec, films);
  const held = (m: FilmMap) => m.tiles.map((t) => t.film.id).sort().join();
  return nudges.filter(
    (n) =>
      !VISIBLE.includes(n.scale) &&
      (now[SCALES.indexOf(n.scale)] === (n.dir === 1 ? 99 : 0) || held(buildMap({ ...map.spec, nudges: [...map.spec.nudges, n] }, films)) === held(map)),
  );
}

/**
 * Turns a reading into what will happen and the other choice. Nothing here moves anything.
 * Working on the current map is the default. A new map is built when the answer lies off it or when the prompt narrows.
 * Returns null when there is nothing to do.
 */
export function plan(reading: Reading, map: FilmMap, at: Pos, films: Film[]): { first: Move; other: Move } | null {
  if (reading.kind === 'nudge') {
    if (!reading.nudges.length) return null;
    const over = spent(reading.nudges, map, films);
    const hidden = reading.nudges.filter((n) => !VISIBLE.includes(n.scale) && !over.includes(n));
    const visible = reading.nudges.filter((n) => VISIBLE.includes(n.scale));
    const shift = (scale: string) =>
      reading.nudges.filter((n) => n.scale === scale).reduce((sum, n) => sum + n.dir * NUDGE_TILES, 0);
    if (!hidden.length) {
      const middle = tileAt(map, at);
      const first: Move = {
        do: 'pan',
        to: within(map, at, { x: at.x + shift('comedy'), y: at.y + shift('action') }),
        toward: visible.map(nudgeWord).join(', '),
      };
      return middle ? { first, other: { do: 'map', spec: { anchor: { kind: 'film', id: middle.film.id }, nudges: [], guesses: [] } } } : null;
    }
    const spec: MapSpec = { anchor: map.spec.anchor, nudges: [...map.spec.nudges, ...hidden], guesses: [] };
    const i = SCALES.indexOf(hidden[0].scale);
    const most = map.tiles.reduce((a, b) => (hidden[0].dir * (b.film.scores[i] - a.film.scores[i]) > 0 ? b : a));
    // "Funnier but slower" does both: a slower map, seen from its funnier side.
    const both = visible.length > 0;
    const first: Move = both ? { do: 'map', spec, pan: within(buildMap(spec, films), { x: 0, y: 0 }, { x: shift('comedy'), y: shift('action') }) } : { do: 'map', spec };
    return { first, other: pan(most) };
  }

  const known = reading.films.filter((id) => films.some((f) => f.id === id));
  if (!known.length) return null;
  const onMap = known.map((id) => map.tiles.find((t) => t.film.id === id)).filter((t) => t !== undefined);

  if (reading.kind === 'film' || reading.kind === 'none') {
    const spec: MapSpec = { anchor: { kind: 'film', id: known[0] }, nudges: [], guesses: known.slice(1, 4) };
    const rebuild: Move = { do: 'map', spec };
    const there = map.tiles.find((t) => t.film.id === known[0]);
    if (there) return { first: pan(there), other: rebuild };
    return { first: rebuild, other: pan(closestTo(anchorScores(spec, films), map.tiles)) };
  }

  const rebuild = toGroup(reading.label, known, films);
  const stay = pan(onMap[0] ?? closestTo(anchorScores(rebuild.spec, films), map.tiles));
  // Persons and categories narrow, so they always get their own map.
  if (reading.kind === 'mood' && onMap.length > known.length / 2) return { first: stay, other: rebuild };
  return { first: rebuild, other: stay };
}
