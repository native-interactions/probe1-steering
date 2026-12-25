import { expect, test } from 'vitest';
import catalogue from '../../public/data/films.json';
import { anchorScores, buildMap, freePlaces, opening, radius, unlike } from './map';
import { edge, plan, toGroup } from './plan';
import { filmsWith } from './search';
import type { Anchor, Film, MapSpec, Reading } from './types';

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
    const pan = opening({ spec: toGroup('category', name, ids).spec, tiles });
    const seen = (p: { x: number; y: number }) => tiles.filter((t) => ids.includes(t.film.id) && Math.abs(t.x - p.x) <= 1.5 && Math.abs(t.y - p.y) <= 1).length;
    const own = tiles.filter((t) => ids.includes(t.film.id));
    if (!own.some((t) => t.x === pan.x && t.y === pan.y)) unseen.push(`${name}: none of them in the middle`);
    if (own.some((t) => seen(t) > seen(pan))) unseen.push(`${name}: more could be in the first view`);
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
