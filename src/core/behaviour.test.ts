import { expect, test } from 'vitest';
import catalogue from '../../public/data/films.json';
import { EXAMPLES } from '../ui/panel';
import { STORED } from '../ui/stored';
import { anchorScores, buildMap, limits, tileAt, unlike } from './map';
import { nudgeWord, once, plan, readDirections, spent, toGroup } from './plan';
import { isNamed, plainSearch, sameTitle } from './search';
import { SCALES, type Anchor, type Film, type MapSpec, type Move, type Pos, type Reading, type Scale } from './types';

const films = catalogue as Film[];
const id = (title: string) => films.find((f) => f.title === title)!.id;
const around = (title: string, more: Partial<MapSpec> = {}): MapSpec => ({
  anchor: { kind: 'film', id: id(title) },
  nudges: [],
  ...more,
});
const ledger: Anchor = { kind: 'group', of: 'person', label: 'Heath Ledger', ids: [id('The Dark Knight'), id('Brokeback Mountain'), id('10 Things I Hate About You')] };
const film = (title: string, sure = true, others: string[] = []): Reading => ({ kind: 'film', sure, label: title, films: [title, ...others].map(id), nudges: [] });

test('the films closest to a well-known one share more than its mood', () => {
  const nearest = (title: string, n: number) => {
    const far = unlike(around(title), films);
    return films.filter((f) => f.title !== title).sort((a, b) => far(a) - far(b)).slice(0, n);
  };
  expect(nearest('Jaws', 20).filter((f) => f.genres.some((g) => g === 'Western' || g === 'War')).map((f) => f.title)).toEqual([]);
  expect(nearest('Alien', 12).map((f) => f.title)).toEqual(expect.arrayContaining(['Aliens', 'Prometheus', 'The Thing']));
  expect(nearest('Toy Story', 5).map((f) => f.title)).toEqual(expect.arrayContaining(['Toy Story 2', 'Toy Story 3']));
});

