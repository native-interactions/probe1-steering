import { expect, test } from 'vitest';
import catalogue from '../../public/data/films.json';
import { anchorScores, buildMap, freePlaces, radius, tileAt } from './map';
import { edge, leadsNowhere, plan, spent, toGroup } from './plan';
import { filmsWith, plainSearch, sameTitle } from './search';
import type { Anchor, Film, MapSpec, Reading, Scale } from './types';

const films = catalogue as Film[];
const id = (title: string) => films.find((f) => f.title === title)!.id;
const around = (title: string, more: Partial<MapSpec> = {}): MapSpec => ({
  anchor: { kind: 'film', id: id(title) },
  nudges: [],
  guesses: [],
  ...more,
});
const ledger: Anchor = { kind: 'group', label: 'Heath Ledger', ids: [id('The Dark Knight'), id('Brokeback Mountain'), id('10 Things I Hate About You')] };
const film = (title: string, sure = true, others: string[] = []): Reading => ({ kind: 'film', sure, label: title, films: [title, ...others].map(id), nudges: [] });

/** What a map must hold to, whatever it is built around. One expect at the end: there are thousands of maps. */
function check(spec: MapSpec, name: string) {
  const { tiles } = buildMap(spec, films);
  const [comedy, action] = anchorScores(spec, films);
  const wrong: string[] = [];
  const must = (ok: boolean, what: string) => ok || wrong.push(`${name}: ${what}`);
  must(tiles.length === 90 && new Set(tiles.map((t) => t.film.id)).size === 90, '90 different films');
  const rows = new Map<number, typeof tiles>();
  for (const t of tiles) rows.set(t.y, [...(rows.get(t.y) ?? []), t]);
  const ys = [...rows.keys()].sort((a, b) => a - b);
  must(ys.at(-1)! - ys[0] === ys.length - 1, 'no empty row');
  for (const y of ys) {
    const row = rows.get(y)!.sort((a, b) => a.x - b.x);
    // The text tile of a person or a wish stands in the middle of its row.
    const xs = [...row.map((t) => t.x), ...(y === 0 && spec.anchor.kind === 'group' ? [0] : [])].sort((a, b) => a - b);
    must(xs.every((x, i) => x === xs[0] + i), `row ${y} has no hole`);
    must(xs[0] <= 0.5 && xs.at(-1)! >= -0.5, `row ${y} reaches the middle`);
    row.forEach((t, i) => {
      const [c, a] = t.film.scores;
      must(!i || c >= row[i - 1].film.scores[0], `row ${y} by comedy`);
      must(t.x > 0 ? c > comedy : t.x < 0 ? c <= comedy : true, `row ${y} lined up on the anchor`);
      must(y > 0 ? a > action : y < 0 ? a <= action : true, `row ${y} above or below the anchor`);
    });
    const above = rows.get(y + 1);
    must(!above || Math.min(...above.map((t) => t.film.scores[1])) >= Math.max(...row.map((t) => t.film.scores[1])), `row ${y + 1} above ${y}`);
  }
  expect(wrong).toEqual([]);
  return tiles;
}

test('every map holds the closest films in rows without holes, ordered by action, and by comedy inside a row', () => {
  for (const anchor of films) {
    const tiles = check({ anchor: { kind: 'film', id: anchor.id }, nudges: [], guesses: [] }, anchor.title);
    const d = (f: Film) => Math.hypot(...f.scores.slice(2).map((v, i) => v - anchor.scores[i + 2]));
    const on = new Set(tiles.map((t) => t.film.id));
    const nearestLeftOut = Math.min(...films.filter((f) => !on.has(f.id)).map(d));
    expect(Math.max(...tiles.map((t) => d(t.film))), `${anchor.title}: no related film is dropped`).toBeLessThanOrEqual(nearestLeftOut);
  }
});

test('the same state always gives the same map, in whatever order the catalogue comes', () => {
  expect(buildMap(around('Gladiator'), [...films].reverse())).toEqual(buildMap(around('Gladiator'), films));
});

