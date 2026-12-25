import { anchorScores, buildMap, marked, radius, tileAt } from './map';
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

/** Where a move ends, so that a nudge never leads into the empty: at most the last film of the map, and of the row it lands in. */
function within(map: FilmMap, from: Pos, to: Pos): Pos {
  const keep = (v: number, all: number[]) => Math.min(Math.max(...all), Math.max(Math.min(...all), v));
  const ys = map.tiles.map((t) => t.y);
  const y = keep(to.y, [...ys, from.y]);
  const row = keep(Math.round(y), ys);
  // The text tile of a person or a wish holds the middle of its row.
  const xs = [...map.tiles.filter((t) => t.y === row).map((t) => t.x), ...(row ? [] : [0])];
  return { x: keep(to.x, to.y === from.y ? [...xs, from.x] : xs), y };
}

/**
 * The way to a person's, a kind's or a mood's films. They lie where their comedy and action put them. A person's name tile
 * leads to each of them, so the view opens there. For the others it opens at the nearest film when none would be in the first view.
 */
export function toGroup(of: 'person' | 'category' | 'mood', label: string, ids: string[], films: Film[]): Extract<Move, { do: 'map' }> {
  const spec: MapSpec = { anchor: { kind: 'group', of, label, ids }, nudges: [] };
  const own = marked(buildMap(spec, films)).sort((a, b) => radius(a) - radius(b));
  if (of === 'person' || !own.length || own.some((t) => Math.abs(t.x) <= 2 && Math.abs(t.y) <= 1)) return { do: 'map', spec };
  return { do: 'map', spec, pan: { x: own[0].x, y: own[0].y } };
}

const isVisible = (n: Nudge) => VISIBLE.includes(n.scale);
const between = (a: Pos, b: Pos) => radius({ x: a.x - b.x, y: a.y - b.y });

/** The directions on hidden qualities that cannot go further: the same films would come back. */
export function spent(nudges: Nudge[], map: FilmMap, films: Film[]): Nudge[] {
  const now = anchorScores(map.spec, films);
  const held = (m: FilmMap) => m.tiles.map((t) => t.film.id).sort().join();
  return nudges.filter(
    (n) =>
      !isVisible(n) &&
      (now[SCALES.indexOf(n.scale)] === (n.dir === 1 ? 99 : 0) || held(buildMap({ ...map.spec, nudges: [...map.spec.nudges, n] }, films)) === held(map)),
  );
}

/** One of the eighteen direction words, or several of them, read without the model. */
export function readDirections(prompt: string): Reading | null {
  const words = prompt.toLowerCase().replace(/[.!]+$/, '').split(/\s*(?:,|\band\b|\bbut\b)\s*/).filter(Boolean);
  const nudges = words.map((w) => SCALES.flatMap((scale) => ([1, -1] as const).map((dir) => ({ scale, dir }))).find((n) => nudgeWord(n) === w.trim()));
  return nudges.length && nudges.every((n) => n !== undefined) ? { kind: 'nudge', sure: true, label: '', films: [], nudges } : null;
}

/** "Funnier" and "more action" move the view. With marked films to the next of those that way. Null when nothing is left there. */
function onward(map: FilmMap, wanted: Nudge[], at: Pos, further: (t: Tile) => boolean): Pos | null {
  const along = (p: Pos, n: Nudge) => n.dir * (n.scale === 'comedy' ? p.x - at.x : p.y - at.y);
  if (map.spec.anchor.kind === 'group') {
    const next = marked(map).filter((t) => further(t) && wanted.every((n) => along(t, n) > 0.25));
    return next.length ? next.reduce((a, b) => (between(b, at) < between(a, at) ? b : a)) : null;
  }
  const to = within(map, at, moved(at, wanted));
  return between(to, at) < 0.25 ? null : to;
}

const moved = (at: Pos, wanted: Nudge[]): Pos => {
  const shift = (scale: string) => wanted.filter((n) => n.scale === scale).reduce((sum, n) => sum + n.dir * NUDGE_TILES, 0);
  return { x: at.x + shift('comedy'), y: at.y + shift('action') };
};

/** Turns a reading into what will happen. Null when there is nothing to do, or nothing is left that way. */
export function plan(reading: Reading, map: FilmMap, at: Pos, films: Film[]): Move | null {
  if (reading.kind === 'none') return null;
  if (reading.kind === 'nudge') {
    const over = spent(reading.nudges, map, films);
    const hidden = reading.nudges.filter((n) => !isVisible(n) && !over.includes(n));
    const visible = reading.nudges.filter(isVisible);
    if (hidden.length) {
      const spec: MapSpec = { anchor: map.spec.anchor, nudges: [...map.spec.nudges, ...hidden] };
      // "Funnier but slower" does both: slower films, seen from their funnier side.
      return visible.length ? { do: 'map', spec, pan: within(buildMap(spec, films), { x: 0, y: 0 }, moved({ x: 0, y: 0 }, visible)) } : { do: 'map', spec };
    }
    if (!visible.length) return null;
    const middle = tileAt(map, at);
    // On the name tile or beside the films there is no film to compare with, so it is the anchor.
    const now = middle && between(middle, at) < 0.5 ? middle.film.scores : anchorScores({ ...map.spec, nudges: [] }, films);
    const further = (t: Tile) => visible.every((n) => n.dir * (t.film.scores[SCALES.indexOf(n.scale)] - now[SCALES.indexOf(n.scale)]) > 0);
    const to = onward(map, visible, at, further);
    if (to) return { do: 'pan', to: { x: to.x, y: to.y } };
    const spec: MapSpec = { anchor: map.spec.anchor, nudges: [...map.spec.nudges, ...visible] };
    const next = buildMap(spec, films).tiles.filter(further);
    if (!next.length) return null;
    const { x, y } = next.reduce((a, b) => (radius(b) < radius(a) ? b : a));
    return { do: 'map', spec, pan: { x, y } };
  }
  const known = reading.films.filter((id) => films.some((f) => f.id === id));
  if (!known.length) return null;
  if (reading.kind === 'film') return { do: 'map', spec: { anchor: { kind: 'film', id: known[0] }, nudges: [] } };
  return toGroup(reading.kind, reading.label, known, films);
}

export const sameSpec = (a: MapSpec, b: MapSpec) => JSON.stringify(a) === JSON.stringify(b);