test('every description is whole sentences without long dashes', () => {
  expect(films.filter((f) => /[–—]/.test(f.overview) || !/[.!?…]["'”’)]*$/.test(f.overview)).map((f) => f.title)).toEqual([]);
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
  const spec: MapSpec = { anchor: ledger, nudges: [] };
  const theirs = films.filter((f) => ledger.kind === 'group' && ledger.ids.includes(f.id));
  expect(anchorScores(spec, films)[0]).toBeCloseTo(theirs.reduce((sum, f) => sum + f.scores[0], 0) / 3);
  const { tiles } = buildMap(spec, films);
  for (const i of ledger.kind === 'group' ? ledger.ids : []) expect(tiles.some((t) => t.film.id === i)).toBe(true);
  expect(tiles.some((t) => t.x === 0 && t.y === 0)).toBe(false);
});

test('a nudge chip added brings darker films, and removed gives back the same map', () => {
  const before = buildMap(around('Shrek'), films);
  const darker = buildMap(around('Shrek', { nudges: [{ scale: 'dark', dir: 1 }] }), films);
  const mean = (m: typeof before) => m.tiles.reduce((s, t) => s + t.film.scores[2], 0) / m.tiles.length;
  expect(mean(darker)).toBeGreaterThan(mean(before) + 5);
  expect(darker.tiles[0]).toEqual(before.tiles[0]);
  expect(buildMap({ ...darker.spec, nudges: [] }, films)).toEqual(before);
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

test('a title or a name can be missing, a description cannot', () => {
  // What the model called them, tried on the relay.
  for (const [prompt, label] of [['Sharknado', 'Sharknado'], ['sharknado', 'sharknado'], ['braking bad', 'Breaking Bad'], ['do you have Breaking Bad', 'Breaking Bad'], ['lars and the real girl', 'Lars and the Real Girl'], ['movies with zbigniew nobody', 'zbigniew nobody']])
    expect(isNamed(label, prompt), prompt).toBe(true);
  for (const [prompt, label] of [
    ['the movie where they plan to rob three casinos at once', 'rob three casinos'],
    ['Rob three casinos', 'Rob three casinos'],
    ['woman finds a talking fridge', 'woman finds a talking fridge'],
    ['a man alone on an island talks to a volleyball', 'man alone on an island with a volleyball'],
    ['the guy stuck on an island with a volleyball', 'Cast Away'],
    ['volleyball on an island', ''],
  ])
    expect(isNamed(label, prompt), prompt).toBe(false);
});

test('two films with one name: the article and the year tell them apart, and the other one stays a choice', () => {
  expect(plainSearch('Batman', films)!.films.slice(0, 2)).toEqual(['batman-1989', 'the-batman-2022']);
  expect(plainSearch('The Batman', films)!.films.slice(0, 2)).toEqual(['the-batman-2022', 'batman-1989']);
  expect(plainSearch('beauty and the beast 1991', films)!.films).toEqual(['beauty-and-the-beast-1991']);
  expect(plainSearch('Beauty and the Beast', films)!.films).toHaveLength(2);
  expect(sameTitle(films.find((f) => f.id === 'batman-1989')!, films)).toBe(true);
  expect(sameTitle(films.find((f) => f.id === 'gladiator-2000')!, films)).toBe(false);
  // A title of one letter is still a title.
  expect(plainSearch('M', films)!.sure).toBe(true);
  expect(plainSearch('M', films)!.films[0]).toBe('m-1931');
  expect(plainSearch('x', films)).toBeNull();
});

const nudge = (...nudges: [Scale, 1 | -1][]): Reading => ({ kind: 'nudge', sure: true, label: '', films: [], nudges: nudges.map(([scale, dir]) => ({ scale, dir })) });
const centre = { x: 0, y: 0 };

test('a known film always becomes the new middle, also when it is in view', () => {
  const map = buildMap(around('Gladiator'), films);
  expect(map.tiles.some((t) => t.film.title === 'Braveheart')).toBe(true);
  for (const title of ['Braveheart', 'Clueless']) expect(plan(film(title), map, centre, films)).toEqual({ do: 'map', spec: around(title) });
});

test('funnier moves the view from the middle of the window, darker looks again around the anchor', () => {
  const map = buildMap(around('Baby Driver'), films);
  expect(plan(nudge(['comedy', 1]), map, { x: -2, y: 1 }, films)).toEqual({ do: 'pan', to: { x: 0, y: 1 } });
  expect(plan(nudge(['dark', 1]), map, { x: -2, y: 1 }, films)).toEqual({ do: 'map', spec: around('Baby Driver', { nudges: [{ scale: 'dark', dir: 1 }] }) });
});

test('funnier but slower does both', () => {
  const map = buildMap(around('Baby Driver'), films);
  expect(plan(nudge(['comedy', 1], ['fast', -1]), map, centre, films)).toMatchObject({ do: 'map', spec: { nudges: [{ scale: 'fast', dir: -1 }] }, pan: { x: 2, y: 0 } });
});

test('with marked films a direction goes to the next marked film that way', () => {
  const heist = ['Snatch', "Ocean's Eleven", 'Heat', 'The Sting', 'Baby Driver'].map(id);
  const map = buildMap(toGroup('category', 'heist films', heist).spec, films);
  let at: Pos = { ...map.tiles.filter((t) => heist.includes(t.film.id)).reduce((a, b) => (b.film.scores[0] < a.film.scores[0] ? b : a)) };
  let before = tileAt(map, at)!.film.scores[0];
  for (let move = plan(nudge(['comedy', 1]), map, at, films); move?.do === 'pan'; move = plan(nudge(['comedy', 1]), map, at, films)) {
    at = move.to;
    const { film } = tileAt(map, at)!;
    expect(heist).toContain(film.id);
    expect(film.scores[0]).toBeGreaterThan(before);
    before = film.scores[0];
  }
  // When none is left, funnier films are looked for around the same subject, and the view opens on one.
  const next = plan(nudge(['comedy', 1]), map, at, films)!;
  expect(next).toMatchObject({ do: 'map', spec: { anchor: map.spec.anchor, nudges: [{ scale: 'comedy', dir: 1 }] } });
  expect(tileAt(buildMap((next as { spec: MapSpec }).spec, films), (next as { pan: Pos }).pan)!.film.scores[0]).toBeGreaterThan(before);
});

test('past the last film of a row, funnier brings funnier films, and nothing is funnier than the funniest', () => {
  const map = buildMap(around('Gladiator'), films);
  const last = map.tiles.filter((t) => t.y === 0).reduce((a, b) => (b.x > a.x ? b : a));
  const move = plan(nudge(['comedy', 1]), map, last, films) as Extract<Move, { do: 'map' }>;
  expect(move.do).toBe('map');
  const after = buildMap(move.spec, films);
  expect(tileAt(after, move.pan!)!.film.scores[0]).toBeGreaterThan(last.film.scores[0]);
  const mean = (m: typeof map) => m.tiles.reduce((sum, t) => sum + t.film.scores[0], 0) / 90;
  expect(mean(after)).toBeGreaterThan(mean(map) + 5);
  // Places are still measured from Gladiator itself, so right of it is still funnier.
  const own = films.find((f) => f.title === 'Gladiator')!.scores[0];
  for (const t of after.tiles) if (t.x && !t.y) expect(t.film.scores[0] > own).toBe(t.x > 0);
  expect(plan(nudge(['comedy', 1]), buildMap(around('Airplane!'), films), centre, films)).toBeNull();
});

test('a direction that cannot go further is recognised', () => {
  const dark = buildMap(around('Baby Driver', { nudges: Array(3).fill({ scale: 'dark', dir: 1 }) }), films);
  expect(spent([{ scale: 'dark', dir: 1 }], dark, films)).toHaveLength(1);
  expect(plan(nudge(['dark', 1]), dark, centre, films)).toBeNull();
  const calm = buildMap(around('Clueless', { nudges: [{ scale: 'tense', dir: -1 }] }), films);
  expect(plan(nudge(['tense', -1]), calm, centre, films)).toBeNull();
  expect(plan(nudge(['tense', 1]), calm, centre, films)).toMatchObject({ do: 'map' });
});

test('a direction asked twice is named once', () => {
  const nudges = (['dark', 'comedy', 'dark'] as const).map((scale) => ({ scale, dir: 1 as const }));
  expect(once([...nudges, { scale: 'dark', dir: -1 }]).map(nudgeWord)).toEqual(['darker', 'funnier', 'lighter']);
});

test('the eighteen direction words are read without the model, and none of them is a title', () => {
  const all = SCALES.flatMap((scale) => ([1, -1] as const).map((dir) => ({ scale, dir })));
  for (const n of all) {
    expect(readDirections(nudgeWord(n)), nudgeWord(n)).toMatchObject({ kind: 'nudge', nudges: [n] });
    expect(plainSearch(nudgeWord(n), films)?.sure ?? false, nudgeWord(n)).toBe(false);
  }
  expect(readDirections('Funnier but slower.')!.nudges).toEqual([{ scale: 'comedy', dir: 1 }, { scale: 'fast', dir: -1 }]);
  for (const other of ['', 'dark', 'darker films with dogs', 'and']) expect(readDirections(other), other).toBeNull();
});

test('a person gets their films, and a reading without films does nothing', () => {
  const map = buildMap(around('Baby Driver'), films);
  expect(plan(plainSearch('heath ledger', films)!, map, centre, films)).toMatchObject({ do: 'map', spec: { anchor: { of: 'person', label: 'Heath Ledger' } } });
  expect(plan({ kind: 'none', sure: false, label: '', films: [], nudges: [] }, map, centre, films)).toBeNull();
});

test('free places between films can be crossed, and only the outer edge stops the view', () => {
  const keep = limits([{ x: 0, y: 0 }, { x: 9, y: 1 }, { x: 9, y: -1 }, { x: -9, y: 0 }]);
  expect(keep({ x: 6, y: 0 })).toEqual({ x: 6, y: 0 });
  expect(keep({ x: 9.9, y: 0 })).toEqual({ x: 9.9, y: 0 });
  expect(keep({ x: 20, y: 0 }).x).toBeCloseTo(10);
  expect(keep({ x: 0, y: 9 }).y).toBeLessThan(2);
  // One film alone, and films in one row.
  expect(limits([centre])({ x: 5, y: 0 }).x).toBeCloseTo(1);
  expect(limits([centre, { x: 3, y: 0 }])({ x: 9, y: 0 }).x).toBeCloseTo(4);
});

test('titles that go on after the typed words come along as other choices', () => {
  expect(plainSearch('Toy Story', films)!.films.slice(0, 2)).toEqual([id('Toy Story'), id('Toy Story 2')]);
  const rings = plainSearch('lord of the rings', films)!;
  expect(rings.sure).toBe(true);
  expect(rings.films).toHaveLength(4);
});

test('the stored readings of the examples are films of the catalogue', () => {
  for (const [prompt, r] of Object.entries(STORED)) {
    expect(EXAMPLES).toContain(prompt);
    for (const i of r.films) expect(films.some((f) => f.id === i), i).toBe(true);
  }
});

test('the film in the middle follows the position', () => {
  const map = buildMap(around('Baby Driver'), films);
  const t = map.tiles[7];
  expect(tileAt(map, { x: t.x + 0.1, y: t.y - 0.1 })).toBe(t);
});