test('the anchor sits at the origin and a new anchor brings different films', () => {
  const a = buildMap(around('Gladiator'), films);
  const b = buildMap(around('Notting Hill'), films);
  expect(a.tiles.find((t) => t.film.title === 'Gladiator')).toMatchObject({ x: 0, y: 0 });
  const shared = a.tiles.filter((t) => b.tiles.some((u) => u.film.id === t.film.id));
  expect(shared.length).toBeLessThan(a.tiles.length / 2);
});

test('a person sits at the average of their films, and those films are on the map', () => {
  const spec: MapSpec = { anchor: ledger, nudges: [], guesses: [] };
  const theirs = films.filter((f) => ledger.kind === 'group' && ledger.ids.includes(f.id));
  expect(anchorScores(spec, films)[0]).toBeCloseTo(theirs.reduce((sum, f) => sum + f.scores[0], 0) / 3);
  const { tiles } = buildMap(spec, films);
  for (const i of ledger.kind === 'group' ? ledger.ids : []) expect(tiles.some((t) => t.film.id === i)).toBe(true);
  expect(tiles.some((t) => t.x === 0 && t.y === 0)).toBe(false);
});

test('every person in the catalogue gets such a map, it holds all their films, and it opens where one of them can be seen', () => {
  // Gathered once: looking each of some thousand names up in every film takes too long.
  const people = new Map<string, string[]>();
  for (const f of films) for (const name of new Set([...f.director.split(', '), ...f.cast])) people.set(name, [...(people.get(name) ?? []), f.id]);
  expect(filmsWith('Heath Ledger', films).map((f) => f.id)).toEqual(people.get('Heath Ledger'));
  const unseen: string[] = [];
  for (const [name, ids] of people) {
    const tiles = check({ anchor: { kind: 'group', label: name, ids }, nudges: [], guesses: [] }, name);
    if (!ids.every((i) => tiles.some((t) => t.film.id === i))) unseen.push(`${name}: not all on the map`);
    const { pan = { x: 0, y: 0 } } = toGroup(name, ids, films);
    if (!tiles.some((t) => ids.includes(t.film.id) && Math.abs(t.x - pan.x) <= 2 && Math.abs(t.y - pan.y) <= 1)) unseen.push(`${name}: none in the first view`);
  }
  expect(unseen).toEqual([]);
});

test('a nudge chip added brings darker films, and removed gives back the same map', () => {
  const before = buildMap(around('Shrek'), films);
  const darker = buildMap(around('Shrek', { nudges: [{ scale: 'dark', dir: 1 }] }), films);
  const mean = (m: typeof before) => m.tiles.reduce((s, t) => s + t.film.scores[2], 0) / m.tiles.length;
  expect(mean(darker)).toBeGreaterThan(mean(before) + 5);
  expect(darker.tiles[0]).toEqual(before.tiles[0]);
  expect(buildMap({ ...darker.spec, nudges: [] }, films)).toEqual(before);
});

test('runner-up guesses are on the map and marked', () => {
  const { tiles } = buildMap(around('The Devil Wears Prada', { guesses: [id('Legally Blonde'), id('Saving Private Ryan')] }), films);
  expect(tiles.filter((t) => t.guess).map((t) => t.film.title).sort()).toEqual(['Legally Blonde', 'Saving Private Ryan']);
});

test('plain search finds titles and names without a model', () => {
  expect(plainSearch('gladiator', films)).toMatchObject({ kind: 'film', sure: true, films: [id('Gladiator')] });
  expect(plainSearch('the lion king', films)?.films).toEqual([id('The Lion King')]);
  expect(plainSearch('amelie', films)?.films).toEqual([id('Amélie')]);
  expect(plainSearch('only Heath Ledger movies', films)).toMatchObject({ kind: 'person', label: 'Heath Ledger' });
  for (const short of ['Anchorman', 'Dr. Strangelove', 'Birdman', 'The Naked Gun']) expect(plainSearch(short, films), short).toMatchObject({ kind: 'film', sure: true });
  expect(plainSearch('harry potter', films)).toMatchObject({ kind: 'film', sure: false });
  expect(plainSearch('something light for a tired evening', films)).toBeNull();
  expect(plainSearch('darker', films)).toBeNull();
});

