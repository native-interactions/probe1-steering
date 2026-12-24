import { anchorLabel, nudgeWord } from '../core/plan';
import type { Film, MapSpec, Pos } from '../core/types';

export const stepLabel = (spec: MapSpec, films: Film[]) =>
  [anchorLabel(spec.anchor, films), ...spec.nudges.map(nudgeWord)].join(' · ');

export interface Place {
  spec: MapSpec;
  pan: Pos;
}

/** The list of steps. The first is always Home. In memory only. */
export function createHistory(home: MapSpec, currentPan: () => Pos) {
  const first = (): Place => ({ spec: home, pan: { x: 0, y: 0 } });
  let steps = [first()];
  return {
    get steps(): readonly Place[] {
      return steps;
    },
    get current() {
      return steps[steps.length - 1];
    },
    /** A new step. The one being left keeps its position. */
    push(spec: MapSpec, pan: Pos = { x: 0, y: 0 }) {
      steps[steps.length - 1] = { ...steps[steps.length - 1], pan: currentPan() };
      steps.push({ spec, pan });
    },
    /** Back to step i. The later ones are dropped. */
    to(i: number) {
      steps = steps.slice(0, Math.max(0, i) + 1);
    },
    /** Only Home is left. */
    reset() {
      steps = [first()];
    },
  };
}
