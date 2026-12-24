import { isScale, type Film, type MapSpec, type Nudge, type Pos } from './types';

export interface Place {
  spec: MapSpec;
  pan: Pos;
}

/** The current map and position as the part of a link after "#". */
export function encode({ spec, pan }: Place): string {
  const q = new URLSearchParams();
  if (spec.anchor.kind === 'film') q.set('film', spec.anchor.id);
  else {
    q.set('about', spec.anchor.label);
    q.set('films', spec.anchor.ids.join('.'));
  }
  if (spec.nudges.length) q.set('nudges', spec.nudges.map((n) => (n.dir === 1 ? '' : '-') + n.scale).join('.'));
  if (spec.guesses.length) q.set('guesses', spec.guesses.join('.'));
  q.set('at', `${+pan.x.toFixed(2)}_${+pan.y.toFixed(2)}`);
  return q.toString();
}

/** Reads a link. Returns null when it does not lead to a place in this catalogue. */
export function decode(hash: string, films: Film[]): Place | null {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const known = (list: string | null) => (list ?? '').split('.').filter((id) => films.some((f) => f.id === id));
  const id = q.get('film');
  const ids = known(q.get('films'));
  const label = (q.get('about') ?? '').trim().slice(0, 60);
  let anchor: MapSpec['anchor'];
  if (id && films.some((f) => f.id === id)) anchor = { kind: 'film', id };
  else if (label && ids.length) anchor = { kind: 'group', label, ids };
  else return null;
  const nudges = (q.get('nudges') ?? '').split('.').flatMap((s): Nudge[] => {
    const scale = s.replace(/^-/, '');
    return isScale(scale) ? [{ scale, dir: s.startsWith('-') ? -1 : 1 }] : [];
  });
  const [x, y] = (q.get('at') ?? '').split('_').map(Number);
  const near = (v: number) => (Number.isFinite(v) ? Math.min(6, Math.max(-6, v)) : 0);
  return { spec: { anchor, nudges: nudges.slice(0, 8), guesses: known(q.get('guesses')).slice(0, 3) }, pan: { x: near(x), y: near(y) } };
}
