import { expect, test } from 'vitest';
import { project } from './geometry';

const at = (x: number, y: number) => project({ x, y }, 1280);

test('tile size follows the distance from the middle of the window', () => {
  expect(at(0, 0).w).toBe(380);
  expect(at(1, 0).w).toBe(280);
  expect(Math.round(at(0.5, 1).w)).toBe(280);
  expect(at(2, 0).w).toBe(220);
  for (let x = 0; x < 3; x += 0.1) expect(at(x + 0.1, 0).w).toBeLessThanOrEqual(at(x, 0).w);
});

test('tiles sit where Felix drew them (Home frame, within 12 px)', () => {
  const measured: [number, number, number, number][] = [
    [1, 0, 370, 0],
    [2, 0, 660, 0],
    [0.5, 1, 160, -226],
    [1.5, 1, 450, -181],
    [2.5, 1, 710, -163],
    [0, 2, 0, -406],
    [2, 2, 520, -345],
  ];
  for (const [x, y, px, py] of measured) {
    expect(Math.abs(at(x, y).x - px), `x of ${x},${y}`).toBeLessThanOrEqual(12);
    expect(Math.abs(at(x, y).y - py), `y of ${x},${y}`).toBeLessThanOrEqual(12);
  }
});

test('tiles never touch, wherever the map is panned to', () => {
  let least = Infinity;
  for (let px = 0; px < 1; px += 0.1)
    for (let py = 0; py < 2; py += 0.1) {
      const boxes = [];
      for (let y = -4; y <= 4; y++)
        for (let x = -4; x <= 4; x++) boxes.push(at(x + (Math.abs(y) % 2) / 2 - px, y - py));
      for (let i = 0; i < boxes.length; i++)
        for (let j = 0; j < i; j++) {
          const [a, b] = [boxes[i], boxes[j]];
          const gap = Math.max(Math.abs(a.x - b.x) - (a.w + b.w) / 2, Math.abs(a.y - b.y) - (a.h + b.h) / 2);
          least = Math.min(least, gap);
        }
    }
  expect(least).toBeGreaterThan(13);
});
