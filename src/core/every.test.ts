import { expect, test } from 'vitest';
import catalogue from '../../public/data/films.json';
import { STORED } from '../ui/stored';
import { anchorScores, buildMap, freePart, freePlaces, marked, opening, radius, unlike } from './map';
import { edge, plan, toGroup } from './plan';
import { filmsWith } from './search';
import type { Anchor, Film, FilmMap, MapSpec, Pos, Reading } from './types';

// The slow tests: each goes through every film or person of the catalogue.
const films = catalogue as Film[];
const id = (title: string) => films.find((f) => f.title === title)!.id;
const ledger: Anchor = { kind: 'group', of: 'person', label: 'Heath Ledger', ids: [id('The Dark Knight'), id('Brokeback Mountain'), id('10 Things I Hate About You')] };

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
    const spec: MapSpec = { anchor: { kind: 'film', id: anchor.id }, nudges: [] };
    const tiles = check(spec, anchor.title);
    const d = unlike(spec, films);
    const on = new Set(tiles.map((t) => t.film.id));
    const nearestLeftOut = Math.min(...films.filter((f) => !on.has(f.id)).map(d));
    expect(Math.max(...tiles.map((t) => d(t.film))), `${anchor.title}: no related film is dropped`).toBeLessThanOrEqual(nearestLeftOut);
  }
});

/** What is wrong with where a kind's or a mood's view opens. `clear` says which places the panel and the trail leave free. */
function opensBadly(map: FilmMap, clear?: (at: Pos, pan: Pos) => boolean): string[] {
  const name = JSON.stringify(map.spec.anchor);
  const pan = opening(map, clear);
  const own = marked(map);
  const seen = (p: Pos) => own.filter((t) => Math.abs(t.x - p.x) <= 1.5 && Math.abs(t.y - p.y) <= 1 && (!clear || clear(t, p))).length;
  const enough = (p: Pos) => seen(p) * 3 >= Math.max(...own.map(seen)) * 2;
  const wrong = [];
  if (!enough(pan)) wrong.push(`${name}: too few of its own films in the first view`);
  if (freePart(map, pan, clear) > 0.25) {
    if (map.tiles.some((t) => enough(t) && freePart(map, t, clear) <= 0.25)) wrong.push(`${name}: opens near the edge`);
  } else if (!own.some((t) => t.x === pan.x && t.y === pan.y) && own.some((t) => enough(t) && freePart(map, t, clear) <= 0.25)) wrong.push(`${name}: none of them in the middle`);
  return wrong;
}

// What a model may answer to the kinds and moods in worker/prompts.json.
const WISHES: Record<string, string[]> = {
  'something light for a tired evening': ['Paddington 2', 'Chef', 'Amélie', 'About Time', 'Notting Hill', 'The Grand Budapest Hotel', 'My Neighbor Totoro', 'The School of Rock'],
  'I want to cry a little but end up hopeful': ['Coco', 'Up', 'Life Is Beautiful', 'About Time', 'The Intouchables', "It's a Wonderful Life", 'CODA', 'Good Will Hunting'],
  'date night, nothing cheesy': ['Before Sunrise', 'Eternal Sunshine of the Spotless Mind', 'When Harry Met Sally...', 'Knives Out', 'La La Land', 'Midnight in Paris', "Ocean's Eleven", 'Her'],
  "make me feel like I'm on holiday in Italy": ['Roman Holiday', 'Call Me by Your Name', 'Luca', 'Cinema Paradiso', 'Life Is Beautiful'],
  'heist movies': ["Ocean's Eleven", 'Heat', 'Reservoir Dogs', 'Baby Driver', 'The Killing', 'Inception', 'Now You See Me', 'The Sting', 'Dog Day Afternoon', 'Red Notice'],
  'old westerns': ['Stagecoach', 'High Noon', 'The Searchers', 'Rio Bravo', 'The Good, the Bad and the Ugly', 'Once Upon a Time in the West', 'A Fistful of Dollars', 'The Wild Bunch', 'Butch Cassidy and the Sundance Kid', 'For a Few Dollars More'],
  'something by Studio Ghibli': ['Spirited Away', 'My Neighbor Totoro', 'Princess Mononoke', "Howl's Moving Castle", 'Grave of the Fireflies', "Kiki's Delivery Service", 'Castle in the Sky'],
  'the ones where the plan fails': ['Reservoir Dogs', 'The Killing', 'Dog Day Afternoon', 'Fargo', 'Heat', 'Uncut Gems', 'Burn After Reading', 'Snatch'],
};

