import { anchorScores, tileAt } from './map';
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

const closestTo = (scores: number[], tiles: Tile[]) => {
  const d = (t: Tile) => Math.hypot(...scores.map((v, i) => v - t.film.scores[i]));
  return tiles.reduce((a, b) => (d(b) < d(a) ? b : a));
};
const pan = (t: Tile): Move => ({ do: 'pan', to: { x: t.x, y: t.y }, toward: t.film.title });

/** The last tile of the map in a direction, so that a nudge never leads into the empty. */
function within(map: FilmMap, to: Pos): Pos {
  const xs = map.tiles.map((t) => t.x);
  const ys = map.tiles.map((t) => t.y);
  const cap = (v: number, all: number[]) => Math.min(Math.max(...all, 0), Math.max(Math.min(...all, 0), v));
  return { x: cap(to.x, xs), y: cap(to.y, ys) };
}

/**
 * Turns a reading into what will happen and the other choice. Nothing here moves anything.
 * Working on the current map is the default. A new map is built when the answer lies off it or when the prompt narrows.
 * Returns null when there is nothing to do.
 */
export function plan(reading: Reading, map: FilmMap, at: Pos, films: Film[]): { first: Move; other: Move } | null {
  if (reading.kind === 'nudge') {
    if (!reading.nudges.length) return null;
    const hidden = reading.nudges.filter((n) => !VISIBLE.includes(n.scale));
    const shift = (scale: string) =>
      reading.nudges.filter((n) => n.scale === scale).reduce((sum, n) => sum + n.dir * NUDGE_TILES, 0);
    if (!hidden.length) {
      const middle = tileAt(map, at);
      const first: Move = {
        do: 'pan',
        to: within(map, { x: at.x + shift('comedy'), y: at.y + shift('action') }),
        toward: reading.nudges.map(nudgeWord).join(', '),
      };
      return middle ? { first, other: { do: 'map', spec: { anchor: { kind: 'film', id: middle.film.id }, nudges: [], guesses: [] } } } : null;
    }
    const spec: MapSpec = { anchor: map.spec.anchor, nudges: [...map.spec.nudges, ...hidden], guesses: [] };
    const i = SCALES.indexOf(hidden[0].scale);
    const most = map.tiles.reduce((a, b) => (hidden[0].dir * (b.film.scores[i] - a.film.scores[i]) > 0 ? b : a));
    // "Funnier but slower" does both: a slower map, seen from its funnier side.
    const both = reading.nudges.length > hidden.length;
    const first: Move = both ? { do: 'map', spec, pan: { x: shift('comedy'), y: shift('action') } } : { do: 'map', spec };
    return { first, other: pan(most) };
  }

  const known = reading.films.filter((id) => films.some((f) => f.id === id));
  if (!known.length) return null;
  const onMap = known.map((id) => map.tiles.find((t) => t.film.id === id)).filter((t) => t !== undefined);

  if (reading.kind === 'film' || reading.kind === 'none') {
    const spec: MapSpec = { anchor: { kind: 'film', id: known[0] }, nudges: [], guesses: reading.sure ? [] : known.slice(1, 4) };
    const rebuild: Move = { do: 'map', spec };
    const there = map.tiles.find((t) => t.film.id === known[0]);
    if (there) return { first: pan(there), other: rebuild };
    return { first: rebuild, other: pan(closestTo(anchorScores(spec, films), map.tiles)) };
  }

  const spec: MapSpec = { anchor: { kind: 'group', label: reading.label, ids: known }, nudges: [], guesses: [] };
  const rebuild: Move = { do: 'map', spec };
  const stay = pan(onMap[0] ?? closestTo(anchorScores(spec, films), map.tiles));
  // Persons and categories narrow, so they always get their own map.
  if (reading.kind === 'mood' && onMap.length > known.length / 2) return { first: stay, other: rebuild };
  return { first: rebuild, other: stay };
}
