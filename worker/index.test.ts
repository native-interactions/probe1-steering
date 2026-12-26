import { expect, test } from 'vitest';
import type { Reading } from '../src/core/types';
import relay from './index';

/** The whole relay, with the model's answer written into the test. */
async function read(prompt: string, answer: object, last = ''): Promise<Reading> {
  const env = {
    AI: { run: async () => ({ response: { kind: 'none', sure: false, label: '', films: [], nudges: [], ...answer } }) },
    VISITOR: { limit: async () => ({ success: true }) },
    COUNT: { get: async () => null, put: async () => {} },
    MODEL: 'none',
    ORIGINS: 'http://localhost',
    DAILY_LIMIT: '1',
  };
  const request = new Request('http://relay/read', { method: 'POST', headers: { Origin: 'http://localhost' }, body: JSON.stringify({ prompt, last }) });
  const response = await relay.fetch(request, env);
  expect(response.status).toBe(200);
  return response.json();
}

const CASINOS = 'the movie where they plan to rob three casinos at once';
const HANDS = 'hands grabbing out of hallway walls';
const WIRES = 'balloon stuck in wires, creepy whistling';

test('the model finds nothing: the clear hint is the guess, its own films follow', async () => {
  const guess = { kind: 'film', sure: false, label: "Ocean's Eleven", films: ['ocean-s-eleven-2001'] };
  // A hint that is already among the films is not doubled.
  expect(await read(CASINOS, { label: 'rob three casinos', films: ["Ocean's Eleven (2001)"] })).toMatchObject(guess);
  expect(await read(CASINOS, { films: ['Baby Driver (2017)', "Ocean's Eleven (2001)"] })).toMatchObject({ ...guess, films: ['ocean-s-eleven-2001', 'baby-driver-2017'] });
  expect(await read(WIRES, {})).toMatchObject({ kind: 'film', sure: false, label: 'M', films: ['m-1931'] });
  // Only a film that is not here came to mind.
  expect(await read(WIRES, { kind: 'film', label: 'Cast Away', films: ['Cast Away'] })).toMatchObject({ kind: 'film', sure: false, films: ['m-1931'] });
});

test('the model guesses another film: the clear hint is its second film', async () => {
  const guess = { kind: 'film', label: 'Eraserhead', films: ['Eraserhead (1977)', 'The Shining (1980)', 'The Thing (1982)'] };
  expect(await read(HANDS, guess)).toMatchObject({ kind: 'film', sure: false, label: 'Eraserhead', films: ['eraserhead-1977', 'repulsion-1965', 'the-shining-1980', 'the-thing-1982'] });
  // Already among them: the order stays.
  expect((await read(HANDS, { ...guess, films: ['Eraserhead (1977)', 'The Shining (1980)', 'Repulsion (1965)'] })).films).toEqual(['eraserhead-1977', 'the-shining-1980', 'repulsion-1965']);
});

test('a sure film, a person, a kind, a mood and a direction stay as the model read them', async () => {
  expect(await read(HANDS, { kind: 'film', sure: true, label: 'Eraserhead', films: ['Eraserhead (1977)'] })).toMatchObject({ sure: true, films: ['eraserhead-1977'] });
  for (const kind of ['category', 'mood']) expect(await read(HANDS, { kind, label: 'x', films: ['Eraserhead (1977)'] })).toMatchObject({ kind, films: ['eraserhead-1977'] });
  expect((await read(HANDS, { kind: 'person', label: 'Heath Ledger' })).films).not.toContain('repulsion-1965');
  expect(await read(HANDS, { kind: 'nudge', nudges: [{ scale: 'dark', dir: 1 }] })).toMatchObject({ kind: 'nudge', films: [] });
});

test('a missing title and nonsense stay what they are', async () => {
  expect(await read('Sharknado', { label: 'Sharknado', films: ['Jaws (1975)'] })).toMatchObject({ kind: 'none', label: 'Sharknado', films: ['jaws-1975'] });
  expect(await read('asdf qwer jkl', {})).toMatchObject({ kind: 'none', films: [] });
  // Also with a clear hint beside the title.
  const typed = `Sharknado, ${HANDS}`;
  expect(await read(typed, { label: 'Sharknado' })).toMatchObject({ kind: 'none', label: 'Sharknado', films: [] });
  expect(await read(typed, { kind: 'film', label: 'Sharknado', films: ['Sharknado'] })).toMatchObject({ kind: 'none', label: 'Sharknado', films: [] });
});

test('a film that was just refused never comes back', async () => {
  const refused = (film: string) => `"${HANDS}" was read as a guess: film ${film}`;
  expect((await read(`no, ${HANDS}`, {}, refused('Repulsion'))).films).not.toContain('repulsion-1965');
  // Nor from the model's own films, behind the hint.
  expect(await read(`no, ${HANDS}`, { films: ['Eraserhead (1977)', 'The Shining (1980)'] }, refused('Eraserhead'))).toMatchObject({ films: ['repulsion-1965', 'the-shining-1980'] });
});