test('a mood or a kind opens on its own films and not near the edge, also beside the open panel', () => {
  const lists = [...Object.values(WISHES).map((titles) => titles.map(id)), STORED['a tired evening'].films];
  // The conversation covers the upper left, the trail the lower left. A tall window shows five rows.
  const beside = (at: Pos, pan: Pos) => at.x - pan.x > -1 && at.x - pan.x <= 2 && Math.abs(at.y - pan.y) <= 1;
  const tall = (at: Pos, pan: Pos) => Math.abs(at.x - pan.x) <= 2 && Math.abs(at.y - pan.y) <= 2;
  for (const ids of lists) {
    const map = buildMap(toGroup('mood', 'a wish', ids).spec, films);
    // More than a quarter free only where no place is better.
    for (const clear of [undefined, beside, tall]) expect(opensBadly(map, clear)).toEqual([]);
  }
});

test('every person in the catalogue gets such a map, it holds all their films, and it opens where one of them can be seen', () => {
  // Gathered once: looking each of some thousand names up in every film takes too long.
  const people = new Map<string, string[]>();
  for (const f of films) for (const name of new Set([...f.director.split(', '), ...f.cast])) people.set(name, [...(people.get(name) ?? []), f.id]);
  expect(filmsWith('Heath Ledger', films).map((f) => f.id)).toEqual(people.get('Heath Ledger'));
  const unseen: string[] = [];
  // People with the same films get the same view, so each set of films is built once.
  for (const [name, ids] of new Map([...people].map(([name, ids]) => [ids.join(), [name, ids] as const])).values()) {
    const tiles = check({ anchor: { kind: 'group', of: 'person', label: name, ids }, nudges: [] }, name);
    if (!ids.every((i) => tiles.some((t) => t.film.id === i))) unseen.push(`${name}: not all on the map`);
    unseen.push(...opensBadly({ spec: toGroup('category', name, ids).spec, tiles }));
  }
  expect(unseen).toEqual([]);
});

test('what a free place beside the films says is true, and its button names the film beside it', () => {
  const specs: MapSpec[] = [...films.map((f): MapSpec => ({ anchor: { kind: 'film', id: f.id }, nudges: [] })), { anchor: ledger, nudges: [] }];
  const wrong: string[] = [];
  for (const spec of specs) {
    const map = buildMap(spec, films);
    const { x, y } = opening(map);
    if (radius({ x, y }) > 1) wrong.push(`${JSON.stringify(spec.anchor)} opens too far away`);
    for (const place of freePlaces(map).filter((p) => p.ring === 1)) {
      const { film, text } = edge(map, place);
      const beside = map.tiles.find((t) => t.film === film)!;
      const dir = /funnier/.test(text) ? 1 : /serious/.test(text) ? -1 : 0;
      if (dir && map.tiles.some((t) => t.y === beside.y && dir * (t.film.scores[0] - film.scores[0]) > 0)) wrong.push(text);
      const up = /most action/.test(text) ? 1 : /least action/.test(text) ? -1 : 0;
      const row = map.tiles.filter((t) => t.y === beside.y).map((t) => t.film.scores[1]);
      if (up && map.tiles.some((t) => t.y !== beside.y && row.some((a) => up * (t.film.scores[1] - a) > 0))) wrong.push(text);
      if (!dir === !up) wrong.push(`${text} says nothing or two things`);
      if (map.tiles.some((t) => Math.abs(t.x - place.x) < Math.abs(beside.x - place.x) && t.y === beside.y)) wrong.push(`${text} is not beside it`);
    }
  }
  expect([...new Set(wrong)]).toEqual([]);
});

test('a direction always ends on a film, whatever the shape of the map', () => {
  const nudges: Reading['nudges'] = [{ scale: 'comedy', dir: 1 }, { scale: 'action', dir: 1 }, { scale: 'comedy', dir: -1 }, { scale: 'action', dir: -1 }];
  // Every tenth film: at each end of a map another map is built.
  for (const anchor of films.filter((_, i) => i % 10 === 0)) {
    const map = buildMap({ anchor: { kind: 'film', id: anchor.id }, nudges: [] }, films);
    for (const t of map.tiles) for (const n of nudges) {
      const move = plan({ kind: 'nudge', sure: true, label: '', films: [], nudges: [n] }, map, t, films);
      if (move?.do === 'pan' && !map.tiles.some((o) => o.y === move.to.y && Math.abs(o.x - move.to.x) <= 0.5)) expect.fail(`${anchor.title}: ${n.scale} ${n.dir} from ${t.film.title}`);
    }
  }
});
