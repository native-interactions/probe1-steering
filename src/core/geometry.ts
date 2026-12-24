import type { Pos } from './types';

/**
 * Tile sizes and places, measured on Felix's Home frame (1280 px wide).
 * Middle tile 380 px, its six neighbours 280, all others 220, gaps 40 everywhere, 16:9.
 * Between those points everything is blended, so tiles grow and shrink while the map is panned.
 */
const FRAME = 1280;
const PITCH_X = 260;
const PITCH_Y = 164;
/** Pointer travel that brings the next tile to the middle. */
export const STEP_X = 370;
export const STEP_Y = 225;

type Curve = [number, number][];
/** Straight lines between points, constant after the last one. */
const along = (points: Curve, v: number): number => {
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x0, y0] = points[i - 1];
    if (v <= x1) return y0 + ((y1 - y0) * (v - x0)) / (x1 - x0);
  }
  return points[points.length - 1][1];
};

// Fitted to the measured frame: every tile within 9 px of the drawing, at least 14 px apart at any point of a pan.
const SIZE: Curve = [[0, 380], [0.5, 327], [1, 280], [1.4, 224], [1.73, 220]];
const PUSH_X: Curve = [[0, 0], [0.5, 69.5], [1, 117], [1.5, 128], [2, 136]];
const PUSH_X_BY_ROW: Curve = [[0, 1], [0.5, 0.85], [1, 0.49], [1.5, 0.14], [2, 0]];
const PUSH_Y: Curve = [[0, 0], [0.5, 37.5], [1, 48], [1.5, 83.5], [2, 85]];
const PUSH_Y_BY_COL: Curve = [[0, 1], [0.5, 1.12], [1, 0.82], [1.5, 0.52], [2, 0.28], [2.5, 0.05]];

export interface Box {
  /** Middle of the tile, in px from the middle of the window. y grows downward. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where a tile is drawn, given its place relative to the middle of the window. */
export function project(offset: Pos, windowWidth: number): Box {
  const ax = Math.abs(offset.x);
  const ay = Math.abs(offset.y);
  const w = along(SIZE, Math.hypot(ax, ay * 0.866));
  // The big middle pushes its surroundings outward. The push fades with distance from its row and column.
  const pushX = along(PUSH_X, ax) * along(PUSH_X_BY_ROW, ay);
  const pushY = along(PUSH_Y, ay) * along(PUSH_Y_BY_COL, ax);
  const k = windowWidth / FRAME;
  return {
    x: Math.sign(offset.x) * (ax * PITCH_X + pushX) * k,
    y: -Math.sign(offset.y) * (ay * PITCH_Y + pushY) * k,
    w: w * k,
    h: (w * k * 9) / 16,
  };
}