test('a name inside a longer prompt is a guess, so that the model can read the whole of it', () => {
  for (const asked of ['only Heath Ledger movies', 'films by Christopher Nolan', 'something with Bill Murray', 'Tom Hanks'])
    expect(plainSearch(asked, films), asked).toMatchObject({ kind: 'person', sure: true });
  for (const plot of ['the film where Tom Hanks is stuck in an airport', 'funny Tom Hanks', 'Batman with Michael Keaton'])
    expect(plainSearch(plot, films), plot).toMatchObject({ kind: 'person', sure: false });
  // Two names: the first one typed, and not as a certainty.
  expect(plainSearch('Tom Hanks and Meg Ryan', films)).toMatchObject({ label: 'Tom Hanks', sure: false });
});

test('two films with one name: the article and the year tell them apart, and the other one stays a choice', () => {
  expect(plainSearch('Batman', films)!.films).toEqual(['batman-1989', 'the-batman-2022']);
  expect(plainSearch('The Batman', films)!.films).toEqual(['the-batman-2022', 'batman-1989']);
  expect(plainSearch('beauty and the beast 1991', films)!.films).toEqual(['beauty-and-the-beast-1991']);
  expect(plainSearch('Beauty and the Beast', films)!.films).toHaveLength(2);
  expect(sameTitle(films.find((f) => f.id === 'batman-1989')!, films)).toBe(true);
  expect(sameTitle(films.find((f) => f.id === 'gladiator-2000')!, films)).toBe(false);
  // A title of one letter is still a title.
  expect(plainSearch('M', films)).toMatchObject({ sure: true, films: ['m-1931'] });
  expect(plainSearch('x', films)).toBeNull();
});

test('a film on the current map moves the view, and the other choice is a new map', () => {
  const map = buildMap(around('Gladiator'), films);
  const there = map.tiles.find((t) => t.film.title === 'Braveheart')!;
  const p = plan(film('Braveheart'), map, { x: 0, y: 0 }, films)!;
  expect(p.first).toMatchObject({ do: 'pan', to: { x: there.x, y: there.y } });
  expect(p.other).toMatchObject({ do: 'map', spec: around('Braveheart') });
});

test('a film off the current map builds a new one, a guess brings its runner-ups', () => {
  const map = buildMap(around('Gladiator'), films);
  expect(plan(film('Clueless'), map, { x: 0, y: 0 }, films)!.first).toMatchObject({ do: 'map', spec: { guesses: [] } });
  const guess = plan(film('Clueless', false, ['Mean Girls']), map, { x: 0, y: 0 }, films)!;
  expect(guess.first).toMatchObject({ do: 'map', spec: { guesses: [id('Mean Girls')] } });
  expect(guess.other.do).toBe('pan');
});

test('funnier is read from the middle of the window, darker from the anchor', () => {
  const map = buildMap(around('Baby Driver'), films);
  const nudge = (scale: 'comedy' | 'dark'): Reading => ({ kind: 'nudge', sure: true, label: '', films: [], nudges: [{ scale, dir: 1 }] });
  expect(plan(nudge('comedy'), map, { x: -2, y: 1 }, films)!.first).toMatchObject({ do: 'pan', to: { x: 0, y: 1 } });
  expect(plan(nudge('dark'), map, { x: -2, y: 1 }, films)!.first).toMatchObject({
    do: 'map',
    spec: around('Baby Driver', { nudges: [{ scale: 'dark', dir: 1 }] }),
  });
});

