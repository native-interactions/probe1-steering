import { isScale, type Film, type MapSpec } from '../core/types';
import type { Place } from './history';
import type { Turn } from './prompt';

const KEY = 'probe1-visit';

export interface Visit {
  places: Place[];
  at: number;
  turns: Turn[];
  /** Which chat of this tab it is. Missing in a visit kept before there was "New chat". */
  chat?: number;
  /** Whether the conversation was open. */
  open?: boolean;
}

/** Kept in this browser tab until it is closed. Nothing is sent anywhere. */
export function keepVisit(visit: Visit) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(visit));
  } catch {
    // Storage can be switched off or full. The visit then lasts until the page is left.
  }
}

/** The visit so far, or null when there is none, or when it does not fit the films any more. */
export function readVisit(films: Film[]): Visit | null {
  const ids = new Set(films.map((f) => f.id));
  const fits = ({ anchor, nudges }: MapSpec) =>
    (anchor.kind === 'film' ? ids.has(anchor.id) : anchor.ids.length > 0 && anchor.ids.every((id) => ids.has(id))) && nudges.every((n) => isScale(n.scale));
  try {
    const visit = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Visit | null;
    return visit && visit.places[visit.at] && Array.isArray(visit.turns) && visit.places.every((p) => fits(p.spec) && Number.isFinite(p.pan.x + p.pan.y)) ? visit : null;
  } catch {
    return null;
  }
}
