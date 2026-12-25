/** Order of the nine scores of a film. The first two are the visible axes. */
export const SCALES = ['comedy', 'action', 'dark', 'romantic', 'tense', 'strange', 'warm', 'fast', 'grand'] as const;
export type Scale = (typeof SCALES)[number];
export const isScale = (s: unknown): s is Scale => SCALES.includes(s as Scale);

export interface Film {
  id: string;
  title: string;
  year: number;
  runtime: number | null;
  director: string;
  cast: string[];
  overview: string;
  /** TMDB image path, or null: the colour tile is shown. */
  picture: string | null;
  /** True when the picture already carries the film's title. */
  titled: boolean;
  /** YouTube key. */
  trailer: string | null;
  /** TMDB's genres and keywords: what a film is about, beside how it feels. */
  genres: string[];
  keywords: string[];
  scores: number[];
}

export interface Nudge {
  scale: Scale;
  dir: 1 | -1;
}

/** A film, or a text (person, category, mood) that sits at the average of its films. */
export type Anchor = { kind: 'film'; id: string } | { kind: 'group'; of: 'person' | 'category' | 'mood'; label: string; ids: string[] };

/** Everything a map depends on. The same spec always gives the same map. */
export interface MapSpec {
  anchor: Anchor;
  nudges: Nudge[];
  /** Home, or a direction asked for there. Nobody has asked for its film, so nothing marks it as what the view is about. */
  home?: true;
}

/** Position on the grid: x in tiles (half steps in odd rows), y in rows, up is positive. */
export interface Pos {
  x: number;
  y: number;
}

export interface Tile extends Pos {
  film: Film;
}

export interface FilmMap {
  spec: MapSpec;
  /** Without a film anchor the centre holds a text tile and no entry here. */
  tiles: Tile[];
}

/** What a prompt was understood as. Comes from the relay or from the plain search. */
export interface Reading {
  kind: 'film' | 'person' | 'category' | 'mood' | 'nudge' | 'none';
  /** False when it is a guess: it then waits for the visitor's yes. */
  sure: boolean;
  /** Short name for the breadcrumb and the text tile. */
  label: string;
  /** Film: best match first, then up to three runner-ups. Person, category, mood: the films it fits. */
  films: string[];
  nudges: Nudge[];
}

/** What happens after a prompt: the view moves, or the films change. */
export type Move = { do: 'pan'; to: Pos } | { do: 'map'; spec: MapSpec; pan?: Pos };
