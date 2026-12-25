import { describe, expect, it } from 'vitest';
import type { MapSpec } from '../core/types';
import { createHistory } from './history';

const spec = (id: string): MapSpec => ({ anchor: { kind: 'film', id }, nudges: [] });

describe('history', () => {
  it('keeps every map, where it came from, and where each was left', () => {
    let pan = { x: 0, y: 0 };
    const steps = createHistory(spec('home'), () => pan);
    pan = { x: 1, y: 0 };
    steps.push(spec('a'));
    pan = { x: 2, y: 0 };
    steps.push(spec('b'));
    pan = { x: 3, y: 0 };
    steps.go(1);
    expect(steps.current).toMatchObject({ from: 0, pan: { x: 2, y: 0 } });
    pan = { x: 4, y: 0 };
    steps.go(0);
    // Home alone opens in the middle.
    expect(steps.current.pan).toEqual({ x: 0, y: 0 });
    pan = { x: 5, y: 0 };
    steps.push(spec('c'));
    expect([steps.places.length, steps.at, steps.current.from]).toEqual([4, 3, 0]);
    expect(steps.places.map((p) => p.pan.x)).toEqual([5, 4, 3, 0]);
    // A direction asked again: another map in the same place, which came from the same one.
    steps.replace(spec('d'), { x: 6, y: 0 });
    expect(steps.current).toEqual({ spec: spec('d'), pan: { x: 6, y: 0 }, start: { x: 6, y: 0 }, from: 0 });
    steps.open({ x: 7, y: 0 });
    expect([steps.places.length, steps.at]).toEqual([4, 3]);
    // Taken back it leaves the trail, and it is there again when Forward leads to it.
    steps.undo();
    steps.go(0);
    expect(steps.places[3].undone).toBe(true);
    steps.go(3);
    expect(steps.places[3].undone).toBe(false);
    // Where it was left changes, where it first opened does not.
    expect(steps.current).toMatchObject({ pan: { x: 5, y: 0 }, start: { x: 7, y: 0 } });
  });
});
