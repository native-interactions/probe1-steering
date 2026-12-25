import { expect, test } from 'vitest';
import catalogue from '../public/data/films.json';
import type { Film } from '../src/core/types';
import { question } from './instructions';
import { toReading } from './reading';

const films = catalogue as Film[];
const answer = (more: object) => ({ kind: 'film', sure: true, label: 'x', films: [], nudges: [], ...more });

test('a film that is not in the catalogue never comes through', () => {
  expect(toReading(answer({ films: ['The Film That Never Was', 'Gladiator (2000)'] }), films).films).toEqual(['gladiator-2000']);
  // A title that was typed is named as missing. A description that led to no film here is no reading.
  expect(toReading(answer({ label: 'Sharknado', films: ['Sharknado'] }), films)).toMatchObject({ kind: 'none', label: 'Sharknado', films: [] });
  expect(() => toReading(answer({ label: 'guy stuck alone', films: ['Cast Away'] }), films)).toThrow();
  expect(toReading(answer({ label: 'guy stuck alone', films: ['Cast Away', 'The Martian'] }), films).films).toEqual(['the-martian-2015']);
});

test('nothing found, but films named and no title missing, is a guess', () => {
  expect(toReading(answer({ kind: 'none', label: '', films: ['Parasite', 'Knives Out'] }), films)).toMatchObject({ kind: 'film', sure: false, label: 'Parasite', films: ['parasite-2019', 'knives-out-2019'] });
  expect(toReading(answer({ kind: 'none', label: 'Sharknado', films: ['Jaws'] }), films)).toMatchObject({ kind: 'none', label: 'Sharknado', films: ['jaws-1975'] });
});

test('a person brings the films from the catalogue, not from the model', () => {
  const r = toReading(answer({ kind: 'person', label: 'Heath Ledger', films: ['Airplane!'] }), films);
  expect(r.films).toContain('the-dark-knight-2008');
  expect(r.films).not.toContain('airplane-1980');
  expect(toReading(answer({ kind: 'person', label: 'Nobody Known' }), films).kind).toBe('none');
});

test('nudges only on scales that exist', () => {
  const r = toReading(answer({ kind: 'nudge', nudges: [{ scale: 'dark', dir: 1 }, { scale: 'price', dir: 1 }, { scale: 'warm', dir: 9 }] }), films);
  expect(r.nudges).toEqual([{ scale: 'dark', dir: 1 }]);
});

test('JSON inside other text is read, anything else throws', () => {
  expect(toReading('```json\n{"kind":"film","films":["Up"],"sure":true,"label":"Up"}\n```', films).films).toEqual(['up-2009']);
  for (const bad of ['no', '{"kind":"party"}', null, undefined, 7]) expect(() => toReading(bad, films)).toThrow();
});

test('the year the model gives picks between two films with one title', () => {
  const one = (title: string) => toReading(answer({ films: [title] }), films).films;
  expect(one('Batman (1989)')).toEqual(['batman-1989']);
  expect(one('The Batman (2022)')).toEqual(['the-batman-2022']);
  expect(one('Beauty and the Beast (1991)')).toEqual(['beauty-and-the-beast-1991']);
  expect(one('Beauty and the Beast (2017)')).toEqual(['beauty-and-the-beast-2017']);
  expect(one('All Quiet on the Western Front (1930)')).toEqual(['all-quiet-on-the-western-front-1930']);
  // A wrong year, or none, still finds the film.
  expect(one('Gladiator (1999)')).toEqual(['gladiator-2000']);
  expect(one('Batman')).toEqual(['batman-1989']);
  expect(toReading(answer({ films: ['Batman (1989)', 'Batman Begins (2005)', 'The Dark Knight (2008)'] }), films).films).toEqual(['batman-1989', 'batman-begins-2005', 'the-dark-knight-2008']);
});

test('the last reading goes to the model only when there is one', () => {
  expect(question('no, the newer one', 'Batman', 'Batman', '"batman" was read as: film Batman (1989)')).toContain('The last reading: "batman"');
  expect(question('darker', 'Batman', 'Batman')).not.toContain('last reading');
});