test('a nudge that cannot go further is recognised', () => {
  const nudge = (scale: Scale): Reading => ({ kind: 'nudge', sure: true, label: '', films: [], nudges: [{ scale, dir: 1 }] });
  const dark: MapSpec = { ...around('Baby Driver'), nudges: Array(3).fill({ scale: 'dark', dir: 1 }) };
  const map = buildMap(dark, films);
  const darker = plan(nudge('dark'), map, { x: 0, y: 0 }, films)!.first;
  expect(spent([{ scale: 'dark', dir: 1 }], map, films)).toHaveLength(1);
  expect(leadsNowhere(darker, map, { x: 0, y: 0 })).toBe(true);
  // Clueless is two points from the calm end: "calmer" would bring back the same films, so the page must not promise a new map.
  const clueless = buildMap(around('Clueless'), films);
  expect(spent([{ scale: 'tense', dir: -1 }], clueless, films)).toHaveLength(1);
  expect(spent([{ scale: 'tense', dir: 1 }], clueless, films)).toHaveLength(0);
  expect(leadsNowhere(plan({ ...nudge('tense'), nudges: [{ scale: 'tense', dir: -1 }] }, clueless, { x: 0, y: 0 }, films)!.first, clueless, { x: 0, y: 0 })).toBe(true);
  // Past the last tile, "funnier" stays there and does not pull the view back.
  const end = { x: Math.max(...map.tiles.map((t) => t.x)) + 0.6, y: 0 };
  const funnier = plan(nudge('comedy'), map, end, films)!.first;
  expect(leadsNowhere(funnier, map, end)).toBe(true);
  expect(leadsNowhere(funnier, map, { x: 0, y: 0 })).toBe(false);
});

test('a nudge always ends on a film, whatever the shape of the map', () => {
  const nudges: Reading['nudges'] = [{ scale: 'comedy', dir: 1 }, { scale: 'action', dir: 1 }, { scale: 'comedy', dir: -1 }, { scale: 'action', dir: -1 }];
  for (const anchor of films) {
    const map = buildMap({ anchor: { kind: 'film', id: anchor.id }, nudges: [], guesses: [] }, films);
    for (const t of map.tiles) for (const n of nudges) {
      const { first } = plan({ kind: 'nudge', sure: true, label: '', films: [], nudges: [n] }, map, t, films)!;
      const to = first.do === 'pan' ? first.to : { x: 99, y: 99 };
      if (!map.tiles.some((o) => o.y === to.y && Math.abs(o.x - to.x) <= 0.5)) expect.fail(`${anchor.title}: ${n.scale} ${n.dir} from ${t.film.title}`);
    }
  }
});

test('funnier but slower does both', () => {
  const map = buildMap(around('Baby Driver'), films);
  const nudges = [{ scale: 'comedy', dir: 1 }, { scale: 'fast', dir: -1 }] as const;
  const first = plan({ kind: 'nudge', sure: true, label: '', films: [], nudges: [...nudges] }, map, { x: 0, y: 0 }, films)!.first;
  expect(first).toMatchObject({ do: 'map', spec: { nudges: [nudges[1]] }, pan: { x: 2, y: 0 } });
});

test('a person always gets a new map, and a reading without films does nothing', () => {
  const map = buildMap(around('Baby Driver'), films);
  expect(plan(plainSearch('heath ledger', films)!, map, { x: 0, y: 0 }, films)!.first.do).toBe('map');
  expect(plan({ kind: 'none', sure: false, label: '', films: [], nudges: [] }, map, { x: 0, y: 0 }, films)).toBeNull();
});

test('the film in the middle follows the position', () => {
  const map = buildMap(around('Baby Driver'), films);
  const t = map.tiles[7];
  expect(tileAt(map, { x: t.x + 0.1, y: t.y - 0.1 })).toBe(t);
});

test('the end of the map says what is true of its films, whatever it is built around', () => {
  const specs: MapSpec[] = [...films.map((f): MapSpec => ({ anchor: { kind: 'film', id: f.id }, nudges: [], guesses: [] })), { anchor: ledger, nudges: [], guesses: [] }];
  const untrue: string[] = [];
  for (const spec of specs) {
    const map = buildMap(spec, films);
    for (const place of freePlaces(map).filter((p) => p.ring === 1)) {
      expect(map.tiles.some((t) => radius({ x: t.x - place.x, y: t.y - place.y }) < 0.5)).toBe(false);
      const { film, text } = edge(map, place, films);
      const [i, dir] = /funnier/.test(text) ? [0, 1] : /serious/.test(text) ? [0, -1] : /more action/.test(text) ? [1, 1] : [1, -1];
      const among = text.startsWith('With') ? map.tiles.filter((t) => t.y === place.y) : map.tiles;
      if (among.some((t) => dir * (t.film.scores[i] - film.scores[i]) > 0)) untrue.push(text);
    }
  }
  expect([...new Set(untrue)]).toEqual([]);
});
