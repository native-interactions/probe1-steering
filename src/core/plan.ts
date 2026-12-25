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
/** Asked twice a direction goes further, but it is named once. */
export const once = (nudges: Nudge[]) => nudges.filter((n, i) => nudges.findIndex((m) => sameNudge(m, n)) === i);
export const sameNudge = (a: Nudge, b: Nudge) => a.scale === b.scale && a.dir === b.dir;

export const anchorLabel = (anchor: Anchor, films: Film[]) =>
  anchor.kind === 'film' ? (films.find((f) => f.id === anchor.id)?.title ?? '') : anchor.label;

/** What a free place beside the films says: it names a film, and more films like that one can be asked for. */
export function edge(map: FilmMap, at: Pos): { film: Film; text: string; button: boolean } {
  const { tiles, spec } = map;
  const ys = tiles.map((t) => t.y);
  const top = Math.max(...ys);
  const bottom = Math.min(...ys);
  // The film beside it: in the same row, or in the row it lies above or below.
  const row = tiles.filter((t) => t.y === Math.min(top, Math.max(bottom, at.y)));
  const more = at.y > top ? 1 : at.y < bottom ? -1 : 0;
  // Beside a row the next film. Above and below, films of the row differ in action, so only its outermost one makes the sentence true.
  const { film } = row.reduce((a, b) => ((more ? more * (b.film.scores[1] - a.film.scores[1]) > 0 : Math.abs(b.x - at.x) < Math.abs(a.x - at.x)) ? b : a));
  const words = more > 0 ? 'has more action' : more < 0 ? 'has less action' : at.x > Math.max(...row.map((t) => t.x)) ? 'is funnier' : 'is more serious';
  return {
    film,
    text: `Nothing here ${words} than ${film.title}${/[.!?]$/.test(film.title) ? '' : '.'}`,
    // Without nudges the films around the anchor are the ones already here.
    button: spec.anchor.kind !== 'film' || spec.anchor.id !== film.id || spec.nudges.length > 0,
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

/** Whether a direction cannot go further from what a view is built around: the same films would come back. */
export function isSpent(n: Nudge, map: FilmMap, films: Film[]): boolean {
  const held = (m: FilmMap) => m.tiles.map((t) => t.film.id).sort().join();
  return anchorScores(map.spec, films)[SCALES.indexOf(n.scale)] === (n.dir === 1 ? 99 : 0) || held(buildMap({ ...map.spec, nudges: [...map.spec.nudges, n] }, films)) === held(map);
}

/** The directions on hidden qualities that cannot go further. Funnier and more action move the view first. */
export const spent = (nudges: Nudge[], map: FilmMap, films: Film[]) => nudges.filter((n) => !isVisible(n) && isSpent(n, map, films));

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
