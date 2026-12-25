import { expect, test } from 'vitest';
import catalogue from '../public/data/films.json';
import written from '../data/plots.json';
import type { Film } from '../src/core/types';
import { hints } from './hints';
import { question } from './instructions';
import plots from './plot-prompts.json';
import prompts from './prompts.json';

const films = catalogue as Film[];

test('every film has its plot in a sentence or two, and no plot is without a film', () => {
  expect(Object.keys(written.plots).sort()).toEqual(films.map((f) => `${f.title} (${f.year})`).sort());
});

test('half-remembered plots lead to the film among the five hints', () => {
  const found = (hard: boolean) => plots.filter((c) => Boolean(c.hard) === hard && hints(c.prompt, c.last ?? '', films).includes(c.film)).length;
  // 40 each. Reached on 2026-12-25: 40, and 23 of the hard ones.
  expect(found(false)).toBeGreaterThanOrEqual(32);
  expect(found(true)).toBeGreaterThanOrEqual(20);
});

test('a title, a name, a direction, a kind or a mood gets no hints', () => {
  for (const c of prompts) if (c.kind !== 'film') expect(hints(c.prompt, c.last ?? '', films), c.prompt).toEqual([]);
  for (const typed of ['Gladiator', 'The Dark Knight', 'Tom Hanks', 'darker', 'less action and warmer', 'asdf']) expect(hints(typed, '', films), typed).toEqual([]);
});

test('a film that was just refused is no hint, and the question names hints only when there are some', () => {
  const last = '"dreams within dreams with a spinning top" was read as: film Inception (2010)';
  expect(hints('no, the one with the dreams', last, films)).not.toContain('Inception (2010)');
  expect(question('x', 'a', 'b', '', ['Up (2009)', 'Jaws (1975)'])).toContain('(may be wrong): Up (2009); Jaws (1975)\n');
  expect(question('x', 'a', 'b')).not.toContain('may be wrong');
});
