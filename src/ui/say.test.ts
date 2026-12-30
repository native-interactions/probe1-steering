import { expect, test } from 'vitest';
import catalogue from '../../public/data/films.json';
import { buildMap } from '../core/map';
import type { Film, MapSpec, Nudge, Reading, Scale } from '../core/types';
import { done, stuck, view } from './say';

const films = catalogue as Film[];
const up = (...scales: Scale[]): Nudge[] => scales.map((scale) => ({ scale, dir: 1 }));
const gladiator = (nudges: Nudge[]): MapSpec => ({ anchor: { kind: 'film', id: films.find((f) => f.title === 'Gladiator')!.id }, nudges });

test('two and three directions are joined with “and”', () => {
  expect(view(gladiator(up('dark', 'warm')), films)).toBe('Movies like “Gladiator”, but darker and warmer.');
  expect(view(gladiator(up('dark', 'warm', 'comedy')), films)).toBe('Movies like “Gladiator”, but darker, warmer and funnier.');
  expect(stuck(up('dark', 'warm'))).toBe('That’s as far as “darker and warmer” goes here.');
  expect(stuck(up('dark', 'warm', 'comedy'))).toBe('That’s as far as “darker, warmer and funnier” goes here.');
});

test('“Moved toward” names what was moved toward', () => {
  const moved = (nudges: Nudge[]) => {
    const reading: Reading = { kind: 'nudge', sure: true, label: '', films: [], nudges };
    return done(reading, { do: 'pan', to: { x: 0, y: 0 } }, buildMap(gladiator([]), films), films, true);
  };
  expect(moved(up('comedy'))).toBe('Moved toward funnier movies.');
  expect(moved([{ scale: 'comedy', dir: -1 }])).toBe('Moved toward more serious movies.');
  expect(moved(up('action'))).toBe('Moved toward more action.');
  expect(moved(up('comedy', 'action'))).toBe('Moved toward funnier movies with more action.');
  expect(moved(up('action', 'comedy'))).toBe('Moved toward funnier movies with more action.');
});

test('a move says which typed direction can go no further', () => {
  const darkest: MapSpec = { anchor: { kind: 'film', id: films.find((f) => f.title === 'Baby Driver')!.id }, nudges: up('dark', 'dark', 'dark') };
  const reading: Reading = { kind: 'nudge', sure: true, label: '', films: [], nudges: up('comedy', 'dark') };
  expect(done(reading, { do: 'pan', to: { x: 0, y: 0 } }, buildMap(darkest, films), films, true)).toBe('Moved toward funnier movies. That’s as far as “darker” goes.');
});
