import { anchorLabel, nudgeWord } from '../core/plan';
import type { Film, MapSpec, Pos } from '../core/types';

export const stepLabel = (spec: MapSpec, films: Film[]) =>
  [anchorLabel(spec.anchor, films), ...spec.nudges.map(nudgeWord)].join(' · ');

export interface Place {
  spec: MapSpec;
  pan: Pos;
  /** The place this map was built from, -1 for Home. */
  from: number;
}

/** Every map of the visit, in the order they were built. The first is Home. In memory only. */
export function createHistory(home: MapSpec, currentPan: () => Pos) {
  const places: Place[] = [{ spec: home, pan: { x: 0, y: 0 }, from: -1 }];
  let at = 0;
  /** The map being left keeps its position. */
  const leave = () => {
    places[at] = { ...places[at], pan: currentPan() };
  };
  return {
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
    /** The places from Home to the current one. */
    get chain() {
      const chain: number[] = [];
      for (let i = at; i >= 0; i = places[i].from) chain.unshift(i);
      return chain;
    },
    /** A new map, built from the current one. */
    push(spec: MapSpec, pan: Pos = { x: 0, y: 0 }) {
      leave();
      at = places.push({ spec, pan, from: at }) - 1;
    },
    /** To a map that is there already. Nothing is dropped. */
    go(i: number) {
      leave();
      at = i;
    },
  };
}
