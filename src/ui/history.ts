import { anchorLabel, nudgeWord, once } from '../core/plan';
import type { Film, MapSpec, Pos } from '../core/types';
import { capital } from './say';

/** "Gladiator, darker". From Home only the directions: "Darker". */
export function stepLabel({ anchor, nudges, home }: MapSpec, films: Film[]) {
  const words = once(nudges).map(nudgeWord);
  return home ? capital(words.join(', ')) || 'Home' : [anchorLabel(anchor, films), ...words].join(', ');
}

export interface Place {
  spec: MapSpec;
  pan: Pos;
  /** Where the view first opened. */
  start: Pos;
  /** The place this map was built from, -1 for Home. */
  from: number;
  /** Taken back with Undo: out of the trail, and there again when the browser's Forward leads to it. */
  undone?: boolean;
}

/** Every map of the visit, in the order they were built. The first is Home. */
export function createHistory(home: MapSpec, currentPan: () => Pos, kept?: { places: Place[]; at: number }) {
  let places: Place[];
  let at: number;
  /** A visit that was kept, or a new one that starts at Home. */
  const load = (visit?: { places: Place[]; at: number }) => {
    places = visit?.places ?? [{ spec: home, pan: { x: 0, y: 0 }, start: { x: 0, y: 0 }, from: -1 }];
    // A visit kept before Home had a mark of its own.
    places[0] = { ...places[0], spec: home };
    at = visit?.at ?? 0;
  };
  load(kept);
  /** The map being left keeps its position. */
  const leave = () => {
    places[at] = { ...places[at], pan: currentPan() };
  };
  return {
    load,
    get places(): readonly Place[] {
      return places;
    },
    /** Which place is shown. */
    get at() {
      return at;
    },
    get current() {
      return places[at];
    },
    /** A new map, built from the current one. */
    push(spec: MapSpec, pan: Pos = { x: 0, y: 0 }) {
      leave();
      at = places.push({ spec, pan, start: pan, from: at }) - 1;
    },
    /** The current map opens here. */
    open(pan: Pos) {
      places[at] = { ...places[at], pan, start: pan };
    },
    /** Another map in the place of the current one, which keeps where it came from. */
    replace(spec: MapSpec, pan: Pos = { x: 0, y: 0 }, start = pan) {
      places[at] = { ...places[at], spec, pan, start };
    },
    /** To a map that is there already, where it was left or at a given place in it. Home always opens in the middle. Nothing is dropped. */
    go(i: number, pan?: Pos) {
      leave();
      at = i;
      places[at] = { ...places[at], undone: false, pan: pan ?? (at ? places[at].pan : { x: 0, y: 0 }) };
    },
    undo() {
      places[at] = { ...places[at], undone: true };
    },
    /** The visit as it stands, to be kept. */
    keep() {
      leave();
      return { places, at };
    },
  };
}
